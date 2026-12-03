import type { PositionEval } from '../engine/analysis'
import type { GameRecord } from './db'
import { db as defaultDb, type ChessBroDB } from './db'
import { getSetting, saveAnalysis, setSetting } from './games'
import { getLevel } from './level'
import { levelInfo } from '../engine/level'
import { toDateStr } from '../engine/dates'
import { levelById } from '../engine/opponent'
import { START_FEN, type Color } from '../engine/game'
import { adaptiveLevel, startAdaptive, updateAdaptive, type AdaptiveUpdate, type Outcome } from '../engine/adaptive'

/** Partida en curso contra la app: se guarda en cada jugada para sobrevivir a que el navegador cierre la pestaña. */
export interface PlayState {
  startedAt: number
  /** Id del nivel del rival (`engine/opponent.ts`). */
  level: number
  me: Color
  /** Si el nivel viene del modo adaptativo: al terminar, el resultado lo mueve. */
  adaptive?: boolean
  /** Jugadas en UCI. */
  moves: string[]
}

const KEY = 'play.current'

export async function loadPlay(db: ChessBroDB = defaultDb): Promise<PlayState | null> {
  try {
    const v = JSON.parse((await getSetting(KEY, db)) ?? 'null') as Partial<PlayState> | null
    if (!v || typeof v.startedAt !== 'number' || typeof v.level !== 'number' || (v.me !== 'w' && v.me !== 'b') || !Array.isArray(v.moves) || !v.moves.every((m) => typeof m === 'string')) return null
    return { startedAt: v.startedAt, level: v.level, me: v.me, moves: v.moves, ...(v.adaptive === true ? { adaptive: true } : {}) }
  } catch {
    return null
  }
}

export const savePlay = (s: PlayState, db: ChessBroDB = defaultDb) => setSetting(KEY, JSON.stringify(s), db)
export const clearPlay = (db: ChessBroDB = defaultDb) => setSetting(KEY, null, db)

const ADAPTIVE_KEY = 'play.adaptive'

/** Valor adaptativo guardado; la primera vez sale del nivel de partida elegido al instalar. */
export async function getAdaptive(db: ChessBroDB = defaultDb): Promise<number> {
  const v = Number(await getSetting(ADAPTIVE_KEY, db))
  return Number.isFinite(v) && v >= 1 ? v : startAdaptive(levelInfo(await getLevel(db)).rating)
}

export const adaptiveLevelNow = async (db: ChessBroDB = defaultDb) => adaptiveLevel(await getAdaptive(db))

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
  const lv = levelById(s.level)
  const myRating = levelInfo(await getLevel(db)).rating
  const me = { name: 'Vos', rating: myRating }
  const rival = { name: `ChessBro · ${lv.name}`, rating: null }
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
  }
  await db.games.put(game)
  const res = await saveAnalysis(game.id, evals, depth, toDateStr(new Date(now)), now, db)
  let adaptive: AdaptiveUpdate | null = null
  if (s.adaptive) {
    const outcome: Outcome = winner === null ? 'draw' : (winner === 'white') === (s.me === 'w') ? 'win' : 'loss'
    const myMoves = s.moves.filter((_, i) => (i % 2 === 0) === (s.me === 'w')).length
    adaptive = updateAdaptive(await getAdaptive(db), outcome, myMoves, assists)
    await setSetting(ADAPTIVE_KEY, String(adaptive.value), db)
  }
  await clearPlay(db)
  return { id: game.id, cards: res.cards, adaptive }
}
