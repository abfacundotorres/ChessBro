import { describe, expect, it } from 'vitest'
import { adaptiveLevel, startAdaptive, updateAdaptive } from '../adaptive'

describe('nivel adaptativo', () => {
  it('arranca según el nivel elegido al empezar', () => {
    expect([600, 800, 1100, 1400].map(startAdaptive)).toEqual([1, 2, 3, 4])
  })
  it('hacen falta dos victorias seguidas para subir de nivel', () => {
    const a = updateAdaptive(2, 'win', 20, 0)
    expect([a.value, a.from, a.to]).toEqual([2.4, 2, 2])
    const b = updateAdaptive(a.value, 'win', 20, 0)
    expect([b.from, b.to]).toEqual([2, 3])
  })
  it('y dos derrotas seguidas para bajar, sin pasar de 1', () => {
    const a = updateAdaptive(3, 'loss', 20, 0)
    expect([a.from, a.to]).toEqual([3, 3])
    expect(updateAdaptive(a.value, 'loss', 20, 0).to).toBe(2)
    expect(updateAdaptive(1, 'loss', 20, 0).value).toBe(1)
  })
  it('no pasa de 6', () => expect(updateAdaptive(6, 'win', 20, 0).value).toBe(6))
  it('una victoria con muchas ayudas sube menos', () => expect(updateAdaptive(2, 'win', 20, 3).value).toBeCloseTo(2.2))
  it('las tablas casi no mueven', () => expect(updateAdaptive(2, 'draw', 20, 0).value).toBeCloseTo(2.05))
  it('una partida muy corta no cuenta', () => {
    const u = updateAdaptive(3, 'loss', 3, 0)
    expect([u.value, u.counted]).toEqual([3, false])
  })
  it('redondea al nivel más cercano', () => {
    expect([1.4, 1.5, 5.6, 9].map(adaptiveLevel)).toEqual([1, 2, 6, 6])
  })
})
