import { Chess, type Move } from 'chess.js'
import { sanToFigurine } from './game'
import { captures, explainCapture, pickCapture } from './scan'

/** «¿Tenés un jaque bueno?» (H72): qué gana un jaque, según la línea que calculó el motor. */
const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
const NAME: Record<string, string> = { p: 'el peón', n: 'el caballo', b: 'el alfil', r: 'la torre', q: 'la dama' }
/** Un mate vale más que cualquier captura. */
const MATE = 100

export interface CheckPrize {
  kind: 'mate' | 'captura' | 'doblete' | 'despues'
  /** Material neto (100 = mate). */
  gain: number
  text: string
}

function replay(fen: string, line: readonly string[]): Move[] {
  const c = new Chess(fen)
  return line.map((san) => c.move(san))
}

/** Jaques legales (los que dan mate también). */
export const checksOf = (fen: string): Move[] => new Chess(fen).moves({ verbose: true }).filter((m) => /[+#]$/.test(m.san))

/**
 * Qué se gana con `line` (tu jaque, la respuesta y tu jugada siguiente; hasta el mate, si lo hay). Devuelve null si no
 * se ve en esas jugadas: esas posiciones no se usan.
 */
export function checkPrize(fen: string, line: readonly string[]): CheckPrize | null {
  const ms = replay(fen, line)
  const [m, reply, next] = ms
  if (!m || !/[+#]$/.test(m.san)) return null
  const last = ms.at(-1)!
  if (last.san.endsWith('#') && ms.length % 2 === 1) {
    if (ms.length > 5) return null // más largo que mate en 3 no enseña a mirar jaques
    const n = (ms.length + 1) / 2
    return { kind: 'mate', gain: MATE, text: n === 1 ? '¡Es mate!' : `Es mate en ${n}: si responde ${sanToFigurine(reply!.san)}, sigue ${sanToFigurine(next!.san)}.` }
  }
  if (m.captured) {
    const cap = captures(fen).find((x) => x.uci === m.from + m.to + (m.promotion ?? ''))!
    if (cap.gain >= 2) return { kind: 'captura', gain: cap.gain, text: `Es jaque y además cobra. ${explainCapture(fen, 'cobrar', cap)}` }
  }
  if (!reply || !next?.captured) return null
  const after = ms[1]!.after
  const cap = captures(after).find((x) => x.uci === next.from + next.to + (next.promotion ?? ''))!
  const gain = cap.gain + VALUE[m.captured ?? 'k']! - VALUE[reply.captured ?? 'k']!
  if (gain < 2) return null
  const prey = `${NAME[next.captured]} de ${next.to}`
  // Doblete: la pieza que dio jaque ya apuntaba a lo que se lleva después.
  const same = next.from === m.to && new Chess(m.after).attackers(next.to, m.color).includes(m.to) && new Chess(m.after).get(next.to)?.type === next.captured
  const text = same
    ? `Tu ${NAME[m.piece]!.split(' ')[1]} da jaque y también apunta ${`a ${prey}`.replace(/^a el /, 'al ')}: si responde ${sanToFigurine(reply.san)}, sigue ${sanToFigurine(next.san)}.`
    : `El rival tiene que atender el jaque: si responde ${sanToFigurine(reply.san)}, sigue ${sanToFigurine(next.san)} y te llevás ${prey}.`
  return { kind: same ? 'doblete' : 'despues', gain, text }
}

/** Por qué no sirve un jaque que el motor no acepta. */
export function explainBadCheck(fen: string, san: string): string {
  const c = new Chess(fen)
  const m = c.move(san)
  const it = sanToFigurine(m.san)
  const lost = pickCapture(c.fen(), 'jugar', m.to)
  if (lost && lost.gain > 0) return `${it} da jaque, pero ${explainCapture(c.fen(), 'jugar', lost).replace(/^./, (x) => x.toLowerCase())}`
  const n = c.moves().length
  return `${it} da jaque ${m.captured ? `y captura ${NAME[m.captured]}, pero no alcanza` : 'y nada más'}: el rival tiene ${n === 1 ? 'una respuesta' : `${n} respuestas`} y el motor prefiere otra jugada por bastante.`
}
