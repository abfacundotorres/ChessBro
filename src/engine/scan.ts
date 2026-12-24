import { Chess, type Move, type Square } from 'chess.js'
import type { Color } from './game'

/**
 * Mini-juegos de vista rápida en la apertura: qué se puede capturar ganando material («cobrar») y qué te están por
 * capturar («cuidar»); en «jugar» la posición es la de después de tu jugada y le toca al rival. Solo mira el cambio en la casilla (quién captura y quién recaptura), no tácticas más largas.
 */
export type ScanMode = 'cobrar' | 'cuidar' | 'jugar'

const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 }

/** Material que deja la captura `m` si después los dos recapturan en esa casilla solo cuando les conviene. */
export function gainOf(fen: string, m: Move): number {
  const c = new Chess(fen)
  c.move(m)
  const back = c.moves({ verbose: true }).filter((r) => r.to === m.to && r.captured)
  // Recapturar siempre con lo más barato es lo mejor para quien recaptura.
  back.sort((a, b) => VALUE[a.piece]! - VALUE[b.piece]!)
  const reply = back[0] ? Math.max(0, gainOf(c.fen(), back[0])) : 0
  return VALUE[m.captured!]! + (m.promotion ? VALUE[m.promotion]! - 1 : 0) - reply
}

export interface Capture {
  uci: string
  from: string
  to: string
  piece: string
  captured: string
  gain: number
  /** Casillas desde las que se puede recapturar. */
  guards: string[]
}

/** Capturas legales de quien mueve, con lo que dejan. */
export function captures(fen: string): Capture[] {
  return new Chess(fen)
    .moves({ verbose: true })
    .filter((m) => m.captured)
    .map((m) => {
      const c = new Chess(fen)
      c.move(m)
      return {
        uci: m.from + m.to + (m.promotion ?? ''),
        from: m.from,
        to: m.to,
        piece: m.piece,
        captured: m.captured!,
        gain: gainOf(fen, m),
        guards: c.moves({ verbose: true }).filter((r) => r.to === m.to && r.captured).map((r) => r.from),
      }
    })
}

/** La misma posición con el turno cambiado (qué haría el rival si le tocara), o null si quien mueve está en jaque. */
export function passTurn(fen: string): string | null {
  const c = new Chess(fen)
  if (c.inCheck()) return null
  const p = fen.split(' ')
  p[1] = p[1] === 'w' ? 'b' : 'w'
  p[3] = '-'
  const next = p.join(' ')
  try {
    return new Chess(next).isGameOver() ? null : next
  } catch {
    return null
  }
}

export const viewFen = (fen: string, mode: ScanMode) => (mode === 'cuidar' ? passTurn(fen) : fen)

/** Casillas donde una captura gana material. */
export function loose(fen: string, mode: ScanMode): string[] {
  const v = viewFen(fen, mode)
  return v ? [...new Set(captures(v).filter((c) => c.gain > 0).map((c) => c.to))] : []
}

const NAME: Record<string, [string, 'el' | 'la']> = { p: ['peón', 'el'], n: ['caballo', 'el'], b: ['alfil', 'el'], r: ['torre', 'la'], q: ['dama', 'la'], k: ['rey', 'el'] }
const the = (t: string) => `${NAME[t]![1]} ${NAME[t]![0]}`
const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1)

export interface ScanAnswer {
  ok: boolean
  text: string
  arrow: { from: string; to: string } | null
}

/** Una captura que conviene (la que más gana) o, si no hay, la que más tienta (la presa más valiosa). */
export function pickCapture(fen: string, mode: ScanMode, square?: string): Capture | null {
  const v = viewFen(fen, mode)
  const list = v ? captures(v).filter((c) => !square || c.to === square) : []
  list.sort((a, b) => b.gain - a.gain || VALUE[b.captured]! - VALUE[a.captured]! || VALUE[a.piece]! - VALUE[b.piece]!)
  return list[0] ?? null
}

/** Explica una captura con lo que se ve en el tablero. */
export function explainCapture(fen: string, mode: ScanMode, c: Capture): string {
  const cobrar = mode === 'cobrar'
  const prey = cobrar ? `${the(c.captured)} de ${c.to}` : `tu ${NAME[c.captured]![0]} de ${c.to}`
  const hunter = cobrar ? `tu ${NAME[c.piece]![0]} de ${c.from}` : `${the(c.piece)} de ${c.from}`
  if (c.guards.length === 0) return cobrar ? `${cap(hunter)} captura ${prey} y nadie puede recapturar.` : `${cap(hunter)} ataca ${prey} y nadie lo cuida.`.replace('lo cuida', NAME[c.captured]![1] === 'la' ? 'la cuida' : 'lo cuida')
  const v = new Chess(viewFen(fen, mode)!)
  const g = c.guards.map((s) => ({ s, t: v.get(s as Square)!.type })).sort((a, b) => VALUE[a.t]! - VALUE[b.t]!)[0]!
  const guard = cobrar ? `${the(g.t)} de ${g.s}` : `tu ${NAME[g.t]![0]} de ${g.s}`
  if (c.gain > 0) return cobrar ? `${cap(hunter)} captura ${prey}: aunque recapture ${guard}, ganás material.` : `${cap(hunter)} ataca ${prey}: aunque recapture ${guard}, perdés material.`
  const why = c.gain < 0 ? (cobrar ? 'perderías material' : 'el rival perdería material') : 'es un cambio parejo'
  return `${cap(prey)} tiene defensa: ${guard} recaptura y ${why}.`
}

const LEAD: Record<ScanMode, string> = { cobrar: 'No hay nada gratis. ', cuidar: 'Está todo cuidado. ', jugar: 'Es segura. ' }

/** Corrige una respuesta: una casilla tocada, o null = «nada». */
export function judgeScan(fen: string, mode: ScanMode, tapped: string | null): ScanAnswer {
  const free = loose(fen, mode)
  const ok = tapped === null ? free.length === 0 : free.includes(tapped)
  const c = pickCapture(fen, mode, free.length === 0 && tapped ? tapped : undefined) ?? pickCapture(fen, mode)
  const lead = free.length > 0 ? '' : LEAD[mode]
  return { ok, text: lead + (c ? explainCapture(fen, mode, c) : ''), arrow: c ? { from: c.from, to: c.to } : null }
}

export const sideOf = (fen: string): Color => (fen.split(' ')[1] === 'b' ? 'b' : 'w')

/** Cada posición de una serie de jugadas (SAN) desde el comienzo, con la jugada que llevó hasta ahí. */
export function replaySan(moves: readonly string[]): { fen: string; from: string; to: string }[] {
  const c = new Chess()
  return moves.map((s) => {
    const m = c.move(s)
    return { fen: c.fen(), from: m.from, to: m.to }
  })
}
