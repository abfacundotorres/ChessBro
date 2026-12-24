// Cerrar partidas ganadas: respuestas con Stockfish y afirmaciones de los textos con chess.js.
import { describe, expect, it } from 'vitest'
import { Chess, type Square } from 'chess.js'
import { toCp, winPercent } from '../../engine/analysis'
import { validateFen } from '../../engine/game'
import { nodeEngine } from '../../test/stockfishNode'
import { LEADS, LEAD_GROUPS, toLeadPuzzle } from '../leads'

const byId = (id: string) => LEADS.find((p) => p.id === id)!
const at = (id: string, ...moves: string[]) => {
  const c = new Chess(byId(id).fen)
  for (const m of moves) c.move(m)
  return c
}
const att = (c: Chess, s: string, side: 'w' | 'b') => c.attackers(s as Square, side).sort()

describe('partidas ganadas: estructura', () => {
  it('ids únicos, posiciones legales, jugadas legales y grupos con contenido', () => {
    expect(new Set(LEADS.map((p) => p.id)).size).toBe(LEADS.length)
    for (const g of LEAD_GROUPS) expect(LEADS.filter((p) => p.group === g.id).length, g.id).toBeGreaterThan(3)
    for (const p of LEADS) {
      expect(validateFen(p.fen), p.id).toBeNull()
      expect(p.why.length, p.id).toBeGreaterThan(80)
      expect(toLeadPuzzle(p).san, p.id).toBe(p.answer)
      expect([p.answer, ...p.alt], p.id).not.toContain(p.played)
      expect(at(p.id, p.played, ...p.refute).history().at(-1), p.id).toBe(p.refute.at(-1) ?? p.played)
      const last = new Chess(p.fen).get(p.prev.slice(2, 4) as Square)
      expect(last?.color, p.id).not.toBe(toLeadPuzzle(p).color) // la jugada previa es del rival
    }
  })
})

describe('partidas ganadas: verificado con Stockfish', () => {
  it.each(LEADS.map((p) => [p.id, p] as const))('%s', async (_id, p) => {
    const sf = await nodeEngine()
    const best = toCp((await sf.evaluate(p.fen, 15)).score)
    expect(best, 'ventaja antes').toBeGreaterThan(250)
    const after = async (san: string) => {
      const c = new Chess(p.fen)
      c.move(san)
      return c.isStalemate() ? 0 : -toCp((await sf.evaluate(c.fen(), 15)).score)
    }
    for (const m of [p.answer, ...p.alt]) {
      const cp = await after(m)
      expect(cp, `${m} mantiene la ventaja`).toBeGreaterThan(220)
      expect(winPercent(best) - winPercent(cp), m).toBeLessThan(10)
    }
    expect(await after(p.played), `${p.played} la suelta`).toBeLessThan(120)
    expect(Math.abs(winPercent(best) - winPercent(p.bestCp)), 'bestCp').toBeLessThan(8)
  }, 60_000)
})

describe('partidas ganadas: lo que dicen los textos', () => {
  it('amenazas de mate: lo jugado permite mate y la respuesta lo evita', () => {
    for (const p of LEADS.filter((x) => x.group === 'mate')) {
      expect(at(p.id, p.played, ...p.refute).isCheckmate(), p.id).toBe(true)
      for (const good of [p.answer, ...p.alt]) {
        const c = at(p.id, good)
        for (const m of c.moves()) expect(m.endsWith('#'), `${p.id} ${good} ${m}`).toBe(false)
      }
    }
    expect(att(at('mate-g7-f6', 'Qc7'), 'g7', 'b')).toContain('c7')
    expect(att(at('mate-g7-f6'), 'g7', 'w')).toEqual(['f6', 'h6'])
    expect(att(at('mate-g7-columna'), 'g7', 'w')).toEqual(['e5', 'g3'])
    expect(att(at('mate-g7-columna', 'f6'), 'e5', 'b')).toContain('f6')
    expect(att(at('mate-g2-diagonal'), 'g2', 'b')).toEqual(['b7', 'g6'])
    expect(att(at('mate-g2-diagonal', 'f3'), 'g2', 'b')).toEqual(['g6'])
    expect(att(at('mate-g2-diagonal', 'c3'), 'd4', 'w')).toContain('c3')
    expect(att(at('mate-g2-bateria'), 'e6', 'b')).toEqual(['c6'])
    expect(att(at('mate-g2-bateria', 'Bh3'), 'g2', 'w')).toContain('h3')
    expect(att(at('mate-h2'), 'f3', 'b')).toContain('g4')
    expect(att(at('mate-h2', 'Nh2'), 'h2', 'b')).toEqual(['d6', 'h8'])
    expect(att(at('mate-h2', 'Nh4'), 'h2', 'b')).toEqual(['d6'])
    expect(att(at('mate-fila', 'Rf1'), 'g1', 'w')).toContain('f1')
    for (const s of ['g1', 'g2']) expect(att(at('mate-fila'), s, 'b').length, s).toBeGreaterThan(0)
  })
  it('capturas: la pieza capturada está defendida y la recaptura cuesta más', () => {
    const V = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
    for (const p of LEADS.filter((x) => x.group === 'captura')) {
      const c = new Chess(p.fen)
      const mine = c.move(p.played)
      const reply = c.move(p.refute[0]!)
      expect(reply.to, p.id).toBe(mine.to)
      expect(V[reply.captured!], p.id).toBeGreaterThan(V[mine.captured!])
    }
    expect(att(at('captura-f7'), 'e4', 'b')).toEqual([])
    expect(att(at('captura-f7'), 'f7', 'b')).toContain('f5')
    expect(at('captura-f7', 'Qxf7+', 'Rxf7', 'Bxf7', 'Kxf7').get('f7')).toEqual({ type: 'k', color: 'b' })
    expect(att(at('captura-d5'), 'd5', 'b')).toEqual(['b7'])
    expect(att(at('captura-d5', 'Qf4'), 'f4', 'b')).toEqual([])
    expect(att(at('captura-h5'), 'h5', 'b')).toEqual(['d5'])
    const pin = at('captura-h5', 'Qf3')
    for (const m of pin.moves({ square: 'd5', verbose: true })) expect(['c6', 'e4', 'f3'], m.san).toContain(m.to)
    expect(att(at('captura-g5'), 'g3', 'b')).toEqual(['d6'])
    expect(att(at('captura-g5'), 'g5', 'b')).toEqual(['d8'])
    expect(att(at('captura-g5', 'Qg2'), 'g2', 'b')).toEqual([])
    expect(att(at('captura-d4'), 'd4', 'w')).toEqual(['e5'])
  })
  it('piezas atacadas: atacadas y sin defensa', () => {
    for (const [id, sq, by, side] of [['atacada-e4', 'e4', 'e1', 'b'], ['atacada-c2', 'c2', 'b3', 'w'], ['atacada-c5', 'c5', 'd5', 'b'], ['atacada-d1', 'd1', 'f3', 'w']] as const) {
      expect(att(at(id), sq, side === 'w' ? 'b' : 'w'), id).toContain(by)
      expect(att(at(id), sq, side), id).toEqual([])
    }
    expect(att(at('atacada-e4', 'Rae8'), 'e4', 'b')).toEqual([])
    expect(att(at('atacada-e4', 'Ng5'), 'g5', 'w')).toEqual([])
    expect(att(at('atacada-c5'), 'a8', 'w')).toEqual(['d5'])
    expect(att(at('atacada-c5', 'Qc7'), 'c5', 'b')).toContain('c7')
    expect(att(at('atacada-c5', 'Qc7', 'Qxa8', 'Bb7'), 'a8', 'b')).toContain('b7')
    expect(att(at('atacada-e3', 'Re3'), 'e3', 'w')).toEqual(['a7'])
    expect(att(at('atacada-e3', 'Re4'), 'e4', 'w')).toEqual([])
    expect(att(at('atacada-e3', 'Re4'), 'c4', 'b')).toContain('e4')
    expect(att(at('atacada-a8'), 'a8', 'w')).toEqual(['g2'])
    expect(att(at('atacada-g3'), 'g3', 'b')).toContain('g8')
    expect(att(at('atacada-g3'), 'e5', 'b')).toContain('f6')
    expect(at('atacada-g3', 'Qf4', 'fxe5', 'Qxe5+').inCheck()).toBe(true)
    expect(at('atacada-d1', 'Qxe5+').inCheck()).toBe(true)
    // Ninguna respuesta al jaque captura la torre, y después ♖d3 ataca la dama.
    expect(at('atacada-d1', 'Qxe5+').moves({ verbose: true }).every((m) => m.to !== 'd1')).toBe(true)
    expect(att(at('atacada-d1', 'Qxe5+', 'Kg6', 'Rd3'), 'f3', 'w')).toContain('d3')
  })
  it('cierre: ahogados, coronaciones, cambios y jaques', () => {
    for (const id of ['ahogado-torres', 'ahogado-dama']) expect(at(id, byId(id).played).isStalemate(), id).toBe(true)
    expect(at('ahogado-torres', 'Rc8').moves().sort()).toEqual(['Kg3', 'Kg5'])
    expect(at('ahogado-dama', 'Qf7').moves()).toEqual(['Kg5'])
    expect(att(at('peon-c7'), 'c3', 'w')).toEqual(['e5'])
    expect(att(at('peon-c7', 'Qc4'), 'c4', 'w')).toEqual([])
    expect(at('peon-c7', 'Qc4', 'c8=Q+').moves()).toContain('Qxc8')
    expect(at('peon-f7', 'Kd7', 'f8=Q').moves()).toContain('Nxf8+')
    expect(att(at('peon-f7'), 'f8', 'w')).toContain('h6')
    const re7 = at('cambio-torres', 'Re7')
    for (const m of re7.moves({ square: 'e3', verbose: true })) expect(m.to[0], m.san).toBe('e')
    expect(att(at('cambio-torres', 'g6', 'Ra3'), 'a7', 'w')).toContain('a3')
    const q = at('cambio-damas', 'Qxg5', 'Qxg5+', 'Nxg5')
    expect(q.board().flat().filter((x) => x?.type === 'q')).toEqual([])
    expect(at('cambio-damas', 'Nxg5', 'Qg6+', 'Bg7', 'Qxg7#').isCheckmate()).toBe(true)
    expect(at('perpetuo-f2', 'Qg4', 'Qf2+').inCheck()).toBe(true)
    expect(at('perpetuo-f2', 'Qe7+', 'Kg8').moves()).toContain('Qe3')
    expect(at('perpetuo-h5', 'Qxh1', 'Qh5+').inCheck()).toBe(true)
    expect(at('perpetuo-h5', 'Qb2+').inCheck()).toBe(true)
  })
})
