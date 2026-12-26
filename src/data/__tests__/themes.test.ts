import 'fake-indexeddb/auto'
import { expect, it } from 'vitest'
import { Chess } from 'chess.js'
import { THEME_REF } from '../../content/themeInfo'
import { analyzeGame, type PositionEval } from '../../engine/analysis'
import { START_FEN } from '../../engine/game'
import { nodeEngine } from '../../test/stockfishNode'
import { ChessBroDB, type GameRecord } from '../db'
import { loadThemes, MAX_NEW } from '../themes'

it('cuenta las situaciones solo en partidas nuevas, analizadas y no jugadas contra la app', async () => {
  const db = new ChessBroDB(`themes-${Math.random()}`)
  const sf = await nodeEngine()
  const c = new Chess()
  const moves: string[] = []
  const evals: PositionEval[] = [await sf.evaluate(c.fen(), 12)]
  // 6.♗a6?? regala el alfil.
  for (const s of 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Bc5 c3 d6 Ba6 bxa6 O-O O-O'.split(' ')) {
    const m = c.move(s)
    moves.push(m.from + m.to)
    evals.push(await sf.evaluate(c.fen(), 12))
  }
  const p = (name: string) => ({ name, rating: 600 })
  const g: GameRecord = {
    id: 'nueva', source: 'lichess', createdAt: THEME_REF.until + 1, speed: 'blitz', rated: true, status: 'resign', white: p('Vos'), black: p('Rival'), winner: 'black', me: 'w', startFen: START_FEN, moves, opening: null, importedAt: 1,
    analysis: { depth: 12, evals, analyzedAt: 1, summary: analyzeGame({ startFen: START_FEN, moves, evals, me: 'w' }) },
  }
  await db.games.bulkPut([g, { ...g, id: 'vieja', createdAt: THEME_REF.until }, { ...g, id: 'app', source: 'app' }, { ...g, id: 'sin', analysis: undefined }])
  const l = await loadThemes(db)
  expect(l).toHaveLength(1)
  expect(l[0]!.regalo.n).toBe(1)
  expect(l[0]!.apertura.n).toBeGreaterThanOrEqual(1)
  expect(l[0]!.atacada.n).toBe(0)
  await db.games.bulkPut(Array.from({ length: MAX_NEW + 5 }, (_, i) => ({ ...g, id: `n${i}` })))
  expect(await loadThemes(db)).toHaveLength(MAX_NEW)
}, 60_000)
