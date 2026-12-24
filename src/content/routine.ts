import type { Color } from '../engine/game'
import type { RoutineKind } from '../engine/routine'
import guard from './guardSpots.json'
import check from './checkSpots.json'
import raw from './routineSpots.json'

/**
 * Posiciones de «La rutina» (H71): partidas propias, desde la jugada 11, donde había algo para ver. Salen de las de vista
 * rápida; `src/test/routine.test.ts` les agrega la mejor jugada y todas las que pierden menos de 10 puntos.
 */
export interface RoutineSpot {
  id: string
  fen: string
  color: Color
  kind: RoutineKind
  best: string
  /** Jugadas que valen; sin lista (partidas importadas), decide el motor con `cp`. */
  ok?: string[]
  cp?: number
  /** En «jaque»: tu jaque y lo que sigue. */
  line?: string[]
  prev?: { from: string; to: string }
  game?: { id: string; ply: number; rival: string }
}

export const routineId = (fen: string) => `rutina:${fen}`
export const colorOf = (fen: string): Color => (fen.split(' ')[1] === 'b' ? 'b' : 'w')
const make = (kind: RoutineKind, r: { fen: string; best: string; ok: string[] }): RoutineSpot => ({ id: routineId(r.fen), fen: r.fen, color: colorOf(r.fen), kind, best: r.best, ok: r.ok })

export const ROUTINE: RoutineSpot[] = [
  ...(guard as { fen: string; best?: string; ok?: string[] }[]).flatMap((g) => (g.best && g.ok ? [make('ataca', { fen: g.fen, best: g.best, ok: g.ok })] : [])),
  ...check.flatMap((r) => (r.line[0] ? [{ ...make('jaque', { fen: r.fen, best: r.line[0], ok: r.ok }), line: r.line }] : [])),
  ...(raw as { fen: string; kind: RoutineKind; best: string; ok: string[] }[]).map((r) => make(r.kind, r)),
]

export const ROUTINE_LENGTH = 6

/** Tanda sin pista: al menos una de cada tipo, primero las que no viste (las de tus partidas, antes) y en orden al azar. */
export function routineRound(own: readonly RoutineSpot[] = [], seen: readonly string[] = [], n = ROUTINE_LENGTH, rng: () => number = Math.random): RoutineSpot[] {
  const at = new Map(seen.map((id, i) => [id, i + 2]))
  const mix = <T,>(l: T[]) => l.map((x) => ({ x, r: rng() })).sort((a, b) => a.r - b.r).map((o) => o.x)
  const ids = new Set(own.map((s) => s.id))
  const all = mix([...own.map((s) => ({ s, rank: at.get(s.id) ?? 0 })), ...ROUTINE.filter((s) => !ids.has(s.id)).map((s) => ({ s, rank: at.get(s.id) ?? 1 }))])
    .sort((a, b) => a.rank - b.rank)
    .map((x) => x.s)
  const first = (['ataca', 'gratis', 'cae', 'mate', 'jaque'] as const).flatMap((k) => all.find((s) => s.kind === k) ?? [])
  return mix([...first, ...mix(all.filter((s) => !first.includes(s)).slice(0, 12)).slice(0, n - first.length)])
}
