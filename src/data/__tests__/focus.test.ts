import 'fake-indexeddb/auto'
import { expect, it } from 'vitest'
import { THEME_REF, THEMES } from '../../content/themeInfo'
import { ranked } from '../../engine/themes'
import { ChessBroDB } from '../db'
import { getFocus, nextFocus, recordFocus } from '../focus'

it('empieza por lo que más cuesta, anota las rondas y pasa al siguiente al terminar', async () => {
  const db = new ChessBroDB(`focus-${Math.random()}`)
  const order = ranked(THEME_REF.themes).filter((t) => THEMES[t].mode)
  await recordFocus('jugar', 5, 10, '2027-01-01', db)
  expect((await getFocus(db)).days).toEqual([])
  await nextFocus(db)
  expect(await getFocus(db)).toEqual({ theme: order[0], days: [], past: [] })
  const mode = THEMES[order[0]!].mode!
  await recordFocus(mode === 'jaque' ? 'mate' : 'jaque', 5, 10, '2027-01-02', db)
  for (let i = 0; i < 9; i++) await recordFocus(mode, 5, 10, `2027-01-1${i}`, db)
  await nextFocus(db) // en curso: no cambia
  expect(await getFocus(db)).toMatchObject({ theme: order[0], days: { length: 9 } })
  await recordFocus(mode, 6, 10, '2027-01-20', db)
  await nextFocus(db)
  expect(await getFocus(db)).toEqual({ theme: order[1], days: [], past: [order[0]] })
})
