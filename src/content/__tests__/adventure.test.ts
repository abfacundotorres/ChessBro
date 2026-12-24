import { describe, expect, it } from 'vitest'
import { HABITS, HABIT_GROUPS } from '../openingHabits'
import { MAX_STARS, VILLAINS, habitsOf, rankOf, record } from '../adventure'
import { scanRound } from '../scans'

describe('aventura de las aperturas', () => {
  it('un villano por grupo de errores y todas las posiciones del Taller cubiertas', () => {
    expect(VILLAINS.map((v) => v.id).sort()).toEqual(HABIT_GROUPS.map((g) => g.id).sort())
    expect(VILLAINS.flatMap((v) => habitsOf(v.id)).length).toBe(HABITS.length)
    for (const v of VILLAINS) expect(record(v.id).lost).toBeLessThanOrEqual(record(v.id).of)
  })
  it('rangos', () => {
    expect([rankOf(0), rankOf(MAX_STARS - 1), rankOf(MAX_STARS)]).toEqual(['Recién llegado', 'Guardián del centro', 'Leyenda de las aperturas'])
  })
  it('tandas de 10 sin repetir, con y sin respuesta', () => {
    for (const mode of ['cobrar', 'cuidar'] as const)
      for (let k = 0; k < 5; k++) {
        const r = scanRound(mode, 10)
        expect(new Set(r.map((s) => s.id)).size).toBe(10)
        const yes = r.filter((s) => s.target).length
        expect(yes).toBeGreaterThanOrEqual(4)
        expect(yes).toBeLessThanOrEqual(6)
      }
  })
})
