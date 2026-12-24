import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { routineRound, type RoutineSpot } from '../../content/routine'
import { loadRoutine, markSeen } from '../../data/ownScans'
import { finishRoutine, getRoutine, recordRoutine } from '../../data/routine'
import { useStyle } from '../../data/style'
import { winPercent } from '../../engine/analysis'
import { toDateStr } from '../../engine/dates'
import { isGoodAlternative } from '../../engine/gameCards'
import { checkSquareOf, sanToFigurine, tryMove, type MoveInput } from '../../engine/game'
import { explainGood, explainMiss, moveOf, QUESTIONS, routineStats, type RoutineMiss } from '../../engine/routine'
import { ENGINE_CHECK_MS, evaluateWithin } from '../../lib/stockfish'
import { Board } from '../../ui/Board'
import { Speak } from '../../ui/Speak'

const NUMBERS = [1, 2, 3] as const
const GAME_FOR = { 1: '/aventura/vista/cuidar', 2: '/aventura/vista/cobrar', 3: '/aventura/vista/jugar' } as const

/** «La rutina»: seis posiciones de tus partidas, sin decir qué hay que ver. */
export function Routine() {
  const [n, setN] = useState(0)
  const [round, setRound] = useState<{ n: number; spots: RoutineSpot[] } | null>(null)
  useEffect(() => {
    let alive = true
    void loadRoutine()
      .catch((e: unknown) => (console.error(e), routineRound()))
      .then((spots) => alive && setRound({ n, spots }))
    return () => {
      alive = false
    }
  }, [n])
  return (
    <div className="flex flex-col gap-3">
      <Link to="/" className="back-link self-start">
        ← Hoy
      </Link>
      {round?.n === n ? <Round key={n} spots={round.spots} onAgain={() => setN(n + 1)} /> : <p className="text-muted">Cargando…</p>}
    </div>
  )
}

interface Shown {
  san: string
  fen: string
  from: string
  to: string
  state: 'mirando' | 'bien' | 'mal' | 'sin-motor'
  text: string
  miss?: RoutineMiss
}

function Round({ spots, onAgain }: { spots: RoutineSpot[]; onAgain: () => void }) {
  const [i, setI] = useState(0)
  const [right, setRight] = useState(0)
  const [tried, setTried] = useState(false)
  const [shown, setShown] = useState<Shown | null>(null)
  const [solution, setSolution] = useState(false)
  const spot = spots[i]
  if (!spot) return <Result right={right} total={spots.length} onAgain={onAgain} />

  function log(result: string) {
    if (tried) return
    setTried(true)
    if (result === 'o') setRight(right + 1)
    const last = i + 1 === spots.length
    void Promise.all([recordRoutine(result), markSeen(spot!.id), last ? finishRoutine(toDateStr(new Date())) : null]).catch((e: unknown) => console.error(e))
  }

  function onMove(m: MoveInput): boolean {
    if (shown || solution) return false
    const mv = tryMove(spot!.fen, m)
    if (!mv) return false
    const base = { san: mv.san, fen: mv.fen, from: mv.from, to: mv.to }
    const finish = (ok: boolean) => {
      if (ok) {
        setShown({ ...base, state: 'bien', text: explainGood(spot!.fen, mv.san, spot!.best, spot!.line) })
        log('o')
      } else {
        const miss = explainMiss(spot!.fen, mv.san, spot!.best, spot!.line)
        setShown({ ...base, state: 'mal', text: miss.text, miss })
        log(String(miss.q))
      }
    }
    if (mv.san === spot!.best || mv.san.endsWith('#')) finish(true)
    else if (spot!.ok) finish(spot!.ok.includes(mv.san))
    else {
      setShown({ ...base, state: 'mirando', text: 'Consultando al motor…' })
      void evaluateWithin(mv.fen, 12, ENGINE_CHECK_MS)
        .then((e) => finish(isGoodAlternative(spot!.cp ?? 0, e.score, winPercent)))
        .catch((e: unknown) => {
          console.error(e)
          setShown({ ...base, state: 'sin-motor', text: 'El motor no respondió, así que esta no cuenta.' })
        })
    }
    return true
  }

  function next() {
    // Si el motor falló en la última, igual queda hecha la tanda.
    if (!tried && i + 1 === spots.length) void finishRoutine(toDateStr(new Date())).catch((e: unknown) => console.error(e))
    setI(i + 1)
    setTried(false)
    setShown(null)
    setSolution(false)
  }

  const best = solution ? moveOf(spot.fen, spot.best) : null
  const fen = best?.fen ?? shown?.fen ?? spot.fen
  const q = shown?.miss?.q ?? 0
  const arrow = !solution && shown?.miss?.arrow
  // «¿Qué hay gratis?» se ve en la posición de antes; el resto, después de tu jugada.
  const boardFen = q === 2 && !solution ? spot.fen : fen
  const closed = solution || shown?.state === 'bien' || shown?.state === 'sin-motor'
  return (
    <>
      <header>
        <p className="text-xs text-muted tabular-nums">
          {i + 1} de {spots.length} · jugás con {spot.color === 'w' ? 'blancas' : 'negras'}
        </p>
        <h1 className="text-lg font-bold leading-tight">Te toca. Hacete las tres preguntas y jugá.</h1>
      </header>
      <Board
        key={spot.id}
        fen={boardFen}
        orientation={spot.color === 'w' ? 'white' : 'black'}
        lastMove={best ?? (q === 2 ? null : shown)}
        checkSquare={checkSquareOf(boardFen)}
        movableColor={shown || solution ? null : spot.color}
        onMove={onMove}
        arrows={arrow ? [{ startSquare: arrow.from, endSquare: arrow.to, color: 'rgba(36, 120, 255, 0.85)' }] : undefined}
      />
      <ol className="flex flex-col gap-1 rounded-xl bg-surface p-3 text-sm">
        {NUMBERS.map((k) => (
          <li key={k} className={q === k && !solution ? 'font-semibold text-red-500' : ''}>
            {k}. {QUESTIONS[k]}
          </li>
        ))}
      </ol>
      {shown && (
        <section className={`note-in flex flex-col gap-2 rounded-xl border-l-4 bg-surface p-4 text-sm ${shown.state === 'mal' && !solution ? 'border-red-500' : 'border-accent'}`} aria-live="polite">
          {solution ? (
            <>
              <p className="font-semibold">La mejor era {sanToFigurine(spot.best)}</p>
              <p>{explainGood(spot.fen, spot.best, spot.best, spot.line)}</p>
              {spot.ok && spot.ok.length > 1 && <p className="text-muted">También servían: {spot.ok.filter((s) => s !== spot.best).slice(0, 4).map(sanToFigurine).join(', ')}{spot.ok.length > 5 ? ' y otras' : ''}.</p>}
            </>
          ) : (
            <>
              <p className="font-semibold">
                {shown.state === 'bien' ? '¡Bien! ' : shown.state === 'mal' ? (q ? `Faltó la pregunta ${q}. ` : 'No alcanza. ') : ''}
                {sanToFigurine(shown.san)}
              </p>
              <p>{shown.text}</p>
              {shown.state !== 'mirando' && <Speak text={shown.text} />}
            </>
          )}
          {closed && spot.game && (
            <Link to={`/partidas/${spot.game.id}?ply=${spot.game.ply}`} className="flex min-h-12 items-center text-muted underline">
              De tu partida contra {spot.game.rival}, jugada {Math.floor(spot.game.ply / 2) + 1}
            </Link>
          )}
          {closed ? (
            <button type="button" className="btn-primary" onClick={next}>
              {i + 1 === spots.length ? 'Ver resultado' : 'Siguiente'}
            </button>
          ) : (
            shown.state === 'mal' && (
              <div className="grid grid-cols-2 gap-2">
                <button type="button" className="btn-primary" onClick={() => setShown(null)}>
                  Probar otra
                </button>
                <button type="button" className="btn" onClick={() => setSolution(true)}>
                  Ver la buena
                </button>
              </div>
            )
          )}
        </section>
      )}
    </>
  )
}

function Result({ right, total, onAgain }: { right: number; total: number; onAgain: () => void }) {
  const log = useLiveQuery(() => getRoutine(), [])
  const juego = useStyle() === 'juego'
  const s = log ? routineStats(log.recent) : null
  return (
    <section className="flex flex-col gap-3 rounded-xl bg-surface p-5" aria-label="Resultado">
      <p className="text-center text-lg font-semibold">
        {right} de {total} a la primera
      </p>
      {s && s.total > 0 && (
        <div className="text-sm">
          <h2 className="mb-1 font-semibold">Lo que se te escapó en las últimas {s.total}</h2>
          <ul className="flex flex-col gap-1">
            {NUMBERS.map((k) => (
              <li key={k} className="flex justify-between gap-3">
                <span>
                  {k}. {QUESTIONS[k]}
                </span>
                <span className="font-semibold tabular-nums">{s.missed[k]}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-muted">{s.weakest ? `La que más te falta es la ${s.weakest}: arrancá por ahí en tu próxima partida.` : 'Todavía no hay una pregunta que se destaque.'}</p>
        </div>
      )}
      {juego && s?.weakest && (
        <Link to={GAME_FOR[s.weakest]} className="btn flex items-center justify-center">
          Practicar la pregunta {s.weakest}
        </Link>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className="btn" onClick={onAgain}>
          Otra tanda
        </button>
        <Link to="/" className="btn-primary flex items-center justify-center">
          Listo
        </Link>
      </div>
    </section>
  )
}
