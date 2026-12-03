import { describe, expect, it } from 'vitest'
import { LEVELS, chooseMove, levelById } from '../opponent'
import { feedbackFor } from '../playCoach'

const seeded = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296)
const cands = [
  { uci: 'e2e4', score: { cp: 40 } },
  { uci: 'd2d4', score: { cp: 30 } },
  { uci: 'a2a3', score: { cp: -150 } },
]
const legal = ['e2e4', 'd2d4', 'a2a3', 'h2h3', 'g1f3']

describe('chooseMove', () => {
  it('sin jugadas legales no juega', () => expect(chooseMove(cands, [], levelById(1), seeded(1))).toBeNull())
  it('el nivel más fuerte casi siempre juega una de las dos mejores y nunca la mala', () => {
    const rng = seeded(3)
    const picks = Array.from({ length: 300 }, () => chooseMove(cands, legal, levelById(6), rng))
    expect(picks.filter((m) => m === 'a2a3').length).toBe(0)
    expect(picks.filter((m) => m === 'e2e4').length).toBeGreaterThan(150)
  })
  it('el nivel más flojo juega la mala o jugadas cualquiera con frecuencia', () => {
    const rng = seeded(5)
    const picks = Array.from({ length: 400 }, () => chooseMove(cands, legal, levelById(1), rng))
    const bad = picks.filter((m) => m !== 'e2e4' && m !== 'd2d4').length
    expect(bad / picks.length).toBeGreaterThan(0.2)
  })
  it('sin candidatos juega una legal', () => expect(legal).toContain(chooseMove([], legal, levelById(3), seeded(9))))
  it('los niveles van de menos a más fuerte', () => {
    for (let i = 1; i < LEVELS.length; i++) {
      expect(LEVELS[i]!.depth).toBeGreaterThanOrEqual(LEVELS[i - 1]!.depth)
      expect(LEVELS[i]!.temp).toBeLessThan(LEVELS[i - 1]!.temp)
      expect(LEVELS[i]!.blunder).toBeLessThanOrEqual(LEVELS[i - 1]!.blunder)
    }
  })
})

describe('feedbackFor', () => {
  const start = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
  it('la mejor jugada del motor', () => {
    const f = feedbackFor({ fenBefore: start, played: 'e2e4', before: { score: { cp: 30 }, best: 'e2e4', pv: ['e2e4'] }, after: { score: { cp: -30 }, best: 'e7e5', pv: [] } })
    expect(f.tone).toBe('best')
    expect(f.error).toBeNull()
  })
  it('una jugada casi igual de buena es «good» y sugiere la mejor', () => {
    const f = feedbackFor({ fenBefore: start, played: 'd2d4', before: { score: { cp: 30 }, best: 'e2e4', pv: ['e2e4'] }, after: { score: { cp: -28 }, best: 'd7d5', pv: [] } })
    expect(f.tone).toBe('good')
    expect(f.bestUci).toBe('e2e4')
    expect(f.bestSan).toBe('e4')
  })
  it('regalar la dama es error grave, con explicación y la mejor jugada', () => {
    const fen = 'rnbqkbnr/ppp1pppp/8/3p4/3P4/8/PPP1PPPP/RNBQKBNR w KQkq - 0 2'
    const f = feedbackFor({ fenBefore: fen, played: 'd1d3', before: { score: { cp: 40 }, best: 'c1f4', pv: ['c1f4'] }, after: { score: { cp: 900 }, best: 'd8d4', pv: ['d8d4'] } })
    expect(['mistake', 'blunder']).toContain(f.tone)
    expect(f.error?.bestSan).toBe('Bf4')
    expect(f.text.length).toBeGreaterThan(20)
  })
})
