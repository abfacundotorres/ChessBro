import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import { db } from '../../data/db'
import { formatDayMonth } from '../../engine/dates'
import { hangingMoves, hangingStats, hangingVerdict, hangingWeeks, MIN_HALF, type HangingGame } from '../../engine/hanging'
import { MIN_WEEK_GAMES } from '../../engine/trend'
import { useStyle } from '../../data/style'

const WEEKS_SHOWN = 8
const LAST_BRAKES = 5
const n1 = (x: number) => x.toFixed(1).replace('.', ',')

/** Cuántas piezas dejás en el aire por partida, semana a semana y por tramo. Solo partidas reales: contra la app hay ayudas. */
export function Hanging() {
  const juego = useStyle() === 'juego'
  const data = useLiveQuery(async () => {
    const all = (await db.games.toArray()).sort((a, b) => a.createdAt - b.createdAt)
    return {
      games: all.filter((g) => g.analysis && g.source !== 'app').map((g): HangingGame => ({ createdAt: g.createdAt, moves: hangingMoves(g.analysis!.summary) })),
      brakes: all.flatMap((g) => (g.play?.brake ? [g.play.brake.real] : [])).slice(-LAST_BRAKES),
    }
  }, [])
  if (!data) return null
  const { games, brakes } = data
  const s = hangingStats(games)
  const v = hangingVerdict(games)
  const weeks = hangingWeeks(games).filter((w) => w.games >= MIN_WEEK_GAMES).slice(-WEEKS_SHOWN)
  const top = Math.max(1, ...weeks.map((w) => w.perGame))
  const topStretch = Math.max(0.01, ...s.stretches.map((x) => x.perGame))
  const text =
    v.kind === 'poca-muestra'
      ? `Todavía es pronto para saber si baja: hacen falta ${2 * MIN_HALF} partidas analizadas y tenés ${games.length}.`
      : v.kind === 'sin-cambio'
        ? `Sin cambio claro: ${n1(v.recent)} en las últimas ${v.n} partidas y ${n1(v.previous)} en las ${v.n} anteriores. Esa diferencia puede ser suerte.`
        : v.kind === 'baja'
          ? `Está bajando: ${n1(v.recent)} en las últimas ${v.n} partidas contra ${n1(v.previous)} en las ${v.n} anteriores.`
          : `Está subiendo: ${n1(v.recent)} en las últimas ${v.n} partidas contra ${n1(v.previous)} en las ${v.n} anteriores.`

  return (
    <div className="flex flex-col gap-3 text-sm">
      {games.length === 0 ? (
        <p className="text-muted">Cuando importes y analices partidas, acá vas a ver cuántas piezas dejás en el aire por partida.</p>
      ) : (
        <>
          <p>
            <span className="text-3xl font-bold tabular-nums">{n1(s.perGame)}</span> por partida, en {games.length} {games.length === 1 ? 'partida analizada' : 'partidas analizadas'}. Sin ninguna: {Math.round(s.clean * 100)}%.
          </p>
          <p>{text}</p>
          {weeks.length > 0 && (
            <div>
              <h3 className="mb-1 font-semibold">Por semana</h3>
              <ul className="flex flex-col gap-1">
                {weeks.map((w) => (
                  <Row key={w.week} label={formatDayMonth(w.week)} value={w.perGame} max={top} note={`${w.games} part.`} />
                ))}
              </ul>
            </div>
          )}
          <div>
            <h3 className="mb-1 font-semibold">En qué momento</h3>
            <ul className="flex flex-col gap-1">
              {s.stretches.map((x) => (
                <Row key={x.label} label={x.label} value={x.perGame} max={topStretch} wide />
              ))}
            </ul>
          </div>
        </>
      )}
      {brakes.length > 0 && (
        <p>
          Contra ChessBro, el freno de mano te paró en serio, de la más vieja a la más nueva: <span className="font-semibold tabular-nums">{brakes.join(' · ')}</span>. La meta es cero.
        </p>
      )}
      <p className="text-xs text-muted">
        Cuenta los errores «Pieza colgada» de tus partidas de Lichess y Chess.com, sin las imprecisiones. De referencia: en las 600 que se revisaron en diciembre de 2026, con un análisis algo más liviano, dio 0,95 por partida. Las partidas contra ChessBro no entran porque ahí tenés ayudas.
      </p>
      {juego && (
        <Link to="/aventura/vista/jugar" className="btn flex items-center justify-center">
          Practicar con «¿La jugás?»
        </Link>
      )}
    </div>
  )
}

function Row({ label, value, max, note, wide }: { label: string; value: number; max: number; note?: string; wide?: boolean }) {
  return (
    <li className="flex items-center gap-2 tabular-nums">
      <span className={`shrink-0 text-muted ${wide ? 'w-36' : 'w-14'}`}>{label}</span>
      <span className="h-3 min-w-0 flex-1 rounded-r bg-surface-2">
        <span className="block h-full rounded-r bg-rival" style={{ width: `${(100 * value) / max}%` }} />
      </span>
      <span className="w-8 shrink-0 text-right font-semibold">{n1(value)}</span>
      {note && <span className="w-14 shrink-0 text-right text-xs text-muted">{note}</span>}
    </li>
  )
}
