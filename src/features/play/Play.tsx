import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import { db } from '../../data/db'
import { getSetting, setSetting } from '../../data/games'
import { adaptiveLevelNow, clearPlay, loadPlay, savePlay, type PlayState } from '../../data/play'
import { DEFAULT_LEVEL, LEVELS, levelById } from '../../engine/opponent'
import { PlayGame } from './PlayGame'

const TEACH_KEY = 'play.teach'
const LEVEL_KEY = 'play.level'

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
  const lastLevel = useLiveQuery(() => getSetting(LEVEL_KEY), [])
  const teach = useLiveQuery(async () => (await getSetting(TEACH_KEY)) !== 'off', [], true)
  const games = useLiveQuery(() => db.games.where('id').startsWith('app-').count(), [], 0)
  const adaptiveNow = useLiveQuery(() => adaptiveLevelNow(), [], DEFAULT_LEVEL)
  const [pick, setPick] = useState<number | 'adaptive' | null>(null)
  const [color, setColor] = useState<'w' | 'b' | 'random'>('w')
  const chosen: number | 'adaptive' = pick ?? (lastLevel && lastLevel !== 'adaptive' ? Number(lastLevel) : 'adaptive')

  function start() {
    void setSetting(LEVEL_KEY, String(chosen))
    const adaptive = chosen === 'adaptive'
    const me = color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : color
    onStart({ startedAt: Date.now(), level: adaptive ? adaptiveNow : chosen, me, moves: [], ...(adaptive ? { adaptive: true } : {}) })
  }

  return (
    <div className="flex flex-col gap-4">
      <header>
        <h1 className="text-3xl font-bold">Jugar</h1>
        <p className="text-sm text-muted">Una partida contra ChessBro. Después de cada jugada tuya te dice cómo salió y por qué.</p>
      </header>

      {saved && (
        <section className="flex flex-col gap-2 rounded-2xl bg-surface p-4" aria-label="Partida en curso">
          <p className="text-sm">
            <span className="font-semibold">Tenés una partida sin terminar</span> · nivel {levelById(saved.level).name} · {saved.moves.length} {saved.moves.length === 1 ? 'jugada' : 'jugadas'}.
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

      <section aria-labelledby="lvl">
        <h2 id="lvl" className="mb-2 font-semibold">
          Nivel del rival
        </h2>
        <div role="radiogroup" aria-labelledby="lvl" className="flex flex-col gap-2">
          <button
            type="button"
            role="radio"
            aria-checked={chosen === 'adaptive'}
            onClick={() => setPick('adaptive')}
            className={`min-h-12 rounded-xl border-2 p-3 text-left ${chosen === 'adaptive' ? 'border-accent bg-surface-2' : 'border-transparent bg-surface'}`}
          >
            <span className="font-semibold">Adaptativo · ahora nivel {adaptiveNow} ({levelById(adaptiveNow).name})</span>
            <span className="block text-sm text-muted">Sube o baja solo según cómo te vaya: dos victorias seguidas suben, dos derrotas seguidas bajan.</span>
          </button>
          {LEVELS.map((l) => (
            <button
              key={l.id}
              type="button"
              role="radio"
              aria-checked={chosen === l.id}
              onClick={() => setPick(l.id)}
              className={`min-h-12 rounded-xl border-2 p-3 text-left ${chosen === l.id ? 'border-accent bg-surface-2' : 'border-transparent bg-surface'}`}
            >
              <span className="font-semibold">
                {l.id}. {l.name}
              </span>
              <span className="block text-sm text-muted">{l.blurb}</span>
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">Los niveles son aproximados y no equivalen a un Elo de Chess.com: cada uno le gana al anterior, nada más. Con ~500–600 en Chess.com, probá el 2 o el 3.</p>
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

      <button type="button" className="btn-primary" onClick={start}>
        Empezar partida
      </button>
      {games > 0 && (
        <p className="text-center text-sm text-muted">
          Jugaste {games} {games === 1 ? 'partida' : 'partidas'} contra ChessBro. Las ves en <Link to="/partidas" className="underline">Partidas</Link>.
        </p>
      )}
    </div>
  )
}

export { TEACH_KEY }
