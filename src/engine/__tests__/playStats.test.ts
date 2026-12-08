import { describe, expect, it } from 'vitest'
import { bandLabel, bandsOf, pointsOfGame, verdictOf, type PlayGameInfo } from '../playStats'

const g = (points: number, result: PlayGameInfo['result'], accuracy: number | null = null): PlayGameInfo => ({ points, result, accuracy, assists: 0, createdAt: 0 })

describe('historial contra ChessBro', () => {
  it('saca la dificultad de la marca nueva o del nombre del rival de las partidas viejas', () => {
    const base = { white: { name: 'Vos' }, black: { name: 'ChessBro · 650 (Fácil)' }, me: 'w' as const }
    expect(pointsOfGame(base)).toBe(650)
    expect(pointsOfGame({ ...base, play: { points: 700 } })).toBe(700)
    expect(pointsOfGame({ white: { name: 'ChessBro · 1025 (Intermedio)' }, black: { name: 'Vos' }, me: 'b' })).toBe(1025)
    expect(pointsOfGame({ ...base, black: { name: 'alguien' } })).toBeNull()
  })

  it('agrupa por franja con victorias, tablas, derrotas y precisión media', () => {
    const b = bandsOf([g(600, 'win', 80), g(650, 'loss', 60), g(700, 'draw'), g(1000, 'win', 90)])
    expect(b.map((x) => [x.from, x.n, x.wins, x.draws, x.losses])).toEqual([
      [600, 3, 1, 1, 1],
      [1000, 1, 1, 0, 0],
    ])
    expect(b[0]!.score).toBeCloseTo(0.5)
    expect(b[0]!.accuracy).toBe(70)
    expect(b[1]!.accuracy).toBe(90)
  })

  it('no concluye nada con pocas partidas', () => {
    expect(verdictOf([])).toEqual({ kind: 'none' })
    expect(verdictOf(bandsOf([g(600, 'win'), g(600, 'win')]))).toEqual({ kind: 'few', n: 2 })
  })

  it('marca hasta dónde te va bien y dónde te cuesta', () => {
    const games = [
      ...[1, 2, 3].map(() => g(600, 'win')),
      ...[1, 2, 3, 4].map((i) => g(800, i <= 3 ? 'win' : 'loss')),
      ...[1, 2, 3].map(() => g(1000, 'loss')),
    ]
    const v = verdictOf(bandsOf(games))
    expect(v.kind).toBe('range')
    if (v.kind !== 'range') return
    expect(v.comfortable?.from).toBe(800)
    expect(v.hard?.from).toBe(1000)
  })

  it('no marca como difícil una franja por debajo de donde te va bien', () => {
    const games = [...[1, 2, 3].map(() => g(600, 'loss')), ...[1, 2, 3].map(() => g(800, 'win'))]
    const v = verdictOf(bandsOf(games))
    expect(v).toMatchObject({ kind: 'range' })
    if (v.kind === 'range') expect(v.hard).toBeNull()
  })

  it('etiqueta la última franja hasta 1800', () => {
    expect(bandLabel({ from: 1400, to: 1800 })).toBe('1400–1800')
    expect(bandLabel({ from: 600, to: 799 })).toBe('600–799')
  })
})
