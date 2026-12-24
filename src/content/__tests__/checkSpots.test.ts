// «¿Tenés un jaque bueno?» (H72): lo que dicen los textos se comprueba con chess.js, y los jaques, con Stockfish.
import { describe, expect, it } from 'vitest'
import { Chess, type Square } from 'chess.js'
import { toCp, winPercent } from '../../engine/analysis'
import { checkPrize, checksOf, explainBadCheck } from '../../engine/checkMove'
import { validateFen } from '../../engine/game'
import { nodeEngine } from '../../test/stockfishNode'
import { CHECK_SPOTS } from '../scans'

const YES = CHECK_SPOTS.filter((s) => s.line.length > 0)
const NO = CHECK_SPOTS.filter((s) => s.line.length === 0)

describe('¿tenés un jaque bueno?', () => {
  it('posiciones únicas y legales, con y sin jaque bueno, para los dos colores', () => {
    expect(new Set(CHECK_SPOTS.map((s) => s.fen)).size).toBe(CHECK_SPOTS.length)
    for (const list of [YES, NO]) {
      expect(list.length).toBeGreaterThanOrEqual(25)
      for (const side of ['w', 'b']) expect(list.filter((s) => s.fen.split(' ')[1] === side).length).toBeGreaterThan(6)
    }
    for (const s of CHECK_SPOTS) expect(validateFen(s.fen), s.fen).toBeNull()
  })
  it('lo que gana el jaque se ve en la línea', () => {
    for (const s of YES) {
      const p = checkPrize(s.fen, s.line)!
      const label = `${s.fen} ${s.line.join(' ')}: ${p?.text}`
      expect(p, label).not.toBeNull()
      expect(s.ok, label).toContain(s.line[0])
      const c = new Chess(s.fen)
      const ms = s.line.map((x) => c.move(x))
      expect(checksOf(s.fen).map((m) => m.san), label).toEqual(expect.arrayContaining(s.ok!))
      if (p.kind === 'mate') expect(c.isCheckmate(), label).toBe(true)
      if (p.kind === 'captura') expect(ms[0]!.captured, label).toBeDefined()
      if (p.kind === 'doblete') {
        // Apunta de verdad a la presa apenas da el jaque.
        const after = new Chess(ms[0]!.after)
        expect(after.attackers(ms[2]!.to as Square, ms[0]!.color), label).toContain(ms[0]!.to)
        expect(after.get(ms[2]!.to as Square)?.color, label).not.toBe(ms[0]!.color)
      }
      if (p.kind === 'despues') expect(ms[2]!.captured, label).toBeDefined()
      expect(p.text, label).not.toMatch(/ a el | de el |undefined/)
    }
  })
  it('lo que se dice de cada jaque que no sirve es cierto', () => {
    for (const s of CHECK_SPOTS) {
      if (s.bait) expect(checksOf(s.fen).map((m) => m.san)).toContain(s.bait)
      for (const m of checksOf(s.fen).filter((x) => !s.ok!.includes(x.san))) {
        const text = explainBadCheck(s.fen, m.san)
        const label = `${s.fen} ${text}`
        const replies = new Chess(m.after).moves({ verbose: true })
        if (/perdés material|nadie l[oa] cuida/.test(text)) expect(replies.some((r) => r.to === m.to && r.captured), label).toBe(true)
        else expect(text, label).toContain(replies.length === 1 ? 'una respuesta' : `${replies.length} respuestas`)
        if (/nada más/.test(text)) expect(m.captured, label).toBeUndefined()
      }
    }
  })
  it('Stockfish: los que valen pierden poco y los que no, bastante', async () => {
    const sf = await nodeEngine()
    const bad: string[] = []
    for (const s of CHECK_SPOTS) {
      const win = winPercent(toCp((await sf.evaluate(s.fen, 13)).score))
      for (const m of checksOf(s.fen)) {
        const loss = m.san.endsWith('#') ? 0 : win - winPercent(-toCp((await sf.evaluate(m.after, 12)).score))
        if (s.ok!.includes(m.san) ? loss > 13 : loss < 8) bad.push(`${s.fen} ${m.san}: ${loss.toFixed(0)}`)
      }
    }
    expect(bad).toEqual([])
  }, 120_000)
})
