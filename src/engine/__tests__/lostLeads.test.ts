import { describe, expect, it } from 'vitest'
import type { MoveError } from '../analysis'
import { lostLeads, type LeadGame } from '../lostLeads'

const err = (ply: number): MoveError => ({ ply, san: 'a3', bestUci: 'g1f3', bestSan: 'Nf3', severity: 'blunder', kind: 'hanging', winLoss: 40, fenBefore: '', prevUci: null, fenBeforePrev: null })
const game = (id: string, createdAt: number, cps: Record<number, number>, plies: number[]): LeadGame => ({ id, createdAt, me: 'w', errors: plies.map(err), cpBefore: (p) => cps[p] ?? null })

describe('ventajas perdidas', () => {
  it('cuenta la jugada que pasó de +3 a casi igualado o peor, vista desde tu lado', () => {
    expect(lostLeads([game('a', 1, { 20: 400, 21: 200 }, [20])])).toMatchObject([{ gameId: 'a', before: 400, after: -200 }])
  })
  it('ignora ventajas chicas, ventajas que se mantienen y jugadas sin evaluación', () => {
    expect(lostLeads([game('a', 1, { 20: 250, 21: 100 }, [20]), game('b', 2, { 20: 900, 21: -400 }, [20]), game('c', 3, { 20: 500 }, [20])])).toEqual([])
  })
  it('una por partida (la última), de la más reciente a la más vieja y con tope', () => {
    const g = game('a', 1, { 20: 400, 21: 0, 40: 600, 41: 300 }, [20, 40])
    const out = lostLeads([g, game('b', 5, { 10: 350, 11: 0 }, [10])])
    expect(out.map((x) => [x.gameId, x.error.ply])).toEqual([['b', 10], ['a', 40]])
    expect(lostLeads([g, game('b', 5, { 10: 350, 11: 0 }, [10])], 1)).toHaveLength(1)
  })
})
