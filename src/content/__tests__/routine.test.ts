import { describe, expect, it } from 'vitest'
import { Chess, type Square } from 'chess.js'
import { toCp, winPercent } from '../../engine/analysis'
import { validateFen } from '../../engine/game'
import { explainGood, explainMiss } from '../../engine/routine'
import { captures, loose, mates, passTurn } from '../../engine/scan'
import { nodeEngine } from '../../test/stockfishNode'
import { ROUTINE, routineRound } from '../routine'

describe('la rutina', () => {
  it('posiciones únicas y legales, de los cuatro tipos', () => {
    expect(new Set(ROUTINE.map((s) => s.id)).size).toBe(ROUTINE.length)
    for (const s of ROUTINE) {
      expect(validateFen(s.fen), s.id).toBeNull()
      expect(s.ok, s.id).toContain(s.best)
    }
    for (const k of ['ataca', 'gratis', 'cae', 'mate', 'jaque']) expect(ROUTINE.filter((s) => s.kind === k).length, k).toBeGreaterThan(12)
  })
  it('tandas de 6 con los cuatro tipos, sin repetir hasta ver casi todo', () => {
    const seen: string[] = []
    for (let k = 0; k < 8; k++) {
      const r = routineRound([], seen)
      expect(r).toHaveLength(6)
      expect(new Set(r.map((s) => s.kind)).size).toBe(5)
      expect(r.filter((s) => seen.includes(s.id))).toEqual([])
      seen.push(...r.map((s) => s.id))
    }
  })
  it.each(['ataca', 'gratis', 'cae', 'mate', 'jaque'])('%s: lo que dice al fallar es cierto en cada jugada legal que no vale', (kind) => {
    const count = [0, 0, 0, 0]
    for (const s of ROUTINE.filter((x) => x.kind === kind)) {
      for (const m of new Chess(s.fen).moves({ verbose: true }).filter((x) => !s.ok!.includes(x.san))) {
        const r = explainMiss(s.fen, m.san, s.best, s.line)
        const label = `${s.fen} ${m.san}: ${r.q} ${r.text}`
        count[r.q]!++
        if (r.q === 0) continue
        expect(r.arrow, label).not.toBeNull()
        if (r.q === 2) {
          if (s.line) {
            expect(r.arrow, label).toEqual(new Chess(s.fen).moves({ verbose: true }).filter((x) => x.san === s.best).map((x) => ({ from: x.from, to: x.to }))[0])
            continue
          }
          expect(captures(s.fen).some((c) => c.from === r.arrow!.from && c.to === r.arrow!.to && c.gain >= 2), label).toBe(true)
          continue
        }
        const hit = new Chess(m.after).moves({ verbose: true }).find((x) => x.from === r.arrow!.from && x.to === r.arrow!.to)!
        expect(hit, label).toBeDefined()
        if (r.text.endsWith('te dan mate.')) expect(hit.san, label).toMatch(/#$/)
        else expect(loose(m.after, 'cobrar'), label).toContain(r.arrow!.to)
        if (r.q === 1) {
          expect(loose(s.fen, 'cuidar'), label).toContain(r.arrow!.to)
          expect(new Chess(passTurn(s.fen)!).get(r.arrow!.to as Square), label).toEqual(new Chess(m.after).get(r.arrow!.to as Square))
        }
      }
      for (const san of s.ok!) {
        const text = explainGood(s.fen, san, s.best, s.line)
        const threat = /^Te amenazaban mate/.test(text)
        const after = new Chess(s.fen)
        after.move(san)
        if (threat) expect([mates(passTurn(s.fen)!).length > 0, mates(after.fen()).length], `${s.fen} ${san}`).toEqual([true, 0])
        if (text.startsWith('Después de esta')) expect(mates(after.fen()).length + loose(after.fen(), 'cobrar').length, `${s.fen} ${san}`).toBe(0)
      }
    }
    // La mayoría de los fallos se explica con una de las tres preguntas.
    expect(count[0]! / count.reduce((a, b) => a + b)).toBeLessThan(0.25)
  }, 90_000)
  it('Stockfish: las jugadas aceptadas pierden poco', async () => {
    const sf = await nodeEngine()
    const bad: string[] = []
    // Las de «ataca» ya se comprueban en scans.test.ts.
    for (const s of ROUTINE.filter((x) => x.kind !== 'ataca')) {
      const win = winPercent(toCp((await sf.evaluate(s.fen, 12)).score))
      for (const m of new Chess(s.fen).moves({ verbose: true }).filter((x) => s.ok!.includes(x.san))) {
        const loss = win - winPercent(-toCp((await sf.evaluate(m.after, 11)).score))
        if (loss > 15) bad.push(`${s.fen} ${m.san}: ${loss.toFixed(0)}`)
      }
    }
    expect(bad).toEqual([])
  }, 120_000)
})
