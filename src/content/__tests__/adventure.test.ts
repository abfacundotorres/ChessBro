import { describe, expect, it } from 'vitest'
import { HABITS, HABIT_GROUPS } from '../openingHabits'
import { BOSS, MAX_STARS, SCAN_GAMES, VILLAINS, bossOpen, duelIds, habitsOf, nextChallenge, rankOf, record } from '../adventure'
import { scanRound } from '../scans'

describe('aventura de las aperturas', () => {
  it('un villano por grupo de errores y todas las posiciones del Taller cubiertas', () => {
    expect(VILLAINS.map((v) => v.id).sort()).toEqual(HABIT_GROUPS.map((g) => g.id).sort())
    expect(VILLAINS.flatMap((v) => habitsOf(v.id)).length).toBe(HABITS.length)
    for (const v of VILLAINS) expect(record(v.id).lost).toBeLessThanOrEqual(record(v.id).of)
  })
  it('jefe final: 8 posiciones distintas con todos los villanos, y se abre al vencerlos', () => {
    for (let k = 0; k < 10; k++) {
      const ids = duelIds(BOSS.id)
      expect(new Set(ids).size).toBe(8)
      for (const v of VILLAINS) expect(habitsOf(v.id).some((h) => ids.includes(h.id)), v.id).toBe(true)
    }
    const won = Object.fromEntries(VILLAINS.map((v) => [`d:${v.id}`, 1]))
    expect([bossOpen({}), bossOpen({ ...won, 'd:aire': 0 }), bossOpen(won)]).toEqual([false, false, true])
  })
  it('próximo reto: siempre uno de los que tienen menos estrellas, y fijo dentro del día', () => {
    const all3 = Object.fromEntries([...VILLAINS.map((v) => [`d:${v.id}`, 3]), ...SCAN_GAMES.map((g) => [`s:${g.mode}`, 3])])
    expect(nextChallenge(all3, '2026-12-24').key).toBe('d:final')
    expect(nextChallenge({ ...all3, 'd:final': 3, 's:jugar': 1 }, '2026-12-24').key).toBe('s:jugar')
    expect(nextChallenge({}, '2026-12-24')).toEqual(nextChallenge({}, '2026-12-24'))
    expect(new Set(Array.from({ length: 20 }, (_, i) => nextChallenge({}, `2027-01-${10 + i}`).key)).size).toBeGreaterThan(4)
  })
  it('rangos', () => {
    expect([rankOf(0), rankOf(MAX_STARS - 1), rankOf(MAX_STARS)]).toEqual(['Recién llegado', 'Guardián del centro', 'Leyenda de las aperturas'])
  })
  it('tandas de 10 sin repetir, con y sin respuesta', () => {
    for (const mode of ['cobrar', 'cuidar', 'jugar', 'mate', 'jaque', 'recaptura'] as const)
      for (let k = 0; k < 5; k++) {
        const r = scanRound(mode, 10)
        expect(new Set(r.map((s) => s.id)).size).toBe(10)
        const yes = r.filter((s) => s.target).length
        expect(yes).toBeGreaterThanOrEqual(4)
        expect(yes).toBeLessThanOrEqual(6)
      }
  })
})
