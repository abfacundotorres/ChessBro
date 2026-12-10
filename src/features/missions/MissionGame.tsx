import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Chess } from 'chess.js'
import { Board } from '../../ui/Board'
import { Guide } from '../../ui/Guides'
import { Speak } from '../../ui/Speak'
import { GUIDE_LABEL } from '../../ui/Guides'
import { recordMission } from '../../data/missions'
import { checkSquareOf, replay, sanToFigurine, type MoveInput } from '../../engine/game'
import { uciToMove } from '../../engine/puzzle'
import type { PositionEval } from '../../engine/analysis'
import { judgeMission, starsFor, type LostReason } from '../../engine/missions'
import { chooseMove, levelAt } from '../../engine/opponent'
import { feedbackFor, type Feedback } from '../../engine/playCoach'
import { getEngine } from '../../lib/stockfish'
import { terminalEval } from '../games/runAnalysis'
import { GUIDE_CHEER, MISSIONS, type Mission } from '../../content/missions'

const EVAL_DEPTH = 12
const EVAL_TIMEOUT_MS = 20_000
const REPLY_DELAY_MS = 350

const uciOf = (m: MoveInput) => `${m.from}${m.to}${m.promotion ?? ''}`
const legalUcis = (fen: string) => new Chess(fen).moves({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? ''))

const LOST_TEXT: Record<LostReason, string> = {
  mated: 'Te dieron mate. Probemos otra vez: mirá primero qué amenaza el rival.',
  draw: 'Quedó en tablas (ahogado, posición repetida tres veces o falta de material). Probemos otra vez, sin repetir.',
  moves: 'Se acabaron las jugadas. Probemos otra vez, con un plan más directo.',
  piece: 'Se comieron a tu pieza. Probemos otra vez, cuidándola del rey rival: no te pares donde te alcanza.',
  material: 'Perdiste material. Probemos otra vez: antes de mover, mirá qué pieza amenaza el rival.',
}

const pick = <T,>(list: readonly T[], seed: number): T => list[seed % list.length]!

export function MissionGame({ mission, onExit }: { mission: Mission; onExit: () => void }) {
  const level = levelAt(mission.points)
  const me = mission.me
  const [moves, setMoves] = useState<string[]>([])
  const [feedback, setFeedback] = useState<{ ply: number; fb: Feedback; fenBefore: string } | 'pensando' | null>(null)
  const [showBest, setShowBest] = useState(false)
  const [hint, setHint] = useState<string | null>(null)
  const [hints, setHints] = useState(0)
  const [error, setError] = useState(false)
  const [retry, setRetry] = useState(0)
  const [stars, setStars] = useState<number | null>(null)
  const gen = useRef(0)
  const evals = useRef(new Map<string, Promise<PositionEval>>())
  const recorded = useRef(false)

  const view = useMemo(() => {
    try {
      return replay(mission.fen, moves.map(uciToMove))
    } catch (e) {
      console.error('Misión inválida', e)
      return null
    }
  }, [mission.fen, moves])
  const state = useMemo(() => judgeMission(mission, moves), [mission, moves])
  const over = state.status !== 'playing'
  const myTurn = view !== null && view.turn === me && !over
  const at = MISSIONS.findIndex((m) => m.id === mission.id)
  const nextMission = at >= 0 ? MISSIONS[at + 1] : undefined // las misiones de tus partidas no tienen «siguiente»

  const getEval = useCallback((fen: string): Promise<PositionEval> => {
    const hit = evals.current.get(fen)
    if (hit) return hit
    const chess = new Chess(fen)
    const p = chess.isGameOver() ? Promise.resolve(terminalEval(chess) ?? { score: { cp: 0 }, best: null, pv: [] }) : getEngine().evaluate(fen, EVAL_DEPTH, AbortSignal.timeout(EVAL_TIMEOUT_MS))
    evals.current.set(fen, p)
    p.catch(() => evals.current.delete(fen))
    return p
  }, [])

  // Mientras pensás, se evalúa tu posición (sirve para la pista y para el aviso del guía).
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

  // Fin de la misión: se guardan las estrellas una sola vez.
  useEffect(() => {
    if (state.status !== 'won' || recorded.current) return
    recorded.current = true
    const s = starsFor(mission, state, hints)
    setStars(s)
    void recordMission(mission.id, s).catch(() => undefined)
  }, [state, mission, hints])

  const onMove = useCallback(
    (m: MoveInput): boolean => {
      if (!view || !myTurn) return false
      const fenBefore = view.fen
      const uci = uciOf(m)
      const next = new Chess(fenBefore)
      try {
        next.move({ from: m.from, to: m.to, promotion: m.promotion })
      } catch {
        return false
      }
      const ply = moves.length
      const g = ++gen.current
      setMoves([...moves, uci])
      setHint(null)
      setShowBest(false)
      setFeedback('pensando')
      void Promise.all([getEval(fenBefore), getEval(next.fen())])
        .then(([before, after]) => {
          if (g !== gen.current) return
          setFeedback({ ply, fenBefore, fb: feedbackFor({ fenBefore, played: uci, before, after }) })
        })
        .catch(() => g === gen.current && setFeedback(null))
      return true
    },
    [view, myTurn, moves, getEval],
  )

  async function askHint() {
    if (!view || !myTurn) return
    try {
      const ev = await getEval(view.fen)
      if (ev.best) {
        setHint(ev.best)
        setHints((h) => h + 1)
      }
    } catch {
      setError(true)
    }
  }

  function restart() {
    gen.current++
    recorded.current = false
    setMoves([])
    setFeedback(null)
    setHint(null)
    setShowBest(false)
    setHints(0)
    setStars(null)
    setError(false)
  }

  if (!view) {
    return (
      <div className="flex flex-col gap-3" role="alert">
        <p>La misión no se pudo cargar.</p>
        <button type="button" className="btn" onClick={onExit}>
          Volver
        </button>
      </div>
    )
  }

  const fb = feedback && feedback !== 'pensando' ? feedback : null
  const bestMove = fb && showBest && fb.fb.bestUci ? uciToMove(fb.fb.bestUci) : null
  const hintMove = hint ? uciToMove(hint) : null
  const arrows = [bestMove ?? hintMove].filter((a): a is MoveInput => a !== null).map((a) => ({ startSquare: a.from, endSquare: a.to, color: 'rgba(36, 120, 255, 0.85)' }))
  const o = mission.objective
  const moodOf = (tone: Feedback['tone']) => (tone === 'best' || tone === 'good' ? ('contento' as const) : tone === 'inaccuracy' ? ('pensando' as const) : ('sorprendido' as const))

  return (
    <div className="flex flex-col gap-3">
      <header className="flex items-center gap-3">
        <Guide name={mission.guide} size={56} mood={over ? (state.status === 'won' ? 'contento' : 'sorprendido') : fb ? moodOf(fb.fb.tone) : 'contento'} />
        <div className="min-w-0">
          <h1 className="text-xl font-bold leading-tight">{mission.title}</h1>
          <p className="text-sm text-muted">{mission.goal}</p>
        </div>
      </header>

      <p className="flex items-center justify-between rounded-xl bg-surface px-3 py-2 text-sm tabular-nums" aria-live="polite">
        <span>
          Jugadas: <span className="font-semibold">{state.myMoves}</span>/{o.maxMoves}
        </span>
        {o.kind === 'material' && (
          <span>
            Material: <span className="font-semibold">{state.gain > 0 ? `+${state.gain}` : state.gain}</span> (meta +{o.gain})
          </span>
        )}
        {o.kind === 'survive' && (
          <span>
            Material: <span className="font-semibold">{state.gain > 0 ? `+${state.gain}` : state.gain}</span> (aguantá sin perder{o.maxLoss > 0 ? ` más de ${o.maxLoss}` : ''})
          </span>
        )}
        {o.kind === 'reach' && (
          <span>
            Destino: <span className="font-semibold">{o.square}</span>
          </span>
        )}
      </p>

      <Board
        fen={view.fen}
        orientation={me === 'w' ? 'white' : 'black'}
        lastMove={view.lastMove}
        checkSquare={checkSquareOf(view.fen)}
        movableColor={myTurn ? me : null}
        onMove={onMove}
        arrows={arrows}
        marks={o.kind === 'reach' ? { [o.square]: 'sel' } : undefined}
      />

      {!over && (
        <p className="text-center font-medium" aria-live="polite">
          {error ? 'No respondió el motor.' : myTurn ? 'Tu turno.' : 'El rival piensa…'}
        </p>
      )}
      {error && !over && (
        <button type="button" className="btn" onClick={() => { setError(false); setRetry((n) => n + 1) }}>
          Reintentar
        </button>
      )}

      {moves.length === 0 && !over && (
        <div className="note-in flex flex-col gap-1 rounded-xl border-l-4 border-accent bg-surface p-3 text-sm">
          <p className="font-semibold">{GUIDE_LABEL[mission.guide]} dice:</p>
          <p>{mission.intro}</p>
        </div>
      )}
      {feedback === 'pensando' && !over && <p className="rounded-xl bg-surface p-3 text-sm text-muted">{GUIDE_LABEL[mission.guide]} mira tu jugada…</p>}
      {fb && !over && (
        <div key={fb.ply} className="note-in flex flex-col gap-2 rounded-xl border-l-4 border-accent bg-surface p-3 text-sm" aria-live="polite">
          <div className="flex items-start justify-between gap-2">
            <p className="font-semibold">
              {pick(GUIDE_CHEER[fb.fb.tone], fb.ply)} <span className="font-normal text-muted">{sanOf(fb.fenBefore, moves[fb.ply])}</span>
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
        <section className="flex flex-col gap-3 rounded-xl bg-surface p-4" aria-label="Resultado">
          {state.status === 'won' ? (
            <>
              <div className="pop flex justify-center" aria-hidden="true">
                <Guide name={mission.guide} size={88} />
              </div>
              <p className="text-center text-3xl" aria-label={`${stars ?? 0} de 3 estrellas`}>
                {'★'.repeat(stars ?? 0)}
                <span className="text-border">{'★'.repeat(3 - (stars ?? 0))}</span>
              </p>
              <p className="font-semibold">{mission.win}</p>
              <p className="text-sm text-muted">
                {stars === 3 ? 'Y con tiempo de sobra.' : stars === 2 ? 'Sin pistas. Con menos jugadas, la tercera estrella.' : 'Con pistas. Sin ellas, vale más.'}
              </p>
            </>
          ) : (
            <p className="font-medium">{LOST_TEXT[state.reason ?? 'moves']}</p>
          )}
          <div className="grid grid-cols-2 gap-2">
            {state.status === 'won' && nextMission ? (
              <Link to={`/misiones/${nextMission.id}`} className="btn-primary flex items-center justify-center">
                Siguiente misión
              </Link>
            ) : (
              <button type="button" className="btn-primary" onClick={restart}>
                {state.status === 'won' ? 'Jugar otra vez' : 'Reintentar'}
              </button>
            )}
            <button type="button" className="btn" onClick={onExit}>
              Misiones
            </button>
          </div>
          {state.status === 'won' && nextMission && (
            <button type="button" className="btn" onClick={restart}>
              Jugar otra vez
            </button>
          )}
        </section>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="btn" disabled={!myTurn} onClick={() => void askHint()}>
            Pista
          </button>
          <button type="button" className="btn" onClick={restart}>
            Reiniciar
          </button>
        </div>
      )}
      {!over && hint && <p className="text-center text-sm text-muted">La pista no suma estrellas: sin ella, vale más.</p>}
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
