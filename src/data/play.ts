import type { BrakeStats } from '../engine/brake'
import type { PositionEval } from '../engine/analysis'
import type { GameRecord } from './db'
import { db as defaultDb, type ChessBroDB } from './db'
import { getSetting, saveAnalysis, setSetting } from './games'
import { getLevel } from './level'
import { levelInfo } from '../engine/level'
import { toDateStr } from '../engine/dates'
import { DEFAULT_POINTS, clampPoints, levelAt, pointsOfLevelValue } from '../engine/opponent'
import { START_FEN, type Color } from '../engine/game'
import { pointsOfGame, type PlayGameInfo } from '../engine/playStats'
import { startPoints, updateAdaptive, type AdaptiveUpdate, type Outcome } from '../engine/adaptive'

/** Partida en curso contra la app: se guarda en cada jugada para sobrevivir a que el navegador cierre la pestaña. */
export interface PlayState {
  startedAt: number
  /** Dificultad del rival en la escala propia 400–1800 (`engine/opponent.ts`). */
  points: number
  me: Color
  /** Con el modo adaptativo activado, al terminar el resultado mueve la dificultad guardada. */
  adaptive?: boolean
  /** Jugadas en UCI. */
  moves: string[]
  /** Freno de mano: lo que lleva la partida, solo si está activado. */
  brake?: BrakeStats
}

const KEY = 'play.current'

const isBrake = (b: unknown): b is BrakeStats => typeof b === 'object' && b !== null && (['real', 'fixed', 'decoys', 'decoysOk'] as const).every((k) => typeof (b as Record<string, unknown>)[k] === 'number')

export async function loadPlay(db: ChessBroDB = defaultDb): Promise<PlayState | null> {
  try {
    const v = JSON.parse((await getSetting(KEY, db)) ?? 'null') as Partial<PlayState> | null
    if (!v || typeof v.startedAt !== 'number' || (typeof v.points !== 'number' && typeof (v as { level?: unknown }).level !== 'number') || (v.me !== 'w' && v.me !== 'b') || !Array.isArray(v.moves) || !v.moves.every((m) => typeof m === 'string')) return null
    // Partidas guardadas con el modelo viejo (nivel 1 a 6): se pasan a puntos.
    const points = typeof v.points === 'number' ? clampPoints(v.points) : pointsOfLevelValue((v as unknown as { level: number }).level)
    return { startedAt: v.startedAt, points, me: v.me, moves: v.moves, ...(v.adaptive === true ? { adaptive: true } : {}), ...(isBrake(v.brake) ? { brake: v.brake } : {}) }
  } catch {
    return null
  }
}

export const savePlay = (s: PlayState, db: ChessBroDB = defaultDb) => setSetting(KEY, JSON.stringify(s), db)
export const clearPlay = (db: ChessBroDB = defaultDb) => setSetting(KEY, null, db)

const POINTS_KEY = 'play.points'
const ADAPTIVE_ON_KEY = 'play.adaptiveOn'
// Claves del modelo anterior (nivel 1 a 6): `play.adaptive` (valor con decimales) y `play.level` ('adaptive' o un id).
const OLD_ADAPTIVE_KEY = 'play.adaptive'
const OLD_LEVEL_KEY = 'play.level'

/** Dificultad guardada (la usan los dos modos); la primera vez sale del nivel de partida elegido al instalar. */
export async function getPoints(db: ChessBroDB = defaultDb): Promise<number> {
  const v = Number(await getSetting(POINTS_KEY, db))
  if (Number.isFinite(v) && v >= 400) return clampPoints(v)
  const old = Number(await getSetting(OLD_ADAPTIVE_KEY, db))
  if (Number.isFinite(old) && old >= 1) return pointsOfLevelValue(old)
  const fixed = Number(await getSetting(OLD_LEVEL_KEY, db))
  if (Number.isFinite(fixed) && fixed >= 1) return pointsOfLevelValue(fixed)
  return startPoints(levelInfo(await getLevel(db)).rating) || DEFAULT_POINTS
}
export const setPoints = (p: number, db: ChessBroDB = defaultDb) => setSetting(POINTS_KEY, String(clampPoints(p)), db)

/** ¿Está activado el modo adaptativo? Por defecto sí (salvo que antes hayas elegido un nivel fijo). */
export async function getAdaptiveOn(db: ChessBroDB = defaultDb): Promise<boolean> {
  const v = await getSetting(ADAPTIVE_ON_KEY, db)
  if (v !== null) return v === 'on'
  const old = await getSetting(OLD_LEVEL_KEY, db)
  return old === null || old === 'adaptive'
}
export const setAdaptiveOn = (on: boolean, db: ChessBroDB = defaultDb) => setSetting(ADAPTIVE_ON_KEY, on ? 'on' : 'off', db)

export type PlayEnd = 'mate' | 'draw' | 'resign'

/**
 * Guarda la partida terminada como una más de «Partidas» (origen `app`) y su análisis con las evaluaciones que ya se
 * calcularon jugando (`evals`: una por posición, de la inicial a la final). Crea los ejercicios de repaso de tus errores.
 */
export async function saveFinishedGame(
  s: PlayState,
  end: PlayEnd,
  winner: 'white' | 'black' | null,
  evals: PositionEval[],
  depth: number,
  assists = 0,
  now = Date.now(),
  db: ChessBroDB = defaultDb,
): Promise<{ id: string; cards: number; adaptive: AdaptiveUpdate | null }> {
  const lv = levelAt(s.points)
  const myRating = levelInfo(await getLevel(db)).rating
  const me = { name: 'Vos', rating: myRating }
  const rival = { name: `ChessBro · ${s.points} (${lv.name})`, rating: null }
  const game: GameRecord = {
    id: `app-${s.startedAt}`,
    source: 'app',
    createdAt: s.startedAt,
    speed: 'practice',
    rated: false,
    status: end === 'mate' ? 'mate' : end === 'resign' ? 'resign' : 'draw',
    white: s.me === 'w' ? me : rival,
    black: s.me === 'w' ? rival : me,
    winner,
    me: s.me,
    startFen: START_FEN,
    moves: s.moves,
    opening: null,
    importedAt: now,
    play: { points: s.points, assists, ...(s.brake ? { brake: s.brake } : {}) },
  }
  await db.games.put(game)
  const res = await saveAnalysis(game.id, evals, depth, toDateStr(new Date(now)), now, db)
  let adaptive: AdaptiveUpdate | null = null
  if (s.adaptive) {
    const outcome: Outcome = winner === null ? 'draw' : (winner === 'white') === (s.me === 'w') ? 'win' : 'loss'
    const myMoves = s.moves.filter((_, i) => (i % 2 === 0) === (s.me === 'w')).length
    adaptive = updateAdaptive(await getPoints(db), outcome, myMoves, assists)
    await setPoints(adaptive.to, db)
  }
  await clearPlay(db)
  return { id: game.id, cards: res.cards, adaptive }
}

/** Partidas terminadas contra la app, de la más vieja a la más nueva (las viejas sin marca salen del nombre del rival). */
export async function loadPlayGames(db: ChessBroDB = defaultDb): Promise<PlayGameInfo[]> {
  const rows = await db.games.where('id').startsWith('app-').toArray()
  const out: PlayGameInfo[] = []
  for (const g of rows) {
    const points = pointsOfGame(g)
    if (points === null) continue
    const result: PlayGameInfo['result'] = g.winner === null ? 'draw' : (g.winner === 'white') === (g.me === 'w') ? 'win' : 'loss'
    out.push({ points, result, accuracy: g.analysis?.summary.accuracy ?? null, assists: g.play?.assists ?? 0, createdAt: g.createdAt, ...(g.play?.brake ? { brakes: g.play.brake.real } : {}) })
  }
  return out.sort((a, b) => a.createdAt - b.createdAt)
}
