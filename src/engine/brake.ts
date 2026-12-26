import { Chess } from 'chess.js'
import { hashString } from './daily'
import { sanToFigurine } from './game'
import { giftOf } from './gift'
import { feedbackFor } from './playCoach'
import type { PositionEval } from './analysis'
import { captures, explainCapture, judgeScan, pickCapture } from './scan'

/** Freno de mano (H68): antes de confirmar tu jugada, avisa si deja material en el aire. A veces frena una jugada segura, para que el freno no sea la respuesta. */
export interface BrakeStats {
  /** Frenos en serio: la jugada dejaba material en el aire. */
  real: number
  /** De esos, los que corregiste. */
  fixed: number
  /** Falsas alarmas (jugadas seguras frenadas a propósito). */
  decoys: number
  /** De esas, las que jugaste igual. */
  decoysOk: number
}
export const NO_BRAKES: BrakeStats = { real: 0, fixed: 0, decoys: 0, decoysOk: 0 }

/**
 * Una de cada 8 jugadas que se prestan a la duda. Cerca de la mitad de las jugadas de Facu se prestan (alguna pieza
 * puede ser capturada, pero está cuidada), así que da cerca de una falsa alarma por partida, parecido a
 * los frenos en serio (en 49 partidas suyas: 53 en serio y, con una de cada 12, 35 falsas).
 */
export const DECOY_EVERY = 8

export interface Brake {
  kind: 'real' | 'decoy'
  /** Qué te comen, o por qué era segura. No se muestra hasta que decidís. */
  text: string
}

export interface BrakeInput {
  fenBefore: string
  played: string
  before: PositionEval
  after: PositionEval
  /** Cambia de una partida a otra; dentro de una partida, la misma jugada siempre da lo mismo. */
  seed: string
}

export function brakeFor({ fenBefore, played, before, after, seed }: BrakeInput): Brake | null {
  const c = new Chess(fenBefore)
  const m = c.move({ from: played.slice(0, 2), to: played.slice(2, 4), promotion: played[4] })
  if (c.isGameOver()) return null
  const fen = c.fen()
  const { error } = feedbackFor({ fenBefore, played, before, after })
  if (error) {
    if (error.kind !== 'hanging' || error.severity === 'inaccuracy' || !after.best) return null
    const cap = pickCapture(fen, 'jugar', after.best.slice(2, 4))
    if (cap && cap.gain > 0) return { kind: 'real', text: `${giftOf(fenBefore, m.san, cap.from, cap.to).how} ${explainCapture(fen, 'jugar', cap)}`.trim() }
    const san = new Chess(fen).move({ from: after.best.slice(0, 2), to: after.best.slice(2, 4), promotion: after.best[4] }).san
    return { kind: 'real', text: `Con ${sanToFigurine(san)} el rival empieza una serie de jugadas que te gana material.` }
  }
  if (m.captured || c.inCheck() || hashString(seed + fen) % DECOY_EVERY !== 0) return null
  const caps = captures(fen)
  if (caps.length === 0 || caps.some((x) => x.gain > 0)) return null
  return { kind: 'decoy', text: judgeScan(fen, 'jugar', null).text }
}

export function addBrake(s: BrakeStats, kind: Brake['kind'], playedAnyway: boolean): BrakeStats {
  return kind === 'real'
    ? { ...s, real: s.real + 1, fixed: s.fixed + (playedAnyway ? 0 : 1) }
    : { ...s, decoys: s.decoys + 1, decoysOk: s.decoysOk + (playedAnyway ? 1 : 0) }
}

const times = (n: number) => (n === 1 ? '1 vez' : `${n} veces`)

/** Resumen al terminar la partida. */
export function brakeSummary(s: BrakeStats): string {
  const alarm = s.decoys === 0 ? '' : ` Además hubo ${s.decoys === 1 ? '1 falsa alarma' : `${s.decoys} falsas alarmas`} y ${s.decoys === 1 ? (s.decoysOk ? 'la reconociste' : 'no la reconociste') : `reconociste ${s.decoysOk}`}.`
  if (s.real === 0) return `El freno no hizo falta: ninguna jugada dejó material en el aire.${alarm}`
  const fixed = s.fixed === s.real ? (s.real === 1 ? 'la corregiste' : 'las corregiste todas') : s.fixed === 0 ? (s.real === 1 ? 'la jugaste igual' : 'las jugaste igual') : `corregiste ${s.fixed}`
  return `El freno te paró ${times(s.real)} con material en el aire: ${fixed}. La meta es cero.${alarm}`
}
