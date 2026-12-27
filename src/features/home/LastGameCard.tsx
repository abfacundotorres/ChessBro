import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { getReplay, importUsers } from '../../data/lastGame'

/** Entrada a «Tu última partida». Aparece cuando ya cargaste tu usuario de Chess.com o Lichess. */
export function LastGameCard({ today }: { today: string }) {
  const s = useLiveQuery(async () => ({ log: await getReplay(), users: await importUsers() }), [])
  if (!s || (!s.users.lichess && !s.users.chesscom)) return null
  const done = s.log.done === today
  return (
    <Link to="/partidas/repaso" className="flex min-h-16 items-center gap-3 rounded-3xl bg-surface p-4 active:scale-[0.99]">
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-semibold uppercase tracking-wide text-accent">Tu última partida</span>
        <span className="block font-semibold leading-tight">{done ? 'Hoy ya repasaste una' : 'Rejugá lo que más te costó'}</span>
        <span className="block text-sm text-muted">{done ? 'Si jugaste otra, traela.' : 'La trae, la analiza y te muestra hasta 3 momentos.'}</span>
      </span>
      <span aria-hidden className="shrink-0 text-xl text-accent">{done ? '✓' : '→'}</span>
    </Link>
  )
}
