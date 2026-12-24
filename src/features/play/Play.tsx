import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import { db } from '../../data/db'
import { getSetting, setSetting } from '../../data/games'
import { clearPlay, getAdaptiveOn, getPoints, loadPlay, savePlay, setAdaptiveOn, setPoints, type PlayState } from '../../data/play'
import { DEFAULT_POINTS, MAX_POINTS, MIN_POINTS, STEP_POINTS, clampPoints, levelAt } from '../../engine/opponent'
import { PlayGame } from './PlayGame'
import { PlayStats } from './PlayStats'
import { useStyle } from '../../data/style'
import { getMissionProgress } from '../../data/missions'
import { MISSIONS } from '../../content/missions'
import { Guide } from '../../ui/Guides'

const TEACH_KEY = 'play.teach'
const BRAKE_KEY = 'play.brake'

export function Play() {
  const [session, setSession] = useState<PlayState | null | 'cargando'>('cargando')
  const [saved, setSaved] = useState<PlayState | null>(null)

  useEffect(() => {
    let alive = true
    void loadPlay().then((s) => {
      if (!alive) return
      setSaved(s)
      setSession(null)
    })
    return () => {
      alive = false
    }
  }, [])

  if (session === 'cargando') return <p className="text-muted">Cargando…</p>
  if (session) return <PlayGame key={session.startedAt} initial={session} onExit={() => setSession(null)} />
  return <Setup saved={saved} onResume={() => setSession(saved)} onStart={(s) => void savePlay(s).then(() => { setSaved(null); setSession(s) })} onDiscard={() => void clearPlay().then(() => setSaved(null))} />
}

function Setup({ saved, onResume, onStart, onDiscard }: { saved: PlayState | null; onResume: () => void; onStart: (s: PlayState) => void; onDiscard: () => void }) {
  const savedPoints = useLiveQuery(() => getPoints(), [], DEFAULT_POINTS)
  const savedAdaptive = useLiveQuery(() => getAdaptiveOn(), [], true)
  const teach = useLiveQuery(async () => (await getSetting(TEACH_KEY)) !== 'off', [], true)
  const brake = useLiveQuery(async () => (await getSetting(BRAKE_KEY)) !== 'off', [], true)
  const games = useLiveQuery(() => db.games.where('id').startsWith('app-').count(), [], 0)
  const [pickPoints, setPickPoints] = useState<number | null>(null)
  const [pickAdaptive, setPickAdaptive] = useState<boolean | null>(null)
  const points = pickPoints ?? savedPoints
  const adaptive = pickAdaptive ?? savedAdaptive
  const lv = levelAt(points)
  const bump = (d: number) => setPickPoints(clampPoints(points + d))
  const [color, setColor] = useState<'w' | 'b' | 'random'>('w')
  const juego = useStyle() === 'juego'
  const missions = useLiveQuery(() => getMissionProgress(), [], {} as Record<string, number>)

  function start() {
    void setPoints(points)
    void setAdaptiveOn(adaptive)
    const me = color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : color
    onStart({ startedAt: Date.now(), points, me, moves: [], ...(adaptive ? { adaptive: true } : {}) })
  }

  return (
    <div className="flex flex-col gap-4">
      <header>
        <h1 className="text-3xl font-bold">Jugar</h1>
        <p className="text-sm text-muted">Una partida contra ChessBro. Después de cada jugada tuya te dice cómo salió y por qué.</p>
      </header>

      {juego && (
        <Link to="/misiones" className="flex min-h-16 items-center gap-3 rounded-2xl bg-surface p-3 active:scale-[0.99]">
          <Guide name="caballo" size={52} />
          <span className="min-w-0 flex-1">
            <span className="block font-semibold leading-tight">Misiones con guía</span>
            <span className="block text-sm text-muted">Partidas cortas con un objetivo: dar mate, coronar, ganar una pieza.</span>
          </span>
          <span className="shrink-0 text-sm tabular-nums text-muted">
            {MISSIONS.filter((m) => (missions[m.id] ?? 0) > 0).length}/{MISSIONS.length}
          </span>
        </Link>
      )}

      {saved && (
        <section className="flex flex-col gap-2 rounded-2xl bg-surface p-4" aria-label="Partida en curso">
          <p className="text-sm">
            <span className="font-semibold">Tenés una partida sin terminar</span> · dificultad {saved.points} · {saved.moves.length} {saved.moves.length === 1 ? 'jugada' : 'jugadas'}.
          </p>
          <div className="flex gap-2">
            <button type="button" className="btn-primary flex-1" onClick={onResume}>
              Seguir
            </button>
            <button type="button" className="btn flex-1" onClick={() => window.confirm('Se descarta la partida sin terminar. ¿Seguimos?') && onDiscard()}>
              Descartar
            </button>
          </div>
        </section>
      )}

      <section aria-labelledby="lvl" className="flex flex-col gap-3 rounded-2xl bg-surface p-4">
        <h2 id="lvl" className="font-semibold">
          Dificultad del rival
        </h2>
        <p className="text-center" aria-live="polite">
          <span className="text-4xl font-bold tabular-nums">{points}</span>
          <span className="block text-sm text-muted">
            cerca de «{lv.name}» · {lv.blurb}
          </span>
        </p>
        <input
          type="range"
          min={MIN_POINTS}
          max={MAX_POINTS}
          step={STEP_POINTS}
          value={points}
          onChange={(e) => setPickPoints(clampPoints(Number(e.target.value)))}
          aria-label="Dificultad del rival"
          aria-valuetext={`${points}, cerca de ${lv.name}`}
          className="h-12 w-full accent-[var(--color-accent)]"
        />
        <div className="grid grid-cols-4 gap-2">
          {([-100, -25, 25, 100] as const).map((d) => (
            <button key={d} type="button" className="btn tabular-nums" disabled={clampPoints(points + d) === points} onClick={() => bump(d)} aria-label={`${d > 0 ? 'Subir' : 'Bajar'} ${Math.abs(d)} puntos`}>
              {d > 0 ? `+${d}` : `−${-d}`}
            </button>
          ))}
        </div>
        <label className="flex min-h-12 items-center justify-between gap-3">
          <span>
            <span className="font-semibold">Adaptativo</span>
            <span className="block text-sm text-muted">
              {adaptive ? 'Sube 50 puntos por victoria y baja 50 por derrota (25 si ganaste con muchas ayudas). Lo que ves es donde arranca.' : 'Fijo: la dificultad queda donde la pongas.'}
            </span>
          </span>
          <input type="checkbox" className="size-6 shrink-0 accent-[var(--color-accent)]" checked={adaptive} onChange={(e) => setPickAdaptive(e.target.checked)} />
        </label>
        <p className="text-xs text-muted">
          Es una escala propia de ChessBro (400 a 1800), <span className="font-semibold">no un Elo de Chess.com</span>. Solo se midió que cada uno de los 6 niveles de referencia (400, 600, 800, 1000, 1400, 1800) le gana al anterior; entre medio, los valores se interpolan y un paso de 25 puede no notarse. Con ~500–600 en Chess.com, probá desde 600 a 800.
        </p>
      </section>

      <section aria-labelledby="col">
        <h2 id="col" className="mb-2 font-semibold">
          Tu color
        </h2>
        <div role="radiogroup" aria-labelledby="col" className="grid grid-cols-3 gap-2">
          {(
            [
              ['w', 'Blancas'],
              ['b', 'Negras'],
              ['random', 'Al azar'],
            ] as const
          ).map(([k, label]) => (
            <button key={k} type="button" role="radio" aria-checked={color === k} className={color === k ? 'btn-primary' : 'btn'} onClick={() => setColor(k)}>
              {label}
            </button>
          ))}
        </div>
      </section>

      <label className="flex min-h-12 items-center justify-between gap-3 rounded-xl bg-surface p-3">
        <span>
          <span className="font-semibold">Avisos después de cada jugada</span>
          <span className="block text-sm text-muted">Si los apagás, jugás «a ciegas»; el análisis queda igual al final.</span>
        </span>
        <input type="checkbox" className="size-6 accent-[var(--color-accent)]" checked={teach} onChange={(e) => void setSetting(TEACH_KEY, e.target.checked ? 'on' : 'off')} />
      </label>

      <label className="flex min-h-12 items-center justify-between gap-3 rounded-xl bg-surface p-3">
        <span>
          <span className="font-semibold">Freno de mano</span>
          <span className="block text-sm text-muted">Si tu jugada deja material en el aire, te frena antes de confirmarla. No te dice qué es, y a veces frena una jugada segura.</span>
        </span>
        <input type="checkbox" className="size-6 shrink-0 accent-[var(--color-accent)]" checked={brake} onChange={(e) => void setSetting(BRAKE_KEY, e.target.checked ? 'on' : 'off')} />
      </label>

      <button type="button" className="btn-primary" onClick={start}>
        Empezar partida
      </button>
      <PlayStats />
      {games > 0 && (
        <p className="text-center text-sm text-muted">
          Jugaste {games} {games === 1 ? 'partida' : 'partidas'} contra ChessBro. Las ves en <Link to="/partidas" className="underline">Partidas</Link>.
        </p>
      )}
    </div>
  )
}

export { TEACH_KEY, BRAKE_KEY }
