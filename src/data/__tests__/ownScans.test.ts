import 'fake-indexeddb/auto'
import { beforeEach, expect, it } from 'vitest'
import { Chess } from 'chess.js'
import { ChessBroDB, type GameRecord } from '../db'
import { getSeen, loadOwnScans, loadRound, loadRoutine, markSeen } from '../ownScans'
import { analyzeGame, type PositionEval } from '../../engine/analysis'
import { START_FEN } from '../../engine/game'
import { nodeEngine } from '../../test/stockfishNode'

let db: ChessBroDB
beforeEach(() => {
  db = new ChessBroDB(`own-${Math.random()}`)
})

// Italiana inventada: 6.♗a6?? regala el alfil; las otras jugadas blancas son normales.
const SANS = 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Bc5 c3 d6 Ba6 bxa6 O-O O-O Re1 Re8 h3 h6'.split(' ')

async function game(id: string, sans = SANS, me: 'w' | 'b' = 'w'): Promise<GameRecord> {
  const sf = await nodeEngine()
  const c = new Chess()
  const evals: PositionEval[] = [await sf.evaluate(c.fen(), 12)]
  const moves: string[] = []
  for (const s of sans) {
    const m = c.move(s)
    moves.push(m.from + m.to)
    evals.push(await sf.evaluate(c.fen(), 12))
  }
  const p = (name: string) => ({ name, rating: 600 })
  return {
    id, source: 'lichess', createdAt: 1, speed: 'blitz', rated: true, status: 'resign', white: p('Vos'), black: p('Rival'), winner: 'black', me, startFen: START_FEN, moves, opening: null, importedAt: 1,
    analysis: { depth: 12, evals, analyzedAt: 1, summary: analyzeGame({ startFen: START_FEN, moves, evals, me }) },
  }
}

it('saca posiciones de una partida analizada, las pone primero y no las repite hasta agotar las demás', async () => {
  const g = await game('li-1')
  await db.games.bulkPut([g, { ...g, id: 'rota', createdAt: 2, moves: ['e2e5'] }, { ...g, id: 'sin-analizar', analysis: undefined }])
  const own = await loadOwnScans('jugar', db)
  expect(new Set(own.map((s) => s.game?.id))).toEqual(new Set(['li-1']))
  const bad = own.filter((s) => s.target)
  expect(bad.map((s) => [s.move!.san, s.target, s.game])).toEqual([['Ba6', 'a6', { id: 'li-1', ply: 10, rival: 'Rival' }]])

  const ids = (l: { id: string }[]) => l.map((s) => s.id)
  const first = await loadRound('jugar', 10, db)
  expect(first).toHaveLength(10)
  for (const s of own) expect(ids(first)).toContain(s.id)
  for (const s of first) await markSeen(s.id, db)
  await markSeen(first[0]!.id, db)
  expect(await getSeen(db)).toHaveLength(10)
  const second = await loadRound('jugar', 10, db)
  expect(ids(second).filter((x) => ids(first).includes(x))).toEqual([])
}, 60_000)

it('saca lo que quedó gratis y los mates en una que permitiste', async () => {
  // 7.♘d4?? deja el caballo gratis y las negras juegan a6. En la otra, 5.f3 y 6.g4?? permiten ♝h4 mate.
  const cash = await game('gratis', 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Bc5 c3 d6 O-O O-O Nd4 a6 Be3 h6'.split(' '), 'b')
  await db.games.bulkPut([cash])
  const free = (await loadOwnScans('cobrar', db)).filter((s) => s.target)
  expect(free.map((s) => [s.target, s.color, s.game?.ply])).toEqual([['d4', 'b', 13]])
  const fools = await game('loco', 'a3 e6 h3 Be7 a4 a6 b3 b6 f3 h6 g4 h5'.split(' '), 'w')
  await db.games.put(fools)
  const m = (await loadOwnScans('mate', db)).filter((s) => s.target)
  expect(m.map((s) => [s.move!.san, s.target])).toEqual([['g4', 'h4']])
}, 60_000)

it('saca la pieza que ya estaba atacada y no se salvó, con la mejor jugada para comparar', async () => {
  // 5…d5 y 6…d4 dejan el caballo de c3 atacado por el peón; las blancas juegan h3 y lo pierden.
  await db.games.put(await game('atacada', 'e4 e5 Nf3 Nc6 Nc3 Nf6 d3 d5 a3 d4 h3 dxc3 bxc3 a6'.split(' '), 'w'))
  const s = (await loadOwnScans('cuidar', db)).filter((x) => x.target)
  expect(s.map((x) => [x.target, x.game?.ply])).toEqual([['c3', 10]])
  expect(s[0]!.save!.best).toMatch(/^N/)
  expect(s[0]!.save!.cp).toBeTypeOf('number')
}, 60_000)

it('la rutina suma lo atacado y lo gratis de tus partidas, con la mejor jugada y su evaluación', async () => {
  await db.games.clear()
  await db.games.bulkPut([
    await game('atacada', 'e4 e5 Nf3 Nc6 Nc3 Nf6 d3 d5 a3 d4 h3 dxc3 bxc3 a6'.split(' '), 'w'),
    await game('gratis', 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Bc5 c3 d6 O-O O-O Nd4 a6 Be3 h6'.split(' '), 'b'),
  ])
  const round = await loadRoutine(db)
  expect(round).toHaveLength(6)
  const own = round.filter((s) => s.game)
  expect(new Set(own.map((s) => s.kind))).toEqual(new Set(['ataca', 'gratis']))
  for (const s of own) {
    expect(new Chess(s.fen).moves()).toContain(s.best)
    expect(s.cp).toBeTypeOf('number')
    expect(s.ok).toBeUndefined()
  }
  for (const s of own) await markSeen(s.id, db)
  const again = await loadRoutine(db)
  expect(again.filter((s) => own.some((o) => o.id === s.id))).toEqual([])
}, 60_000)

it('saca el jaque bueno que dejaste pasar, con la línea que lo explica', async () => {
  await db.games.clear()
  // 5.♕a4+ ganaba el caballo de e4; se jugó 5.h3.
  await db.games.put(await game('jaque', 'c3 Nf6 Nf3 d6 e3 h6 a3 Ne4 h3 Nf6'.split(' '), 'w'))
  const s = (await loadOwnScans('jaque', db))[0]!
  expect(s.target).not.toBeNull()
  expect(s.check!.line[0]).toBe('Qa4+')
  expect(s.check!.ok).toBeUndefined()
  expect((await loadRoutine(db)).some((r) => r.kind === 'jaque' && r.game?.id === 'jaque')).toBe(true)
}, 60_000)

it('saca la recaptura que faltó, con lo que te comieron', async () => {
  await db.games.clear()
  // 5…♗xf3 y había que recapturar en f3; se jugó 6.a5.
  await db.games.put(await game('recaptura', 'e4 d6 Nf3 Bg4 h3 h6 a4 a6 b3 Bxf3 a5 Bxe4'.split(' '), 'w'))
  const s = (await loadOwnScans('recaptura', db))[0]!
  expect(s.target).toBeNull()
  expect(s.prev).toEqual({ from: 'g4', to: 'f3' })
  expect(s.recap).toMatchObject({ took: 'n', square: 'f3' })
  expect(s.recap!.best).toMatch(/xf3$/)
  expect(s.recap!.ok).toBeUndefined()
}, 60_000)
