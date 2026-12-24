import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { getRoutine } from '../../data/routine'

/** Entrada a «La rutina»; no trae las posiciones, para no agrandar el arranque. */
export function RoutineCard({ today }: { today: string }) {
  const log = useLiveQuery(() => getRoutine(), [])
  if (!log) return null
  const done = log.done === today
  return (
    <Link to="/rutina" className="flex min-h-16 items-center gap-3 rounded-3xl bg-surface p-4 active:scale-[0.99]">
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-semibold uppercase tracking-wide text-accent">La rutina</span>
        <span className="block font-semibold leading-tight">{done ? 'La de hoy ya está' : 'Tres preguntas antes de mover'}</span>
        <span className="block text-sm text-muted">{done ? 'Podés hacer otra tanda cuando quieras.' : '6 posiciones de tus partidas, sin pista de qué buscar.'}</span>
      </span>
      <span aria-hidden className="shrink-0 text-xl text-accent">{done ? '✓' : '→'}</span>
    </Link>
  )
}
