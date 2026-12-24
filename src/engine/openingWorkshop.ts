import type { MoveError } from './analysis'
import type { Color } from './game'
import { OPENING_PLIES } from './openingStats'

/**
 * Taller de aperturas: junta los errores de tus primeras 10 jugadas en todas las partidas analizadas y los agrupa
 * por posición. Una posición que se repite vale más que un error suelto: es lo que te va a volver a pasar.
 */

export interface WorkshopGame {
  id: string
  createdAt: number
  me: Color
  opening: string | null
  errors: readonly MoveError[]
  /** Evaluación (cp, desde quien mueve) antes de cada jugada; hace falta para aceptar alternativas. */
  cpBefore: (ply: number) => number | null
}

export interface WorkshopItem {
  /** Posición sin contadores (tablero, turno, enroques y al paso). */
  key: string
  fen: string
  color: Color
  /** Veces que te equivocaste en esta posición. */
  times: number
  /** Lo que jugaste (SAN), de lo más repetido a lo menos, sin repetir. */
  played: string[]
  /** El error más reciente de la posición: de ahí salen la mejor jugada y la explicación. */
  error: MoveError
  bestCp: number
  gameId: string
  opening: string | null
}

export const positionKey = (fen: string) => fen.split(' ').slice(0, 4).join(' ')

/** Errores y errores graves de las primeras 10 jugadas, agrupados por posición: primero lo repetido, después lo más caro. */
export function workshopItems(games: readonly WorkshopGame[], limit = 20): WorkshopItem[] {
  const map = new Map<string, WorkshopItem & { counts: Map<string, number>; worst: number }>()
  for (const g of [...games].sort((a, b) => b.createdAt - a.createdAt)) {
    for (const e of g.errors) {
      if (e.ply >= OPENING_PLIES || e.severity === 'inaccuracy') continue
      const bestCp = g.cpBefore(e.ply)
      if (bestCp === null) continue
      const key = positionKey(e.fenBefore)
      let it = map.get(key)
      if (!it) {
        it = { key, fen: e.fenBefore, color: g.me, times: 0, played: [], error: e, bestCp, gameId: g.id, opening: g.opening, counts: new Map(), worst: 0 }
        map.set(key, it)
      }
      it.times++
      it.worst = Math.max(it.worst, e.winLoss)
      it.counts.set(e.san, (it.counts.get(e.san) ?? 0) + 1)
    }
  }
  return [...map.values()]
    .sort((a, b) => b.times - a.times || b.worst - a.worst || a.key.localeCompare(b.key))
    .slice(0, limit)
    .map((it) => ({
      key: it.key,
      fen: it.fen,
      color: it.color,
      times: it.times,
      played: [...it.counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([san]) => san),
      error: it.error,
      bestCp: it.bestCp,
      gameId: it.gameId,
      opening: it.opening,
    }))
}
