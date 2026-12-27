import { Chess } from 'chess.js'
import { toCp, winPercent, type GameAnalysis, type MoveError, type PositionEval } from './analysis'
import { bestMoveText } from './commentary'
import { sanToFigurine } from './game'
import { keyMoments } from './keyMoments'
import { explainMiss } from './routine'
import { themesOf, type ThemeId } from './themes'

/** «Tu última partida» (H77): los momentos que más costaron, para rejugarlos, y con qué quedarse. */
export interface ReplayMoment {
  error: MoveError
  bestCp: number
  /** Cómo venía la partida antes de esa jugada. */
  before: 'ganando' | 'pareja' | 'perdiendo'
  /** Lo que podía seguir a tu jugada según el motor (SAN), hasta 3 jugadas. */
  line: string[]
  /** Qué se escapó: lo que se ve en el tablero o, si no se ve en una jugada, cuánto costó y cómo seguía la buena. */
  why: string
}

const WINNING = 70

function sansOf(fen: string, pv: readonly string[]): string[] {
  const c = new Chess(fen)
  const out: string[] = []
  for (const u of pv) {
    try {
      out.push(c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san)
    } catch {
      break
    }
  }
  return out
}

function whyOf(e: MoveError, ev: PositionEval, reply: string | null): string {
  if (themesOf({ error: e, bestPv: ev.pv, reply }).some((t) => t !== 'apertura')) {
    const line = sansOf(e.fenBefore, ev.pv.slice(0, 5))
    const mate = line.findIndex((s) => s.endsWith('#'))
    const miss = explainMiss(e.fenBefore, e.san, e.bestSan, line.slice(0, mate === -1 ? 3 : mate + 1))
    if (miss.q !== 0) return miss.text.includes(sanToFigurine(e.bestSan)) ? miss.text : `${miss.text} La mejor era ${sanToFigurine(e.bestSan)}.`
  }
  const san = sanToFigurine(e.san)
  const good = sansOf(e.fenBefore, ev.pv.slice(0, 5)).map(sanToFigurine).join(' ')
  if (e.kind === 'allowedMate') return `Después de ${san} el rival tiene mate forzado. ${bestMoveText(e)}`
  if (e.kind === 'missedMate') return `Tenías mate forzado: ${good}`
  return `${san} te costó unos ${Math.round(e.winLoss)} puntos de chances de ganar, aunque no se ve en una sola jugada. ${bestMoveText(e)}${good.includes(' ') ? ` Podía seguir: ${good}` : ''}`
}

/** Hasta 3 errores serios (sin imprecisiones), en el orden de la partida. */
export function replayMoments(a: GameAnalysis, evals: readonly PositionEval[]): ReplayMoment[] {
  return keyMoments(a.errors.filter((e) => e.severity !== 'inaccuracy' && evals[e.ply])).map((error) => {
    const bestCp = toCp(evals[error.ply]!.score)
    const w = winPercent(bestCp)
    const next = evals[error.ply + 1]
    return {
      error,
      bestCp,
      before: w >= WINNING ? 'ganando' : w <= 100 - WINNING ? 'perdiendo' : 'pareja',
      line: sansOf(new Chess(error.fenBefore).move(error.san).after, (next?.pv ?? []).slice(0, 3)),
      why: whyOf(error, evals[error.ply]!, next?.best ?? null),
    }
  })
}

/** La situación que más costó en esos momentos. «apertura» solo si no hay otra: dice cuándo pasó, no qué mirar. */
export function costliestTheme(moments: readonly ReplayMoment[], evals: readonly PositionEval[]): ThemeId | null {
  const cost = new Map<ThemeId, number>()
  for (const { error } of moments)
    for (const t of themesOf({ error, bestPv: evals[error.ply]?.pv ?? [], reply: evals[error.ply + 1]?.best ?? null })) cost.set(t, (cost.get(t) ?? 0) + error.winLoss)
  const list = [...cost].sort((a, b) => b[1] - a[1]).map(([t]) => t)
  return list.find((t) => t !== 'apertura') ?? list[0] ?? null
}
