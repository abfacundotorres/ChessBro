import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { ScanGame as Game } from '../../content/adventure'
import { scanFen, scanRound, type Scan } from '../../content/scans'
import { recordAdventure } from '../../data/adventure'
import { loadRound, markSeen } from '../../data/ownScans'
import { scanStars } from '../../engine/duel'
import { winPercent } from '../../engine/analysis'
import { isGoodAlternative } from '../../engine/gameCards'
import { checkSquareOf, sanToFigurine, tryMove, type MoveInput } from '../../engine/game'
import { explainSave, judgeScan, type ScanAnswer } from '../../engine/scan'
import { ENGINE_CHECK_MS, evaluateWithin } from '../../lib/stockfish'
import { Board } from '../../ui/Board'
import { Guide } from '../../ui/Guides'
import { Speak } from '../../ui/Speak'
import { Stars } from '../../ui/Stars'

const ROUND = 10

/** Vista rápida: tocá la pieza que está suelta o decí que no hay ninguna. */
export function ScanGame({ game, onExit }: { game: Game; onExit: () => void }) {
  const [n, setN] = useState(0)
  const [round, setRound] = useState<{ n: number; scans: Scan[] } | null>(null)
  useEffect(() => {
    let alive = true
    // También salen de las partidas guardadas; si no se pueden leer, quedan las fijas.
    const load = loadRound(game.mode, ROUND).catch((e: unknown) => (console.error(e), scanRound(game.mode, ROUND)))
    void load.then((scans) => alive && setRound({ n, scans }))
    return () => {
      alive = false
    }
  }, [n, game.mode])
  return (
    <div className="flex flex-col gap-3">
      <button type="button" className="back-link self-start" onClick={onExit}>
        ← La aventura
      </button>
      {round?.n === n ? <Play key={n} game={game} round={round.scans} onAgain={() => setN(n + 1)} onExit={onExit} /> : <p className="text-muted">Cargando…</p>}
    </div>
  )
}

function Play({ game, round, onAgain, onExit }: { game: Game; round: Scan[]; onAgain: () => void; onExit: () => void }) {
  const [i, setI] = useState(0)
  const [right, setRight] = useState(0)
  const [combo, setCombo] = useState(0)
  const [best, setBest] = useState(0)
  const [answer, setAnswer] = useState<(ScanAnswer & { tapped: string | null }) | null>(null)
  /** Segundo paso de «cuidar»: la jugada para salvar la pieza. `ok` queda en null mientras el motor la mira. */
  const [save, setSave] = useState<{ san: string; fen: string; from: string; to: string; ok: boolean | null; text: string } | null>(null)
  const scan = round[i]

  if (!scan) {
    const stars = scanStars(right, round.length)
    return (
      <section className="flex flex-col items-center gap-3 rounded-xl bg-surface p-5 text-center" aria-label="Resultado">
        <Guide name={game.guide} size={88} mood={stars > 0 ? 'contento' : 'pensando'} />
        <p className="text-lg font-semibold">
          {right} de {round.length}
        </p>
        <Stars n={stars} className="pop text-3xl" />
        <p className="text-sm text-muted">{best >= 3 ? `Tu mejor racha: ${best} seguidas.` : 'Tomate tu tiempo: acá no corre el reloj.'}</p>
        <div className="grid w-full grid-cols-2 gap-2">
          <button type="button" className="btn-primary" onClick={onAgain}>
            Otra ronda
          </button>
          <button type="button" className="btn" onClick={onExit}>
            Volver al mapa
          </button>
        </div>
      </section>
    )
  }

  function reply(square: string | null) {
    if (answer) return
    // Tocar la pieza que se va a mover vale lo mismo que tocar la casilla de llegada.
    const tapped = scan!.move && square === scan!.move.from ? scan!.move.to : square
    const a = judgeScan(scanFen(scan!), scan!.mode, tapped)
    setAnswer({ ...a, tapped })
    void markSeen(scan!.id).catch((e: unknown) => console.error(e))
    // Si hay que salvar la pieza, el punto se decide con la jugada.
    if (!scan!.save) score(a.ok)
  }

  function score(ok: boolean) {
    const c = ok ? combo + 1 : 0
    setCombo(c)
    setBest(Math.max(best, c))
    if (ok) setRight(right + 1)
    if (i + 1 === round.length) {
      const stars = scanStars(right + (ok ? 1 : 0), round.length)
      if (stars > 0) void recordAdventure(`s:${game.mode}`, stars).catch((e: unknown) => console.error(e))
    }
  }

  function onSave(m: MoveInput): boolean {
    const goal = scan!.save
    if (!goal || !answer || save) return false
    const mv = tryMove(scan!.fen, m)
    if (!mv) return false
    const base = { san: mv.san, fen: mv.fen, from: mv.from, to: mv.to }
    const seen = answer.ok
    const finish = (ok: boolean) => {
      setSave({ ...base, ok, text: explainSave(scan!.fen, scan!.target!, mv.san, ok) })
      score(ok && seen)
    }
    if (mv.san === goal.best || goal.ok || mv.san.endsWith('#')) {
      finish(mv.san === goal.best || mv.san.endsWith('#') || goal.ok!.includes(mv.san))
      return true
    }
    setSave({ ...base, ok: null, text: 'Consultando al motor…' })
    void evaluateWithin(mv.fen, 12, ENGINE_CHECK_MS)
      .then((e) => finish(isGoodAlternative(goal.cp ?? 0, e.score, winPercent)))
      .catch((e: unknown) => {
        console.error(e)
        // Sin motor no se puede juzgar: la jugada no resta.
        setSave({ ...base, ok: true, text: `El motor no respondió. Esta vez la damos por buena.` })
        score(seen)
      })
    return true
  }

  const saving = answer !== null && scan.save !== undefined && save === null
  const boardFen = save ? save.fen : answer ? scanFen(scan) : scan.fen
  const blue = 'rgba(36, 120, 255, 0.85)'
  const arrow = save ? null : answer ? answer.arrow : scan.move
  const marks: Record<string, 'ok' | 'bad'> = {}
  if (answer && !save) {
    if (answer.tapped && !answer.ok) marks[answer.tapped] = 'bad'
    if (scan.target) marks[scan.target] = 'ok'
  }
  return (
    <>
      <header>
        <p className="flex justify-between text-xs text-muted tabular-nums">
          <span>
            {i + 1} de {round.length} · jugás con {scan.color === 'w' ? 'blancas' : 'negras'}
          </span>
          {combo >= 2 && (
            <span key={combo} className="pop font-semibold text-accent">
              ¡{combo} seguidas!
            </span>
          )}
        </p>
        <h1 className="text-lg font-bold leading-tight">{game.question}</h1>
        <p className="text-sm text-muted">{game.hint}</p>
      </header>
      <Board
        fen={boardFen}
        orientation={scan.color === 'w' ? 'white' : 'black'}
        lastMove={save ?? (answer && scan.move ? scan.move : scan.prev)}
        checkSquare={checkSquareOf(boardFen)}
        movableColor={saving ? scan.color : null}
        onMove={onSave}
        onSquareTap={saving ? undefined : reply}
        marks={marks}
        arrows={arrow ? [{ startSquare: arrow.from, endSquare: arrow.to, color: blue }] : undefined}
      />
      {answer ? (
        <section className="note-in flex flex-col gap-2 rounded-xl bg-surface p-4 text-sm" aria-live="polite">
          <p className={`font-semibold ${answer.ok ? 'text-accent' : 'text-red-500'}`}>{answer.ok ? '¡Bien visto!' : 'No era'}{scan.move && ` · ${sanToFigurine(scan.move.san)}`}</p>
          <p>{answer.text}</p>
          <Speak text={answer.text} />
          {saving && <p className="font-semibold">Ahora te toca: ¿cómo lo resolvés? Jugala en el tablero.</p>}
          {save && (
            <div className={`border-l-4 pl-3 ${save.ok === false ? 'border-red-500' : 'border-accent'}`}>
              <p className="font-semibold">
                {save.ok === null ? '' : save.ok ? '¡Resuelto! ' : 'Así no alcanza. '}
                {sanToFigurine(save.san)}
              </p>
              <p>{save.text}</p>
              {save.ok !== null && save.san !== scan.save!.best && <p className="text-muted">La que más le gusta al motor: {sanToFigurine(scan.save!.best)}.</p>}
            </div>
          )}
          {scan.game && (
            <Link to={`/partidas/${scan.game.id}?ply=${scan.game.ply}`} className="flex min-h-12 items-center text-muted underline">
              De tu partida contra {scan.game.rival}, jugada {Math.floor(scan.game.ply / 2) + 1}
            </Link>
          )}
          <button
            type="button"
            className="btn-primary"
            disabled={saving || save?.ok === null}
            onClick={() => {
              setI(i + 1)
              setAnswer(null)
              setSave(null)
            }}
          >
            {i + 1 === round.length ? 'Ver resultado' : 'Siguiente'}
          </button>
        </section>
      ) : (
        <button type="button" className="btn" onClick={() => reply(null)}>
          {game.none}
        </button>
      )}
    </>
  )
}
