import { LEVELS } from './opponent'

/**
 * Nivel adaptativo del rival: un número entre 1 y 6 (con decimales) que sube o baja después de cada partida.
 * El rival juega con el nivel redondeado. Es una regla simple, no un Elo: pasos fijos según el resultado.
 */
export const MIN_ADAPTIVE = 1
export const MAX_ADAPTIVE = LEVELS.length

/**
 * Pasos: ganar sube 0,4 (0,2 si necesitaste muchas pistas o deshacer), perder baja 0,4, tablas casi no mueven.
 * Con 0,4 hacen falta dos victorias (o dos derrotas) seguidas para cambiar de nivel, y nunca cae justo en .5.
 */
export const STEP_WIN = 0.4
export const STEP_WIN_ASSISTED = 0.2
export const STEP_LOSS = -0.4
export const STEP_DRAW = 0.05
/** Con tantas pistas + deshacer, la victoria cuenta menos. */
export const ASSISTED_AT = 3
/** Una partida con menos jugadas tuyas que estas (por ejemplo, rendirse enseguida) no cambia el nivel. */
export const MIN_MY_MOVES = 6

export type Outcome = 'win' | 'loss' | 'draw'

const clamp = (r: number) => Math.min(MAX_ADAPTIVE, Math.max(MIN_ADAPTIVE, r))

/** Nivel de partida (entero) de un valor adaptativo. */
export function adaptiveLevel(r: number): number {
  return Math.round(clamp(r))
}

/** Valor inicial según el rating de partida que elegiste al empezar (Recién empiezo → 1, Hasta 800 → 2, 800–1200 → 3, más de 1200 → 4). */
export function startAdaptive(startRating: number): number {
  return startRating < 700 ? 1 : startRating < 1000 ? 2 : startRating < 1300 ? 3 : 4
}

export interface AdaptiveUpdate {
  value: number
  /** Nivel (entero) antes y después: para avisar «subiste al nivel 3». */
  from: number
  to: number
  /** False si la partida fue demasiado corta para contar. */
  counted: boolean
}

export function updateAdaptive(value: number, outcome: Outcome, myMoves: number, assists: number): AdaptiveUpdate {
  const from = adaptiveLevel(value)
  if (myMoves < MIN_MY_MOVES) return { value, from, to: from, counted: false }
  const step = outcome === 'win' ? (assists >= ASSISTED_AT ? STEP_WIN_ASSISTED : STEP_WIN) : outcome === 'loss' ? STEP_LOSS : STEP_DRAW
  const next = clamp(value + step)
  return { value: next, from, to: adaptiveLevel(next), counted: true }
}
