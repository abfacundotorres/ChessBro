import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { ChessBroDB } from '../db'
import { getMissionProgress, parseProgress, recordMission } from '../missions'

let db: ChessBroDB
beforeEach(() => {
  db = new ChessBroDB(`missions-${Math.random()}`)
})

describe('progreso de misiones', () => {
  it('guarda la mejor marca y no la baja', async () => {
    expect(await getMissionProgress(db)).toEqual({})
    expect(await recordMission('escalera', 2, db)).toBe(2)
    expect(await recordMission('escalera', 1, db)).toBe(2)
    expect(await recordMission('escalera', 3, db)).toBe(3)
    expect(await recordMission('dama-rey', 1, db)).toBe(1)
    expect(await getMissionProgress(db)).toEqual({ escalera: 3, 'dama-rey': 1 })
  })

  it('ignora datos rotos', () => {
    expect(parseProgress('no es json')).toEqual({})
    expect(parseProgress('[1,2]')).toEqual({})
    expect(parseProgress('{"a":5,"b":"x","c":2}')).toEqual({ c: 2 })
    expect(parseProgress(null)).toEqual({})
  })
})
