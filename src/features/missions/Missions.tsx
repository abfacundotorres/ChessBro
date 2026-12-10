import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Guide } from '../../ui/Guides'
import { getMissionProgress } from '../../data/missions'
import { gameMissionId, getGameMission, listGameMissions } from '../../data/gameMissions'
import { GROUP_LABEL, MISSIONS, missionById, type MissionGroup } from '../../content/missions'
import { MissionGame } from './MissionGame'

/** Lista de misiones, o la misión elegida si la ruta trae un id. */
export function Missions() {
  const { id, gameId, ply } = useParams()
  const navigate = useNavigate()
  const progress = useLiveQuery(() => getMissionProgress(), [], {} as Record<string, number>)
  const gameMissions = useLiveQuery(() => listGameMissions(), [], [])
  const mission = id ? missionById(id) : undefined
  // Misión armada con un error de tus partidas: se vuelve a calcular desde el análisis guardado (`undefined` = cargando).
  const fromGame = useLiveQuery(() => (gameId && ply ? getGameMission(gameMissionId(gameId, Number(ply))) : null), [gameId, ply])

  if (gameId && ply) {
    if (fromGame === undefined) return <p className="text-muted">Cargando…</p>
    if (!fromGame) return <p>No encontré esa misión. <Link to="/misiones" className="underline">Volver</Link></p>
    return <MissionGame key={fromGame.id} mission={fromGame} onExit={() => navigate('/misiones')} />
  }

  if (id) {
    if (!mission) return <p>No encontré esa misión. <Link to="/misiones" className="underline">Volver</Link></p>
    return <MissionGame key={mission.id} mission={mission} onExit={() => navigate('/misiones')} />
  }

  const done = MISSIONS.filter((m) => (progress[m.id] ?? 0) > 0).length
  const total = Object.values(progress).reduce((a, b) => a + b, 0)
  const next = MISSIONS.find((m) => (progress[m.id] ?? 0) === 0)
  return (
    <div className="flex flex-col gap-4">
      <header>
        <h1 className="text-3xl font-bold">Misiones</h1>
        <p className="text-sm text-muted">Partidas cortas con un objetivo. Tu guía te cuenta qué buscar y te comenta cada jugada.</p>
        <p className="mt-1 text-sm tabular-nums">
          {done}/{MISSIONS.length} cumplidas · {total} ★
        </p>
      </header>
      {next && (
        <Link to={`/misiones/${next.id}`} className="flex min-h-12 items-center justify-center rounded-2xl bg-accent px-4 py-3 font-semibold text-accent-text active:scale-[0.99]">
          {done === 0 ? 'Empezar: ' : 'Seguir: '}
          {next.title}
        </Link>
      )}
      {gameMissions.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">{GROUP_LABEL.partidas}</h2>
          <p className="text-sm text-muted">Posiciones de tus partidas analizadas: la jugada que sigue es la que se te escapó.</p>
          <ul className="flex flex-col gap-2">
            {gameMissions.map((m) => {
              const s = progress[m.id] ?? 0
              return (
                <li key={m.id}>
                  <Link to={`/misiones/g/${encodeURIComponent(m.id.slice(2, m.id.lastIndexOf(':')))}/${m.id.slice(m.id.lastIndexOf(':') + 1)}`} className="flex min-h-16 items-center gap-3 rounded-2xl bg-surface p-3 active:scale-[0.99]">
                    <Guide name={m.guide} size={52} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold leading-tight">{m.title}</span>
                      <span className="block text-sm text-muted">{m.goal}</span>
                    </span>
                    <span className="shrink-0 text-lg tabular-nums" aria-label={`${s} de 3 estrellas`}>
                      {'★'.repeat(s)}
                      <span className="text-border">{'★'.repeat(3 - s)}</span>
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      )}
      {(Object.keys(GROUP_LABEL) as MissionGroup[]).filter((g) => MISSIONS.some((m) => m.group === g)).map((g) => (
        <section key={g} className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">
            {GROUP_LABEL[g]}{' '}
            <span className="text-sm font-normal text-muted tabular-nums">
              {MISSIONS.filter((m) => m.group === g && (progress[m.id] ?? 0) > 0).length}/{MISSIONS.filter((m) => m.group === g).length}
            </span>
          </h2>
          <ul className="flex flex-col gap-2">
            {MISSIONS.filter((m) => m.group === g).map((m) => {
              const s = progress[m.id] ?? 0
              return (
                <li key={m.id}>
                  <Link to={`/misiones/${m.id}`} className="flex min-h-16 items-center gap-3 rounded-2xl bg-surface p-3 active:scale-[0.99]">
                    <Guide name={m.guide} size={52} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold leading-tight">{m.title}</span>
                      <span className="block text-sm text-muted">{m.goal}</span>
                    </span>
                    <span className="shrink-0 text-lg tabular-nums" aria-label={`${s} de 3 estrellas`}>
                      {'★'.repeat(s)}
                      <span className="text-border">{'★'.repeat(3 - s)}</span>
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}
