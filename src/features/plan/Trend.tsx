import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { formatDayMonth } from '../../engine/dates'
import { MIN_WEEK_GAMES, verdict, weeklyTrend, type TrendGame } from '../../engine/trend'

const WEEKS_SHOWN = 12
const W = 300
const H = 110
const PAD_X = 14
const PAD_Y = 14

const n1 = (x: number) => x.toFixed(1).replace('.', ',')

/** Precisión semanal de tus partidas analizadas (Lichess y Chess.com): ¿estudiar se nota en las partidas reales? */
export function Trend() {
  const games = useLiveQuery(async (): Promise<TrendGame[]> => {
    const all = await db.games.toArray()
    return all
      .filter((g) => g.analysis !== undefined)
      .map((g) => ({ createdAt: g.createdAt, accuracy: g.analysis!.summary.accuracy, blunders: g.analysis!.summary.counts.blunder, mistakes: g.analysis!.summary.counts.mistake }))
  }, [])
  if (!games) return null
  if (games.length === 0) return <p className="text-sm text-muted">Cuando analices partidas, acá vas a ver cómo cambia tu precisión semana a semana.</p>

  const points = weeklyTrend(games).filter((p) => p.games >= MIN_WEEK_GAMES).slice(-WEEKS_SHOWN)
  const v = verdict(games)
  const text =
    v.kind === 'poca-muestra'
      ? `Con ${games.length} ${games.length === 1 ? 'partida analizada' : 'partidas analizadas'} todavía es pronto para sacar conclusiones (hacen falta al menos 8).`
      : v.kind === 'igual'
        ? `Tu precisión está estable: la mitad más reciente de tus ${games.length} partidas rinde casi igual que la anterior.`
        : v.kind === 'mejora'
          ? `Mejora: la mitad más reciente de tus ${games.length} partidas tiene ${n1(v.delta!)} puntos más de precisión que la anterior.`
          : `Baja: la mitad más reciente de tus ${games.length} partidas tiene ${n1(-v.delta!)} puntos menos de precisión que la anterior. Una racha mala es normal; mirá si se sostiene.`

  return (
    <div className="flex flex-col gap-2 text-sm">
      <p>{text}</p>
      {points.length >= 2 ? <Chart points={points} /> : <p className="text-muted">Para dibujar la curva hacen falta al menos 2 semanas con {MIN_WEEK_GAMES} partidas analizadas o más.</p>}
      <p className="text-xs text-muted">
        La precisión sale del análisis del motor y es aproximada. Una semana con pocas partidas oscila mucho: mirá la tendencia, no cada punto. Sin conclusiones con menos de 8 partidas.
      </p>
    </div>
  )
}

function Chart({ points }: { points: ReturnType<typeof weeklyTrend> }) {
  const accs = points.map((p) => p.accuracy)
  const lo = Math.max(0, Math.min(...accs) - 5)
  const hi = Math.min(100, Math.max(...accs, lo + 20) + 5)
  const x = (i: number) => PAD_X + (i * (W - 2 * PAD_X)) / (points.length - 1)
  const y = (a: number) => PAD_Y + (1 - (a - lo) / (hi - lo)) * (H - 2 * PAD_Y)
  const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)} ${y(p.accuracy).toFixed(1)}`).join(' ')
  const last = points[points.length - 1]!
  const label = `Precisión semanal, de ${formatDayMonth(points[0]!.week)} a ${formatDayMonth(last.week)}: de ${Math.round(points[0]!.accuracy)} a ${Math.round(last.accuracy)}`
  return (
    <figure className="flex flex-col gap-1">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="w-full text-accent">
        <line x1={PAD_X} x2={W - PAD_X} y1={H - PAD_Y} y2={H - PAD_Y} stroke="var(--color-border)" />
        <text x={W - PAD_X} y={PAD_Y - 3} textAnchor="end" fontSize="9" fill="var(--color-muted)">{Math.round(hi)}</text>
        <text x={W - PAD_X} y={H - PAD_Y + 11} textAnchor="end" fontSize="9" fill="var(--color-muted)">{Math.round(lo)}</text>
        <path d={path} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {points.map((p, i) => (
          <circle key={p.week} cx={x(i)} cy={y(p.accuracy)} r={3 + Math.min(p.games, 6) / 2} fill="currentColor">
            <title>{`Semana del ${formatDayMonth(p.week)}: precisión ${n1(p.accuracy)} en ${p.games} partidas, ${n1(p.blundersPerGame)} errores graves por partida`}</title>
          </circle>
        ))}
      </svg>
      <figcaption className="flex justify-between text-xs text-muted">
        <span>Semana del {formatDayMonth(points[0]!.week)}</span>
        <span>
          Última: {Math.round(last.accuracy)} · {n1(last.blundersPerGame)} errores graves por partida
        </span>
      </figcaption>
      <p className="text-xs text-muted">El tamaño del punto marca cuántas partidas tuvo esa semana (hasta 6).</p>
    </figure>
  )
}
