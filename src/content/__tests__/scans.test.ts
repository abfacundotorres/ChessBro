// Mini-juegos de vista rápida: la respuesta sale de `engine/scan.ts` y Stockfish confirma que es lo que importa en la posición.
import { describe, expect, it } from 'vitest'
import { Chess, type Square } from 'chess.js'
import { toCp } from '../../engine/analysis'
import { captures, judgeScan, loose, pickCapture, viewFen } from '../../engine/scan'
import { nodeEngine } from '../../test/stockfishNode'
import { allScans } from '../scans'

const SCANS = allScans()

describe('vista rápida: estructura', () => {
  it('posiciones únicas, mitad con respuesta y mitad sin, y para los dos colores', () => {
    for (const mode of ['cobrar', 'cuidar'] as const) {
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
      expect(loose(s.fen, s.mode), label).toEqual(s.target ? [s.target] : [])
      expect(judgeScan(s.fen, s.mode, s.target).ok, label).toBe(true)
      expect(judgeScan(s.fen, s.mode, s.target ? null : 'a1').ok, label).toBe(false)
      const cap = pickCapture(s.fen, s.mode)!
      expect(cap, label).not.toBeNull()
      const v = new Chess(viewFen(s.fen, s.mode)!)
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
  it('cuando hay algo para cobrar o cuidar, la mejor jugada es esa captura; si no, no es un sacrificio', async () => {
    const sf = await nodeEngine()
    const bad: string[] = []
    for (const s of SCANS) {
      const v = viewFen(s.fen, s.mode)!
      const lines = await sf.search(v, 11, 3)
      const best = lines[0]!
      if (s.target) {
        const other = lines.find((l) => l.uci.slice(2, 4) !== s.target)
        const gap = other ? toCp(best.score) - toCp(other.score) : 999
        if (best.uci.slice(2, 4) !== s.target || gap < 20) bad.push(`${s.mode} ${s.moves}: ${best.uci} (${gap})`)
      } else if ((captures(v).find((c) => c.uci === best.uci)?.gain ?? 0) < 0) bad.push(`${s.mode} ${s.moves}: ${best.uci}`)
    }
    expect(bad).toEqual([])
  }, 120_000)
})
