import { describe, expect, it } from 'vitest'
import type { ErrorKind, MoveError } from '../analysis'
import { keyMoments, repeatedKind } from '../keyMoments'

const err = (ply: number, winLoss: number, kind: ErrorKind = 'hanging'): MoveError => ({
  ply, san: 'e4', bestUci: 'd2d4', bestSan: 'd4', severity: winLoss >= 20 ? 'blunder' : winLoss >= 10 ? 'mistake' : 'inaccuracy', kind, winLoss,
  fenBefore: '', prevUci: null, fenBeforePrev: null,
})

describe('momentos clave', () => {
  it('elige los 3 errores más caros y los devuelve en el orden de la partida', () => {
    const k = keyMoments([err(2, 6), err(10, 40), err(4, 12), err(20, 25), err(30, 7)])
    expect(k.map((e) => e.ply)).toEqual([4, 10, 20])
  })

  it('sin errores no hay momentos clave', () => {
    expect(keyMoments([])).toEqual([])
  })

  it('con empate de pérdida, gana el más temprano', () => {
    expect(keyMoments([err(8, 10), err(2, 10), err(6, 10), err(4, 10)]).map((e) => e.ply)).toEqual([2, 4, 6])
  })

  it('marca el tipo de error repetido solo si se repite', () => {
    expect(repeatedKind([err(1, 10, 'hanging'), err(3, 10, 'opening'), err(5, 10, 'hanging')])).toEqual({ kind: 'hanging', count: 2 })
    expect(repeatedKind([err(1, 10, 'hanging'), err(3, 10, 'opening')])).toBeNull()
    expect(repeatedKind([])).toBeNull()
  })
})
