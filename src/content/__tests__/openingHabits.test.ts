// Posiciones del Taller de aperturas: respuestas con Stockfish y afirmaciones de los textos con chess.js.
import { describe, expect, it } from 'vitest'
import { Chess, type Square } from 'chess.js'
import { toCp, winPercent } from '../../engine/analysis'
import { validateFen } from '../../engine/game'
import { nodeEngine } from '../../test/stockfishNode'
import { LESSONS } from '../lessons'
import { openingById } from '../openings'
import { HABITS, HABIT_GROUPS, toHabitPuzzle } from '../openingHabits'

const at = (id: string, ...more: string[]) => {
  const c = new Chess()
  for (const m of [...HABITS.find((h) => h.id === id)!.moves, ...more]) c.move(m)
  return c
}
const att = (c: Chess, s: string, side: 'w' | 'b') => c.attackers(s as Square, side).sort()

describe('taller de aperturas: estructura', () => {
  it('ids únicos, posiciones legales, textos completos, conteos coherentes y enlaces que existen', () => {
    expect(new Set(HABITS.map((h) => h.id)).size).toBe(HABITS.length)
    for (const g of HABIT_GROUPS) expect(HABITS.some((h) => h.group === g.id), g.id).toBe(true)
    for (const h of HABITS) {
      const p = toHabitPuzzle(h)
      expect(validateFen(p.fen), h.id).toBeNull()
      expect(h.why.length, h.id).toBeGreaterThan(80)
      expect(h.times, h.id).toBeLessThanOrEqual(h.of)
      for (const u of h.usual) {
        expect(new Chess(p.fen).move(u).san, h.id).toBe(u)
        expect([h.answer, ...h.alt], h.id).not.toContain(u)
      }
      const [, kind, id] = h.to.split('/')
      expect(kind === 'aperturas' ? openingById(id!) : LESSONS.find((l) => l.id === id), h.to).toBeDefined()
    }
  })
})

describe('taller de aperturas: verificado con Stockfish', () => {
  it.each(HABITS.map((h) => [h.id, h] as const))('%s', async (_id, h) => {
    const sf = await nodeEngine()
    const { fen } = toHabitPuzzle(h)
    const best = winPercent(toCp((await sf.evaluate(fen, 14)).score))
    const lossOf = async (san: string) => {
      const c = new Chess(fen)
      c.move(san)
      return best - winPercent(-toCp((await sf.evaluate(c.fen(), 14)).score))
    }
    expect(Math.abs(best - winPercent(h.bestCp)), 'bestCp').toBeLessThan(6)
    const answer = await lossOf(h.answer)
    expect(answer, h.answer).toBeLessThan(4)
    for (const a of h.alt) expect(await lossOf(a), a).toBeLessThan(8)
    for (const u of h.usual) expect((await lossOf(u)) - answer, u).toBeGreaterThan(5)
  }, 60_000)
})

describe('taller de aperturas: lo que dicen los textos', () => {
  it('peones gratis: atacados y sin defensa', () => {
    for (const id of ['e5-ac5', 'e5-petroff']) {
      expect(att(at(id), 'e5', 'b'), id).toEqual([])
      expect(att(at(id), 'e5', 'w'), id).toEqual(['f3'])
    }
    const ita = at('e5-italiana-ac5')
    expect(att(ita, 'e5', 'b')).toEqual([])
    expect(att(at('e5-italiana-ac5', 'Nxe5'), 'f7', 'w')).toEqual(['c4', 'e5'])
    expect(att(at('e5-italiana-ac5', 'Ng5', 'O-O'), 'f7', 'b')).toEqual(['f8', 'g8'])
    expect(att(at('e5-c6'), 'e5', 'b')).toEqual([])
    expect(att(at('e5-c6', 'Bc4', 'd5'), 'c4', 'b')).toEqual(['d5'])
    expect(att(at('e4-alfil'), 'e4', 'w')).toEqual([])
    expect(att(at('e4-alfil'), 'e4', 'b')).toEqual(['f6'])
    for (const u of ['h6', 'c6', 'Bc5']) expect(att(at('e4-alfil', u), 'e5', 'b'), u).toEqual([])
  })
  it('dama en d4: ♛f6 la ataca, e5 ataca el caballo, d6 cuida e5 y c5 deja d5 sin peones', () => {
    expect(att(at('dama-d4', 'Qf6'), 'd4', 'b')).toContain('f6')
    expect(att(at('dama-d4', 'Nf6', 'e5'), 'f6', 'w')).toContain('e5')
    for (const [id, m] of [['dama-d4-caballos', 'b6'], ['dama-d4-italiana', 'b6']] as const) {
      expect(att(at(id, m, 'e5'), 'f6', 'w'), id).toContain('e5')
      expect(att(at(id, 'd6'), 'e5', 'b'), id).toContain('d6')
    }
    expect(at('dama-d4-caballos', 'd6', 'h3').moves({ square: 'c8' }).length).toBeGreaterThan(0)
    expect(at('dama-d4-caballos').get('d7')?.type).toBe('p')
    for (const id of ['dama-d4', 'dama-d4-caballos'])
      // Solo los peones de las columnas c (en c6/c7) y e (en e6/e7) podrían cuidar d5.
      for (const s of ['c6', 'c7', 'e6', 'e7'] as Square[]) expect(at(id, 'c5').get(s)?.type, `${id} ${s}`).not.toBe('p')
  })
  it('centro: Alekhine, Escandinava y Pirc', () => {
    expect(att(at('alekhine'), 'e4', 'b')).toEqual(['f6'])
    expect(att(at('alekhine', 'e5'), 'f6', 'w')).toEqual(['e5'])
    expect(att(at('alekhine', 'Nf3'), 'e4', 'w')).toEqual([])
    expect(att(at('escandinava', 'exd5', 'Qxd5', 'Nc3'), 'd5', 'w')).toEqual(['c3'])
    expect(att(at('escandinava', 'Nf3', 'dxe4'), 'f3', 'b')).toEqual(['e4'])
    expect(att(at('escandinava', 'Nc3', 'd4'), 'c3', 'b')).toEqual(['d4'])
    expect(att(at('pirc'), 'e4', 'w')).toEqual([])
    expect(att(at('pirc'), 'e4', 'b')).toEqual(['f6'])
    expect(att(at('pirc', 'Nc3'), 'e4', 'w')).toEqual(['c3'])
    expect(att(at('pirc', 'Bc4'), 'e4', 'w')).toEqual([])
  })
  it('piezas en el aire: quién ataca y quién no defiende', () => {
    const g5 = at('cg5-dama', 'Ng5')
    expect(att(g5, 'g5', 'b')).toEqual(['d8'])
    expect(att(g5, 'g5', 'w')).toEqual([])
    const withF6 = new Chess('r1bqk2r/pppp1ppp/2n2n2/2b1p1N1/2B1P3/8/PPPP1PPP/RNBQK2R b KQkq - 5 4')
    expect(withF6.attackers('g5', 'b')).toEqual([])
    expect(att(at('escandinava-caballo'), 'f3', 'b')).toEqual(['e4'])
    const s = at('escandinava-caballo', 'Ng5')
    expect(att(s, 'g5', 'b')).toEqual([])
    expect(att(s, 'e4', 'w')).toEqual(['g5'])
    const d4 = at('escandinava-caballo', 'Nd4')
    expect([att(d4, 'd4', 'b'), att(d4, 'd4', 'w')]).toEqual([['d8'], []])
    const h4 = at('escandinava-caballo', 'Nh4', 'g5', 'a3', 'a6') // turno blanco: adónde puede ir el caballo de h4
    for (const m of h4.moves({ square: 'h4', verbose: true })) expect(att(h4, m.to, 'b').length, m.san).toBeGreaterThan(0)
    expect(att(h4, 'h4', 'b')).toContain('g5')
    expect([att(at('philidor-ae6'), 'c4', 'b'), att(at('philidor-ae6'), 'c4', 'w')]).toEqual([['e6'], []])
    expect(at('philidor-ae6', 'Bxe6').moves()).toContain('fxe6')
    expect([att(at('ruy-cd4'), 'b5', 'b'), att(at('ruy-cd4'), 'b5', 'w')]).toEqual([['d4'], []])
  })
  it('d5 contra el caballo de c6: en d4 queda encerrado o cae el peón', () => {
    for (const id of ['caballo-d5-directo', 'caballo-d5-escocesa']) expect(att(at(id), 'c6', 'w'), id).toEqual(['d5'])
    const c = at('caballo-d5-directo', 'Nd4', 'c3', 'a6', 'a3') // turno negro: todas las salidas del caballo están cubiertas
    expect(att(c, 'd4', 'w')).toContain('c3')
    const out = c.moves({ square: 'd4', verbose: true })
    expect(out.length).toBeGreaterThan(0)
    for (const m of out) expect(att(c, m.to, 'w').length, m.san).toBeGreaterThan(0)
    expect(at('caballo-d5-directo', 'Nce7', 'a3').moves()).toContain('Ng6')
    const e = at('caballo-d5-escocesa', 'Nd4', 'Nxd4', 'exd4')
    expect([att(e, 'd4', 'w'), att(e, 'd4', 'b')]).toEqual([['d1'], []])
  })
  it('b6: el golpe en f7 recupera la pieza', () => {
    expect(at('b6-alfil-e4').get('e4')).toEqual({ type: 'b', color: 'b' })
    expect(at('b6-alfil-e4', 'Bxf7+').inCheck()).toBe(true)
    const c = at('b6-alfil-e4', 'Bxf7+', 'Kxf7', 'Ng5+')
    expect(c.inCheck()).toBe(true)
    expect(att(c, 'g5', 'b')).toEqual([])
    for (const k of c.moves()) {
      const d = new Chess(c.fen())
      d.move(k)
      expect(d.moves(), k).toContain(d.moves().includes('Nxe4+') ? 'Nxe4+' : 'Nxe4')
    }
    expect(att(at('b6-alfil-e4', 'd3'), 'e4', 'w')).toEqual(['d3'])
  })
  it('golpes: a5 ataca c4, el sacrificio en f7 y la dama de b3', () => {
    expect(att(at('dos-caballos-negras', 'Na5'), 'c4', 'b')).toEqual(['a5'])
    const f7 = at('dos-caballos-blancas', 'Nxf7')
    expect(att(f7, 'd8', 'w')).toContain('f7') // si no recaptura, pierde la dama o la torre
    expect(att(f7, 'h8', 'w')).toContain('f7')
    const c = at('dos-caballos-blancas', 'Nxf7', 'Kxf7', 'Qf3+')
    expect(c.inCheck()).toBe(true)
    expect(att(c, 'd5', 'w')).toEqual(['c4', 'f3'])
    expect(att(at('dos-caballos-blancas', 'Qf3'), 'g5', 'b')).toEqual(['d8'])
    expect(att(at('dos-caballos-blancas', 'Qf3'), 'g5', 'w')).toEqual([])
    const q = at('alfil-dama-b3', 'Nd4', 'Bxf7+')
    expect(q.moves()).toEqual(['Ke7'])
    q.move('Ke7')
    expect(att(q, 'b3', 'b')).toEqual(['d4'])
  })
})
