import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { HABITS, HABIT_GROUPS, HABIT_STATS, toHabitPuzzle } from '../../content/openingHabits'
import { LEARNED_DAYS, getWorkshop, myOpeningErrors } from '../../data/workshop'
import { explainError } from '../../engine/commentary'
import type { WorkshopItem } from '../../engine/openingWorkshop'
import { SESSION, SeriesCard, Session } from './Session'
import { OPENING_LABELS, type TrainerItem } from './Trainer'

const habitItems: TrainerItem[] = HABITS.map((h) => {
  const p = toHabitPuzzle(h)
  return {
    id: `h:${h.id}`,
    fen: p.fen,
    color: p.color,
    title: h.title,
    context: `Te pasó ${h.times} de las ${h.of} veces que tuviste esta posición.`,
    prev: p.prev,
    best: { uci: p.uci, san: p.san },
    alt: p.alt,
    bestCp: h.bestCp,
    usual: h.usual,
    why: h.why,
    link: { to: h.to, label: h.toLabel },
  }
})

function mineItem(w: WorkshopItem): TrainerItem {
  const e = w.error
  return {
    id: `m:${w.key}`,
    fen: w.fen,
    color: w.color,
    title: w.opening ?? 'De tus partidas',
    context: w.times > 1 ? `Fallaste ${w.times} veces en esta posición.` : `Jugada ${Math.floor(e.ply / 2) + 1} de una partida tuya.`,
    prev: e.prevUci ? { from: e.prevUci.slice(0, 2), to: e.prevUci.slice(2, 4) } : null,
    best: { uci: e.bestUci, san: e.bestSan },
    alt: [],
    bestCp: w.bestCp,
    usual: w.played,
    why: explainError(e, { onBoard: false }),
    link: { to: `/partidas/${encodeURIComponent(w.gameId)}?ply=${e.ply}`, label: 'Ver la partida' },
  }
}

/** Taller de aperturas: los errores que más repetís en las primeras 10 jugadas, para corregirlos de a uno. */
export function Workshop() {
  const [params, setParams] = useSearchParams()
  const set = params.get('serie')
  const progress = useLiveQuery(() => getWorkshop(), [])
  const mine = useLiveQuery(() => myOpeningErrors(), [])
  const mineItems = useMemo(() => (mine?.items ?? []).map(mineItem), [mine])

  if (!progress || !mine) return <p className="text-muted">Cargando…</p>

  const items = set === 'mias' ? mineItems : set === 'todos' ? habitItems : set ? habitItems.filter((_, i) => HABITS[i]!.group === set) : []
  if (set && items.length > 0) {
    return (
      <Session key={set} items={items} progress={progress} labels={OPENING_LABELS} back="Taller de aperturas" onExit={() => setParams({})} />
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <header>
        <Link to="/aprender" className="back-link">
          ← Aprender
        </Link>
        <h1 className="text-2xl font-bold">Taller de aperturas</h1>
        <p className="text-sm text-muted">Los errores que más repetís al empezar la partida, para corregirlos de a uno.</p>
      </header>

      <button type="button" className="btn-primary min-h-14 text-base" onClick={() => setParams({ serie: 'todos' })}>
        Practicar {SESSION} posiciones
      </button>

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">Lo que más se repite</h2>
        {HABIT_GROUPS.map((g) => {
          const list = habitItems.filter((_, i) => HABITS[i]!.group === g.id)
          return <SeriesCard key={g.id} title={g.title} text={g.text} items={list} progress={progress} onOpen={() => setParams({ serie: g.id })} />
        })}
      </section>

      <section className="flex flex-col gap-2 rounded-xl bg-surface p-4">
        <h2 className="font-semibold">De las partidas que importaste</h2>
        {mineItems.length > 0 ? (
          <>
            <p className="text-sm text-muted">
              {mineItems.length} {mineItems.length === 1 ? 'posición' : 'posiciones'} de {mine.analyzed} {mine.analyzed === 1 ? 'partida analizada' : 'partidas analizadas'} de Chess.com, Lichess y Jugar.
            </p>
            <button type="button" className="btn" onClick={() => setParams({ serie: 'mias' })}>
              Practicar las tuyas
            </button>
          </>
        ) : (
          <p className="text-sm text-muted">
            {mine.analyzed > 0 ? 'No hay errores serios en las primeras 10 jugadas de las partidas analizadas.' : 'Cuando analices partidas, acá aparecen tus errores de apertura.'}
          </p>
        )}
        {(mine.pending > 0 || mine.analyzed === 0) && (
          <Link to="/partidas" className="btn flex items-center justify-center">
            {mine.pending > 0 ? `Analizar las que faltan (${mine.pending})` : 'Ir a Partidas'}
          </Link>
        )}
      </section>

      <details className="rounded-xl bg-surface p-4 text-sm">
        <summary className="cursor-pointer font-semibold">De dónde sale esto</summary>
        <div className="mt-2 flex flex-col gap-2">
          {HABIT_STATS.map((t) => (
            <p key={t}>{t}</p>
          ))}
          <Link to="/lecciones/practica-colgadas" className="btn flex items-center justify-center">
            Practicar piezas colgadas
          </Link>
          <p className="text-muted">Una posición queda aprendida cuando la acertás a la primera en {LEARNED_DAYS} días distintos.</p>
        </div>
      </details>
    </div>
  )
}
