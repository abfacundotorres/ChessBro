import { Chess } from 'chess.js'
import { sanToFigurine } from './game'
import { checkPrize } from './checkMove'
import { captures, explainCapture, explainSave, loose, mates, passTurn, pickCapture } from './scan'

/** «La rutina» (H71): posiciones sin pista, y al fallar, cuál de las tres preguntas lo habría evitado. */
export type RoutineKind = 'ataca' | 'gratis' | 'cae' | 'mate' | 'jaque'
/** 1 = ¿qué me ataca?, 2 = ¿qué gano con un jaque o una captura?, 3 = si muevo esto, ¿qué pasa?; 0 = ninguna. */
export type Question = 0 | 1 | 2 | 3

export const QUESTIONS: Record<Exclude<Question, 0>, string> = {
  1: '¿Qué me ataca?',
  2: '¿Qué gano con un jaque o una captura?',
  3: 'Si muevo esto, ¿qué me comen o me dan mate?',
}

export interface RoutineMiss {
  q: Question
  text: string
  arrow: { from: string; to: string } | null
}

/** Qué se escapó con una jugada que el motor no acepta. Todo sale de mirar el tablero; si no se ve, `q` es 0. */
export function explainMiss(fen: string, san: string, best: string, line?: readonly string[]): RoutineMiss {
  const c = new Chess(fen)
  const m = c.move(san)
  const after = c.fen()
  const none: RoutineMiss = { q: 0, text: 'No perdés nada enseguida, pero el motor ve algo bastante mejor.', arrow: null }
  if (c.isDraw()) return { ...none, text: 'Con esa jugada la partida es tablas, y tenías algo mejor.' }

  const mate = mates(after)[0]
  if (mate) return { q: 3, text: `Con ${sanToFigurine(mate.san)} te dan mate.`, arrow: { from: mate.from, to: mate.to } }

  // La mejor jugada era cobrar algo, y vale más que lo que quedó suelto.
  const b = new Chess(fen).move(best)
  const prize = captures(fen).find((x) => x.uci === b.from + b.to + (b.promotion ?? ''))
  const lost = pickCapture(after, 'jugar')
  const check = line && checkPrize(fen, line)
  if (check && check.gain >= (lost?.gain ?? 0)) return { q: 2, text: `Tenías ${sanToFigurine(best)}. ${check.text}`, arrow: { from: b.from, to: b.to } }
  if (prize && prize.gain >= 2 && m.to !== prize.to && prize.gain >= (lost?.gain ?? 0)) return { q: 2, text: explainCapture(fen, 'cobrar', prize), arrow: { from: prize.from, to: prize.to } }

  const still = loose(fen, 'cuidar').filter((s) => s !== m.from && loose(after, 'cobrar').includes(s))[0]
  const threat = still ? pickCapture(after, 'jugar', still) : null
  if (threat && threat.gain >= (lost?.gain ?? 0)) return { q: 1, text: `Ya estaba en peligro antes de tu jugada. ${explainCapture(after, 'jugar', threat)}`, arrow: { from: threat.from, to: threat.to } }
  if (lost && lost.gain > 0) return { q: 3, text: explainCapture(after, 'jugar', lost), arrow: { from: lost.from, to: lost.to } }
  return none
}

/** Por qué sirve una jugada que el motor acepta (`best`, si es la que prefiere). */
export function explainGood(fen: string, san: string, best: string, line?: readonly string[]): string {
  const c = new Chess(fen)
  const m = c.move(san)
  if (c.isCheckmate()) return '¡Es mate!'
  const check = line && san === best ? checkPrize(fen, line) : null
  if (check) return check.text
  const prize = m.captured ? captures(fen).find((x) => x.uci === m.from + m.to + (m.promotion ?? '')) : undefined
  if (prize && prize.gain > 0) return explainCapture(fen, 'cobrar', prize)
  const after = c.fen()
  const passed = passTurn(fen)
  const threat = passed ? mates(passed)[0] : undefined
  if (threat && mates(after).length === 0) return `Te amenazaban mate con ${sanToFigurine(threat.san)}, y ahora no lo tienen.`
  const attacked = loose(fen, 'cuidar')
  if (attacked.length === 1) return explainSave(fen, attacked[0]!, san, true)
  if (!c.isGameOver() && mates(after).length === 0 && loose(after, 'cobrar').length === 0) return 'Después de esta jugada no te dan mate ni te comen nada ganando material.'
  return san === best ? 'Es la que prefiere el motor, aunque la razón no se ve en una sola jugada.' : 'El motor la da por buena: perdés muy poco o nada frente a la mejor.'
}

/** Cuenta los últimos resultados (ver `RoutineLog.recent`). */
export function routineStats(recent: string): { total: number; ok: number; missed: Record<1 | 2 | 3, number>; weakest: 1 | 2 | 3 | null } {
  const n = (ch: string) => [...recent].filter((x) => x === ch).length
  const missed = { 1: n('1'), 2: n('2'), 3: n('3') }
  const top = ([1, 2, 3] as const).filter((q) => missed[q] === Math.max(missed[1], missed[2], missed[3]))
  // Solo se nombra una si se repite y no hay empate.
  return { total: recent.length, ok: n('o'), missed, weakest: top.length === 1 && missed[top[0]!] >= 3 ? top[0]! : null }
}

/** Una jugada en SAN con sus casillas y la posición que deja. */
export function moveOf(fen: string, san: string): { from: string; to: string; fen: string } {
  const m = new Chess(fen).move(san)
  return { from: m.from, to: m.to, fen: m.after }
}
