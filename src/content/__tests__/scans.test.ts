// Mini-juegos de vista rápida: la respuesta sale de `engine/scan.ts` y Stockfish confirma que es lo que importa en la posición.
import { describe, expect, it } from 'vitest'
import { Chess, type Square } from 'chess.js'
import { toCp, winPercent } from '../../engine/analysis'
import { validateFen } from '../../engine/game'
import { captures, explainSave, judgeScan, loose, pickCapture, viewFen } from '../../engine/scan'
import { nodeEngine } from '../../test/stockfishNode'
import { allScans, scanFen } from '../scans'

// «jaque» y «recaptura» tienen su propio test (checkSpots.test.ts, recaptureSpots.test.ts).
const SCANS = allScans().flatMap((s) => (s.mode === 'jaque' || s.mode === 'recaptura' ? [] : [{ ...s, mode: s.mode }]))

describe('vista rápida: estructura', () => {
  it('posiciones únicas, mitad con respuesta y mitad sin, y para los dos colores', () => {
    for (const mode of ['cobrar', 'cuidar', 'jugar', 'mate'] as const) {
      const list = SCANS.filter((s) => s.mode === mode)
      expect(new Set(list.map((s) => s.fen)).size).toBe(list.length)
      const yes = list.filter((s) => s.target).length
      expect(yes).toBeGreaterThanOrEqual(20)
      expect(list.length - yes).toBeGreaterThanOrEqual(20)
      for (const side of ['w', 'b']) expect(list.filter((s) => s.color === side).length).toBeGreaterThan(8)
    }
  })
  it('la respuesta guardada es la única y la explicación nombra casillas y defensas reales', () => {
    for (const s of SCANS) {
      const label = `${s.mode} ${s.id}`
      expect(loose(scanFen(s), s.mode), label).toEqual(s.target ? [s.target] : [])
      expect(judgeScan(scanFen(s), s.mode, s.target).ok, label).toBe(true)
      expect(judgeScan(scanFen(s), s.mode, s.target ? null : 'a1').ok, label).toBe(false)
      if (s.mode === 'mate') continue
      const cap = pickCapture(scanFen(s), s.mode)!
      expect(cap, label).not.toBeNull()
      const v = new Chess(viewFen(scanFen(s), s.mode)!)
      const owner = v.turn() === 'w' ? 'b' : 'w'
      expect(v.get(cap.to as Square)?.color, label).toBe(owner)
      if (cap.guards.length === 0) {
        const after = new Chess(v.fen())
        after.move({ from: cap.from, to: cap.to, promotion: cap.uci[4] })
        expect(after.moves({ verbose: true }).filter((m) => m.to === cap.to && m.captured), label).toEqual([])
      }
    }
  }, 40_000)
})

describe('vista rápida: Stockfish', () => {
  it('«jugar»: las seguras no pierden nada frente a la mejor y las inseguras cuestan caro', async () => {
    const sf = await nodeEngine()
    for (const s of SCANS.filter((x) => x.mode === 'jugar')) {
      expect(validateFen(s.fen), s.id).toBeNull()
      const before = winPercent(toCp((await sf.evaluate(s.fen, 12)).score))
      const loss = before - winPercent(-toCp((await sf.evaluate(s.move!.after, 12)).score))
      if (s.target) expect(loss, s.id).toBeGreaterThan(10)
      else expect(loss, s.id).toBeLessThan(8)
    }
  }, 120_000)
  it.each(['cobrar', 'cuidar', 'jugar'] as const)('%s: cuando hay algo, la mejor jugada es esa captura; si no, no es un sacrificio', async (mode) => {
    const sf = await nodeEngine()
    const bad: string[] = []
    for (const s of SCANS.filter((x) => x.mode === mode)) {
      const v = viewFen(scanFen(s), s.mode)!
      const lines = await sf.search(v, 11, 3)
      const best = lines[0]!
      if (s.target) {
        const other = lines.find((l) => l.uci.slice(2, 4) !== s.target)
        const gap = other ? toCp(best.score) - toCp(other.score) : 999
        if (best.uci.slice(2, 4) !== s.target || gap < 20) bad.push(`${s.id}: ${best.uci} (${gap})`)
      } else if ((captures(v).find((c) => c.uci === best.uci)?.gain ?? 0) < 0) bad.push(`${s.id}: ${best.uci}`)
    }
    expect(bad).toEqual([])
  }, 120_000)
  it('«mate»: el rival da mate justo donde dice, y en las otras tiene jaques pero ninguno alcanza', async () => {
    const sf = await nodeEngine()
    for (const s of SCANS.filter((x) => x.mode === 'mate')) {
      expect(validateFen(s.fen), s.id).toBeNull()
      const after = new Chess(s.move!.after)
      const all = after.moves({ verbose: true })
      expect([...new Set(all.filter((m) => m.san.endsWith('#')).map((m) => m.to))], s.id).toEqual(s.target ? [s.target] : [])
      const ev = await sf.evaluate(s.move!.after, 10)
      if (s.target) {
        expect(ev.score, s.id).toEqual({ mate: 1 })
        const before = (await sf.evaluate(s.fen, 10)).score
        expect('mate' in before && before.mate < 0, `${s.id}: se podía evitar`).toBe(false)
      } else {
        expect(all.some((m) => m.san.endsWith('+')), s.id).toBe(true)
        expect(judgeScan(s.move!.after, 'mate', null).text, s.id).toMatch(/^No hay mate en una: a .+ podés responder con (una sola jugada legal|\d+ jugadas legales)\.$/)
      }
    }
  }, 120_000)
  it('«cuidar»: cada jugada que salva pierde poco, y la mejor está en la lista', async () => {
    const sf = await nodeEngine()
    const bad: string[] = []
    for (const s of SCANS.filter((x) => x.save)) {
      expect(validateFen(s.fen), s.id).toBeNull()
      const { best, ok } = s.save!
      expect(ok, s.id).toContain(best)
      const win = winPercent(toCp((await sf.evaluate(s.fen, 13)).score))
      for (const m of new Chess(s.fen).moves({ verbose: true }).filter((x) => ok!.includes(x.san))) {
        const loss = win - winPercent(-toCp((await sf.evaluate(m.after, 12)).score))
        if (loss > 13) bad.push(`${s.fen} ${m.san}: ${loss.toFixed(0)}`)
      }
    }
    expect(bad).toEqual([])
  }, 120_000)
})

describe('salvar la pieza: textos', () => {
  it('lo que dice cada jugada buena se cumple en el tablero', () => {
    const kinds = new Set<string>()
    for (const s of SCANS.filter((x) => x.save)) {
      for (const san of s.save!.ok!) {
        const text = explainSave(s.fen, s.target!, san, true)
        const label = `${s.fen} ${san}: ${text}`
        const m = new Chess(s.fen).move(san)
        const reply = new Chess(m.after)
        const spot = m.from === s.target ? m.to : s.target!
        const hit = reply.moves({ verbose: true }).filter((x) => x.captured && x.to === spot)
        const free = loose(m.after, 'cobrar').includes(spot)
        const k = /^Sacaste/.test(text) ? 'saca' : /^Te comiste/.test(text) ? 'come' : /bien cuidad/.test(text) ? 'cuida' : /ya no/.test(text) ? 'corta' : /sigue en peligro/.test(text) ? 'otra' : 'mate'
        kinds.add(k)
        expect(free, label).toBe(k === 'otra')
        if (k === 'saca') expect(m.from, label).toBe(s.target)
        if (k === 'come') expect(m.captured, label).toBeTruthy()
        if (k === 'cuida') expect(hit.length, label).toBeGreaterThan(0)
        if (k === 'corta') expect(hit, label).toEqual([])
      }
    }
    expect(kinds.size).toBeGreaterThanOrEqual(5)
  }, 30_000)
})
