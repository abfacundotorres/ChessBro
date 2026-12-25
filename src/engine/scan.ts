import { Chess, type Move, type Square } from 'chess.js'
import { sanToFigurine, type Color } from './game'

/**
 * Mini-juegos de vista rápida en la apertura: qué se puede capturar ganando material («cobrar») y qué te están por
 * capturar («cuidar»); en «jugar» y «mate» la posición es la de después de tu jugada y le toca al rival. «jaque» se corrige en `checkMove.ts` y «recaptura», en `recapture.ts`. Solo mira el cambio en la casilla (quién captura y quién recaptura), no tácticas más largas.
 */
/** Modos en los que se toca una casilla; en los otros dos se juega en el tablero. */
export type TapMode = 'cobrar' | 'cuidar' | 'jugar' | 'mate'
export type ScanMode = TapMode | 'jaque' | 'recaptura'

const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 }

/** Capturas legales en una casilla: solo mueve las piezas que la atacan, que es mucho más rápido que generar todo. */
const capturesOn = (c: Chess, to: Square): Move[] =>
  c.attackers(to, c.turn()).flatMap((square) => c.moves({ square, verbose: true }).filter((r) => r.to === to && r.captured))

/** Material que deja la captura `m` si después los dos recapturan en esa casilla solo cuando les conviene. */
export function gainOf(fen: string, m: Move): number {
  const c = new Chess(fen)
  c.move(m)
  const back = capturesOn(c, m.to)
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

const CACHE_MAX = 32
const cache = new Map<string, readonly Capture[]>()

/** Capturas legales de quien mueve, con lo que dejan. Recuerda las últimas posiciones: cada pregunta la consulta varias veces. */
export function captures(fen: string): readonly Capture[] {
  const hit = cache.get(fen)
  if (hit) return hit
  const list = findCaptures(fen)
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value!)
  cache.set(fen, list)
  return list
}

function findCaptures(fen: string): Capture[] {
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
        guards: capturesOn(c, m.to).map((r) => r.from),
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

/** Jugadas que dan mate en una para quien mueve. */
export const mates = (fen: string): Move[] => new Chess(fen).moves({ verbose: true }).filter((m) => m.san.endsWith('#'))
/** Jaques que no son mate. */
export const checks = (fen: string): Move[] => new Chess(fen).moves({ verbose: true }).filter((m) => m.san.endsWith('+'))

/** Casillas donde una captura gana material (en «mate», las casillas desde donde te dan mate). */
export function loose(fen: string, mode: ScanMode): string[] {
  if (mode === 'mate') return [...new Set(mates(fen).map((m) => m.to))]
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

/** Explica el mate o, si no hay, el jaque que menos respuestas deja (el que más se parece). */
function judgeMate(fen: string, tapped: string | null): ScanAnswer {
  const all = mates(fen)
  const m = all.find((x) => x.to === tapped) ?? all[0]
  if (m) {
    const king = new Chess(fen).findPiece({ type: 'k', color: m.color === 'w' ? 'b' : 'w' })[0]
    return { ok: tapped !== null && m.to === tapped, text: `Con ${sanToFigurine(m.san)} te dan mate: tu rey de ${king} no tiene salida.`, arrow: { from: m.from, to: m.to } }
  }
  const near = checks(fen).map((x) => ({ x, n: new Chess(x.after).moves().length })).sort((a, b) => a.n - b.n)[0]
  if (!near) return { ok: tapped === null, text: 'No hay mate: el rival no tiene ni un jaque.', arrow: null }
  return { ok: tapped === null, text: `No hay mate en una: a ${sanToFigurine(near.x.san)} podés responder con ${near.n === 1 ? 'una sola jugada legal' : `${near.n} jugadas legales`}.`, arrow: { from: near.x.from, to: near.x.to } }
}

const LEAD: Record<Exclude<TapMode, 'mate'>, string> = { cobrar: 'No hay nada gratis. ', cuidar: 'Está todo cuidado. ', jugar: 'Es segura. ' }

/** Corrige una respuesta: una casilla tocada, o null = «nada». */
export function judgeScan(fen: string, mode: TapMode, tapped: string | null): ScanAnswer {
  if (mode === 'mate') return judgeMate(fen, tapped)
  const free = loose(fen, mode)
  const ok = tapped === null ? free.length === 0 : free.includes(tapped)
  const c = pickCapture(fen, mode, free.length === 0 && tapped ? tapped : undefined) ?? pickCapture(fen, mode)
  const lead = free.length > 0 ? '' : LEAD[mode]
  return { ok, text: lead + (c ? explainCapture(fen, mode, c) : ''), arrow: c ? { from: c.from, to: c.to } : null }
}

/** Qué logró una jugada que salva la pieza de `target` (H70), o qué te comen si no la salvó. `good` lo decide el motor. */
export function explainSave(fen: string, target: string, san: string, good: boolean): string {
  const threat = pickCapture(fen, 'cuidar', target)
  const c = new Chess(fen)
  const piece = NAME[c.get(target as Square)!.type]!
  const m = c.move(san)
  if (c.isCheckmate()) return '¡Es mate! Eso resuelve todo.'
  const after = c.fen()
  const free = c.isGameOver() ? [] : loose(after, 'cobrar')
  if (!good) {
    const cap = free.length > 0 ? pickCapture(after, 'jugar') : null
    return cap ? explainCapture(after, 'jugar', cap) : 'No te comen nada enseguida, pero el motor ve que perdés por otro lado.'
  }
  const it = piece[1] === 'la' ? 'la' : 'lo'
  const spot = m.from === target ? m.to : target
  if (free.includes(spot)) return `Tu ${piece[0]} sigue en peligro, pero la jugada consigue algo que vale más.`
  if (m.from === target) return `Sacaste ${piece[1]} ${piece[0]}: en ${m.to} no te ${it} comen ganando material.`
  if (threat && m.to === threat.from) return `Te comiste la pieza que ${it} atacaba.`
  if (captures(after).some((x) => x.to === target)) return `Ahora tu ${piece[0]} de ${target} está bien ${it === 'la' ? 'cuidada' : 'cuidado'}.`
  return `A tu ${piece[0]} de ${target} ya no ${it} pueden capturar en la próxima jugada.`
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
