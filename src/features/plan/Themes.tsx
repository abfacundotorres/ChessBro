import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { THEME_REF, THEMES } from '../../content/themeInfo'
import { db } from '../../data/db'
import { useStyle } from '../../data/style'
import { loadThemes } from '../../data/themes'
import { MIN_NEW, ranked, themeStats, themeVerdict, type GameThemes, type ThemeVerdict } from '../../engine/themes'

const n2 = (x: number) => x.toFixed(2).replace('.', ',')
const VERDICT: Record<Exclude<ThemeVerdict, 'pocas'>, { text: string; cls: string }> = {
  baja: { text: 'Mejoró', cls: 'text-accent' },
  sube: { text: 'Empeoró', cls: 'text-rival' },
  faltan: { text: 'Faltan partidas para saberlo', cls: 'text-muted' },
  igual: { text: 'Sin cambio claro', cls: 'text-muted' },
}

/** Qué situaciones te cuestan más, y si cambian en tus partidas nuevas contra tu punto de partida. */
export function Themes() {
  const juego = useStyle() === 'juego'
  const stamp = useLiveQuery(async () => (await db.games.toArray()).filter((g) => g.analysis).map((g) => `${g.id}:${g.analysis!.analyzedAt}`).join(), [])
  const [games, setGames] = useState<GameThemes[] | null>(null)
  useEffect(() => {
    if (stamp === undefined) return
    let live = true
    loadThemes()
      .then((g) => live && setGames(g))
      .catch((e: unknown) => console.error(e))
    return () => {
      live = false
    }
  }, [stamp])
  if (!games) return <p className="text-sm text-muted">Mirando tus partidas…</p>

  const enough = games.length >= MIN_NEW
  const now = themeStats(games)
  const shown = enough ? now : THEME_REF.themes
  const order = ranked(shown)
  const top = shown[order[0]!].cost || 1

  return (
    <div className="flex flex-col gap-3 text-sm">
      <p>
        {enough
          ? `Tus últimas ${games.length} partidas nuevas, comparadas con ${THEME_REF.games} que sirven de punto de partida.`
          : `Punto de partida: ${THEME_REF.games} partidas tuyas. Para saber si algo cambió hacen falta ${MIN_NEW} partidas nuevas analizadas y tenés ${games.length}.`}
      </p>
      <ol className="flex flex-col gap-2">
        {order.map((t, i) => {
          const info = THEMES[t]
          const v = themeVerdict(THEME_REF.themes[t], THEME_REF.games, now[t], games.length)
          const to = !info.mode ? '/taller' : juego ? `/aventura/vista/${info.mode}` : '/rutina'
          return (
            <li key={t} className="rounded-xl border border-border p-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-semibold leading-tight">{info.label}</span>
                <span className="shrink-0 tabular-nums">
                  {n2(shown[t].perGame)} <span className="text-xs text-muted">por partida</span>
                </span>
              </div>
              <span className="mt-1 block h-2 rounded-full bg-surface-2">
                <span className="block h-full rounded-full bg-rival" style={{ width: `${(100 * shown[t].cost) / top}%` }} />
              </span>
              {v !== 'pocas' && (
                <p className="mt-1">
                  <span className={`font-semibold ${VERDICT[v].cls}`}>{VERDICT[v].text}</span> <span className="text-muted">(antes, {n2(THEME_REF.themes[t].perGame)})</span>
                </p>
              )}
              {i < 3 && (
                <>
                  <p className="mt-1 text-muted">{info.tip}</p>
                  <Link to={to} className="btn mt-2 flex items-center justify-center">
                    {juego || !info.mode ? info.train : 'La rutina'}
                  </Link>
                </>
              )}
            </li>
          )
        })}
      </ol>
      <p className="text-xs text-muted">
        La barra muestra cuántas chances de ganar te cuesta cada situación; las tres primeras son las que más conviene entrenar. Un mismo error puede contar en más de una. «Mejoró» o «Empeoró» aparece solo si el azar daría esa diferencia 1 vez de cada 100. No cuentan las imprecisiones ni las partidas contra ChessBro.
      </p>
    </div>
  )
}
