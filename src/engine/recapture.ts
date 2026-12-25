import { Chess, type Move, type Square } from 'chess.js'
import { checkPrize } from './checkMove'
import { sanToFigurine } from './game'
import { explainMiss } from './routine'
import { captures, explainCapture, mates, pickCapture } from './scan'

/** «Te comieron, ¿y ahora?» (H73): recapturar, con qué pieza, o hacer algo mejor. */
export interface Recapture {
  fen: string
  /** Casilla donde el rival acaba de capturar. */
  square: string
  best: string
  /** Tu mejor jugada, la respuesta y lo que sigue. */
  line: readonly string[]
}

const WITH: Record<string, string> = { p: 'el peón', n: 'el caballo', b: 'el alfil', r: 'la torre', q: 'la dama', k: 'el rey' }

/** Tus recapturas legales en `square`. */
export const recaptures = (fen: string, square: string): Move[] => new Chess(fen).moves({ verbose: true }).filter((m) => m.captured && m.to === square)

interface Trouble {
  gain: number
  from: string
  /** Casilla que se pierde (en un mate, adonde llega la pieza que lo da). */
  to: string
  text: string
}

/** Lo que el rival gana enseguida después de `san`, si se ve en una jugada. */
export function trouble(fen: string, san: string): Trouble | null {
  const m = new Chess(fen).move(san)
  const mate = mates(m.after)[0]
  if (mate) return { gain: 100, from: mate.from, to: mate.to, text: `Con ${sanToFigurine(mate.san)} te dan mate.` }
  const lost = pickCapture(m.after, 'jugar')
  return lost && lost.gain > 0 ? { gain: lost.gain, from: lost.from, to: lost.to, text: explainCapture(m.after, 'jugar', lost) } : null
}

/** Lo que gana la mejor jugada, si se ve en el tablero. */
export function prize({ fen, best, line }: Recapture): { gain: number; text: string } | null {
  const check = checkPrize(fen, line)
  if (check) return check
  const m = new Chess(fen).move(best)
  const cap = captures(fen).find((x) => x.uci === m.from + m.to + (m.promotion ?? ''))
  return cap && cap.gain >= 2 ? { gain: cap.gain, text: explainCapture(fen, 'cobrar', cap) } : null
}

/** Por qué no sirve una jugada que el motor no acepta, o null si no se ve en el tablero. */
export function missReason(r: Recapture, san: string): string | null {
  const back = recaptures(r.fen, r.square)
  const mine = back.find((m) => m.san === san)
  const bestIsBack = back.some((m) => m.san === r.best)
  const won = prize(r)
  if (mine) {
    const t = trouble(r.fen, san)
    if (t && (t.to === r.square || t.gain === 100)) return `Recapturar con ${WITH[mine.piece]} no alcanza. ${t.text}`
    if (won && !bestIsBack) return `Había algo mejor que recapturar: ${sanToFigurine(r.best)}. ${won.text}`
    return t && t.gain >= 2 ? `Si recapturás con ${WITH[mine.piece]}, soltás otra cosa. ${t.text}` : null
  }
  if (bestIsBack && won) return `Había que recapturar. ${won.text}`
  const miss = explainMiss(r.fen, san, r.best, r.line)
  return miss.q ? miss.text : null
}

/** Por qué sirve una jugada que el motor acepta. */
export function goodReason(r: Recapture, san: string): string {
  const back = recaptures(r.fen, r.square)
  const mine = back.find((m) => m.san === san)
  if (new Chess(r.fen).move(san).san.endsWith('#')) return '¡Es mate!'
  // Con la pieza equivocada también se podía: vale la pena decirlo.
  const wrong = back.map((m) => ({ m, t: trouble(r.fen, m.san) })).find(({ m, t }) => m.san !== san && m.san !== r.best && t && t.gain >= 2 && t.to === r.square)
  const other = wrong ? ` Con ${WITH[wrong.m.piece]} no alcanzaba.` : ''
  if (mine) {
    const cap = captures(r.fen).find((x) => x.uci === mine.from + mine.to + (mine.promotion ?? ''))!
    return (cap.gain > 0 ? explainCapture(r.fen, 'cobrar', cap) : 'Recuperás lo que te comieron.') + (back.some((m) => m.san === r.best) ? other : '')
  }
  const won = san === r.best ? prize(r) : null
  if (won) return `Esto valía más que recapturar. ${won.text}`
  return wrong ? `Bien: recapturar con ${WITH[wrong.m.piece]} no alcanzaba. ${wrong.t!.text}` : 'El motor la da por buena: acá no hacía falta recapturar.'
}

/** ¿Se puede explicar todo lo que importa? Las posiciones que solo entiende el motor no se usan. */
export function explainable(r: Recapture, ok: readonly string[]): boolean {
  const back = recaptures(r.fen, r.square)
  const good = back.filter((m) => ok.includes(m.san))
  if (good.length > 0) {
    const cap = captures(r.fen).find((x) => x.to === (r.square as Square) && x.from === good[0]!.from)
    if (!cap || cap.gain < 2 || !good.some((m) => m.san === r.best)) return false
  }
  return back.every((m) => {
    if (ok.includes(m.san)) return true
    const t = trouble(r.fen, m.san)
    return missReason(r, m.san) !== null && ((t?.gain ?? 0) >= 2 || (good.length === 0 && prize(r) !== null))
  })
}
