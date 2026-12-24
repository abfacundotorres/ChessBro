import type { Color, GameStatus } from './game'
import { LEAD_CP, LOST_CP } from './lostLeads'

/** Rematar una posición ganada contra la app: estado de la ventaja y resultado. */

export type LeadState = 'winning' | 'shrunk' | 'gone'

/** `cp`: evaluación desde tu lado. */
export function leadState(cp: number): LeadState {
  return cp >= LEAD_CP ? 'winning' : cp > LOST_CP ? 'shrunk' : 'gone'
}

/** ¿Tu jugada soltó la ventaja? (antes la tenías y después ya no). */
export const isSlip = (before: number, after: number) => before > LOST_CP && after <= LOST_CP

export type FinishResult = 'playing' | 'won' | 'draw' | 'lost'

export function finishResult(status: GameStatus, me: Color): FinishResult {
  if (status.kind === 'playing') return 'playing'
  if (status.kind === 'checkmate') return status.winner === me ? 'won' : 'lost'
  return 'draw'
}

/** Marca que se guarda al ganar: 2 si fue sin soltar la ventaja ni pedir pistas, 1 si costó. */
export const finishMark = (slips: number, hints: number): 1 | 2 => (slips === 0 && hints === 0 ? 2 : 1)
