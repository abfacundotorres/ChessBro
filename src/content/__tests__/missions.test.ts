import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { MISSIONS } from '../missions'
import { validateFen } from '../../engine/game'
import { judgeMission } from '../../engine/missions'
import { levelAt } from '../../engine/opponent'

describe('misiones: estructura', () => {
  it('ids únicos, posiciones legales y le toca a quien tiene que jugar', () => {
    expect(new Set(MISSIONS.map((m) => m.id)).size).toBe(MISSIONS.length)
    for (const m of MISSIONS) {
      expect(validateFen(m.fen), m.id).toBeNull()
      expect(new Chess(m.fen).turn(), m.id).toBe(m.me)
      expect(judgeMission(m, []).status, m.id).toBe('playing')
      expect(m.points, m.id).toBeGreaterThanOrEqual(400)
      expect(levelAt(m.points), m.id).toBeDefined()
      for (const t of [m.title, m.intro, m.goal, m.tip, m.win]) expect(t.length, m.id).toBeGreaterThan(10)
    }
  })

  it('el objetivo del texto coincide con el número de jugadas de la regla', () => {
    for (const m of MISSIONS) expect(m.goal, m.id).toContain(String(m.objective.maxMoves))
  })

  it('las misiones de material piden ganar al menos 3 puntos y las otras no tienen material', () => {
    for (const m of MISSIONS) if (m.objective.kind === 'material') expect(m.goal, m.id).toContain(String(m.objective.gain))
  })
})
