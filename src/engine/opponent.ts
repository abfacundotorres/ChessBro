import { toCp, winPercent, type Score } from './analysis'

/**
 * Niveles del rival. Stockfish no baja de ~1300 de Elo con sus propias opciones, así que el rival «se equivoca»
 * a propósito: busca poco, mira varias jugadas candidatas y elige entre ellas al azar, favoreciendo las mejores
 * (cuanto menor `temp`, más favorece a la mejor), y a veces juega una jugada cualquiera (`blunder`).
 * Los números NO están calibrados a un Elo real: solo se comprobó que cada nivel le gana al anterior.
 */
export interface Level {
  id: number
  name: string
  /** Qué esperar, en palabras. */
  blurb: string
  depth: number
  multipv: number
  /** En puntos de probabilidad de ganar: con 20, una jugada que pierde 20 puntos pesa 1/e de la mejor. */
  temp: number
  /** Probabilidad de jugar una jugada cualquiera (regala piezas). */
  blunder: number
}

export const LEVELS: readonly Level[] = [
  { id: 1, name: 'Principiante', blurb: 'Regala piezas seguido. Para soltarte y practicar el mate.', depth: 1, multipv: 8, temp: 40, blunder: 0.35 },
  { id: 2, name: 'Fácil', blurb: 'Ve lo básico, pero se equivoca bastante.', depth: 2, multipv: 6, temp: 28, blunder: 0.2 },
  { id: 3, name: 'Medio', blurb: 'Cuida sus piezas casi siempre; a veces se le escapa algo.', depth: 4, multipv: 5, temp: 18, blunder: 0.1 },
  { id: 4, name: 'Intermedio', blurb: 'Casi no regala nada. Hay que ganarle jugando bien.', depth: 6, multipv: 4, temp: 10, blunder: 0.04 },
  { id: 5, name: 'Fuerte', blurb: 'Juega con precisión y castiga los errores.', depth: 8, multipv: 3, temp: 5, blunder: 0 },
  { id: 6, name: 'Muy fuerte', blurb: 'Casi sin fallos. Para medirte.', depth: 12, multipv: 2, temp: 2, blunder: 0 },
]

export const DEFAULT_LEVEL = 2

export function levelById(id: number): Level {
  return LEVELS.find((l) => l.id === id) ?? LEVELS[DEFAULT_LEVEL - 1]!
}

export interface Candidate {
  uci: string
  /** Desde el punto de vista de quien mueve. */
  score: Score
}

/** Elige la jugada del rival. `rng` devuelve números en [0, 1). Con candidatos vacíos, juega una legal al azar. */
export function chooseMove(candidates: readonly Candidate[], legal: readonly string[], level: Level, rng: () => number): string | null {
  if (legal.length === 0) return null
  if (candidates.length === 0 || rng() < level.blunder) return legal[Math.floor(rng() * legal.length)]!
  const win = candidates.map((c) => winPercent(toCp(c.score)))
  const top = Math.max(...win)
  const weights = win.map((w) => Math.exp(-(top - w) / level.temp))
  let r = rng() * weights.reduce((a, b) => a + b, 0)
  for (let i = 0; i < candidates.length; i++) {
    r -= weights[i]!
    if (r <= 0) return candidates[i]!.uci
  }
  return candidates[0]!.uci
}
