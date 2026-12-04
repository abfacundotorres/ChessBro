import { useLiveQuery } from 'dexie-react-hooks'
import { currentStreak } from '../data/activity'
import { toDateStr } from '../engine/dates'
import { useStyle } from '../data/style'

/** `compact`: solo el ícono y los días (para el encabezado de «Hoy»); el texto largo queda en el título. */
export function StreakChip({ compact = false }: { compact?: boolean }) {
  const s = useLiveQuery(() => currentStreak(toDateStr(new Date())), [])
  const style = useStyle()
  if (!s || style === 'serio') return null // el estilo serio no muestra rachas (se siguen registrando)
  const days = (n: number) => `${n} ${n === 1 ? 'día' : 'días'}`
  return (
    <div className="inline-flex items-center gap-2 rounded-full bg-surface px-3 py-1 text-sm" title={`Mejor racha: ${days(s.best)}${s.current > 0 && !s.activeToday ? ' · practicá hoy para sumar' : ''}`}>
      <span aria-hidden="true">{s.current > 0 ? '🔥' : '🌱'}</span>
      <span>
        {compact ? (
          <span className="font-semibold">{s.current > 0 ? days(s.current) : '0'}</span>
        ) : s.current > 0 ? (
          <>
            <span className="font-semibold">{days(s.current)}</span>
            {!s.activeToday && <span className="text-muted"> · practicá hoy para sumar</span>}
          </>
        ) : (
          <span className="text-muted">Practicá hoy y empezá una racha</span>
        )}
      </span>
    </div>
  )
}
