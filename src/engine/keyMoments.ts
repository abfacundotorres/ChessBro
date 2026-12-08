import type { ErrorKind, MoveError } from './analysis'

/** Cuántos momentos clave se muestran al final de una partida. */
export const MAX_KEY_MOMENTS = 3

/** Los errores que más probabilidad de ganar costaron, en el orden en que pasaron en la partida. */
export function keyMoments(errors: readonly MoveError[], max = MAX_KEY_MOMENTS): MoveError[] {
  return [...errors]
    .sort((a, b) => b.winLoss - a.winLoss || a.ply - b.ply)
    .slice(0, max)
    .sort((a, b) => a.ply - b.ply)
}

/** El tipo de error más repetido, si se repite (2 o más veces): es el hábito a trabajar. */
export function repeatedKind(errors: readonly MoveError[]): { kind: ErrorKind; count: number } | null {
  const n = new Map<ErrorKind, number>()
  for (const e of errors) n.set(e.kind, (n.get(e.kind) ?? 0) + 1)
  let best: { kind: ErrorKind; count: number } | null = null
  for (const [kind, count] of n) if (count >= 2 && (!best || count > best.count)) best = { kind, count }
  return best
}
