import type { GameAnalysis } from './analysis'
import { weeklyTrend } from './trend'

/** Medidor de piezas colgadas (H68): cuántas por partida, en qué tramo y si está cambiando. */
export interface HangingGame {
  createdAt: number
  /** Jugadas (número de jugada completa, desde 1) en las que dejaste material en el aire. */
  moves: number[]
}

/** Errores «Pieza colgada» de una partida, sin contar imprecisiones. */
export const hangingMoves = (a: GameAnalysis): number[] =>
  a.errors.filter((e) => e.kind === 'hanging' && e.severity !== 'inaccuracy').map((e) => Math.floor(e.ply / 2) + 1)

export const STRETCHES = [
  { label: 'Jugadas 1 a 10', from: 1, to: 10 },
  { label: 'Jugadas 11 a 30', from: 11, to: 30 },
  { label: 'Desde la jugada 31', from: 31, to: Infinity },
] as const

const mean = (l: readonly number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0)

export function hangingStats(games: readonly HangingGame[]) {
  return {
    games: games.length,
    perGame: mean(games.map((g) => g.moves.length)),
    /** Parte de las partidas (0 a 1) sin ninguna. */
    clean: mean(games.map((g) => (g.moves.length === 0 ? 1 : 0))),
    stretches: STRETCHES.map((s) => ({ label: s.label, perGame: mean(games.map((g) => g.moves.filter((m) => m >= s.from && m <= s.to).length)) })),
  }
}

export interface HangingWeek {
  week: string
  games: number
  perGame: number
}

export function hangingWeeks(games: readonly HangingGame[]): HangingWeek[] {
  return weeklyTrend(games.map((g) => ({ createdAt: g.createdAt, accuracy: 0, blunders: g.moves.length, mistakes: 0 }))).map((w) => ({ week: w.week, games: w.games, perGame: w.blundersPerGame }))
}

export const MIN_HALF = 10
const MAX_HALF = 50

export type HangingVerdict = { kind: 'poca-muestra' } | { kind: 'baja' | 'sube' | 'sin-cambio'; n: number; recent: number; previous: number }

/**
 * Compara las últimas partidas (hasta 50) con otras tantas anteriores. Solo dice que cambió si la diferencia supera lo que
 * daría el azar en 19 de cada 20 casos: entre partidas sueltas la cantidad oscila tanto como su promedio.
 */
export function hangingVerdict(games: readonly HangingGame[]): HangingVerdict {
  const n = Math.min(MAX_HALF, Math.floor(games.length / 2))
  if (n < MIN_HALF) return { kind: 'poca-muestra' }
  const counts = [...games].sort((a, b) => a.createdAt - b.createdAt).map((g) => g.moves.length)
  const last = counts.slice(-n)
  const prev = counts.slice(-2 * n, -n)
  const recent = mean(last)
  const previous = mean(prev)
  const variance = (l: number[], m: number) => l.reduce((a, x) => a + (x - m) ** 2, 0) / (l.length - 1)
  const margin = 1.96 * Math.sqrt((variance(last, recent) + variance(prev, previous)) / n)
  const delta = recent - previous
  return { kind: Math.abs(delta) <= margin ? 'sin-cambio' : delta < 0 ? 'baja' : 'sube', n, recent, previous }
}
