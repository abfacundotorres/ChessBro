import { Link, useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { BOSS, bossOpen, MAX_STARS, SCAN_GAMES, VILLAINS, habitsOf, rankOf, record, scanGameOf, villainById } from '../../content/adventure'
import { getAdventure } from '../../data/adventure'
import { Guide, Villain } from '../../ui/Guides'
import { Stars } from '../../ui/Stars'
import { DuelGame } from './DuelGame'
import { ScanGame } from './ScanGame'

/** La aventura de las aperturas: mapa, duelo (`/aventura/duelo/:id`) o juego de vista rápida (`/aventura/vista/:mode`). */
export function Adventure() {
  const { id, mode } = useParams()
  const navigate = useNavigate()
  const stars = useLiveQuery(() => getAdventure(), [])
  const villain = villainById(id)
  const game = scanGameOf(mode)
  const exit = () => navigate('/aventura')

  if (villain) return <DuelGame key={villain.id} villain={villain} next={villain === BOSS ? null : (VILLAINS[VILLAINS.indexOf(villain) + 1] ?? (stars && bossOpen(stars) ? BOSS : null))} onExit={exit} />
  if (game) return <ScanGame key={game.mode} game={game} onExit={exit} />
  if (!stars) return <p className="text-muted">Cargando…</p>

  const total = Object.values(stars).reduce((a, b) => a + b, 0)
  const next = VILLAINS.find((v) => !stars[`d:${v.id}`])
  return (
    <div className="flex flex-col gap-4">
      <header>
        <Link to="/aperturas" className="back-link">
          ← Aperturas
        </Link>
        <h1 className="text-2xl font-bold">La aventura de las aperturas</h1>
        <p className="text-sm text-muted">Cinco villanos, uno por cada error que más repetís al empezar.</p>
      </header>

      <section className="flex flex-col gap-2 rounded-xl bg-surface p-4" aria-label="Tu rango">
        <p className="flex items-baseline justify-between gap-2">
          <span className="font-semibold">{rankOf(total)}</span>
          <span className="text-sm text-muted tabular-nums">
            {total}/{MAX_STARS} ★
          </span>
        </p>
        <span className="block h-2 overflow-hidden rounded-full bg-surface-2">
          <span className="block h-full rounded-full bg-accent" style={{ width: `${(100 * total) / MAX_STARS}%` }} />
        </span>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">Duelos</h2>
        {VILLAINS.map((v) => {
          const s = stars[`d:${v.id}`] ?? 0
          const r = record(v.id)
          return (
            <Link key={v.id} to={`/aventura/duelo/${v.id}`} className={`flex items-center gap-3 rounded-2xl bg-surface p-3 active:scale-[0.99] ${v === next ? 'border-2! border-accent!' : ''}`}>
              <Villain name={v.piece} size={64} beaten={s > 0} mood={s > 0 ? 'sorprendido' : 'contento'} />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-baseline justify-between gap-x-2">
                  <span className="font-semibold leading-tight">{v.name}</span>
                  <Stars n={s} />
                </span>
                <span className="block text-sm text-muted">{v.trick}</span>
                <span className="block text-xs text-muted tabular-nums">
                  {habitsOf(v.id).length} rondas · en tus partidas te ganó {r.lost} de {r.of}
                </span>
              </span>
            </Link>
          )
        })}
        {bossOpen(stars) ? (
          <Link to="/aventura/duelo/final" className="flex items-center gap-3 rounded-2xl border-2! border-rival! bg-surface p-3 active:scale-[0.99]">
            <Villain name={BOSS.piece} size={64} beaten={(stars['d:final'] ?? 0) > 0} />
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-baseline justify-between gap-x-2">
                <span className="font-semibold leading-tight">{BOSS.name}</span>
                <Stars n={stars['d:final'] ?? 0} />
              </span>
              <span className="block text-sm text-muted">{BOSS.trick}</span>
              <span className="block text-xs text-muted">Jefe final · 8 rondas distintas cada vez</span>
            </span>
          </Link>
        ) : (
          <p className="rounded-2xl border border-dashed border-border p-4 text-center text-sm text-muted">Venciendo a los cinco aparece el jefe final.</p>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">Entrená la vista</h2>
        {SCAN_GAMES.map((g) => (
          <Link key={g.mode} to={`/aventura/vista/${g.mode}`} className="flex items-center gap-3 rounded-2xl bg-surface p-3 active:scale-[0.99]">
            <Guide name={g.guide} size={64} mood="pensando" />
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-baseline justify-between gap-x-2">
                <span className="font-semibold leading-tight">{g.title}</span>
                <Stars n={stars[`s:${g.mode}`] ?? 0} />
              </span>
              <span className="block text-sm text-muted">{g.text}</span>
            </span>
          </Link>
        ))}
      </section>
    </div>
  )
}
