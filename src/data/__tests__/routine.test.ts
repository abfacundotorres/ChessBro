import 'fake-indexeddb/auto'
import { expect, it } from 'vitest'
import { ChessBroDB } from '../db'
import { setSetting } from '../games'
import { finishRoutine, getRoutine, MAX_RECENT, recordRoutine, ROUTINE_KEY } from '../routine'
import { routineStats } from '../../engine/routine'

it('guarda los resultados, recorta los viejos y tolera datos dañados', async () => {
  const db = new ChessBroDB(`routine-${Math.random()}`)
  expect(await getRoutine(db)).toEqual({ done: null, recent: '' })
  for (const r of ['o', '1', '1', '3', '1', '0']) await recordRoutine(r, db)
  await finishRoutine('2026-12-25', db)
  const log = await getRoutine(db)
  expect(log).toEqual({ done: '2026-12-25', recent: 'o11310' })
  expect(routineStats(log.recent)).toEqual({ total: 6, ok: 1, missed: { 1: 3, 2: 0, 3: 1 }, weakest: 1 })
  expect(routineStats('112233').weakest).toBeNull()
  expect(routineStats('11').weakest).toBeNull()
  await setSetting(ROUTINE_KEY, JSON.stringify({ done: 3, recent: 'x'.repeat(5) + 'o'.repeat(MAX_RECENT) }), db)
  await recordRoutine('2', db)
  expect((await getRoutine(db)).recent).toBe('o'.repeat(MAX_RECENT - 1) + '2')
  await setSetting(ROUTINE_KEY, '{roto', db)
  expect((await getRoutine(db)).recent).toBe('')
})
