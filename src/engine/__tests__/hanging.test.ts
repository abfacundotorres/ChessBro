import { describe, expect, it } from 'vitest'
import type { GameAnalysis, MoveError } from '../analysis'
import { hangingMoves, hangingStats, hangingVerdict, hangingWeeks, type HangingGame } from '../hanging'

const DAY = 86_400_000
const T0 = new Date(2026, 11, 7, 12).getTime() // lunes
const games = (counts: number[]): HangingGame[] => counts.map((n, i) => ({ createdAt: T0 + i * DAY, moves: Array.from({ length: n }, () => 15) }))
const rep = (n: number, ...l: number[]) => Array.from({ length: n }, (_, i) => l[i % l.length]!)

describe('medidor de piezas colgadas', () => {
  it('cuenta solo piezas colgadas, sin imprecisiones, con el número de jugada', () => {
    const e = (ply: number, kind: string, severity: string) => ({ ply, kind, severity }) as MoveError
    const a = { errors: [e(19, 'hanging', 'blunder'), e(20, 'hanging', 'mistake'), e(22, 'hanging', 'inaccuracy'), e(24, 'missedTactic', 'blunder')] } as GameAnalysis
    expect(hangingMoves(a)).toEqual([10, 11])
  })
  it('promedio, partidas limpias y tramos con sus bordes', () => {
    const s = hangingStats([{ createdAt: T0, moves: [10, 11, 30, 31] }, { createdAt: T0, moves: [] }])
    expect(s).toMatchObject({ games: 2, perGame: 2, clean: 0.5 })
    expect(s.stretches.map((x) => x.perGame)).toEqual([0.5, 1, 0.5])
    expect(hangingStats([])).toMatchObject({ perGame: 0, clean: 0 })
  })
  it('agrupa por semana', () => {
    expect(hangingWeeks(games([1, 3, 0, 0, 0, 0, 0, 2])).map((w) => [w.week, w.games, w.perGame])).toEqual([['2026-12-07', 7, 4 / 7], ['2026-12-14', 1, 2]])
  })
  it('no saca conclusiones con poca muestra ni con diferencias que puede dar el azar', () => {
    expect(hangingVerdict(games(rep(19, 1))).kind).toBe('poca-muestra')
    expect(hangingVerdict(games([...rep(10, 0, 2, 1), ...rep(10, 0, 1, 1)])).kind).toBe('sin-cambio')
    expect(hangingVerdict(games([...rep(30, 1, 2, 3), ...rep(30, 0, 0, 1)]))).toMatchObject({ kind: 'baja', n: 30 })
    expect(hangingVerdict(games([...rep(30, 0, 0, 1), ...rep(30, 1, 2, 3)])).kind).toBe('sube')
    expect(hangingVerdict(games(rep(200, 1, 2)))).toMatchObject({ kind: 'sin-cambio', n: 50 })
  })
})
