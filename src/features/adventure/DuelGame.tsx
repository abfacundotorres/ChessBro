import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { habitsOf, type Villain as VillainDef } from '../../content/adventure'
import { toHabitPuzzle, type Habit } from '../../content/openingHabits'
import { recordAdventure } from '../../data/adventure'
import { recordWorkshop } from '../../data/workshop'
import { winPercent } from '../../engine/analysis'
import { toDateStr } from '../../engine/dates'
import { HEARTS, answerDuel, duelStars, duelState, startDuel, type Duel } from '../../engine/duel'
import { isGoodAlternative } from '../../engine/gameCards'
import { START_FEN, checkSquareOf, sanToFigurine, tryMove, type MoveInput } from '../../engine/game'
import { uciToMove } from '../../engine/puzzle'
import { replaySan } from '../../engine/scan'
import { ENGINE_CHECK_MS, evaluateWithin } from '../../lib/stockfish'
import { Board } from '../../ui/Board'
import { Villain } from '../../ui/Guides'
import { Speak } from '../../ui/Speak'
import { Stars } from '../../ui/Stars'

const STEP_MS = 550

const shuffle = (ids: string[]) => ids.map((id) => ({ id, r: Math.random() })).sort((a, b) => a.r - b.r).map((x) => x.id)
const pick = (l: string[], n: number) => l[n % l.length]!

interface Outcome {
  ok: boolean
  san: string
  fen: string
}

/** Duelo: el villano te juega la apertura desde la primera jugada y en el momento clave te toca a vos. */
export function DuelGame({ villain, next, onExit }: { villain: VillainDef; next: VillainDef | null; onExit: () => void }) {
  const habits = useMemo(() => habitsOf(villain.id), [villain.id])
  const [started, setStarted] = useState(false)
  const [duel, setDuel] = useState<Duel>(() => startDuel(shuffle(habits.map((h) => h.id))))
  // Resultado de la ronda actual: la vida y los corazones cambian al instante, y la posición siguiente llega con «Seguir».
  const [pending, setPending] = useState<Duel | null>(null)
  const [turn, setTurn] = useState(0)
  const [seen, setSeen] = useState<ReadonlySet<string>>(new Set())
  const [line, setLine] = useState(villain.intro)
  const [mood, setMood] = useState<'contento' | 'sorprendido'>('contento')
  const state = duelState(duel)
  const habit = habits.find((h) => h.id === duel.queue[0])

  function restart() {
    setDuel(startDuel(shuffle(habits.map((h) => h.id))))
    setPending(null)
    setTurn((t) => t + 1)
    setSeen(new Set())
    setLine(villain.intro)
    setMood('contento')
  }

  function onResult(ok: boolean, h: Habit) {
    setMood(ok ? 'sorprendido' : 'contento')
    setLine(pick(ok ? villain.hit : villain.miss, turn))
    // En el Taller cuenta solo la primera respuesta de cada posición.
    if (!seen.has(h.id)) {
      setSeen(new Set([...seen, h.id]))
      void recordWorkshop(`h:${h.id}`, ok, toDateStr(new Date())).catch((e: unknown) => console.error(e))
    }
    const after = answerDuel(duel, ok)
    setPending(after)
    if (duelState(after) === 'won') void recordAdventure(`d:${villain.id}`, duelStars(after)).catch((e: unknown) => console.error(e))
  }

  function advance() {
    if (pending) setDuel(pending)
    setPending(null)
    setTurn((t) => t + 1)
  }

  const { queue, hearts } = pending ?? duel
  const hp = queue.length
  return (
    <div className="flex flex-col gap-3">
      <button type="button" className="back-link self-start" onClick={onExit}>
        ← La aventura
      </button>
      <section className="flex items-center gap-3">
        <Villain name={villain.piece} size={72} mood={state === 'won' ? 'sorprendido' : mood} beaten={state === 'won'} />
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-bold leading-tight">{villain.name}</h1>
          <span className="mt-1 flex gap-1" role="img" aria-label={`Vida del villano: ${hp} de ${duel.total}`}>
            {Array.from({ length: duel.total }, (_, i) => (
              <span key={i} className={`h-2 flex-1 rounded-full ${i < hp ? 'bg-rival' : 'bg-surface-2'}`} />
            ))}
          </span>
          <p className="mt-1 text-lg leading-none text-red-500" role="img" aria-label={`Tus corazones: ${hearts} de ${HEARTS}`}>
            {'♥'.repeat(hearts)}
            <span className="text-border">{'♥'.repeat(HEARTS - hearts)}</span>
          </p>
        </div>
      </section>
      <p key={line} className="note-in rounded-xl bg-surface-2 px-3 py-2 text-sm italic">
        «{state === 'won' ? villain.beaten : line}»
      </p>

      {!started ? (
        <section className="flex flex-col gap-3 rounded-xl bg-surface p-4">
          <p className="text-sm">
            Son {duel.total} rondas. Te juega la apertura desde el principio y en el momento clave te toca a vos. Cada acierto le saca vida; cada error te cuesta un corazón y esa posición vuelve.
          </p>
          <p className="text-sm">
            <span className="font-semibold">Tu arma:</span> {villain.key}
          </p>
          <button type="button" className="btn-primary" onClick={() => setStarted(true)}>
            ¡A pelear!
          </button>
        </section>
      ) : state !== 'playing' ? (
        <section className="flex flex-col gap-3 rounded-xl bg-surface p-4 text-center" aria-label="Resultado">
          <p className="text-lg font-semibold">{state === 'won' ? `¡Venciste a ${villain.name}!` : 'Te quedaste sin corazones'}</p>
          {state === 'won' && (
            <span className="pop">
              <Stars n={duelStars(duel)} className="text-3xl" />
            </span>
          )}
          <p className="text-sm text-muted">{state === 'won' && duel.hearts < HEARTS ? 'Sin perder corazones son tres estrellas.' : `Acordate: ${villain.key[0]!.toLowerCase()}${villain.key.slice(1)}`}</p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className={state === 'won' && next ? 'btn' : 'btn-primary'} onClick={restart}>
              Revancha
            </button>
            {state === 'won' && next ? (
              <Link to={`/aventura/duelo/${next.id}`} className="btn-primary flex items-center justify-center">
                Siguiente villano
              </Link>
            ) : (
              <button type="button" className="btn" onClick={onExit}>
                Volver al mapa
              </button>
            )}
          </div>
        </section>
      ) : (
        habit && <Round key={turn} habit={habit} onResult={(ok) => onResult(ok, habit)} onNext={advance} />
      )}
    </div>
  )
}

function Round({ habit, onResult, onNext }: { habit: Habit; onResult: (ok: boolean) => void; onNext: () => void }) {
  const puzzle = useMemo(() => toHabitPuzzle(habit), [habit])
  const film = useMemo(() => replaySan(habit.moves), [habit])
  const [step, setStep] = useState(0)
  const [checking, setChecking] = useState(false)
  const [slow, setSlow] = useState(false)
  const [out, setOut] = useState<Outcome | null>(null)
  const ready = step >= film.length

  useEffect(() => {
    if (ready) return
    const t = setTimeout(() => setStep((s) => s + 1), STEP_MS)
    return () => clearTimeout(t)
  }, [step, ready])

  function finish(o: Outcome) {
    setChecking(false)
    setOut(o)
    onResult(o.ok)
  }

  async function ask(san: string, fen: string) {
    try {
      const ok = isGoodAlternative(habit.bestCp, (await evaluateWithin(fen, 12, ENGINE_CHECK_MS)).score, winPercent)
      finish({ ok, san, fen })
    } catch (e) {
      // Sin respuesta del motor no se sabe si era buena: no cuesta un corazón.
      console.error(e)
      setChecking(false)
      setSlow(true)
    }
  }

  function onMove(m: MoveInput): boolean {
    if (!ready || out || checking) return false
    const mv = tryMove(puzzle.fen, m)
    if (!mv) return false
    const uci = `${mv.from}${mv.to}${mv.promotion ?? ''}`
    if (uci === puzzle.uci || puzzle.alt.includes(uci) || mv.san.endsWith('#')) finish({ ok: true, san: mv.san, fen: mv.fen })
    else if (habit.usual.includes(mv.san)) finish({ ok: false, san: mv.san, fen: mv.fen })
    else {
      setChecking(true)
      setSlow(false)
      void ask(mv.san, mv.fen)
      return false
    }
    return true
  }

  const shown = film[step - 1]
  const fen = out?.ok ? out.fen : (shown?.fen ?? START_FEN)
  const best = uciToMove(puzzle.uci)
  const side = puzzle.color === 'w' ? 'blancas' : 'negras'
  return (
    <>
      <Board
        fen={fen}
        orientation={puzzle.color === 'w' ? 'white' : 'black'}
        lastMove={out?.ok ? null : (shown ?? null)}
        checkSquare={checkSquareOf(fen)}
        movableColor={ready && !out && !checking ? puzzle.color : null}
        onMove={onMove}
        arrows={out && !out.ok ? [{ startSquare: best.from, endSquare: best.to, color: 'rgba(36, 120, 255, 0.85)' }] : undefined}
      />
      <p className={`text-center font-medium ${out ? (out.ok ? 'text-accent' : 'text-red-500') : ''}`} aria-live="polite">
        {out
          ? out.ok
            ? out.san === puzzle.san
              ? `¡Golpe certero! ${sanToFigurine(out.san)}`
              : `Vale ${sanToFigurine(out.san)}. La principal era ${sanToFigurine(puzzle.san)}.`
            : habit.usual.includes(out.san)
              ? `${sanToFigurine(out.san)} es justo lo que espera. Era ${sanToFigurine(puzzle.san)}.`
              : `${sanToFigurine(out.san)} no alcanza. Era ${sanToFigurine(puzzle.san)}.`
          : checking
            ? 'Consultando al motor…'
            : slow
              ? 'El motor no pudo revisar esa jugada. No cuenta: probá otra.'
              : ready
              ? `¡Tu turno! Jugás con ${side}.`
              : `${Math.floor(step / 2) + 1}${step % 2 ? '…' : '.'} Mirá la apertura`}
      </p>
      {out ? (
        <section className="note-in flex flex-col gap-2 rounded-xl bg-surface p-4 text-sm">
          <p className="font-semibold">{habit.title}</p>
          <p>{habit.why}</p>
          <Speak text={habit.why} auto />
          <button type="button" className="btn-primary" onClick={onNext}>
            Seguir
          </button>
          <Link to={habit.to} className="btn flex items-center justify-center">
            {habit.toLabel}
          </Link>
        </section>
      ) : (
        !ready && (
          <button type="button" className="btn" onClick={() => setStep(film.length)}>
            Saltar al momento clave
          </button>
        )
      )}
    </>
  )
}
