import { useLiveQuery } from 'dexie-react-hooks'
import { loadPlayGames } from '../../data/play'
import { bandLabel, bandsOf, MIN_BAND_GAMES, verdictOf } from '../../engine/playStats'

const MARK = { win: '✓', draw: '=', loss: '✗' } as const

/** «Tu historial contra ChessBro»: resultados por franja de dificultad y una lectura honesta (sin inventar un Elo). */
export function PlayStats() {
  const games = useLiveQuery(() => loadPlayGames(), [])
  if (!games || games.length === 0) return null
  const bands = bandsOf(games)
  const v = verdictOf(bands)
  const last = games.slice(-10)
  return (
    <section className="flex flex-col gap-3 rounded-2xl bg-surface p-4" aria-labelledby="hist">
      <h2 id="hist" className="font-semibold">
        Tu historial contra ChessBro
      </h2>
      <p className="flex flex-wrap gap-1 text-sm tabular-nums" aria-label="Últimas partidas">
        {last.map((g, i) => (
          <span key={i} title={`dificultad ${g.points}`} className={`inline-flex min-w-9 flex-col items-center rounded-lg bg-surface-2 px-1.5 py-1 ${g.result === 'win' ? 'text-accent' : g.result === 'loss' ? 'text-muted' : ''}`}>
            <span className="font-semibold">{MARK[g.result]}</span>
            <span className="text-xs text-muted">{g.points}</span>
          </span>
        ))}
      </p>
      <table className="w-full text-sm tabular-nums">
        <thead className="text-left text-muted">
          <tr>
            <th className="font-normal">Dificultad</th>
            <th className="font-normal">G-T-P</th>
            <th className="text-right font-normal">Precisión</th>
          </tr>
        </thead>
        <tbody>
          {bands.map((b) => (
            <tr key={b.from} className="border-t border-border">
              <td className="py-1.5">{bandLabel(b)}</td>
              <td>
                {b.wins}-{b.draws}-{b.losses}
              </td>
              <td className="text-right">{b.accuracy === null ? '—' : `${Math.round(b.accuracy)} %`}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-sm text-muted">
        {v.kind === 'few' && `Con ${v.n} ${v.n === 1 ? 'partida' : 'partidas'} todavía no se puede sacar una conclusión (hacen falta ${MIN_BAND_GAMES} por franja).`}
        {v.kind === 'range' && !v.comfortable && !v.hard && 'Parejo en todas las franjas: seguí donde estás.'}
        {v.kind === 'range' && v.comfortable && <>Te va bien hasta {bandLabel(v.comfortable)} (sacás {Math.round(v.comfortable.score * 100)} %). </>}
        {v.kind === 'range' && v.hard && <>En {bandLabel(v.hard)} te cuesta ({Math.round(v.hard.score * 100)} %): ahí está tu desafío.</>}
      </p>
    </section>
  )
}
