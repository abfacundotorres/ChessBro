import { describe, expect, it } from 'vitest'
import { backupDue } from '../backupReminder'
import { verdict, weeklyTrend, type TrendGame } from '../trend'

const at = (d: string) => new Date(`${d}T12:00:00`).getTime()
const g = (d: string, accuracy: number, blunders = 0): TrendGame => ({ createdAt: at(d), accuracy, blunders, mistakes: 0 })

describe('backupDue', () => {
  const base = { lastBackup: null, firstActivity: '2026-01-01', snoozedUntil: null, today: '2026-01-08' }
  it('sin datos no avisa', () => expect(backupDue({ ...base, firstActivity: null })).toBe(false))
  it('sin backup avisa a los 7 días de uso, no antes', () => {
    expect(backupDue({ ...base, today: '2026-01-07' })).toBe(false)
    expect(backupDue(base)).toBe(true)
  })
  it('con backup avisa a los 30 días', () => {
    expect(backupDue({ ...base, lastBackup: '2026-01-10', today: '2026-02-08' })).toBe(false)
    expect(backupDue({ ...base, lastBackup: '2026-01-10', today: '2026-02-09' })).toBe(true)
  })
  it('«más tarde» silencia hasta la fecha inclusive', () => {
    expect(backupDue({ ...base, snoozedUntil: '2026-01-15', today: '2026-01-15' })).toBe(false)
    expect(backupDue({ ...base, snoozedUntil: '2026-01-15', today: '2026-01-16' })).toBe(true)
  })
})

describe('tendencia', () => {
  it('agrupa por semana (lunes a domingo) y promedia', () => {
    // 2026-01-05 es lunes; el domingo 11 es de la misma semana y el lunes 12 de la siguiente.
    const w = weeklyTrend([g('2026-01-11', 60, 2), g('2026-01-05', 80, 0), g('2026-01-12', 50, 1)])
    expect(w.map((p) => [p.week, p.games, p.accuracy, p.blundersPerGame])).toEqual([
      ['2026-01-05', 2, 70, 1],
      ['2026-01-12', 1, 50, 1],
    ])
  })
  it('con menos de 8 partidas no opina', () => expect(verdict([g('2026-01-05', 50), g('2026-01-06', 90)]).kind).toBe('poca-muestra'))
  it('distingue mejora, igual y baja con umbral de 3 puntos', () => {
    const mk = (a: number, b: number) => [...Array.from({ length: 5 }, (_, i) => g(`2026-01-0${i + 1}`, a)), ...Array.from({ length: 5 }, (_, i) => g(`2026-02-0${i + 1}`, b))]
    expect(verdict(mk(60, 70))).toEqual({ kind: 'mejora', delta: 10 })
    expect(verdict(mk(60, 62)).kind).toBe('igual')
    expect(verdict(mk(70, 60))).toEqual({ kind: 'baja', delta: -10 })
  })
})
