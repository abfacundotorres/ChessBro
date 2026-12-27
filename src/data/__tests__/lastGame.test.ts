import 'fake-indexeddb/auto'
import { afterEach, expect, it, vi } from 'vitest'
import { Chess } from 'chess.js'
import { analyzeGame, type PositionEval } from '../../engine/analysis'
import { START_FEN } from '../../engine/game'
import { costliestTheme, replayMoments } from '../../engine/lastGame'
import { nodeEngine } from '../../test/stockfishNode'
import { ChessBroDB, type GameRecord } from '../db'
import { setSetting } from '../games'
import { importGames } from '../importGames'
import { getReplay, markReplayed, nextReplay, RECENT_GAMES, REPLAY_KEY } from '../lastGame'

const p = (name: string) => ({ name, rating: 600 })
const game = (id: string, createdAt: number, source: GameRecord['source'] = 'lichess'): GameRecord => ({
  id, source, createdAt, speed: 'blitz', rated: true, status: 'resign', white: p('Vos'), black: p('Rival'), winner: 'black', me: 'w', startFen: START_FEN, moves: ['e2e4', 'e7e5'], opening: null, importedAt: 1,
})
afterEach(() => vi.unstubAllGlobals())

it('ofrece la más nueva sin repasar, sin las jugadas contra la app ni las viejas', async () => {
  const db = new ChessBroDB(`last-${Math.random()}`)
  expect(await nextReplay(db)).toBeNull()
  await db.games.bulkPut([game('a', 1), game('b', 2), game('app', 3, 'app')])
  expect((await nextReplay(db))?.id).toBe('b')
  await markReplayed('b', '2027-01-01', db)
  expect((await nextReplay(db))?.id).toBe('a')
  await markReplayed('a', '2027-01-02', db)
  expect(await nextReplay(db)).toBeNull()
  expect(await getReplay(db)).toEqual({ seen: ['b', 'a'], done: '2027-01-02' })
  const many = Array.from({ length: RECENT_GAMES }, (_, i) => game(`n${i}`, 10 + i))
  await db.games.bulkPut([...many, game('vieja', 5)])
  for (const g of many) await markReplayed(g.id, '2027-01-03', db)
  expect(await nextReplay(db)).toBeNull()
  await setSetting(REPLAY_KEY, '{roto', db)
  expect(await getReplay(db)).toEqual({ seen: [], done: null })
})

it('si un sitio falla, trae las del otro y avisa', async () => {
  const db = new ChessBroDB(`imp-${Math.random()}`)
  const raw = { id: 'L1', variant: 'standard', speed: 'blitz', createdAt: 5, status: 'resign', players: { white: { user: { name: 'Yo', id: 'yo' } }, black: { user: { name: 'Otro', id: 'otro' } } }, moves: 'e4 e5 Nf3 Nc6' }
  vi.stubGlobal('fetch', (url: string) => (url.includes('lichess.org') ? Promise.resolve(new Response(JSON.stringify(raw))) : Promise.reject(new TypeError('Failed to fetch'))))
  const users = { lichess: 'yo', chesscom: 'yoyo' }
  expect(await importGames(users, { db })).toEqual({ found: 1, fresh: 1, notes: ['Chess.com: Sin conexión con Chess.com. Probá más tarde.'] })
  expect((await importGames(users, { db })).fresh).toBe(0)
  expect((await nextReplay(db))?.id).toBe('L1')
})

it('elige los momentos serios de una partida y con qué quedarse', async () => {
  const sf = await nodeEngine()
  const c = new Chess()
  const moves: string[] = []
  const evals: PositionEval[] = [await sf.evaluate(c.fen(), 12)]
  for (const s of 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Bc5 c3 d6 Ba6 bxa6 O-O O-O'.split(' ')) {
    const m = c.move(s)
    moves.push(m.from + m.to)
    evals.push(await sf.evaluate(c.fen(), 12))
  }
  const a = analyzeGame({ startFen: START_FEN, moves, evals, me: 'w' })
  const l = replayMoments(a, evals)
  expect(l.map((m) => m.error.san)).toEqual(['Ba6'])
  expect(l[0]!.before).toBe('pareja')
  expect(l[0]!.line[0]).toBe('bxa6')
  expect(l[0]!.why).toMatch(/peón de b7 ataca tu alfil de a6.*La mejor era/)
  expect(costliestTheme(l, evals)).toBe('regalo')
  expect(costliestTheme([], evals)).toBeNull()
}, 60_000)
