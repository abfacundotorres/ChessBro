import { describe, expect, it } from 'vitest'
import type { MoveError } from '../analysis'
import { positionKey, workshopItems, type WorkshopGame } from '../openingWorkshop'

const FEN_A = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2'
const FEN_B = 'rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2'
const err = (fenBefore: string, san: string, winLoss: number, over: Partial<MoveError> = {}): MoveError => ({
  ply: 2, san, bestUci: 'g1f3', bestSan: 'Nf3', severity: 'blunder', kind: 'opening', winLoss, fenBefore, prevUci: 'e7e5', fenBeforePrev: null, ...over,
})
const game = (id: string, createdAt: number, errors: MoveError[]): WorkshopGame => ({ id, createdAt, me: 'w', opening: null, errors, cpBefore: () => 30 })

describe('taller: errores de apertura agrupados por posición', () => {
  it('junta la misma posición aunque cambien los contadores, y la repetida va antes que la más cara', () => {
    const items = workshopItems([
      game('g1', 1, [err(FEN_A, 'Qh5', 21)]),
      game('g2', 3, [err(FEN_A.replace('0 2', '4 5'), 'Qh5', 22)]),
      game('g3', 2, [err(FEN_A, 'f3', 25), err(FEN_B, 'Ba6', 60)]),
    ])
    expect(items.map((i) => i.times)).toEqual([3, 1])
    expect(items[0]!.played).toEqual(['Qh5', 'f3'])
    expect(items[0]!.gameId).toBe('g2') // la más reciente
    expect(items[1]!.key).toBe(positionKey(FEN_B))
  })
  it('ignora imprecisiones, jugadas después de la 10 y errores sin evaluación', () => {
    expect(workshopItems([game('g', 1, [err(FEN_A, 'a3', 6, { severity: 'inaccuracy' }), err(FEN_B, 'a3', 30, { ply: 20 })])])).toEqual([])
    expect(workshopItems([{ ...game('g', 1, [err(FEN_A, 'a3', 30)]), cpBefore: () => null }])).toEqual([])
  })
})
