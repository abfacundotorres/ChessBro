import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { scanGameOf } from '../../content/adventure'
import { THEMES } from '../../content/themeInfo'
import { getFocus, nextFocus } from '../../data/focus'
import { FOCUS_DAYS, focusDone, focusResult, playedToday, type FocusState } from '../../engine/focus'
import { Guide } from '../../ui/Guides'
import { NextChallenge } from './NextChallenge'

const n1 = (x: number) => x.toFixed(1).replace('.', ',')
const start = () => void nextFocus().catch((e: unknown) => console.error(e))

/** «Tu foco»: el juego de lo que más te cuesta, una ronda por día. Cuando la de hoy está hecha, aparece el próximo reto. */
export function FocusCard({ today }: { today: string }) {
  const focus = useLiveQuery(() => getFocus(), [])
  const empty = focus !== undefined && focus.theme === null
  useEffect(() => {
    if (empty) start()
  }, [empty])
  if (!focus?.theme) return null
  const played = playedToday(focus, today)
  return (
    <>
      {focusDone(focus) ? <Finished focus={focus} /> : <Current focus={focus} played={played} />}
      {played && <NextChallenge today={today} />}
    </>
  )
}

function Current({ focus, played }: { focus: FocusState; played: boolean }) {
  const info = THEMES[focus.theme!]
  const game = scanGameOf(info.mode!)!
  const n = focus.days.length
  return (
    <Link to={`/aventura/vista/${game.mode}`} className="flex items-center gap-3 rounded-3xl bg-surface p-4 active:scale-[0.99]">
      <Guide name={game.guide} size={60} mood={played ? 'contento' : 'pensando'} />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline justify-between gap-x-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-accent">Tu foco</span>
          <span className="text-xs text-muted tabular-nums">{played ? `Día ${n} de ${FOCUS_DAYS} ✓` : `Día ${n + 1} de ${FOCUS_DAYS}`}</span>
        </span>
        <span className="block font-semibold leading-tight">{game.title}</span>
        <span className="block text-sm text-muted">{played ? `Hoy, ${focus.days.at(-1)!.right} de ${focus.days.at(-1)!.of}. Seguimos mañana.` : info.tip}</span>
        <Days focus={focus} />
      </span>
    </Link>
  )
}

/** Aciertos de cada día; los que faltan, vacíos. */
function Days({ focus }: { focus: FocusState }) {
  return (
    <span className="mt-2 flex h-6 items-end gap-1" role="img" aria-label={focus.days.length ? `Aciertos por día: ${focus.days.map((d) => `${d.right} de ${d.of}`).join(', ')}` : 'Todavía sin rondas'}>
      {Array.from({ length: FOCUS_DAYS }, (_, i) => {
        const d = focus.days[i]
        return <span key={i} className={`flex-1 rounded-sm ${d ? 'bg-accent' : 'bg-surface-2'}`} style={{ height: d ? `${Math.max(15, (100 * d.right) / d.of)}%` : '15%' }} />
      })}
    </span>
  )
}

function Finished({ focus }: { focus: FocusState }) {
  const info = THEMES[focus.theme!]
  const r = focusResult(focus)!
  const nums = `de ${n1(r.first)} a ${n1(r.last)} aciertos sobre 10`
  const text =
    r.kind === 'mejoro'
      ? `Mejoraste: pasaste ${nums}. Falta ver si se nota en tus partidas.`
      : r.kind === 'bajo'
        ? `Bajaste ${nums}. Conviene volver a este más adelante.`
        : `Quedaste parecido: ${nums}. Una diferencia así puede ser suerte.`
  return (
    <section className="flex flex-col gap-2 rounded-3xl bg-surface p-4" aria-label="Foco terminado">
      <span className="text-xs font-semibold uppercase tracking-wide text-accent">Foco terminado</span>
      <span className="font-semibold leading-tight">
        {info.train} · {FOCUS_DAYS} días
      </span>
      <Days focus={focus} />
      <p className="text-sm text-muted">{text}</p>
      <button type="button" className="btn-primary" onClick={start}>
        Empezar el siguiente foco
      </button>
      <Link to="/progreso" className="flex min-h-12 items-center justify-center text-sm text-muted underline">
        Ver qué te cuesta más
      </Link>
    </section>
  )
}
