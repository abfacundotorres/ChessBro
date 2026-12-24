import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { ChessBroDB, type GameRecord } from '../db'
import { getWorkshop, myLostLeads, myOpeningErrors, nextMark, parseWorkshop, practiceOrder, recordWorkshop } from '../workshop'
import { START_FEN } from '../../engine/game'
import type { MoveError, PositionEval } from '../../engine/analysis'

let db: ChessBroDB
beforeEach(() => {
  db = new ChessBroDB(`ws-${Math.random()}`)
})

const E: MoveError = { ply: 2, san: 'Qh5', bestUci: 'g1f3', bestSan: 'Nf3', severity: 'mistake', kind: 'opening', winLoss: 12, fenBefore: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', prevUci: 'e7e5', fenBeforePrev: null }
const evals: PositionEval[] = Array.from({ length: 5 }, () => ({ score: { cp: 40 }, best: 'g1f3', pv: ['g1f3'] }))
const game = (id: string, source: GameRecord['source'], analyzed: boolean): GameRecord => ({
  id, source, createdAt: 1, speed: 'blitz', rated: true, status: 'resign', white: { name: 'yo', rating: 600 }, black: { name: 'r', rating: 600 }, winner: null, me: 'w',
  startFen: START_FEN, moves: [], opening: null, importedAt: 1,
  ...(analyzed ? { analysis: { depth: 12, evals, summary: { errors: [E], avgWinLoss: 1, accuracy: 80, counts: { inaccuracy: 0, mistake: 1, blunder: 0 } }, analyzedAt: 1 } } : {}),
})

describe('taller de aperturas: avance', () => {
  it('suma un día por fecha y un fallo vuelve a cero', async () => {
    await recordWorkshop('a', true, '2026-01-01', db)
    await recordWorkshop('a', true, '2026-01-01', db)
    expect(await getWorkshop(db)).toEqual({ a: { days: 1, last: '2026-01-01' } })
    await recordWorkshop('a', true, '2026-01-02', db)
    expect((await getWorkshop(db)).a!.days).toBe(2)
    expect(nextMark({ days: 2, last: '2026-01-02' }, false, '2026-01-03').days).toBe(0)
  })
  it('ignora datos rotos y deja lo aprendido al final', () => {
    expect(parseWorkshop('nada')).toEqual({})
    expect(parseWorkshop('{"a":{"days":1,"last":"2026-01-01"},"b":3,"c":null}')).toEqual({ a: { days: 1, last: '2026-01-01' } })
    expect(practiceOrder(['x', 'y', 'z'], (s) => s, { x: { days: 3, last: '' }, y: { days: 1, last: '' } })).toEqual(['z', 'y', 'x'])
  })
  it('junta los errores de Chess.com y Lichess, y cuenta las partidas sin analizar', async () => {
    await db.games.bulkPut([game('c1', 'chesscom', true), game('l1', 'lichess', true), game('l2', 'lichess', false)])
    const r = await myOpeningErrors(db)
    expect([r.analyzed, r.pending, r.items.length]).toEqual([2, 1, 1])
    expect(r.items[0]).toMatchObject({ times: 2, bestCp: 40 })
  })
  it('encuentra la ventaja que se soltó en una partida analizada', async () => {
    const g = game('l1', 'lichess', true)
    g.analysis!.evals = [0, 0, 500, 100, 0].map((cp) => ({ score: { cp }, best: 'g1f3', pv: ['g1f3'] }))
    await db.games.bulkPut([g, game('l2', 'lichess', false)])
    const r = await myLostLeads(db)
    expect([r.analyzed, r.pending]).toEqual([1, 1])
    expect(r.items).toMatchObject([{ gameId: 'l1', before: 500, after: -100 }])
  })
})
