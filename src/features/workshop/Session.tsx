import { useState } from 'react'
import { LEARNED_DAYS, practiceOrder, type WorkshopProgress } from '../../data/workshop'
import { Trainer, type TrainerItem, type TrainerLabels } from './Trainer'

/** Posiciones por tanda. */
export const SESSION = 5

/** Tarjeta de una serie, con lo aprendido. */
export function SeriesCard({ title, text, items, progress, onOpen }: { title: string; text: string; items: readonly TrainerItem[]; progress: WorkshopProgress; onOpen: () => void }) {
  const learned = items.filter((i) => (progress[i.id]?.days ?? 0) >= LEARNED_DAYS).length
  return (
    <button type="button" className="rounded-xl bg-surface p-4 text-left active:scale-[0.99]" onClick={onOpen}>
      <span className="flex items-baseline justify-between gap-2">
        <span className="font-medium">{title}</span>
        <span className="shrink-0 text-xs text-muted tabular-nums">
          {learned}/{items.length} aprendidas
        </span>
      </span>
      <span className="block text-sm text-muted">{text}</span>
    </button>
  )
}

interface SessionProps {
  items: TrainerItem[]
  progress: WorkshopProgress
  labels: TrainerLabels
  back: string
  onExit: () => void
}

/** Tandas de hasta 5 posiciones, primero lo que menos sabés. */
export function Session(props: SessionProps) {
  const [round, setRound] = useState(0)
  return (
    <div className="flex flex-col gap-3">
      <button type="button" className="back-link self-start" onClick={props.onExit}>
        ← {props.back}
      </button>
      <Batch key={round} {...props} onAgain={() => setRound((r) => r + 1)} />
    </div>
  )
}

function Batch({ items, progress, labels, onAgain, onExit }: SessionProps & { onAgain: () => void }) {
  // La tanda se elige al entrar: el avance que se guarda en el medio no la reordena.
  const [batch] = useState(() => practiceOrder(items, (i) => i.id, progress).slice(0, SESSION))
  const end = (clean: number) => (
    <div className="flex flex-col gap-3 rounded-xl bg-surface p-5 text-center">
      <p className="text-lg font-semibold">
        {clean} de {batch.length} a la primera
      </p>
      <p className="text-sm text-muted">Las que fallaste van a salir primero la próxima vez.</p>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className="btn" onClick={onAgain}>
          Otra tanda
        </button>
        <button type="button" className="btn-primary" onClick={onExit}>
          Listo
        </button>
      </div>
    </div>
  )
  return <Trainer items={batch} labels={labels} end={end} />
}
