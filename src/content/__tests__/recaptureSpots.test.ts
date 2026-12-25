// «Te comieron, ¿y ahora?» (H73): los textos se comprueban con chess.js y las jugadas, con Stockfish.
import { describe, expect, it } from 'vitest'
import { Chess, type Square } from 'chess.js'
import { toCp, winPercent } from '../../engine/analysis'
import { validateFen } from '../../engine/game'
import { explainable, goodReason, missReason, recaptures, trouble } from '../../engine/recapture'
import { captures, loose } from '../../engine/scan'
import { nodeEngine } from '../../test/stockfishNode'
import { RECAP_SPOTS } from '../scans'

const back = (s: { fen: string; square: string }) => recaptures(s.fen, s.square)

describe('te comieron, ¿y ahora?', () => {
  it('posiciones únicas y legales: en unas hay que recapturar y en otras no', () => {
    expect(new Set(RECAP_SPOTS.map((s) => s.fen)).size).toBe(RECAP_SPOTS.length)
    const yes = RECAP_SPOTS.filter((s) => back(s).some((m) => m.san === s.best))
    expect(yes.length).toBeGreaterThanOrEqual(20)
    expect(RECAP_SPOTS.length - yes.length).toBeGreaterThanOrEqual(20)
    for (const s of RECAP_SPOTS) {
      expect(validateFen(s.fen), s.fen).toBeNull()
      expect(s.ok, s.fen).toContain(s.best)
      const c = new Chess(s.fen)
      expect(c.get(s.from as Square), s.fen).toBeUndefined()
      expect(c.get(s.square as Square)?.color, s.fen).not.toBe(c.turn())
      expect(back(s).length, s.fen).toBeGreaterThan(0)
      expect(explainable(s, s.ok!), s.fen).toBe(true)
    }
  })
  it('lo que se dice de cada jugada es cierto', () => {
    for (const s of RECAP_SPOTS) {
      const mine = back(s)
      for (const m of new Chess(s.fen).moves({ verbose: true })) {
        const ok = s.ok!.includes(m.san)
        const text = ok ? goodReason(s, m.san) : missReason(s, m.san)
        const label = `${s.fen} ${m.san}: ${text}`
        const isBack = mine.some((x) => x.san === m.san)
        if (isBack) expect(text, label).not.toBeNull()
        if (text === null) continue
        expect(text, label).not.toMatch(/undefined| a el | de el /)
        const lost = trouble(s.fen, m.san)
        if (/^Recapturar con|soltás otra cosa/.test(text)) {
          expect(isBack && !ok && lost !== null, label).toBe(true)
          if (lost!.gain < 100) expect(loose(m.after, 'cobrar'), label).toContain(lost!.to)
          expect(new Chess(m.after).moves({ verbose: true }).some((r) => r.from === lost!.from && r.to === lost!.to), label).toBe(true)
        }
        if (text.startsWith('Había que recapturar')) expect(mine.some((x) => x.san === s.best), label).toBe(true)
        if (/^Esto valía más|^Había algo mejor que/.test(text)) expect(mine.some((x) => x.san === s.best), label).toBe(false)
        if (/Con (el|la) \S+ no alcanzaba\.$|^Bien: recapturar con/.test(text)) expect(mine.some((x) => !s.ok!.includes(x.san) && trouble(s.fen, x.san)?.to === s.square), label).toBe(true)
        if (ok && isBack && /ganás material|nadie puede/.test(text)) expect(captures(s.fen).some((c) => c.from === m.from && c.to === s.square && c.gain > 0), label).toBe(true)
      }
    }
  }, 90_000)
  it('Stockfish: las que valen pierden poco y las otras recapturas, bastante', async () => {
    const sf = await nodeEngine()
    const bad: string[] = []
    for (const s of RECAP_SPOTS) {
      const win = winPercent(toCp((await sf.evaluate(s.fen, 13)).score))
      for (const m of new Chess(s.fen).moves({ verbose: true }).filter((x) => s.ok!.includes(x.san) || (x.captured && x.to === s.square))) {
        const loss = m.san.endsWith('#') ? 0 : win - winPercent(-toCp((await sf.evaluate(m.after, 12)).score))
        if (s.ok!.includes(m.san) ? loss > 14 : loss < 8) bad.push(`${s.fen} ${m.san}: ${loss.toFixed(0)}`)
      }
    }
    expect(bad).toEqual([])
  }, 120_000)
})
