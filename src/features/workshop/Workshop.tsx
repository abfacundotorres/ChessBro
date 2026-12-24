import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { HABITS, HABIT_GROUPS, HABIT_STATS, toHabitPuzzle } from '../../content/openingHabits'
import { LEARNED_DAYS, getWorkshop, myOpeningErrors, practiceOrder, type WorkshopProgress } from '../../data/workshop'
import { explainError } from '../../engine/commentary'
import { sanToFigurine } from '../../engine/game'
import type { WorkshopItem } from '../../engine/openingWorkshop'
import { Trainer, type TrainerItem } from './Trainer'

const SESSION = 5
const fig = (list: readonly string[]) => list.map(sanToFigurine).join(', ')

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
    why: explainError(e),
    link: { to: `/partidas/${encodeURIComponent(w.gameId)}?ply=${e.ply}`, label: 'Ver la partida' },
  }
}

const learned = (items: readonly TrainerItem[], p: WorkshopProgress) => items.filter((i) => (p[i.id]?.days ?? 0) >= LEARNED_DAYS).length

/** Taller de aperturas: los errores que más repetís en las primeras 10 jugadas, para corregirlos de a uno. */
export function Workshop() {
  const [params, setParams] = useSearchParams()
  const set = params.get('serie')
  const progress = useLiveQuery(() => getWorkshop(), [])
  const mine = useLiveQuery(() => myOpeningErrors(), [])
  const mineItems = useMemo(() => (mine?.items ?? []).map(mineItem), [mine])
  const [round, setRound] = useState(0)

  if (!progress || !mine) return <p className="text-muted">Cargando…</p>

  const items = set === 'mias' ? mineItems : set === 'todos' ? habitItems : set ? habitItems.filter((_, i) => HABITS[i]!.group === set) : []
  if (set && items.length > 0) {
    return (
      <div className="flex flex-col gap-3">
        <button type="button" className="back-link self-start" onClick={() => setParams({})}>
          ← Taller de aperturas
        </button>
        {/* La tanda se elige al entrar: el avance que se guarda en el medio no la reordena. */}
        <Session key={`${set}-${round}`} items={items} progress={progress} onAgain={() => setRound((r) => r + 1)} onExit={() => setParams({})} />
      </div>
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
          return (
            <button key={g.id} type="button" className="rounded-xl bg-surface p-4 text-left active:scale-[0.99]" onClick={() => setParams({ serie: g.id })}>
              <span className="flex items-baseline justify-between gap-2">
                <span className="font-medium">{g.title}</span>
                <span className="shrink-0 text-xs text-muted tabular-nums">
                  {learned(list, progress)}/{list.length} aprendidas
                </span>
              </span>
              <span className="block text-sm text-muted">{g.text}</span>
            </button>
          )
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

function Session({ items, progress, onAgain, onExit }: { items: TrainerItem[]; progress: WorkshopProgress; onAgain: () => void; onExit: () => void }) {
  const [batch] = useState(() => practiceOrder(items, (i) => i.id, progress).slice(0, SESSION))
  return <Trainer items={batch} describeUsual={fig} onAgain={onAgain} onExit={onExit} />
}
