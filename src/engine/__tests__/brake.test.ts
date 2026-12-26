import { describe, expect, it } from 'vitest'
import { Chess } from 'chess.js'
import safe from '../../content/safeMoves.json'
import { nodeEngine } from '../../test/stockfishNode'
import { addBrake, brakeFor, brakeSummary, DECOY_EVERY, NO_BRAKES } from '../brake'
import type { PositionEval } from '../analysis'

const ev = (cp: number, pv: string[] = []): PositionEval => ({ score: { cp }, best: pv[0] ?? null, pv })
const after = (sans: string) => {
  const c = new Chess()
  for (const s of sans.split(' ')) c.move(s)
  return c.fen()
}
const ITALIAN = after('e4 e5 Nf3 Nc6 Bc4 Nf6')

describe('freno de mano', () => {
  it('frena en serio la jugada que deja una pieza en el aire y nombra lo que te comen', () => {
    const b = brakeFor({ fenBefore: ITALIAN, played: 'f3g5', before: ev(30, ['d2d3']), after: ev(-20, ['d7d5']), seed: 'x' })
    expect(b?.kind).not.toBe('real')
    const bad = brakeFor({ fenBefore: ITALIAN, played: 'c4a6', before: ev(30, ['d2d3']), after: ev(350, ['b7a6', 'd2d3', 'd7d6']), seed: 'x' })
    expect(bad).toEqual({ kind: 'real', text: 'Es la pieza que moviste: fuiste a una casilla atacada. El peón de b7 ataca tu alfil de a6 y nadie lo cuida.' })
  })
  it('las falsas alarmas son solo jugadas seguras, no dependen de reintentar y salen más o menos una de cada ocho', () => {
    const at = (seed: string, played = 'd2d3') => brakeFor({ fenBefore: ITALIAN, played, before: ev(30, ['d2d3']), after: ev(-28, ['f8c5']), seed })
    let n = 0
    for (let i = 0; i < 320; i++) {
      const b = at(`p${i}`)
      expect(at(`p${i}`)).toEqual(b)
      if (b) {
        n++
        expect(b.kind).toBe('decoy')
        expect(b.text).toMatch(/^Es segura\./)
      }
    }
    expect(n).toBeGreaterThan((320 / DECOY_EVERY) * 0.5)
    expect(n).toBeLessThan((320 / DECOY_EVERY) * 1.5)
  }, 20_000)
  it('no frena el mate ni otros errores que no son material', () => {
    const c = after('e4 e5 Bc4 Nc6 Qh5 Nf6')
    expect(brakeFor({ fenBefore: c, played: 'h5f7', before: { score: { mate: 1 }, best: 'h5f7', pv: ['h5f7'] }, after: { score: { mate: 0 }, best: null, pv: [] }, seed: 'x' })).toBeNull()
  })
  it('cuenta lo corregido y lo resume', () => {
    let s = addBrake(NO_BRAKES, 'real', false)
    expect(brakeSummary(s)).toBe('El freno te paró 1 vez con material en el aire: la corregiste. La meta es cero.')
    s = addBrake(addBrake(s, 'real', true), 'decoy', true)
    expect(s).toEqual({ real: 2, fixed: 1, decoys: 1, decoysOk: 1 })
    expect(brakeSummary(s)).toBe('El freno te paró 2 veces con material en el aire: corregiste 1. La meta es cero. Además hubo 1 falsa alarma y la reconociste.')
    expect(brakeSummary(NO_BRAKES)).toMatch(/no hizo falta/)
  })
  it('con Stockfish: frena las inseguras de «¿La jugás?» y ninguna de las seguras', async () => {
    const sf = await nodeEngine()
    const missed: string[] = []
    const wrong: string[] = []
    for (const s of safe) {
      const c = new Chess(s.fen)
      const m = c.move(s.san)
      const b = brakeFor({ fenBefore: s.fen, played: m.from + m.to, before: await sf.evaluate(s.fen, 12), after: await sf.evaluate(c.fen(), 12), seed: 'x' })
      if (s.target === null && b?.kind === 'real') wrong.push(`${s.fen} ${s.san}`)
      if (s.target !== null && b?.kind !== 'real') missed.push(`${s.fen} ${s.san}`)
    }
    expect(wrong).toEqual([])
    // Alguna puede clasificarse como otro tipo de error (además de la pieza había una táctica mejor).
    expect(missed.length, missed.join(' | ')).toBeLessThanOrEqual(1)
  }, 120_000)
})
