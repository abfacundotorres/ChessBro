import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { ChessBroDB } from '../db'
import { DEFAULT_RIVAL, getFinishes, getLostLead, parseFinishes, parseRival, recordFinish } from '../finishes'

describe('ventajas rematadas', () => {
  it('guarda la mejor marca y no la baja', async () => {
    const db = new ChessBroDB(`fin-${Math.random()}`)
    await recordFinish('a', 1, db)
    await recordFinish('a', 2, db)
    await recordFinish('a', 1, db)
    await recordFinish('b', 1, db)
    expect(await getFinishes(db)).toEqual({ a: 2, b: 1 })
    expect(await getLostLead('no-existe', 3, db)).toBeNull()
  })
  it('ignora datos rotos', () => {
    expect(parseFinishes('x')).toEqual({})
    expect(parseFinishes('{"a":2,"b":7,"c":"1"}')).toEqual({ a: 2 })
    expect([parseRival('1400'), parseRival('77'), parseRival(null)]).toEqual([1400, DEFAULT_RIVAL, DEFAULT_RIVAL])
  })
})
