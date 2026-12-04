import { MAX_POINTS, MIN_POINTS, clampPoints } from './opponent'

/**
 * Dificultad adaptativa: sube o baja después de cada partida, en pasos de 25 puntos de la escala propia
 * (400–1800, ver `engine/opponent.ts`). Regla simple y fija, no un Elo.
 */
export { MAX_POINTS, MIN_POINTS }

/** Ganar sube 50 puntos (25 si necesitaste muchas pistas o deshacer), perder baja 50, las tablas no mueven. */
export const STEP_WIN = 50
export const STEP_WIN_ASSISTED = 25
export const STEP_LOSS = -50
export const STEP_DRAW = 0
/** Con tantas pistas + deshacer, la victoria cuenta la mitad. */
export const ASSISTED_AT = 3
/** Una partida con menos jugadas tuyas que estas (por ejemplo, rendirse enseguida) no cambia la dificultad. */
export const MIN_MY_MOVES = 6

export type Outcome = 'win' | 'loss' | 'draw'

/** Dificultad inicial según el rating de partida elegido al instalar (Recién empiezo → 400, Hasta 800 → 600, 800–1200 → 800, más de 1200 → 1000). */
export function startPoints(startRating: number): number {
  return startRating < 700 ? 400 : startRating < 1000 ? 600 : startRating < 1300 ? 800 : 1000
}

export interface AdaptiveUpdate {
  /** Dificultad antes y después (múltiplos de 25). */
  from: number
  to: number
  /** False si la partida fue demasiado corta para contar. */
  counted: boolean
}

export function updateAdaptive(points: number, outcome: Outcome, myMoves: number, assists: number): AdaptiveUpdate {
  const from = clampPoints(points)
  if (myMoves < MIN_MY_MOVES) return { from, to: from, counted: false }
  const step = outcome === 'win' ? (assists >= ASSISTED_AT ? STEP_WIN_ASSISTED : STEP_WIN) : outcome === 'loss' ? STEP_LOSS : STEP_DRAW
  return { from, to: clampPoints(from + step), counted: true }
}
