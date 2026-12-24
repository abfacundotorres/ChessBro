import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { nextChallenge } from '../../content/adventure'
import { getAdventure } from '../../data/adventure'
import { Guide, Villain } from '../../ui/Guides'
import { Stars } from '../../ui/Stars'

/** El próximo reto de la aventura: de los que tienen menos estrellas. */
export function NextChallenge({ today }: { today: string }) {
  const stars = useLiveQuery(() => getAdventure(), [])
  if (!stars) return null
  const c = nextChallenge(stars, today)
  return (
    <Link to={c.to} className="flex items-center gap-3 rounded-3xl bg-surface p-4 active:scale-[0.99]">
      {c.villain ? <Villain name={c.villain.piece} size={60} /> : <Guide name={c.game!.guide} size={60} mood="pensando" />}
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline justify-between gap-x-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-accent">Próximo reto</span>
          <Stars n={stars[c.key] ?? 0} className="text-base" />
        </span>
        <span className="block font-semibold leading-tight">{c.villain ? `Duelo: ${c.villain.name}` : c.game!.title}</span>
        <span className="block text-sm text-muted">{c.villain?.trick ?? c.game!.text}</span>
      </span>
    </Link>
  )
}
