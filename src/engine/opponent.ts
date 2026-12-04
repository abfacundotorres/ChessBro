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
  /** Punto de anclaje en la escala propia de dificultad (ver `levelAt`). */
  points: number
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
  { id: 1, points: 400, name: 'Principiante', blurb: 'Regala piezas seguido. Para soltarte y practicar el mate.', depth: 1, multipv: 8, temp: 40, blunder: 0.35 },
  { id: 2, points: 600, name: 'Fácil', blurb: 'Ve lo básico, pero se equivoca bastante.', depth: 2, multipv: 6, temp: 28, blunder: 0.2 },
  { id: 3, points: 800, name: 'Medio', blurb: 'Cuida sus piezas casi siempre; a veces se le escapa algo.', depth: 4, multipv: 5, temp: 18, blunder: 0.1 },
  { id: 4, points: 1000, name: 'Intermedio', blurb: 'Casi no regala nada. Hay que ganarle jugando bien.', depth: 6, multipv: 4, temp: 10, blunder: 0.04 },
  { id: 5, points: 1400, name: 'Fuerte', blurb: 'Juega con precisión y castiga los errores.', depth: 8, multipv: 3, temp: 5, blunder: 0 },
  { id: 6, points: 1800, name: 'Muy fuerte', blurb: 'Casi sin fallos. Para medirte.', depth: 12, multipv: 2, temp: 2, blunder: 0 },
]

export const DEFAULT_LEVEL = 2

/**
 * Escala propia de dificultad: 400 a 1800 en pasos de 25. **No es un Elo**: es una etiqueta mía. Los 6 niveles son
 * puntos de anclaje (los únicos que se midieron: cada uno le gana al anterior, ver `src/test/levels.test.ts`); entre
 * dos anclas, `levelAt` interpola los parámetros del rival. Que un paso de 25 puntos se note al jugar NO está medido.
 */
export const MIN_POINTS = LEVELS[0]!.points
export const MAX_POINTS = LEVELS[LEVELS.length - 1]!.points
export const STEP_POINTS = 25
export const DEFAULT_POINTS = LEVELS[DEFAULT_LEVEL - 1]!.points

/** Redondea a múltiplos de 25 y acota a [400, 1800]. */
export function clampPoints(p: number): number {
  const r = Math.round(p / STEP_POINTS) * STEP_POINTS
  return Math.min(MAX_POINTS, Math.max(MIN_POINTS, Number.isFinite(r) ? r : DEFAULT_POINTS))
}

/** Puntos de un valor del modelo viejo (nivel 1 a 6, con decimales): interpola entre anclas. */
export function pointsOfLevelValue(v: number): number {
  const x = Math.min(LEVELS.length, Math.max(1, v))
  const lo = Math.floor(x)
  const hi = Math.min(LEVELS.length, lo + 1)
  const a = LEVELS[lo - 1]!.points
  const b = LEVELS[hi - 1]!.points
  return clampPoints(a + (b - a) * (x - lo))
}

/** Parámetros del rival para una dificultad, interpolados entre los dos niveles de anclaje vecinos. El nombre es el del ancla más cercana. */
export function levelAt(points: number): Level {
  const p = clampPoints(points)
  const i = LEVELS.findIndex((l) => l.points >= p)
  if (i <= 0) return LEVELS[0]!
  const hi = LEVELS[i]!
  const lo = LEVELS[i - 1]!
  const t = (p - lo.points) / (hi.points - lo.points)
  const near = t < 0.5 ? lo : hi
  return {
    id: near.id,
    points: p,
    name: near.name,
    blurb: near.blurb,
    depth: Math.round(lo.depth + (hi.depth - lo.depth) * t),
    multipv: Math.round(lo.multipv + (hi.multipv - lo.multipv) * t),
    temp: lo.temp * (hi.temp / lo.temp) ** t,
    blunder: lo.blunder + (hi.blunder - lo.blunder) * t,
  }
}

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
