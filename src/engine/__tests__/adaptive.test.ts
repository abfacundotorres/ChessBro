import { describe, expect, it } from 'vitest'
import { startPoints, updateAdaptive } from '../adaptive'
import { LEVELS, MAX_POINTS, MIN_POINTS, clampPoints, levelAt, pointsOfLevelValue } from '../opponent'

describe('escala de dificultad', () => {
  it('va de 400 a 1800 en pasos de 25', () => {
    expect([MIN_POINTS, MAX_POINTS]).toEqual([400, 1800])
    expect([clampPoints(0), clampPoints(2500), clampPoints(612), clampPoints(613), clampPoints(NaN)]).toEqual([400, 1800, 600, 625, 600])
  })
  it('en cada ancla da exactamente los parámetros medidos', () => {
    for (const l of LEVELS) expect(levelAt(l.points)).toMatchObject({ depth: l.depth, multipv: l.multipv, blunder: l.blunder, name: l.name })
  })
  it('entre anclas interpola y es monótona: más puntos = rival igual o más fuerte', () => {
    let prev = levelAt(400)
    for (let p = 425; p <= 1800; p += 25) {
      const cur = levelAt(p)
      expect(cur.depth).toBeGreaterThanOrEqual(prev.depth)
      expect(cur.multipv).toBeLessThanOrEqual(prev.multipv)
      expect(cur.temp).toBeLessThanOrEqual(prev.temp + 1e-9)
      expect(cur.blunder).toBeLessThanOrEqual(prev.blunder + 1e-9)
      prev = cur
    }
    const mid = levelAt(700) // entre Fácil (600) y Medio (800)
    expect(mid.blunder).toBeCloseTo(0.15)
    expect(mid.temp).toBeGreaterThan(18)
    expect(mid.temp).toBeLessThan(28)
  })
  it('convierte valores del modelo viejo (nivel 1 a 6 con decimales)', () => {
    expect([1, 2, 2.5, 6, 9].map(pointsOfLevelValue)).toEqual([400, 600, 700, 1800, 1800])
  })
})

describe('dificultad adaptativa', () => {
  it('arranca según el nivel elegido al instalar', () => {
    expect([600, 800, 1100, 1400].map(startPoints)).toEqual([400, 600, 800, 1000])
  })
  it('ganar sube 50, perder baja 50, las tablas no mueven', () => {
    expect(updateAdaptive(600, 'win', 20, 0)).toEqual({ from: 600, to: 650, counted: true })
    expect(updateAdaptive(600, 'loss', 20, 0).to).toBe(550)
    expect(updateAdaptive(600, 'draw', 20, 0).to).toBe(600)
  })
  it('una victoria con muchas ayudas sube la mitad', () => expect(updateAdaptive(600, 'win', 20, 3).to).toBe(625))
  it('no sale de 400–1800', () => {
    expect(updateAdaptive(400, 'loss', 20, 0).to).toBe(400)
    expect(updateAdaptive(1800, 'win', 20, 0).to).toBe(1800)
  })
  it('una partida muy corta no cuenta', () => expect(updateAdaptive(800, 'loss', 3, 0)).toEqual({ from: 800, to: 800, counted: false }))
})
