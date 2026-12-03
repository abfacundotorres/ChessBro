import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { getSetting, setSetting } from '../../data/games'
import { addDays, toDateStr } from '../../engine/dates'
import { BACKUP_SNOOZE, LAST_BACKUP, SNOOZE_DAYS, backupDue } from '../../engine/backupReminder'

/** Aviso suave en «Hoy»: tus datos viven solo en este teléfono. Aparece si nunca hiciste backup (tras una semana de uso) o si pasó un mes. */
export function BackupReminder() {
  const today = toDateStr(new Date())
  const [msg, setMsg] = useState<string | null>(null)
  const due = useLiveQuery(async () => {
    const [lastBackup, snoozedUntil, first] = await Promise.all([getSetting(LAST_BACKUP), getSetting(BACKUP_SNOOZE), db.activity.orderBy('date').first()])
    return backupDue({ lastBackup, snoozedUntil, firstActivity: first?.date ?? null, today })
  }, [today])

  if (msg) return <p className="rounded-2xl bg-surface p-3 text-sm" role="status">{msg}</p>
  if (!due) return null

  async function onBackup() {
    try {
      // Se baja aparte: arrastra la validación del backup (zod), que «Hoy» no necesita para arrancar.
      const { downloadBackup } = await import('../../data/backupFile')
      const d = await downloadBackup()
      setMsg(`Listo: guardé el backup (${d.attempts.length} intentos, ${d.games.length} partidas). Guardalo en un lugar seguro, fuera del teléfono si podés.`)
    } catch (e) {
      console.error(e)
      setMsg('No se pudo armar el backup. Probá desde Ajustes.')
    }
  }

  return (
    <section className="flex flex-col gap-2 rounded-2xl bg-surface p-4" aria-label="Recordatorio de backup">
      <p className="text-sm">
        <span className="font-semibold">Hacé un backup.</span> Tu progreso se guarda solo en este teléfono: si el navegador borra los datos, se pierde.
      </p>
      <div className="flex gap-2">
        <button type="button" className="btn-primary flex-1" onClick={() => void onBackup()}>
          Bajar backup
        </button>
        <button type="button" className="btn flex-1" onClick={() => void setSetting(BACKUP_SNOOZE, addDays(today, SNOOZE_DAYS))}>
          Más tarde
        </button>
      </div>
    </section>
  )
}
