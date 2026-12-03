import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { ChessBroDB } from '../db'
import { getAdaptive, loadPlay, savePlay, saveFinishedGame, type PlayState } from '../play'
import { setLevel } from '../level'
import type { PositionEval } from '../../engine/analysis'

let db: ChessBroDB
beforeEach(() => {
  db = new ChessBroDB(`play-${Math.random()}`)
})

const ev = (cp = 0): PositionEval => ({ score: { cp }, best: null, pv: [] })
// 6 jugadas tuyas (blancas) y 5 del rival: 11 jugadas, 12 evaluaciones. Ninguna es un error (todas con la misma eval).
const MOVES = ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'g8f6', 'd2d3', 'f8c5', 'c2c3', 'd7d6', 'b1d2']
const state = (over: Partial<PlayState> = {}): PlayState => ({ startedAt: 1_800_000_000_000, level: 2, me: 'w', moves: MOVES, adaptive: true, ...over })
const evals = () => Array.from({ length: MOVES.length + 1 }, () => ev())

describe('partida contra la app', () => {
  it('guarda y recupera la partida en curso, con la marca de adaptativo', async () => {
    await savePlay(state({ moves: ['e2e4'] }), db)
    expect(await loadPlay(db)).toEqual(state({ moves: ['e2e4'] }))
  })

  it('el valor adaptativo arranca según el nivel elegido al instalar', async () => {
    expect(await getAdaptive(db)).toBe(2) // sin nivel guardado, getLevel cae en «Hasta 800»
    await setLevel('alto', db)
    expect(await getAdaptive(db)).toBe(4)
  })

  it('guarda la partida con origen app y mueve el nivel con el resultado', async () => {
    const r1 = await saveFinishedGame(state(), 'mate', 'white', evals(), 12, 0, 1_800_000_100_000, db)
    expect(r1.adaptive).toMatchObject({ counted: true, from: 2, to: 2 })
    const g = await db.games.get(r1.id)
    expect(g?.source).toBe('app')
    expect(g?.analysis).toBeDefined()
    // segunda victoria seguida: sube a 3
    const r2 = await saveFinishedGame(state({ startedAt: 1_800_000_200_000 }), 'mate', 'white', evals(), 12, 0, 1_800_000_300_000, db)
    expect(r2.adaptive).toMatchObject({ from: 2, to: 3 })
    expect(await loadPlay(db)).toBeNull()
  })

  it('sin modo adaptativo no toca el nivel, y rendirse rápido tampoco', async () => {
    const r = await saveFinishedGame(state({ adaptive: undefined }), 'mate', 'white', evals(), 12, 0, 1_800_000_100_000, db)
    expect(r.adaptive).toBeNull()
    const short = state({ startedAt: 1_800_000_400_000, moves: MOVES.slice(0, 4) })
    const r2 = await saveFinishedGame(short, 'resign', 'black', evals().slice(0, 5), 12, 0, 1_800_000_500_000, db)
    expect(r2.adaptive).toMatchObject({ counted: false })
  })
})
