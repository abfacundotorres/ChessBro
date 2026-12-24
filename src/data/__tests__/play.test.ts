import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { ChessBroDB } from '../db'
import { getAdaptiveOn, getPoints, loadPlay, loadPlayGames, savePlay, saveFinishedGame, setAdaptiveOn, setPoints, type PlayState } from '../play'
import { setLevel } from '../level'
import { setSetting } from '../games'
import type { PositionEval } from '../../engine/analysis'

let db: ChessBroDB
beforeEach(() => {
  db = new ChessBroDB(`play-${Math.random()}`)
})

const ev = (cp = 0): PositionEval => ({ score: { cp }, best: null, pv: [] })
// 6 jugadas tuyas (blancas) y 5 del rival: 11 jugadas, 12 evaluaciones. Ninguna es un error (todas con la misma eval).
const MOVES = ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'g8f6', 'd2d3', 'f8c5', 'c2c3', 'd7d6', 'b1d2']
const state = (over: Partial<PlayState> = {}): PlayState => ({ startedAt: 1_800_000_000_000, points: 600, me: 'w', moves: MOVES, adaptive: true, ...over })
const evals = () => Array.from({ length: MOVES.length + 1 }, () => ev())

describe('partida contra la app', () => {
  it('guarda y recupera la partida en curso, con la marca de adaptativo', async () => {
    await savePlay(state({ moves: ['e2e4'] }), db)
    expect(await loadPlay(db)).toEqual(state({ moves: ['e2e4'] }))
  })

  it('el freno de mano viaja con la partida en curso y con la guardada; uno dañado se ignora', async () => {
    const brake = { real: 2, fixed: 1, decoys: 1, decoysOk: 0 }
    await savePlay(state({ brake }), db)
    expect((await loadPlay(db))?.brake).toEqual(brake)
    await savePlay(state({ brake: { real: 1 } as never }), db)
    expect((await loadPlay(db))?.brake).toBeUndefined()
    const { id } = await saveFinishedGame(state({ brake }), 'resign', 'black', evals(), 12, 1, undefined, db)
    expect((await db.games.get(id))?.play).toEqual({ points: 600, assists: 1, brake })
    expect((await loadPlayGames(db))[0]?.brakes).toBe(2)
  })

  it('la dificultad arranca según el nivel elegido al instalar y se puede fijar', async () => {
    expect(await getPoints(db)).toBe(600) // sin nivel guardado, getLevel cae en «Hasta 800»
    await setLevel('alto', db)
    expect(await getPoints(db)).toBe(1000)
    await setPoints(1013, db)
    expect(await getPoints(db)).toBe(1025)
  })

  it('el modo adaptativo está activado por defecto y se puede apagar', async () => {
    expect(await getAdaptiveOn(db)).toBe(true)
    await setAdaptiveOn(false, db)
    expect(await getAdaptiveOn(db)).toBe(false)
  })

  it('migra lo guardado con el modelo viejo (nivel 1 a 6)', async () => {
    await setSetting('play.adaptive', '2.5', db)
    expect(await getPoints(db)).toBe(700)
    await setSetting('play.level', '4', db)
    expect(await getAdaptiveOn(db)).toBe(false) // había elegido un nivel fijo
    await db.settings.put({ key: 'play.current', value: JSON.stringify({ startedAt: 1, level: 3, me: 'b', moves: ['e2e4'] }) })
    expect(await loadPlay(db)).toEqual({ startedAt: 1, points: 800, me: 'b', moves: ['e2e4'] })
  })

  it('guarda la partida con origen app y mueve el nivel con el resultado', async () => {
    const r1 = await saveFinishedGame(state(), 'mate', 'white', evals(), 12, 0, 1_800_000_100_000, db)
    expect(r1.adaptive).toEqual({ counted: true, from: 600, to: 650 })
    expect(await getPoints(db)).toBe(650)
    const g = await db.games.get(r1.id)
    expect(g?.source).toBe('app')
    expect(g?.analysis).toBeDefined()
    // una derrota baja 50
    const r2 = await saveFinishedGame(state({ startedAt: 1_800_000_200_000 }), 'resign', 'black', evals(), 12, 0, 1_800_000_300_000, db)
    expect(r2.adaptive).toEqual({ counted: true, from: 650, to: 600 })
    expect(await loadPlay(db)).toBeNull()
  })

  it('sin modo adaptativo no toca la dificultad, y rendirse rápido tampoco', async () => {
    const r = await saveFinishedGame(state({ adaptive: undefined }), 'mate', 'white', evals(), 12, 0, 1_800_000_100_000, db)
    expect(r.adaptive).toBeNull()
    const short = state({ startedAt: 1_800_000_400_000, moves: MOVES.slice(0, 4) })
    const r2 = await saveFinishedGame(short, 'resign', 'black', evals().slice(0, 5), 12, 0, 1_800_000_500_000, db)
    expect(r2.adaptive).toMatchObject({ counted: false })
  })

  it('el historial lee la dificultad y el resultado de las partidas guardadas (también las viejas, por el nombre del rival)', async () => {
    await saveFinishedGame(state({ adaptive: false }), 'mate', 'white', evals(), 12, 2, 1_800_000_100_000, db)
    await saveFinishedGame(state({ startedAt: 1_800_000_200_000, points: 800, adaptive: false }), 'resign', 'black', evals(), 12, 0, 1_800_000_300_000, db)
    // Una partida guardada antes de H37: sin `play`, solo con el nombre del rival.
    const old = await db.games.get('app-1800000000000')
    await db.games.put({ ...old!, id: 'app-1700000000000', createdAt: 1_700_000_000_000, play: undefined, black: { name: 'ChessBro · 450 (Principiante)', rating: null } })
    const h = await loadPlayGames(db)
    expect(h.map((x) => [x.points, x.result, x.assists])).toEqual([
      [450, 'win', 0],
      [600, 'win', 2],
      [800, 'loss', 0],
    ])
    expect(h[1]!.accuracy).not.toBeNull()
  })
})
