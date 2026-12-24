import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Chess } from 'chess.js'
import { Board } from '../../ui/Board'
import { MoveList } from '../../ui/MoveList'
import { LEADS } from '../../content/leads'
import { RIVALS, RIVAL_KEY, getFinishes, getLostLead, parseRival, recordFinish } from '../../data/finishes'
import { getSetting, setSetting } from '../../data/games'
import { toCp, type PositionEval } from '../../engine/analysis'
import { finishMark, finishResult, isSlip, leadState, type LeadState } from '../../engine/finishLead'
import { checkSquareOf, replay, sanToFigurine, tryMove, type Color, type MoveInput } from '../../engine/game'
import { chooseMove, levelAt } from '../../engine/opponent'
import { feedbackFor, type Feedback } from '../../engine/playCoach'
import { uciToMove } from '../../engine/puzzle'
import { getEngine } from '../../lib/stockfish'
import { terminalEval } from '../games/runAnalysis'

const EVAL_DEPTH = 12
const EVAL_TIMEOUT_MS = 20_000
const REPLY_DELAY_MS = 350

const LEAD_TEXT: Record<LeadState, string> = { winning: 'Vas ganando', shrunk: 'Tenés algo de ventaja', gone: 'Ya no hay ventaja clara' }

interface Position {
  /** Clave con la que se guarda la marca. */
  id: string
  fen: string
  color: Color
  title: string
}

/** Rematar una posición ganada contra la app: `/ganadas/jugar/:id` (las del curso) o `/ganadas/partida/:gameId/:ply` (las tuyas). */
export function Finish() {
  const { id, gameId, ply } = useParams()
  const rival = useLiveQuery(async () => parseRival(await getSetting(RIVAL_KEY)), [])
  const finishes = useLiveQuery(() => getFinishes(), [])
  const own = useLiveQuery(async () => ({ lead: gameId && ply ? await getLostLead(gameId, Number(ply)) : null }), [gameId, ply])
  const lead = own?.lead
  const pos = useMemo((): Position | null => {
    const p = id ? LEADS.find((x) => x.id === id) : undefined
    if (p) return { id: `v:${p.id}`, fen: p.fen, color: new Chess(p.fen).turn(), title: p.title }
    return lead ? { id: `vm:${lead.gameId}:${lead.error.ply}`, fen: lead.error.fenBefore, color: lead.color, title: `Jugada ${Math.floor(lead.error.ply / 2) + 1} de una partida tuya` } : null
  }, [id, lead])

  if (rival === undefined || !finishes || !own) return <p className="text-muted">Cargando…</p>
  if (!pos)
    return (
      <p>
        No encontré esa posición.{' '}
        <Link to="/ganadas" className="underline">
          Volver
        </Link>
      </p>
    )
  const at = LEADS.findIndex((p) => p.id === id)
  const order = at < 0 ? LEADS : [...LEADS.slice(at + 1), ...LEADS.slice(0, at)]
  const next = order.find((p) => !finishes[`v:${p.id}`])
  return <Game key={`${pos.id}-${rival}`} pos={pos} rival={rival} next={next ? `/ganadas/jugar/${next.id}` : null} />
}

function Game({ pos, rival, next }: { pos: Position; rival: number; next: string | null }) {
  const level = useMemo(() => levelAt(rival), [rival])
  const me = pos.color
  const [moves, setMoves] = useState<string[]>([])
  const [note, setNote] = useState<{ ply: number; fb: Feedback; slip: boolean } | null>(null)
  const [lead, setLead] = useState<LeadState>('winning')
  const [slips, setSlips] = useState(0)
  const [hints, setHints] = useState(0)
  const [hint, setHint] = useState<string | null>(null)
  const [error, setError] = useState(false)
  const [retry, setRetry] = useState(0)
  const gen = useRef(0)
  const evals = useRef(new Map<string, Promise<PositionEval>>())
  const recorded = useRef(false)

  const view = useMemo(() => replay(pos.fen, moves.map(uciToMove)), [pos.fen, moves])
  const result = finishResult(view.status, me)
  const over = result !== 'playing'
  const myTurn = !over && view.turn === me

  const getEval = useCallback((fen: string): Promise<PositionEval> => {
    const hit = evals.current.get(fen)
    if (hit) return hit
    const end = terminalEval(new Chess(fen))
    const p = end ? Promise.resolve(end) : getEngine().evaluate(fen, EVAL_DEPTH, AbortSignal.timeout(EVAL_TIMEOUT_MS))
    evals.current.set(fen, p)
    p.catch(() => evals.current.delete(fen))
    return p
  }, [])

  // Mientras pensás se evalúa tu posición: sirve para la pista, el aviso y el estado de la ventaja.
  useEffect(() => {
    if (!myTurn) return
    let cancelled = false
    getEval(view.fen)
      .then((ev) => !cancelled && setLead(leadState(toCp(ev.score))))
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [myTurn, view.fen, getEval])

  // Jugada del rival.
  useEffect(() => {
    if (over || view.turn === me) return
    const n = moves.length
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 10_000)
    let cancelled = false
    ;(async () => {
      const legal = new Chess(view.fen).moves({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? ''))
      const lines = await getEngine().searchLines(view.fen, level.depth, Math.min(level.multipv, legal.length), ctrl.signal)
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

  useEffect(() => {
    if (result !== 'won' || recorded.current) return
    recorded.current = true
    void recordFinish(pos.id, finishMark(slips, hints)).catch((e: unknown) => console.error(e))
  }, [result, pos.id, slips, hints])

  function onMove(m: MoveInput): boolean {
    if (!myTurn) return false
    const mv = tryMove(view.fen, m)
    if (!mv) return false
    const fenBefore = view.fen
    const ply = moves.length
    const uci = `${mv.from}${mv.to}${mv.promotion ?? ''}`
    const g = ++gen.current
    setMoves([...moves, uci])
    setHint(null)
    setNote(null)
    void Promise.all([getEval(fenBefore), getEval(mv.fen)])
      .then(([before, after]) => {
        if (g !== gen.current) return
        const slip = isSlip(toCp(before.score), -toCp(after.score))
        if (slip) setSlips((n) => n + 1)
        setNote({ ply, slip, fb: feedbackFor({ fenBefore, played: uci, before, after }) })
      })
      .catch(() => undefined) // sin evaluación no hay aviso, pero la partida sigue
    return true
  }

  function takeBack(ply: number) {
    gen.current++
    setMoves((prev) => prev.slice(0, ply))
    setNote(null)
    setHint(null)
    setError(false)
  }

  function restart() {
    takeBack(0)
    recorded.current = false
    setSlips(0)
    setHints(0)
    setLead('winning')
  }

  async function askHint() {
    try {
      const fen = view.fen
      const g = gen.current
      const ev = await getEval(fen)
      if (g !== gen.current || !ev.best) return
      if (!hint) setHints((n) => n + 1)
      setHint(ev.best)
    } catch {
      setError(true)
    }
  }

  const arrow = hint ? uciToMove(hint) : null
  const bad = note && note.fb.error && note.fb.tone !== 'inaccuracy' ? note : null
  const myMoves = Math.ceil(moves.length / 2)

  return (
    <div className="flex flex-col gap-3">
      <header>
        <Link to="/ganadas" className="back-link">
          ← Cerrar partidas ganadas
        </Link>
        <h1 className="text-xl font-bold">{pos.title}</h1>
        <p className="text-sm text-muted">Vas ganando con {me === 'w' ? 'blancas' : 'negras'}. Rematala hasta el mate.</p>
      </header>

      {moves.length === 0 && (
        <div role="radiogroup" aria-label="Rival" className="grid grid-cols-3 gap-2">
          {RIVALS.map((r) => (
            <button key={r} type="button" role="radio" aria-checked={r === rival} className={r === rival ? 'btn-primary' : 'btn'} onClick={() => void setSetting(RIVAL_KEY, String(r))}>
              {levelAt(r).name}
            </button>
          ))}
        </div>
      )}

      <Board
        fen={view.fen}
        orientation={me === 'w' ? 'white' : 'black'}
        lastMove={view.lastMove}
        checkSquare={checkSquareOf(view.fen)}
        movableColor={myTurn ? me : null}
        onMove={onMove}
        arrows={arrow ? [{ startSquare: arrow.from, endSquare: arrow.to, color: 'rgba(36, 120, 255, 0.85)' }] : undefined}
      />

      {!over && (
        <p className="flex items-center justify-between rounded-xl bg-surface px-3 py-2 text-sm" aria-live="polite">
          <span className={lead === 'winning' ? 'font-medium text-accent' : lead === 'gone' ? 'font-medium text-red-500' : 'font-medium'}>{LEAD_TEXT[lead]}</span>
          <span className="text-muted">{error ? 'No respondió el motor.' : myTurn ? 'Tu turno.' : 'El rival piensa…'}</span>
        </p>
      )}
      {error && !over && (
        <button
          type="button"
          className="btn"
          onClick={() => {
            setError(false)
            setRetry((n) => n + 1)
          }}
        >
          Reintentar
        </button>
      )}

      {bad && result !== 'won' && (
        <div key={bad.ply} className="note-in flex flex-col gap-2 rounded-xl border-l-4 border-red-500 bg-surface p-3 text-sm" aria-live="polite">
          <p className="font-semibold">
            {bad.slip ? 'Esa jugada soltó la ventaja' : bad.fb.headline}: {sanToFigurine(view.moves[bad.ply]?.san ?? '')}
          </p>
          <p>{bad.fb.text}</p>
          <button type="button" className="btn" onClick={() => takeBack(bad.ply)}>
            Volver a esa jugada
          </button>
        </div>
      )}

      {over ? (
        <section className="flex flex-col gap-3 rounded-xl bg-surface p-4" aria-label="Resultado">
          <p className="font-semibold">
            {result === 'won' ? `¡Mate! La ganaste en ${myMoves} jugadas.` : result === 'draw' ? (view.status.kind === 'stalemate' ? 'Tablas: el rey rival quedó ahogado.' : 'Tablas: la ventaja no alcanzó.') : 'Te dieron mate.'}
          </p>
          {result === 'won' && (
            <p className="text-sm text-muted">
              {finishMark(slips, hints) === 2 ? 'Sin soltar la ventaja y sin pistas.' : `Ventaja soltada: ${slips} ${slips === 1 ? 'vez' : 'veces'} · pistas: ${hints}.`}
            </p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="btn" onClick={restart}>
              Jugar de nuevo
            </button>
            {result === 'won' && next ? (
              <Link to={next} className="btn-primary flex items-center justify-center">
                Otra posición
              </Link>
            ) : (
              <Link to="/ganadas" className="btn-primary flex items-center justify-center">
                Listo
              </Link>
            )}
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="btn" disabled={!myTurn} onClick={() => void askHint()}>
            Pista{hints > 0 ? ` (${hints})` : ''}
          </button>
          <button type="button" className="btn" disabled={moves.length === 0} onClick={restart}>
            Reiniciar
          </button>
        </div>
      )}
      <MoveList startFen={pos.fen} moves={view.moves} />
    </div>
  )
}
