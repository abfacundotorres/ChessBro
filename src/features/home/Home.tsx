import { Suspense, lazy, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { DailyPuzzle } from './DailyPuzzle'
import { DailyOpening } from './DailyOpening'
import { TodayTasks } from '../plan/Plan'
import { Mascot, type Mood } from '../../ui/Mascot'
import { Icon } from '../../ui/Icon'
import { StreakChip } from '../../ui/StreakChip'
import { BackupReminder } from './BackupReminder'
import { OPENINGS, openingById } from '../../content/openings'
import { getDaily, type DailyState } from '../../data/daily'
import { dailyOpeningId, greetingFor } from '../../engine/daily'
import { useStyle } from '../../data/style'
import { RoutineCard } from './RoutineCard'
import { LastGameCard } from './LastGameCard'
import { toDateStr } from '../../engine/dates'

/** Aparte: así Hoy no arrastra las posiciones de la aventura en el arranque. */
const FocusCard = lazy(() => import('./FocusCard').then((m) => ({ default: m.FocusCard })))

/** Aperturas con líneas a fondo: las únicas que sirven para «apertura del día» (las genéricas no tienen nada para entrenar). */
/** Aperturas sin líneas a fondo (un test fija esta lista); así Hoy no arrastra las 88 líneas en el arranque. */
const WITHOUT_DEEP = ['peon-rey', 'peon-dama']
const DAILY_OPENING_IDS = OPENINGS.filter((o) => !WITHOUT_DEEP.includes(o.id)).map((o) => o.id)

/** «Hoy»: te recibe el puzzle del día y la apertura del día. Lo de la semana y los errores vive en «Tu progreso». */
export function Home() {
  const today = toDateStr(new Date())
  const juego = useStyle() === 'juego'
  const [daily, setDaily] = useState<DailyState | null | 'cargando'>('cargando')
  const [error, setError] = useState(false)

  useEffect(() => {
    let vivo = true
    getDaily(today)
      .then((d) => vivo && setDaily(d))
      .catch((e) => {
        console.error(e)
        if (vivo) setError(true)
      })
    return () => {
      vivo = false
    }
  }, [today])

  const opening = openingById(dailyOpeningId(DAILY_OPENING_IDS, today) ?? '')
  const puzzle = daily && daily !== 'cargando' ? daily : null
  const hora = new Date().getHours()
  const fecha = new Date().toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })

  const mood: Mood = puzzle?.outcome === 'solved' ? 'sorprendido' : puzzle?.outcome === 'failed' ? 'pensando' : 'contento'
  const frase =
    puzzle?.outcome === 'solved'
      ? '¡Qué bien! El puzzle de hoy ya es tuyo.'
      : puzzle?.outcome === 'failed'
        ? 'Hoy costó, pero así se aprende. Mañana hay otro.'
        : 'Te dejé un puzzle para hoy. ¿Lo encontrás?'

  return (
    <div className="flex flex-col gap-3">
      <header className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm text-muted first-letter:uppercase">{fecha}</p>
          <h1 className="text-2xl font-bold">Hoy</h1>
        </div>
        <div className="flex items-center gap-2">
          <StreakChip compact />
          <Link to="/progreso" aria-label="Tu progreso" className="flex size-12 shrink-0 items-center justify-center rounded-full bg-surface text-accent">
            <Icon name="progreso" size={22} />
          </Link>
        </div>
      </header>

      <div className="flex items-center gap-3">
        <Mascot mood={mood} size={56} />
        <div className="relative flex-1 rounded-2xl rounded-bl-sm bg-surface px-3 py-2 text-sm leading-snug">
          <p>
            <span className="font-semibold">{greetingFor(hora)}</span> {opening ? `${frase} Y de paso, conocé la ${opening.name}.` : frase}
          </p>
        </div>
      </div>
      <BackupReminder />

      {daily === 'cargando' && !error && <p className="rounded-3xl bg-surface p-8 text-center text-muted">Preparando tu puzzle…</p>}
      {error && <p className="rounded-3xl bg-surface p-6 text-center">No se pudo cargar el puzzle de hoy. Podés probar desde <Link to="/tactica" className="underline">Táctica</Link>.</p>}
      {daily === null && !error && <p className="rounded-3xl bg-surface p-6 text-center">No encontré un puzzle para hoy. Probá desde <Link to="/tactica" className="underline">Táctica</Link>.</p>}
      {puzzle && <DailyPuzzle key={puzzle.puzzle.id} daily={puzzle} onOutcome={(o) => setDaily((d) => (d && d !== 'cargando' ? { ...d, outcome: o } : d))} />}

      <LastGameCard today={today} />

      <RoutineCard today={today} />

      {juego && (
        <Suspense fallback={null}>
          <FocusCard today={today} />
        </Suspense>
      )}

      {opening && <DailyOpening opening={opening} />}

      <TodayTasks />
    </div>
  )
}
