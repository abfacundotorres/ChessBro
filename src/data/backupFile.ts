import { exportBackup, type BackupOut } from './backup'
import { setSetting } from './games'
import { toDateStr } from '../engine/dates'
import { LAST_BACKUP } from '../engine/backupReminder'


/** Baja el backup como archivo y anota la fecha (para el recordatorio de «Hoy»). */
export async function downloadBackup(now = new Date()): Promise<BackupOut> {
  const data = await exportBackup()
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `chessbro-${toDateStr(now)}.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  await setSetting(LAST_BACKUP, toDateStr(now))
  return data
}
