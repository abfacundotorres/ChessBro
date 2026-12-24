/**
 * Historial contra ChessBro por franja de dificultad. Solo cuenta lo que pasó de verdad: no inventa un Elo, dice dónde
 * te va bien y dónde te cuesta, con los datos que haya (poca muestra = se avisa).
 */

export interface PlayGameInfo {
  /** Dificultad del rival (escala 400–1800 de `opponent.ts`). */
  points: number
  result: 'win' | 'draw' | 'loss'
  /** Precisión propia (0–100) si la partida se analizó. */
  accuracy: number | null
  /** Pistas + deshacer usados. */
  assists: number
  /** Frenos de mano en serio (jugadas que dejaban material en el aire), si el freno estaba activado. */
  brakes?: number
  createdAt: number
}

export interface Band {
  from: number
  to: number
  n: number
  wins: number
  draws: number
  losses: number
  /** Puntaje (victoria 1, tablas ½) sobre partidas. */
  score: number
  accuracy: number | null
}

/** Franjas de dificultad (la última llega al tope de la escala). */
export const BANDS: readonly [number, number][] = [
  [400, 599],
  [600, 799],
  [800, 999],
  [1000, 1199],
  [1200, 1399],
  [1400, 1800],
]

/** Partidas mínimas en una franja para sacar una conclusión. */
export const MIN_BAND_GAMES = 3

/** Dificultad de una partida guardada: la marca nueva o, en las viejas, el número que lleva el nombre del rival («ChessBro · 650 (Fácil)»). */
export function pointsOfGame(g: { play?: { points: number }; white: { name: string }; black: { name: string }; me: 'w' | 'b' }): number | null {
  if (g.play && Number.isFinite(g.play.points)) return g.play.points
  const rival = g.me === 'w' ? g.black.name : g.white.name
  const m = /^ChessBro · (\d{3,4})\b/.exec(rival)
  return m ? Number(m[1]) : null
}

export function bandsOf(games: readonly PlayGameInfo[]): Band[] {
  return BANDS.map(([from, to]) => {
    const g = games.filter((x) => x.points >= from && x.points <= to)
    const wins = g.filter((x) => x.result === 'win').length
    const draws = g.filter((x) => x.result === 'draw').length
    const accs = g.map((x) => x.accuracy).filter((a): a is number => a !== null)
    return {
      from,
      to,
      n: g.length,
      wins,
      draws,
      losses: g.length - wins - draws,
      score: g.length ? (wins + draws / 2) / g.length : 0,
      accuracy: accs.length ? accs.reduce((a, b) => a + b, 0) / accs.length : null,
    }
  }).filter((b) => b.n > 0)
}

export type Verdict =
  | { kind: 'none' }
  | { kind: 'few'; n: number }
  /** `comfortable`: la franja más alta donde sacás ≥ 60 %; `hard`: la primera por encima donde sacás < 40 %. */
  | { kind: 'range'; comfortable: Band | null; hard: Band | null }

/** Lectura honesta del historial: con menos de 3 partidas por franja no se concluye nada. */
export function verdictOf(bands: readonly Band[]): Verdict {
  const total = bands.reduce((a, b) => a + b.n, 0)
  if (total === 0) return { kind: 'none' }
  const solid = bands.filter((b) => b.n >= MIN_BAND_GAMES)
  if (solid.length === 0) return { kind: 'few', n: total }
  const comfortable = [...solid].reverse().find((b) => b.score >= 0.6) ?? null
  const hard = solid.find((b) => b.score < 0.4 && (!comfortable || b.from > comfortable.from)) ?? null
  return { kind: 'range', comfortable, hard }
}

export function bandLabel(b: Pick<Band, 'from' | 'to'>): string {
  return b.to >= 1800 ? `${b.from}–1800` : `${b.from}–${b.to}`
}
