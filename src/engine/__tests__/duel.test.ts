import { describe, expect, it } from 'vitest'
import { answerDuel, duelStars, duelState, scanStars, startDuel } from '../duel'

describe('duelo contra un villano', () => {
  it('sin fallos: tres estrellas; un fallo manda la posición al final y cuesta un corazón', () => {
    let d = startDuel(['a', 'b'])
    d = answerDuel(d, false)
    expect(d).toEqual({ queue: ['b', 'a'], total: 2, hearts: 2 })
    d = answerDuel(answerDuel(d, true), true)
    expect([duelState(d), duelStars(d)]).toEqual(['won', 2])
    expect(duelStars(answerDuel(startDuel(['a']), true))).toBe(3)
  })
  it('tres fallos: perdido, y ya no cambia', () => {
    let d = startDuel(['a'])
    for (let i = 0; i < 3; i++) d = answerDuel(d, false)
    expect([duelState(d), duelStars(d)]).toEqual(['lost', 0])
    expect(answerDuel(d, true)).toBe(d)
  })
  it('estrellas de la vista rápida', () => {
    expect([10, 9, 8, 7, 6, 5].map((n) => scanStars(n, 10))).toEqual([3, 2, 2, 1, 1, 0])
  })
})
