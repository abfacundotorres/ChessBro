import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Chess } from 'chess.js'
import { Board } from '../../ui/Board'
import { MoveList } from '../../ui/MoveList'
import { Speak } from '../../ui/Speak'
import { db } from '../../data/db'
import { getSetting } from '../../data/games'
import { clearPlay, savePlay, saveFinishedGame, type PlayEnd, type PlayState } from '../../data/play'
import { checkSquareOf, replay, sanToFigurine, START_FEN, tryMove, type MoveInput } from '../../engine/game'
import { uciToMove } from '../../engine/puzzle'
import { KIND_LABELS, type MoveError, type PositionEval } from '../../engine/analysis'
import { coachAnswer } from '../../engine/commentary'
import { keyMoments, repeatedKind } from '../../engine/keyMoments'
import { chooseMove, levelAt } from '../../engine/opponent'
import type { AdaptiveUpdate } from '../../engine/adaptive'
import { feedbackFor, type Feedback } from '../../engine/playCoach'
import { getEngine } from '../../lib/stockfish'
import { terminalEval } from '../games/runAnalysis'
import { useStyle } from '../../data/style'
import { addBrake, brakeFor, brakeSummary, NO_BRAKES, type Brake } from '../../engine/brake'
import { Guide } from '../../ui/Guides'
import { BRAKE_KEY, TEACH_KEY } from './Play'

/** Profundidad de las evaluaciones que alimentan los avisos y el análisis guardado. */
const EVAL_DEPTH = 12
const EVAL_TIMEOUT_MS = 20_000
const REPLY_DELAY_MS = 350
/** Tope del freno de mano: si el motor tarda más, la jugada se hace sin frenar. */
const BRAKE_TIMEOUT_MS = 6_000

const uciOf = (m: MoveInput) => `${m.from}${m.to}${m.promotion ?? ''}`
const legalUcis = (fen: string) => new Chess(fen).moves({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? ''))

const TONE_BORDER: Record<Feedback['tone'], string> = {
  best: 'border-accent',
  good: 'border-accent',
  inaccuracy: 'border-rival',
  mistake: 'border-red-500',
  blunder: 'border-red-500',
}

export function PlayGame({ initial, onExit }: { initial: PlayState; onExit: () => void }) {
  const level = levelAt(initial.points)
  const me = initial.me
  const [moves, setMoves] = useState<string[]>(initial.moves)
  const [feedback, setFeedback] = useState<{ ply: number; fb: Feedback; fenBefore: string } | 'pensando' | null>(null)
  const [showBest, setShowBest] = useState(false)
  const [hint, setHint] = useState<string | null>(null)
  const [error, setError] = useState(false)
  const [retry, setRetry] = useState(0)
  const [resigned, setResigned] = useState(false)
  const [result, setResult] = useState<{ id: string; cards: number; adaptive: AdaptiveUpdate | null } | null>(null)
  const [teach, setTeach] = useState(true)
  const [used, setUsed] = useState({ hints: 0, undos: 0 })
  const juego = useStyle() === 'juego'
  const [brakeOn, setBrakeOn] = useState<boolean | null>(null)
  const [brakes, setBrakes] = useState(initial.brake ?? NO_BRAKES)
  /** Jugada todavía sin confirmar: `brake` llega cuando el motor la miró y decidió frenarla. */
  const [pending, setPending] = useState<{ m: MoveInput; fen: string; brake: Brake | null } | null>(null)
  const [brakeNote, setBrakeNote] = useState<{ ok: boolean; title: string; text: string } | null>(null)
  const decided = useRef(new Set<string>())
  const gen = useRef(0)
  const evals = useRef(new Map<string, Promise<PositionEval>>())
  const savedOnce = useRef(false)

  useEffect(() => {
    void getSetting(TEACH_KEY).then((v) => setTeach(v !== 'off'))
    void getSetting(BRAKE_KEY).then((v) => setBrakeOn(v !== 'off'))
  }, [])

  // Si una partida guardada tiene jugadas inválidas, la reproducción lanza: se muestra el aviso en vez de una pantalla en blanco.
  const view = useMemo(() => {
    try {
      return replay(START_FEN, moves.map(uciToMove))
    } catch (e) {
      console.error('Partida en curso inválida', e)
      return null
    }
  }, [moves])

  /** Evaluación de una posición (cacheada, una sola vez por posición). */
  const getEval = useCallback((fen: string): Promise<PositionEval> => {
    const hit = evals.current.get(fen)
    if (hit) return hit
    const chess = new Chess(fen)
    const p = chess.isGameOver() ? Promise.resolve(terminalEval(chess) ?? { score: { cp: 0 }, best: null, pv: [] }) : getEngine().evaluate(fen, EVAL_DEPTH, AbortSignal.timeout(EVAL_TIMEOUT_MS))
    evals.current.set(fen, p)
    p.catch(() => evals.current.delete(fen))
    return p
  }, [])

  const status = view?.status ?? { kind: 'playing' as const }
  const over = status.kind !== 'playing' || resigned
  const myTurn = view !== null && view.turn === me && !over
  const lastUserIdx = (() => {
    for (let i = moves.length - 1; i >= 0; i--) if ((i % 2 === 0) === (me === 'w')) return i
    return -1
  })()

  // Guarda la partida en curso en cada jugada.
  useEffect(() => {
    if (!over && view) void savePlay({ ...initial, moves, ...(brakeOn ? { brake: brakes } : {}) }).catch(() => undefined)
  }, [moves, over, view, initial, brakeOn, brakes])

  // Mientras pensás, se evalúa tu posición (sirve para la pista y para el aviso de tu jugada).
  useEffect(() => {
    if (myTurn && view) getEval(view.fen).catch(() => undefined)
  }, [myTurn, view, getEval])

  // Jugada del rival.
  useEffect(() => {
    if (!view || over || view.turn === me) return
    const n = moves.length
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 10_000)
    let cancelled = false
    ;(async () => {
      const legal = legalUcis(view.fen)
      const lines = await getEngine().searchLines(view.fen, level.depth, Math.min(level.multipv, legal.length), ctrl.signal)
      if (cancelled) return
      const uci = chooseMove(lines, legal, level, Math.random)
      await new Promise((r) => setTimeout(r, REPLY_DELAY_MS))
      if (!cancelled && uci) setMoves((prev) => (prev.length === n ? [...prev, uci] : prev))
    })()
      .catch(() => !cancelled && setError(true))
      .finally(() => clearTimeout(timer))
    return () => {
      cancelled = true
      ctrl.abort()
      clearTimeout(timer)
    }
  }, [view, over, me, moves.length, level, retry])

  // Fin de la partida: se guarda una sola vez, con una evaluación por posición.
  const endKind: { end: PlayEnd; winner: 'white' | 'black' | null } | null = !over
    ? null
    : resigned
      ? { end: 'resign', winner: me === 'w' ? 'black' : 'white' }
      : status.kind === 'checkmate'
        ? { end: 'mate', winner: status.winner === 'w' ? 'white' : 'black' }
        : { end: 'draw', winner: null }
  const endEnd = endKind?.end
  const endWinner = endKind?.winner
  useEffect(() => {
    if (!endEnd || savedOnce.current || !view) return
    savedOnce.current = true
    ;(async () => {
      const fens = [START_FEN, ...view.moves.map((m) => m.fen)]
      const all: PositionEval[] = []
      for (const f of fens) all.push(await getEval(f))
      setResult(await saveFinishedGame({ ...initial, moves, brake: brakeOn ? brakes : undefined }, endEnd, endWinner ?? null, all, EVAL_DEPTH, used.hints + used.undos + (brakeOn ? brakes.fixed : 0)))
    })().catch((e) => {
      console.error(e)
      savedOnce.current = false
      setError(true)
    })
  }, [endEnd, endWinner, view, moves, initial, getEval, used, brakeOn, brakes])

  /** Hace la jugada (ya confirmada) y pide el aviso. */
  const commit = useCallback(
    (m: MoveInput) => {
      if (!view) return
      const played = tryMove(view.fen, m)
      if (!played) return
      setPending(null)
      const fenBefore = view.fen
      const prev = moves.at(-1) ?? null
      const fenBeforePrev = moves.length >= 2 ? view.moves[moves.length - 2]!.fen : prev ? START_FEN : null
      const ply = moves.length
      const g = ++gen.current
      setMoves([...moves, uciOf(m)])
      setHint(null)
      setShowBest(false)
      setFeedback(teach ? 'pensando' : null)
      void Promise.all([getEval(fenBefore), getEval(played.fen)])
        .then(([before, after]) => {
          if (g !== gen.current || !teach) return
          setFeedback({ ply, fenBefore, fb: feedbackFor({ fenBefore, played: uciOf(m), before, after, prevUci: prev, fenBeforePrev }) })
        })
        .catch(() => g === gen.current && setFeedback(null))
    },
    [view, moves, teach, getEval],
  )

  const onMove = useCallback(
    (m: MoveInput): boolean => {
      if (!view || !myTurn || pending) return false
      const played = tryMove(view.fen, m)
      if (!played) return false
      setBrakeNote(null)
      if (!brakeOn || decided.current.has(played.fen)) {
        commit(m)
        return true
      }
      const fenBefore = view.fen
      const g = ++gen.current
      setHint(null)
      setShowBest(false)
      setFeedback(null)
      setPending({ m, fen: played.fen, brake: null })
      const late = new Promise<never>((_, no) => setTimeout(() => no(new Error('El motor tardó demasiado')), BRAKE_TIMEOUT_MS))
      Promise.race([Promise.all([getEval(fenBefore), getEval(played.fen)]), late])
        .then(([before, after]) => brakeFor({ fenBefore, played: uciOf(m), before, after, seed: String(initial.startedAt) }))
        .catch(() => null)
        .then((brake) => {
          if (g !== gen.current) return
          if (brake) setPending({ m, fen: played.fen, brake })
          else commit(m)
        })
      return true
    },
    [view, myTurn, pending, brakeOn, commit, getEval, initial.startedAt],
  )

  /** Respuesta al freno: jugarla igual o cambiarla. Recién ahí se cuenta qué había. */
  function decide(anyway: boolean) {
    if (!pending?.brake) return
    const { m, fen, brake } = pending
    decided.current.add(fen)
    setBrakes((b) => addBrake(b, brake.kind, anyway))
    const real = brake.kind === 'real'
    setBrakeNote({
      ok: real !== anyway,
      title: real ? (anyway ? 'Dejaba material en el aire' : '¡Bien frenado!') : anyway ? '¡Bien mirado! Era una falsa alarma' : 'Era una falsa alarma',
      text: real || anyway ? brake.text : `${brake.text} Podés jugarla igual.`,
    })
    if (anyway) commit(m)
    else setPending(null)
  }

  async function askHint() {
    if (!view || !myTurn || pending) return
    try {
      const ev = await getEval(view.fen)
      if (ev.best) {
        setHint(ev.best)
        setUsed((u) => ({ ...u, hints: u.hints + 1 }))
      }
    } catch {
      setError(true)
    }
  }

  function undo() {
    if (lastUserIdx < 0 || over || pending) return
    gen.current++
    setBrakeNote(null)
    setUsed((u) => ({ ...u, undos: u.undos + 1 }))
    setMoves(moves.slice(0, lastUserIdx))
    setFeedback(null)
    setHint(null)
    setShowBest(false)
    setError(false)
  }

  function resign() {
    if (over || !window.confirm('¿Te rendís? La partida se guarda como perdida.')) return
    gen.current++
    setPending(null)
    setResigned(true)
  }

  async function leave() {
    await clearPlay()
    onExit()
  }

  if (!view) {
    return (
      <div className="flex flex-col gap-3" role="alert">
        <p>La partida guardada tiene jugadas que no se pueden reproducir.</p>
        <button type="button" className="btn" onClick={() => void leave()}>
          Descartar y volver
        </button>
      </div>
    )
  }

  const fb = feedback && feedback !== 'pensando' ? feedback : null
  const bestArrow = fb && showBest && fb.fb.bestUci ? uciToMove(fb.fb.bestUci) : null
  const hintArrow = hint ? uciToMove(hint) : null
  const arrows = [bestArrow ?? hintArrow].filter((a): a is MoveInput => a !== null).map((a) => ({ startSquare: a.from, endSquare: a.to, color: 'rgba(36, 120, 255, 0.85)' }))

  const resultText =
    endKind?.end === 'resign'
      ? 'Te rendiste.'
      : endKind?.end === 'mate'
        ? endKind.winner === (me === 'w' ? 'white' : 'black')
          ? '¡Mate! Ganaste.'
          : 'Te dieron mate.'
        : endKind
          ? 'Tablas.'
          : null

  return (
    <div className="flex flex-col gap-3">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Contra ChessBro · {level.points}{initial.adaptive ? ' (adaptativo)' : ''}</h1>
          <p className="text-sm text-muted">Jugás con {me === 'w' ? 'blancas' : 'negras'}.</p>
        </div>
      </header>

      <Board
        fen={pending?.fen ?? view.fen}
        orientation={me === 'w' ? 'white' : 'black'}
        lastMove={pending?.m ?? view.lastMove}
        checkSquare={checkSquareOf(pending?.fen ?? view.fen)}
        movableColor={myTurn && !pending ? me : null}
        onMove={onMove}
        arrows={arrows}
      />

      <p className="text-center font-medium" aria-live="polite">
        {error ? 'No respondió el motor.' : resultText ?? (pending ? (pending.brake ? 'Freno de mano.' : 'Mirando tu jugada…') : myTurn ? 'Tu turno.' : 'ChessBro piensa…')}
      </p>
      {error && !over && (
        <button type="button" className="btn" onClick={() => { setError(false); setRetry((n) => n + 1) }}>
          Reintentar
        </button>
      )}

      {pending?.brake && (
        <section className="note-in flex flex-col gap-3 rounded-xl border-l-4 border-rival bg-surface p-4" aria-label="Freno de mano" aria-live="polite">
          <div className="flex items-center gap-3">
            {juego && <Guide name="torre" size={48} />}
            <div>
              <p className="font-semibold">Pará: si jugás {sanOf(view.fen, uciOf(pending.m))}, ¿qué te comen?</p>
              <p className="text-sm text-muted">Puede haber algo en el aire o ser una falsa alarma. Mirá qué capturas tiene el rival.</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="btn" onClick={() => decide(false)}>
              La cambio
            </button>
            <button type="button" className="btn" onClick={() => decide(true)}>
              La juego igual
            </button>
          </div>
        </section>
      )}

      {brakeNote && (
        <div className={`note-in rounded-xl border-l-4 bg-surface p-3 text-sm ${brakeNote.ok ? 'border-accent' : 'border-red-500'}`} aria-live="polite">
          <p className="font-semibold">{brakeNote.title}</p>
          <p>{brakeNote.text}</p>
        </div>
      )}

      {teach && feedback === 'pensando' && <p className="rounded-xl bg-surface p-3 text-sm text-muted">Mirando tu jugada…</p>}
      {teach && fb && (
        <div key={fb.ply} className={`note-in flex flex-col gap-2 rounded-xl border-l-4 bg-surface p-3 text-sm ${TONE_BORDER[fb.fb.tone]}`} aria-live="polite">
          <div className="flex items-start justify-between gap-2">
            <p className="font-semibold">
              {Math.floor(fb.ply / 2) + 1}
              {fb.ply % 2 ? '…' : '.'} {sanOf(fb.fenBefore, moves[fb.ply])} · {fb.fb.headline}
            </p>
            <Speak text={`${fb.fb.headline}. ${fb.fb.text}`} />
          </div>
          <p>{fb.fb.text}</p>
          {fb.fb.bestSan && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-muted">Mejor era {sanToFigurine(fb.fb.bestSan)}</span>
              <button type="button" className="btn min-h-12 px-3" onClick={() => setShowBest((s) => !s)}>
                {showBest ? 'Ocultar flecha' : 'Ver en el tablero'}
              </button>
            </div>
          )}
        </div>
      )}

      {over ? (
        <section className="flex flex-col gap-2 rounded-xl bg-surface p-4" aria-label="Resultado">
          <GameSummary id={result?.id ?? null} cards={result?.cards ?? 0} adaptive={result?.adaptive ?? null} hints={used.hints} undos={used.undos} />
          <div className="grid grid-cols-2 gap-2">
            {result && (
              <Link to={`/partidas/${result.id}`} className="btn-primary flex items-center justify-center">
                Ver análisis
              </Link>
            )}
            <button type="button" className="btn" onClick={() => void leave()}>
              Otra partida
            </button>
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          <button type="button" className="btn" disabled={!myTurn || pending !== null} onClick={() => void askHint()}>
            Pista
          </button>
          <button type="button" className="btn" disabled={lastUserIdx < 0 || pending !== null} onClick={undo}>
            Deshacer
          </button>
          <button type="button" className="btn" onClick={resign}>
            Rendirme
          </button>
        </div>
      )}
      <MoveList startFen={START_FEN} moves={view.moves} />
    </div>
  )
}

function sanOf(fen: string, uci: string | undefined): string {
  if (!uci) return ''
  try {
    return sanToFigurine(new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san)
  } catch {
    return uci
  }
}

function GameSummary({ id, cards, adaptive, hints, undos }: { id: string | null; cards: number; adaptive: AdaptiveUpdate | null; hints: number; undos: number }) {
  const g = useLiveQuery(() => (id ? db.games.get(id) : undefined), [id])
  const a = g?.analysis?.summary
  if (!id) return <p className="text-sm text-muted">Guardando la partida…</p>
  return (
    <div className="flex flex-col gap-1 text-sm">
      <p className="font-semibold">Partida guardada en Partidas.</p>
      {a && (
        <p>
          Precisión {a.accuracy}% · {a.counts.blunder} {a.counts.blunder === 1 ? 'error grave' : 'errores graves'} · {a.counts.mistake} {a.counts.mistake === 1 ? 'error' : 'errores'} · {a.counts.inaccuracy} imprecisiones.
        </p>
      )}
      {adaptive && (
        <p className="font-medium">
          {!adaptive.counted
            ? 'Fue muy corta: no cambia tu dificultad.'
            : adaptive.to > adaptive.from
              ? `Sube tu dificultad: ${adaptive.from} → ${adaptive.to}.`
              : adaptive.to < adaptive.from
                ? `Baja tu dificultad: ${adaptive.from} → ${adaptive.to}.`
                : `Tu dificultad sigue en ${adaptive.to}.`}
        </p>
      )}
      {g?.play?.brake && <p className="font-medium">{brakeSummary(g.play.brake)}</p>}
      {a && <KeyMoments id={id} errors={a.errors} />}
      {cards > 0 && <p>{cards === 1 ? '1 ejercicio nuevo' : `${cards} ejercicios nuevos`} en Repaso, sacados de tus errores.</p>}
      {(hints > 0 || undos > 0) && (
        <p className="text-muted">
          Usaste {hints} {hints === 1 ? 'pista' : 'pistas'} y deshiciste {undos} {undos === 1 ? 'vez' : 'veces'}: la precisión es la de la partida final, sin contar lo deshecho.
        </p>
      )}
    </div>
  )
}

const SEV_MARK = { blunder: '??', mistake: '?', inaccuracy: '?!' } as const

/** Los errores más caros de la partida, cada uno con una línea que explica qué pasó y un enlace para verlo en el tablero. */
function KeyMoments({ id, errors }: { id: string; errors: MoveError[] }) {
  const moments = keyMoments(errors)
  if (moments.length === 0) return <p className="font-medium">Sin errores marcados: buena partida.</p>
  const rep = repeatedKind(errors)
  return (
    <div className="mt-1 flex flex-col gap-2">
      <p className="font-semibold">{moments.length === 1 ? 'Tu momento clave' : `Tus ${moments.length} momentos clave`}</p>
      <ul className="flex flex-col gap-2">
        {moments.map((e) => (
          <li key={e.ply}>
            <Link to={`/partidas/${id}?ply=${e.ply}`} className="flex flex-col gap-0.5 rounded-xl bg-surface-2 p-3 active:scale-[0.99]">
              <span className="font-mono font-semibold">
                {Math.floor(e.ply / 2) + 1}
                {e.ply % 2 ? '…' : '.'} {sanToFigurine(e.san)}
                {SEV_MARK[e.severity]} <span className="font-sans font-normal text-muted">· mejor {sanToFigurine(e.bestSan)}</span>
              </span>
              <span>{coachAnswer(e, 'what')}</span>
              <span className="text-xs text-muted">Tocá para verlo en el tablero</span>
            </Link>
          </li>
        ))}
      </ul>
      {rep && (
        <p className="text-muted">
          Se repite: {rep.count} errores de «{KIND_LABELS[rep.kind]}». {coachAnswer(errors.find((e) => e.kind === rep.kind)!, 'avoid')}
        </p>
      )}
    </div>
  )
}
