import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { THEMES } from '../../content/themeInfo'
import type { GameRecord } from '../../data/db'
import { importGames } from '../../data/importGames'
import { importUsers, markReplayed, nextReplay } from '../../data/lastGame'
import { useStyle } from '../../data/style'
import { formatDayMonth, toDateStr } from '../../engine/dates'
import { sanToFigurine } from '../../engine/game'
import { costliestTheme, replayMoments, type ReplayMoment } from '../../engine/lastGame'
import { FOCUS } from '../../engine/patterns'
import { Trainer, type TrainerItem, type TrainerLabels } from '../workshop/Trainer'
import { resultText } from './Games'
import { runAnalysis } from './runAnalysis'

const LABELS: TrainerLabels = { prompt: '¿Qué jugarías acá?', usual: 'Esa es la que jugaste en la partida. Buscá otra.', before: 'En la partida jugaste:' }
const BEFORE: Record<ReplayMoment['before'], string> = { ganando: 'ibas ganando', pareja: 'la partida estaba pareja', perdiendo: 'ibas abajo, pero seguía en juego' }
/** Tope de espera a los sitios: con mala señal se sigue con lo ya guardado. */
const IMPORT_MS = 20_000

type State =
  | { step: 'trayendo' }
  | { step: 'analizando'; game: GameRecord; done: number; total: number }
  | { step: 'lista'; game: GameRecord }
  | { step: 'nada'; noUser: boolean }
  | { step: 'error'; text: string }

/** «Tu última partida»: la trae, la analiza y te hace rejugar los momentos que más costaron. */
export function LastGame() {
  const [turn, setTurn] = useState(0)
  return (
    <div className="flex flex-col gap-3">
      <Link to="/partidas" className="back-link self-start">
        ← Partidas
      </Link>
      <h1 className="text-2xl font-bold">Tu última partida</h1>
      <Run key={turn} fetchFirst={turn === 0} onAgain={() => setTurn((t) => t + 1)} />
    </div>
  )
}

function Run({ fetchFirst, onAgain }: { fetchFirst: boolean; onAgain: () => void }) {
  const [state, setState] = useState<State>({ step: 'trayendo' })
  const [note, setNote] = useState<string | null>(null)
  const navigate = useNavigate()

  useEffect(() => {
    const ctrl = new AbortController()
    const { signal } = ctrl
    async function run() {
      const users = await importUsers()
      if (signal.aborted) return
      const noUser = !users.lichess && !users.chesscom
      if (fetchFirst && !noUser) {
        const ctrlFetch = new AbortController()
        const timer = setTimeout(() => ctrlFetch.abort(), IMPORT_MS)
        const stop = () => ctrlFetch.abort()
        signal.addEventListener('abort', stop, { once: true })
        const r = await importGames(users, { max: 10, signal: ctrlFetch.signal })
        clearTimeout(timer)
        if (signal.aborted) return
        if (r.notes.length > 0) setNote(`${r.notes.join(' ')} Sigo con lo que ya está guardado.`)
      }
      const game = await nextReplay()
      if (signal.aborted) return
      if (!game) return setState({ step: 'nada', noUser })
      if (game.analysis) return setState({ step: 'lista', game })
      setState({ step: 'analizando', game, done: 0, total: game.moves.length + 1 })
      const r = await runAnalysis(game, (done, total) => !signal.aborted && setState({ step: 'analizando', game, done, total }), signal)
      if (!signal.aborted) setState({ step: 'lista', game: r.game })
    }
    run().catch((e: unknown) => {
      if (signal.aborted) return
      console.error(e)
      setState({ step: 'error', text: e instanceof Error ? e.message : 'Error desconocido' })
    })
    return () => ctrl.abort()
  }, [fetchFirst])

  const notice = note && (
    <p className="rounded-2xl bg-surface p-3 text-sm text-muted" role="status">
      {note}
    </p>
  )

  if (state.step === 'trayendo') return <p className="rounded-3xl bg-surface p-8 text-center text-muted">Buscando tu última partida…</p>
  if (state.step === 'error')
    return (
      <>
        {notice}
        <p role="alert">No se pudo analizar la partida. ({state.text})</p>
        <button type="button" className="btn-primary" onClick={onAgain}>
          Probar de nuevo
        </button>
      </>
    )
  if (state.step === 'nada')
    return (
      <>
        {notice}
        <section className="flex flex-col gap-3 rounded-3xl bg-surface p-5 text-center">
          <p className="font-semibold">{state.noUser ? 'Primero, tu usuario' : 'No hay partidas sin repasar'}</p>
          <p className="text-sm text-muted">{state.noUser ? 'Cargá tu usuario de Chess.com o Lichess en Partidas y volvé.' : 'Jugá una partida y volvé: la traigo y la vemos.'}</p>
          <Link to="/partidas" className="btn-primary flex items-center justify-center">
            Ir a Partidas
          </Link>
        </section>
      </>
    )

  const { game } = state
  if (state.step === 'analizando')
    return (
      <>
        {notice}
        <Header game={game} />
        <section className="flex flex-col gap-3 rounded-3xl bg-surface p-5 text-sm">
          <p aria-live="polite">Buscando los momentos que más costaron…</p>
          <div className="h-2 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-label="Análisis" aria-valuenow={state.done} aria-valuemax={state.total}>
            <div className="h-full bg-accent transition-[width]" style={{ width: `${(100 * state.done) / state.total}%` }} />
          </div>
          <p className="text-muted">Puede tardar un par de minutos. Mientras tanto: ¿en qué jugada creés que se definió?</p>
          <button type="button" className="btn" onClick={() => void navigate('/partidas')}>
            Cancelar
          </button>
        </section>
      </>
    )
  return (
    <>
      {notice}
      <Header game={game} />
      <Replay game={game} onAgain={onAgain} />
    </>
  )
}

function Header({ game }: { game: GameRecord }) {
  const rival = game.me === 'w' ? game.black : game.white
  return (
    <p className="text-sm text-muted">
      {resultText(game).text} contra {rival.name} · {formatDayMonth(toDateStr(new Date(game.createdAt)))}
    </p>
  )
}

const itemOf = (game: GameRecord, m: ReplayMoment): TrainerItem => {
  const e = m.error
  return {
    id: `${game.id}:${e.ply}`,
    fen: e.fenBefore,
    color: game.me,
    title: `Tu jugada ${Number(e.fenBefore.split(' ')[5])}`,
    context: `En ese momento, ${BEFORE[m.before]}.`,
    prev: e.prevUci ? { from: e.prevUci.slice(0, 2), to: e.prevUci.slice(2, 4) } : null,
    best: { uci: e.bestUci, san: e.bestSan },
    alt: [],
    bestCp: m.bestCp,
    usual: [e.san],
    refute: m.line.length > 0 ? `Lo que podía seguir: ${m.line.map(sanToFigurine).join(' ')}` : undefined,
    why: m.why,
  }
}

function Replay({ game, onAgain }: { game: GameRecord; onAgain: () => void }) {
  const { summary, evals } = game.analysis!
  const [moments] = useState(() => replayMoments(summary, evals))
  const [items] = useState(() => moments.map((m) => itemOf(game, m)))
  if (items.length === 0) return <Takeaway game={game} moments={moments} clean={0} onAgain={onAgain} />
  return <Trainer items={items} labels={LABELS} save={() => undefined} end={(clean) => <Takeaway game={game} moments={moments} clean={clean} onAgain={onAgain} />} />
}

/** Con qué quedarse: una sola cosa para mirar y dónde entrenarla. */
function Takeaway({ game, moments, clean, onAgain }: { game: GameRecord; moments: ReplayMoment[]; clean: number; onAgain: () => void }) {
  const { summary, evals } = game.analysis!
  const juego = useStyle() === 'juego'
  const [more, setMore] = useState(false)
  useEffect(() => {
    let alive = true
    markReplayed(game.id, toDateStr(new Date()))
      .then(() => nextReplay())
      .then((g) => alive && setMore(g !== null))
      .catch((e: unknown) => console.error(e))
    return () => {
      alive = false
    }
  }, [game.id])

  const theme = costliestTheme(moments, evals)
  const info = theme && THEMES[theme]
  const worst = [...moments].sort((a, b) => b.error.winLoss - a.error.winLoss)[0]
  const tip = info ? info.tip : worst && FOCUS[worst.error.kind].advice
  const to = !info ? null : !info.mode ? '/taller' : juego ? `/aventura/vista/${info.mode}` : '/rutina'
  return (
    <section className="flex flex-col gap-3 rounded-3xl bg-surface p-5" aria-label="Con qué quedarte">
      {moments.length === 0 ? (
        <>
          <p className="text-lg font-semibold">Sin errores serios</p>
          <p className="text-sm text-muted">Precisión: {summary.accuracy}%. No encontré ninguna jugada tuya que cambiara la partida.</p>
        </>
      ) : (
        <>
          <p className="text-lg font-semibold">
            {clean} de {moments.length} a la primera
          </p>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-accent">Con qué quedarte</p>
            {info && <p className="font-semibold">{info.label}</p>}
            <p className="text-sm">{tip}</p>
          </div>
          {info && to && (
            <Link to={to} className="btn-primary flex items-center justify-center">
              Entrenarlo: {juego || !info.mode ? info.train : 'La rutina'}
            </Link>
          )}
        </>
      )}
      <Link to={`/partidas/${encodeURIComponent(game.id)}${worst ? `?ply=${worst.error.ply}` : ''}`} className="btn flex items-center justify-center">
        Ver la partida completa
      </Link>
      {more && (
        <button type="button" className="btn" onClick={onAgain}>
          Repasar otra reciente
        </button>
      )}
    </section>
  )
}
