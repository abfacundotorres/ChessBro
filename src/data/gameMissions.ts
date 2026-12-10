import type { Mission } from '../content/missions'
import { missionFromError, type GameMissionKind } from '../engine/missionFromError'
import { db as defaultDb, type ChessBroDB, type GameRecord } from './db'

/** Misiones armadas con errores de tus partidas (H50). Se calculan al vuelo desde el análisis guardado: no hay nada nuevo que guardar. */

export const GAME_MISSION_PREFIX = 'g:'
export const GAME_MISSION_RIVAL = 800
const MAX_LIST = 8
const MAX_PER_GAME = 2
const RECENT_GAMES = 12

export const gameMissionId = (gameId: string, ply: number) => `${GAME_MISSION_PREFIX}${gameId}:${ply}`

export function parseGameMissionId(id: string): { gameId: string; ply: number } | null {
  if (!id.startsWith(GAME_MISSION_PREFIX)) return null
  const rest = id.slice(GAME_MISSION_PREFIX.length)
  const cut = rest.lastIndexOf(':')
  const ply = Number(rest.slice(cut + 1))
  return cut > 0 && Number.isInteger(ply) ? { gameId: rest.slice(0, cut), ply } : null
}

const GUIDE: Record<GameMissionKind, Mission['guide']> = { mate: 'dama', win: 'caballo', hold: 'torre' }
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

function opponentName(g: GameRecord): string {
  const o = g.me === 'w' ? g.black : g.white
  return o.name
}

/** La misión del error de la jugada `ply` de la partida `g`, o null si ese error no da una misión clara. */
export function gameMission(g: GameRecord, ply: number): Mission | null {
  const e = g.analysis?.summary.errors.find((x) => x.ply === ply)
  const before = g.analysis?.evals[ply]
  if (!e || !before) return null
  const m = missionFromError(e, before)
  if (!m) return null
  const o = m.rules.objective
  const move = String(Math.floor(ply / 2) + 1)
  const where = `Contra ${opponentName(g)}, en la jugada ${move}, jugaste ${e.san}.`
  const base = { id: gameMissionId(g.id, ply), group: 'partidas' as const, guide: GUIDE[m.kind], points: GAME_MISSION_RIVAL, title: `Tu jugada ${move} contra ${opponentName(g)}`, ...m.rules }
  if (o.kind === 'mate')
    return { ...base, intro: `${where} Ahí tenías un mate forzado. Esta vez buscalo.`, goal: `Dá mate en ${o.maxMoves} jugadas o menos.`, tip: 'Empezá por todos los jaques: a veces el mate está en el menos obvio.', win: '¡Ahí estaba! El mate que se te escapó en la partida.' }
  if (o.kind === 'material')
    return { ...base, intro: `${where} Había una jugada forzada que ganaba material. Esta vez buscala.`, goal: `Ganá al menos ${o.gain} puntos de material en ${o.maxMoves} jugadas.`, tip: 'Mirá jaques, capturas y amenazas, en ese orden.', win: '¡Esa era! Ahora ya sabés cómo se veía.' }
  if (o.kind === 'survive')
    return { ...base, intro: `${where} Esa jugada dejó algo en peligro. Esta vez buscá una mejor.`, goal: `Aguantá ${o.maxMoves} jugadas sin perder más de ${plural(o.kind === 'survive' ? o.maxLoss : 1, 'punto', 'puntos')}.`, tip: 'Antes de mover, mirá qué amenaza el rival y qué piezas tuyas están sin defensa.', win: '¡Bien aguantado! En la partida esa jugada te costó caro.' }
  return null
}

export async function getGameMission(id: string, db: ChessBroDB = defaultDb): Promise<Mission | null> {
  const p = parseGameMissionId(id)
  if (!p) return null
  const g = await db.games.get(p.gameId)
  return g ? gameMission(g, p.ply) : null
}

/** Hasta 8 misiones de tus partidas analizadas más recientes (máximo 2 por partida, las de errores más graves primero). */
export async function listGameMissions(db: ChessBroDB = defaultDb): Promise<Mission[]> {
  const games = (await db.games.toArray())
    .filter((g) => g.analysis !== undefined)
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, RECENT_GAMES)
  const out: Mission[] = []
  for (const g of games) {
    const errors = [...g.analysis!.summary.errors].sort((a, b) => b.winLoss - a.winLoss)
    let n = 0
    for (const e of errors) {
      if (n >= MAX_PER_GAME || out.length >= MAX_LIST) break
      const m = gameMission(g, e.ply)
      if (m) {
        out.push(m)
        n++
      }
    }
  }
  return out
}
