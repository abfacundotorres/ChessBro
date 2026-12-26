import { Chess, type Square } from 'chess.js'
import { captures, explainCapture, passTurn, pickCapture } from './scan'

/**
 * Cómo se regala material con una jugada (H75): la pieza que moviste queda donde la comen, o algo que quedó atrás se
 * pierde porque lo cuidabas, porque abriste una línea o porque ya estaba en peligro.
 */
export type GiftKind = 'llegada' | 'cuidaba' | 'linea' | 'antes' | 'otra'

const NAME: Record<string, [string, 'el' | 'la']> = { p: ['peón', 'el'], n: ['caballo', 'el'], b: ['alfil', 'el'], r: ['torre', 'la'], q: ['dama', 'la'], k: ['rey', 'el'] }

export interface Gift {
  kind: GiftKind
  /** Cómo se regaló; vacío si no hay nada seguro para decir. */
  how: string
}

/** Clasifica la pérdida de `to` después de `san`; `from` es la pieza del rival que la captura. */
export function giftOf(fen: string, san: string, from: string, to: string): Gift {
  const before = new Chess(fen)
  const me = before.turn()
  const after = new Chess(fen)
  const m = after.move(san)
  const mover = NAME[m.piece]![0]
  if (m.to === to) return { kind: 'llegada', how: `Es la pieza que moviste: ${m.captured ? 'capturaste en' : 'fuiste a'} una casilla atacada.` }
  const prey = NAME[after.get(to as Square)?.type ?? 'p']!
  const it = prey[1] === 'la' ? 'la' : 'lo'
  const hitBefore = before.attackers(to as Square, me === 'w' ? 'b' : 'w').includes(from as Square)
  if (!hitBefore) return { kind: 'linea', how: `Al mover tu ${mover} de ${m.from} abriste el camino hacia tu ${prey[0]}.` }
  const turned = before.inCheck() ? null : passTurn(fen)
  if (turned && captures(turned).some((x) => x.to === to && x.gain > 0)) return { kind: 'antes', how: `Tu ${prey[0]} ya estaba en peligro y la jugada no ${it} salvó.` }
  if (before.attackers(to as Square, me).includes(m.from) && !after.attackers(to as Square, me).includes(m.to)) return { kind: 'cuidaba', how: `Tu ${mover} de ${m.from} cuidaba ${prey[1]} ${prey[0]} de ${to}, y se fue.` }
  const blocked = before.attackers(to as Square, me).find((s) => s !== m.from && after.get(s)?.color === me && !after.attackers(to as Square, me).includes(s))
  if (blocked) return { kind: 'cuidaba', how: `En ${m.to}, tu ${mover} tapa a tu ${NAME[before.get(blocked)!.type]![0]} de ${blocked}, que cuidaba ${prey[1]} ${prey[0]} de ${to}.` }
  return { kind: 'otra', how: '' }
}

/** Qué mirar la próxima vez, según cómo se escaparon más en una ronda; null si no hay un patrón (2 o más del mismo tipo). */
export function giftAdvice(missed: readonly GiftKind[]): string | null {
  const land = missed.filter((k) => k === 'llegada').length
  const behind = missed.filter((k) => k === 'cuidaba' || k === 'linea').length
  const before = missed.filter((k) => k === 'antes').length
  const top = Math.max(land, behind, before)
  if (top < 2 || [land, behind, before].filter((n) => n === top).length > 1) return null
  if (top === land) return `Se te escaparon ${land} en la casilla de llegada. Antes de mover: ¿qué me puede comer ahí?`
  if (top === behind) return `Se te escaparon ${behind} en lo que quedó atrás. Antes de mover: ¿qué cuidaba esta pieza y qué línea abre?`
  return `Se te escaparon ${before} en las que ya te atacaban algo. Antes de mover: ¿qué ataca la última jugada del rival?`
}

/** Lo que se pierde después de `san` y cómo se regaló, o null si no se pierde nada. */
export function explainGift(fen: string, san: string): { kind: GiftKind; text: string } | null {
  const after = new Chess(fen).move(san).after
  const lost = pickCapture(after, 'jugar')
  if (!lost || lost.gain <= 0) return null
  const g = giftOf(fen, san, lost.from, lost.to)
  return { kind: g.kind, text: `${g.how} ${explainCapture(after, 'jugar', lost)}`.trim() }
}
