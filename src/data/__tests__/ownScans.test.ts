import 'fake-indexeddb/auto'
import { beforeEach, expect, it } from 'vitest'
import { Chess } from 'chess.js'
import { ChessBroDB, type GameRecord } from '../db'
import { getSeen, loadOwnScans, markSeen, safeRound } from '../ownScans'
import { analyzeGame, type PositionEval } from '../../engine/analysis'
import { START_FEN } from '../../engine/game'
import { nodeEngine } from '../../test/stockfishNode'

let db: ChessBroDB
beforeEach(() => {
  db = new ChessBroDB(`own-${Math.random()}`)
})

// Italiana inventada: 6.♗a6?? regala el alfil; las otras jugadas blancas son normales.
const SANS = 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Bc5 c3 d6 Ba6 bxa6 O-O O-O Re1 Re8 h3 h6'.split(' ')

async function game(id: string): Promise<GameRecord> {
  const sf = await nodeEngine()
  const c = new Chess()
  const evals: PositionEval[] = [await sf.evaluate(c.fen(), 12)]
  const moves: string[] = []
  for (const s of SANS) {
    const m = c.move(s)
    moves.push(m.from + m.to)
    evals.push(await sf.evaluate(c.fen(), 12))
  }
  const p = (name: string) => ({ name, rating: 600 })
  return {
    id, source: 'lichess', createdAt: 1, speed: 'blitz', rated: true, status: 'resign', white: p('Vos'), black: p('Rival'), winner: 'black', me: 'w', startFen: START_FEN, moves, opening: null, importedAt: 1,
    analysis: { depth: 12, evals, analyzedAt: 1, summary: analyzeGame({ startFen: START_FEN, moves, evals, me: 'w' }) },
  }
}

it('saca posiciones de una partida analizada, las pone primero y no las repite hasta agotar las demás', async () => {
  const g = await game('li-1')
  await db.games.bulkPut([g, { ...g, id: 'rota', createdAt: 2, moves: ['e2e5'] }, { ...g, id: 'sin-analizar', analysis: undefined }])
  const own = await loadOwnScans(db)
  expect(new Set(own.map((s) => s.game?.id))).toEqual(new Set(['li-1']))
  const bad = own.filter((s) => s.target)
  expect(bad.map((s) => [s.move!.san, s.target, s.game])).toEqual([['Ba6', 'a6', { id: 'li-1', ply: 10, rival: 'Rival' }]])

  const ids = (l: { id: string }[]) => l.map((s) => s.id)
  const first = await safeRound(10, db)
  expect(first).toHaveLength(10)
  for (const s of own) expect(ids(first)).toContain(s.id)
  for (const s of first) await markSeen(s.id, db)
  await markSeen(first[0]!.id, db)
  expect(await getSeen(db)).toHaveLength(10)
  const second = await safeRound(10, db)
  expect(ids(second).filter((x) => ids(first).includes(x))).toEqual([])
}, 60_000)
