/** Duelo contra un villano: cada posición resuelta le saca una vida; cada fallo te cuesta un corazón y la posición vuelve al final. */
export const HEARTS = 3

export interface Duel {
  /** Posiciones que faltan; la primera es la actual. */
  queue: string[]
  total: number
  hearts: number
}

export const startDuel = (ids: readonly string[]): Duel => ({ queue: [...ids], total: ids.length, hearts: HEARTS })

export function answerDuel(d: Duel, ok: boolean): Duel {
  const [first, ...rest] = d.queue
  if (first === undefined || d.hearts === 0) return d
  return ok ? { ...d, queue: rest } : { ...d, queue: [...rest, first], hearts: d.hearts - 1 }
}

export const duelState = (d: Duel): 'playing' | 'won' | 'lost' => (d.queue.length === 0 ? 'won' : d.hearts === 0 ? 'lost' : 'playing')

/** Tres estrellas sin perder corazones, una menos por cada uno. */
export const duelStars = (d: Duel): number => (duelState(d) === 'won' ? d.hearts : 0)

/** Estrellas de una tanda de vista rápida. */
export function scanStars(right: number, total: number): number {
  const p = right / total
  return p >= 1 ? 3 : p >= 0.8 ? 2 : p >= 0.6 ? 1 : 0
}
