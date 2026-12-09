import { describe, expect, it } from 'vitest'
import { judgeMission, materialBalance, starsFor, type MissionRules } from '../missions'

const mate: MissionRules = { fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', me: 'w', objective: { kind: 'mate', maxMoves: 2 } }

describe('misiones: juez', () => {
  it('mate: gana al dar mate dentro del límite', () => {
    expect(judgeMission(mate, [])).toMatchObject({ status: 'playing', myMoves: 0, gain: 0 })
    expect(judgeMission(mate, ['d1d8'])).toMatchObject({ status: 'won', myMoves: 1 })
  })

  it('mate: pierde al pasarse de jugadas', () => {
    const r = judgeMission(mate, ['h2h3', 'h7h6', 'g2g3'])
    expect(r).toMatchObject({ status: 'lost', reason: 'moves', myMoves: 2 })
  })

  it('mate: gana con mate y pierde si hay tablas (ahogado)', () => {
    const m: MissionRules = { fen: '7k/5Q2/6K1/8/8/8/8/8 w - - 0 1', me: 'w', objective: { kind: 'mate', maxMoves: 5 } }
    expect(judgeMission(m, ['f7g7']).status).toBe('won') // Dg7# es mate
    expect(judgeMission(m, ['f7e6'])).toMatchObject({ status: 'lost', reason: 'draw' }) // De6: ahogado
  })

  it('pierde si le dan mate', () => {
    const m: MissionRules = { fen: 'rnbqkbnr/pppp1ppp/8/4p3/8/5P2/PPPPP1PP/RNBQKBNR w KQkq - 0 2', me: 'w', objective: { kind: 'material', gain: 3, maxMoves: 5 } }
    expect(judgeMission(m, ['g2g4', 'd8h4'])).toMatchObject({ status: 'lost', reason: 'mated' }) // el mate del loco
  })

  it('coronar: gana en la jugada en que corona', () => {
    const p: MissionRules = { fen: '8/4P1k1/8/8/8/8/8/4K3 w - - 0 1', me: 'w', objective: { kind: 'promote', maxMoves: 3 } }
    expect(judgeMission(p, ['e7e8q'])).toMatchObject({ status: 'won', myMoves: 1 })
    expect(judgeMission(p, ['e1d1', 'g7g6', 'd1c1', 'g6g5', 'c1b1'])).toMatchObject({ status: 'lost', reason: 'moves' })
  })

  it('material: cuenta recién cuando el rival ya respondió', () => {
    // La dama se come un caballo sin defensa: +3, pero todavía le toca al rival, así que no se cuenta hasta que responda.
    const m: MissionRules = { fen: '4k3/8/3n4/8/8/8/3Q4/4K3 w - - 0 1', me: 'w', objective: { kind: 'material', gain: 3, maxMoves: 3 } }
    expect(judgeMission(m, ['d2d6'])).toMatchObject({ status: 'playing', gain: 3 })
    expect(judgeMission(m, ['d2d6', 'e8f7'])).toMatchObject({ status: 'won', gain: 3 })
    expect(materialBalance(m.fen, 'w')).toBe(6)
  })

  it('estrellas: 1 con pista, 2 sin pista, 3 con holgura', () => {
    const rules: MissionRules = { fen: mate.fen, me: 'w', objective: { kind: 'mate', maxMoves: 10 } }
    const won = (myMoves: number) => ({ status: 'won' as const, myMoves, gain: 0 })
    expect(starsFor(rules, won(3), 1)).toBe(1)
    expect(starsFor(rules, won(9), 0)).toBe(2)
    expect(starsFor(rules, won(7), 0)).toBe(3)
    expect(starsFor(rules, { status: 'lost', myMoves: 10, gain: 0, reason: 'moves' }, 0)).toBe(0)
  })
})
