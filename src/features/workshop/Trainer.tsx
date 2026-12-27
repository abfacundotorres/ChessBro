import { useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Board } from '../../ui/Board'
import { Speak } from '../../ui/Speak'
import { recordWorkshop } from '../../data/workshop'
import { winPercent } from '../../engine/analysis'
import { toDateStr } from '../../engine/dates'
import { isGoodAlternative } from '../../engine/gameCards'
import { checkSquareOf, sanToFigurine, tryMove, type Color, type MoveInput } from '../../engine/game'
import { ENGINE_CHECK_MS, evaluateWithin } from '../../lib/stockfish'

export interface TrainerItem {
  id: string
  fen: string
  color: Color
  title: string
  context: string
  prev: { from: string; to: string } | null
  best: { uci: string; san: string }
  /** Otras jugadas buenas (UCI). */
  alt: string[]
  /** Evaluación de la mejor jugada: con ella el motor decide si otra jugada también sirve. */
  bestCp: number
  /** Lo que venís jugando (SAN). */
  usual: string[]
  /** Cómo se castiga lo que jugaste (texto ya armado), si se conoce. */
  refute?: string
  why: string
  link?: { to: string; label: string }
  /** Para seguir la posición contra la app. */
  play?: string
}

/** Textos que cambian según la sección. */
export interface TrainerLabels {
  prompt: string
  usual: string
  before: string
}
export const OPENING_LABELS: TrainerLabels = { prompt: 'Encontrá la mejor jugada.', usual: 'Esa es la que venís jugando. Buscá otra.', before: 'Venías jugando:' }
export const LEAD_LABELS: TrainerLabels = { prompt: 'Vas ganando. Encontrá una jugada que mantenga la ventaja.', usual: 'Esa es la que jugaste en la partida. Buscá otra.', before: 'En la partida jugaste:' }

type Phase = 'play' | 'checking' | 'usual' | 'wrong' | 'solved'

interface TrainerProps {
  items: TrainerItem[]
  labels: TrainerLabels
  /** Dónde se guarda cada resultado; por defecto, en el avance del Taller. */
  save?: (id: string, ok: boolean) => void
  /** Pantalla final, con cuántas salieron a la primera. */
  end: (clean: number) => ReactNode
}
const saveToWorkshop = (id: string, ok: boolean) => void recordWorkshop(id, ok, toDateStr(new Date())).catch((e: unknown) => console.error(e))

/** Una posición por vez: encontrá una jugada mejor que la que venís haciendo. */
export function Trainer({ items, labels, save: store = saveToWorkshop, end }: TrainerProps) {
  const [i, setI] = useState(0)
  const [phase, setPhase] = useState<Phase>('play')
  const [failed, setFailed] = useState(false)
  const [hint, setHint] = useState(false)
  const [played, setPlayed] = useState<{ san: string; fen: string } | null>(null)
  const [clean, setClean] = useState(0)
  const recorded = useRef<Set<string>>(new Set())
  const item = items[i]

  if (!item) return end(clean)

  function save(ok: boolean) {
    if (recorded.current.has(item!.id)) return
    recorded.current.add(item!.id)
    if (ok) setClean((c) => c + 1)
    store(item!.id, ok)
  }
  function solve(mv: { san: string; fen: string }) {
    setPlayed(mv)
    setPhase('solved')
    save(!failed && !hint)
  }
  function fail(san: string) {
    setFailed(true)
    setPhase(item!.usual.includes(san) ? 'usual' : 'wrong')
    save(false)
  }

  async function check(san: string, fen: string) {
    let good = san.endsWith('#')
    if (!good) {
      try {
        good = isGoodAlternative(item!.bestCp, (await evaluateWithin(fen, 12, ENGINE_CHECK_MS)).score, winPercent)
      } catch (e) {
        console.error(e)
      }
    }
    if (good) solve({ san, fen })
    else fail(san)
  }

  function onMove(m: MoveInput): boolean {
    if (phase === 'solved' || phase === 'checking') return false
    const mv = tryMove(item!.fen, m)
    if (!mv) return false
    const uci = `${mv.from}${mv.to}${mv.promotion ?? ''}`
    if (uci === item!.best.uci || item!.alt.includes(uci)) {
      solve({ san: mv.san, fen: mv.fen })
      return true
    }
    if (!item!.usual.includes(mv.san)) {
      setPhase('checking')
      void check(mv.san, mv.fen)
      return false
    }
    fail(mv.san)
    return false
  }

  const solved = phase === 'solved'
  const best = sanToFigurine(item.best.san)
  const message = solved
    ? played && played.san !== item.best.san
      ? `Vale ${sanToFigurine(played.san)}. La principal era ${best}.`
      : `¡Eso! ${best}`
    : phase === 'checking'
      ? 'Consultando al motor…'
      : phase === 'usual'
        ? labels.usual
        : phase === 'wrong'
          ? 'No es esa. Probá otra.'
          : labels.prompt

  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-muted">
        {i + 1} de {items.length} · jugás con {item.color === 'w' ? 'blancas' : 'negras'}
      </p>
      <div>
        <h1 className="font-semibold">{item.title}</h1>
        <p className="text-sm text-muted">{item.context}</p>
      </div>
      <Board
        fen={played?.fen ?? item.fen}
        orientation={item.color === 'w' ? 'white' : 'black'}
        lastMove={solved ? null : item.prev}
        checkSquare={checkSquareOf(played?.fen ?? item.fen)}
        movableColor={solved || phase === 'checking' ? null : item.color}
        onMove={onMove}
        highlights={hint && !solved ? [item.best.uci.slice(0, 2)] : []}
      />
      <p className={`text-center font-medium ${solved ? 'text-accent' : phase === 'usual' || phase === 'wrong' ? 'text-red-500' : ''}`} aria-live="polite">
        {message}
      </p>
      {solved ? (
        <div className="flex flex-col gap-2 rounded-xl bg-surface p-4 text-sm">
          <p className="text-muted">
            {labels.before} {item.usual.map(sanToFigurine).join(', ')}
          </p>
          {item.refute && <p className="text-muted">{item.refute}</p>}
          <p>{item.why}</p>
          <Speak text={item.why} auto />
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              setI(i + 1)
              setPhase('play')
              setFailed(false)
              setHint(false)
              setPlayed(null)
            }}
          >
            {i + 1 >= items.length ? 'Terminar' : 'Siguiente'}
          </button>
          {item.play && (
            <Link to={item.play} className="btn flex items-center justify-center">
              Rematarla contra la app
            </Link>
          )}
          {item.link && (
            <Link to={item.link.to} className="btn flex items-center justify-center">
              {item.link.label}
            </Link>
          )}
        </div>
      ) : (
        <button type="button" className="btn" disabled={hint || phase === 'checking'} onClick={() => setHint(true)}>
          Pista
        </button>
      )}
    </div>
  )
}
