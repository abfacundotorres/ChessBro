import { Chess, type PieceSymbol, type Square } from 'chess.js'
import type { Color } from './game'

/**
 * Misiones: mini-partidas con un objetivo concreto contra la app. Este módulo es lógica pura: dada la posición de partida y
 * las jugadas, dice si la misión sigue, se ganó o se perdió, y cuántas estrellas vale.
 */

export type Objective =
  /** Dar mate en, como mucho, `maxMoves` jugadas tuyas. */
  | { kind: 'mate'; maxMoves: number }
  /** Coronar un peón en, como mucho, `maxMoves` jugadas tuyas. */
  | { kind: 'promote'; maxMoves: number }
  /** Quedar con `gain` puntos de material más que al empezar (después de la respuesta del rival), en `maxMoves` jugadas. */
  | { kind: 'material'; gain: number; maxMoves: number }
  /** Llevar tu `piece` hasta `square` (con una jugada tuya que termine ahí) en, como mucho, `maxMoves` jugadas. */
  | { kind: 'reach'; square: Square; piece: PieceSymbol; maxMoves: number }
  /** Aguantar `maxMoves` jugadas tuyas (con la respuesta del rival a la última) sin perder más de `maxLoss` puntos ni que te den mate. */
  | { kind: 'survive'; maxLoss: number; maxMoves: number }

export interface MissionRules {
  fen: string
  me: Color
  objective: Objective
}

export type LostReason = 'mated' | 'draw' | 'moves' | 'material' | 'piece' | 'piece'

export interface MissionState {
  status: 'playing' | 'won' | 'lost'
  /** Jugadas tuyas hechas. */
  myMoves: number
  /** Material ganado respecto del inicio, en puntos (puede ser negativo). */
  gain: number
  reason?: LostReason
}

const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 } as const

/** Material propio menos material del rival, en puntos (peón 1, caballo y alfil 3, torre 5, dama 9). */
export function materialBalance(fen: string, me: Color): number {
  let total = 0
  for (const row of new Chess(fen).board())
    for (const sq of row) if (sq) total += (sq.color === me ? 1 : -1) * VALUE[sq.type]
  return total
}

export function maxMovesOf(o: Objective): number {
  return o.maxMoves
}

/** Estado de la misión después de `moves` (UCI, empezando por la primera jugada tuya). Lanza si alguna jugada es ilegal. */
export function judgeMission(m: MissionRules, moves: readonly string[]): MissionState {
  const chess = new Chess(m.fen)
  const start = materialBalance(m.fen, m.me)
  const o = m.objective
  let myMoves = 0
  const state = (status: MissionState['status'], reason?: LostReason): MissionState => ({
    status,
    myMoves,
    gain: materialBalance(chess.fen(), m.me) - start,
    ...(reason ? { reason } : {}),
  })
  for (const uci of moves) {
    const mine = chess.turn() === m.me
    const mv = chess.move({ from: uci.slice(0, 2) as Square, to: uci.slice(2, 4) as Square, promotion: uci[4] })
    if (mine) myMoves++
    if (chess.isCheckmate()) return mine ? state('won') : state('lost', 'mated')
    if (chess.isGameOver()) return state('lost', 'draw')
    if (mine && o.kind === 'promote' && mv.promotion) return state('won')
    if (mine && o.kind === 'reach' && mv.piece === o.piece && mv.to === o.square) return state('won')
    // Si el rival se comió la pieza que había que llevar, ya no hay forma de cumplirla.
    if (o.kind === 'reach' && !chess.board().some((row) => row.some((sq) => sq && sq.color === m.me && sq.type === o.piece))) return state('lost', 'piece')
    // El material se cuenta recién cuando el rival ya respondió (así un cambio de piezas no cuenta como ganancia a mitad de camino).
    if (!mine && o.kind === 'material' && materialBalance(chess.fen(), m.me) - start >= o.gain) return state('won')
    const spent = myMoves >= o.maxMoves
    if (o.kind === 'survive') {
      if (!mine) {
        if (materialBalance(chess.fen(), m.me) - start < -o.maxLoss) return state('lost', 'material')
        if (spent) return state('won')
      }
    } else if (spent && (o.kind !== 'material' || !mine)) return state('lost', 'moves')
  }
  return state('playing')
}

/** Estrellas: 1 por cumplirla, 2 si no usaste pistas, 3 si además la resolviste con holgura (hasta el 70 % de las jugadas). */
export function starsFor(m: MissionRules, state: MissionState, hints: number): 0 | 1 | 2 | 3 {
  if (state.status !== 'won') return 0
  if (hints > 0) return 1
  // Aguantar: tres estrellas si no cediste nada; el resto, por jugadas usadas.
  if (m.objective.kind === 'survive') return state.gain >= 0 ? 3 : 2
  return state.myMoves <= Math.ceil(m.objective.maxMoves * 0.7) ? 3 : 2
}
