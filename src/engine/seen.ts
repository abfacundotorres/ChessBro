import { Chess } from 'chess.js'
import type { MoveError } from './analysis'
import { sanToFigurine } from './game'
import { explainMiss } from './routine'
import { themesOf } from './themes'

/** Lo que dijo el motor alrededor de un error (UCI). */
export interface ErrorLines {
  /** Línea desde antes de tu jugada. */
  bestPv: readonly string[]
  /** Respuesta del rival a tu jugada. */
  reply: string | null
}

export function sansOf(fen: string, pv: readonly string[]): string[] {
  const out: string[] = []
  try {
    const c = new Chess(fen)
    for (const u of pv) out.push(c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san)
  } catch {
    /* línea cortada o posición que no se pudo leer: queda lo que se llegó a jugar */
  }
  return out
}

/**
 * Por qué fue un error, cuando se ve mirando el tablero (te comen algo, te dan mate, había algo gratis…). Null si no se ve:
 * ahí es mejor no inventar un motivo. Con las líneas del motor reconoce más casos.
 */
export function seenReason(e: MoveError, lines?: ErrorLines): string | null {
  try {
    const { bestPv, reply } = lines ?? { bestPv: [e.bestUci], reply: null }
    const known = themesOf({ error: e, bestPv, reply }).some((t) => t !== 'apertura')
    if (!known && (e.kind !== 'hanging' || e.severity === 'inaccuracy')) return null
    const line = sansOf(e.fenBefore, bestPv.slice(0, 5))
    const mate = line.findIndex((s) => s.endsWith('#'))
    const miss = explainMiss(e.fenBefore, e.san, e.bestSan, line.slice(0, mate === -1 ? 3 : mate + 1))
    return miss.q === 0 ? null : miss.text
  } catch {
    return null // errores guardados sin posición
  }
}

/** La línea buena, en notación con figuras. Vacía si solo se conoce una jugada. */
export function goodLine(e: MoveError, lines?: ErrorLines): string {
  const l = sansOf(e.fenBefore, (lines?.bestPv ?? []).slice(0, 5))
  return l.length > 1 ? l.map(sanToFigurine).join(' ') : ''
}
