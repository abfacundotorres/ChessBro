import type { MoveError } from './analysis'
import type { Color } from './game'

/** Cerrar partidas ganadas: encuentra tus jugadas que soltaron una ventaja clara. */

/** Ventaja mínima (cp) antes de tu jugada para decir que ibas ganando. */
export const LEAD_CP = 300
/** Si después quedás en esto o menos (cp), la ventaja se fue. */
export const LOST_CP = 120

export interface LeadGame {
  id: string
  createdAt: number
  me: Color
  errors: readonly MoveError[]
  /** Evaluación (cp, desde quien mueve) antes de cada jugada; null si no está. */
  cpBefore: (ply: number) => number | null
}

export interface LostLead {
  gameId: string
  color: Color
  error: MoveError
  /** Evaluación desde tu lado, antes y después de la jugada. */
  before: number
  after: number
}

/** De la partida más reciente a la más vieja; como mucho una por partida (la última vez que tuviste la ventaja). */
export function lostLeads(games: readonly LeadGame[], limit = 20): LostLead[] {
  const out: LostLead[] = []
  for (const g of [...games].sort((a, b) => b.createdAt - a.createdAt)) {
    if (out.length >= limit) break
    let last: LostLead | null = null
    for (const e of g.errors) {
      const before = g.cpBefore(e.ply)
      const next = g.cpBefore(e.ply + 1)
      if (before === null || next === null || before < LEAD_CP || -next > LOST_CP) continue
      if (!last || e.ply > last.error.ply) last = { gameId: g.id, color: g.me, error: e, before, after: -next }
    }
    if (last) out.push(last)
  }
  return out
}
