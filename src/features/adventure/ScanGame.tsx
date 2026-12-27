import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { ScanGame as Game } from '../../content/adventure'
import { scanFen, scanRound, type Scan } from '../../content/scans'
import { recordAdventure } from '../../data/adventure'
import { recordFocus } from '../../data/focus'
import { loadRound, markSeen } from '../../data/ownScans'
import { scanStars } from '../../engine/duel'
import { toDateStr } from '../../engine/dates'
import { winPercent } from '../../engine/analysis'
import { isGoodAlternative } from '../../engine/gameCards'
import { checkSquareOf, sanToFigurine, tryMove, type MoveInput } from '../../engine/game'
import { checkPrize, explainBadCheck } from '../../engine/checkMove'
import { explainGift, giftAdvice, type GiftKind } from '../../engine/gift'
import { goodReason, missReason, trouble } from '../../engine/recapture'
import { moveOf } from '../../engine/routine'
import { explainSave, judgeScan, pickCapture, type ScanAnswer } from '../../engine/scan'
import { ENGINE_CHECK_MS, evaluateWithin } from '../../lib/stockfish'
import { Board } from '../../ui/Board'
import { Guide } from '../../ui/Guides'
import { Speak } from '../../ui/Speak'
import { Stars } from '../../ui/Stars'

const ROUND = 10

interface PlayedAnswer extends ScanAnswer {
  /** Posición que se muestra al corregir y la jugada que llevó ahí. */
  view: { from: string; to: string; fen: string }
  line?: string[]
}

/** Corrige «¿Tenés un jaque bueno?»: `san` es el jaque jugado, o null si dijo que ninguno sirve. */
function judgeCheck(scan: Scan, san: string | null, good: boolean): PlayedAnswer {
  const { line, bait } = scan.check!
  const prize = line[0] ? checkPrize(scan.fen, line) : null
  if (!prize) {
    const shown = san ?? bait!
    const view = moveOf(scan.fen, shown)
    const lost = pickCapture(view.fen, 'jugar', view.to)
    return { ok: san === null, text: explainBadCheck(scan.fen, shown), arrow: lost && lost.gain > 0 ? { from: lost.from, to: lost.to } : null, view }
  }
  const best = sanToFigurine(line[0]!)
  const lead = san === line[0] ? '' : san === null ? `Tenías ${best}. ` : good ? `También sirve. La mejor es ${best}: ` : `${explainBadCheck(scan.fen, san)} El bueno era ${best}. `
  const view = moveOf(scan.fen, line[0]!)
  const next = prize.kind === 'doblete' || prize.kind === 'despues' ? moveOf(moveOf(view.fen, line[1]!).fen, line[2]!) : null
  return { ok: good, text: lead + prize.text, arrow: next && { from: next.from, to: next.to }, view, line: line.length > 1 ? line : undefined }
}

/** Corrige «Te comieron, ¿y ahora?». */
function judgeRecapture(scan: Scan, san: string, good: boolean): PlayedAnswer {
  const r = { ...scan.recap!, fen: scan.fen }
  if (good) return { ok: true, text: goodReason(r, san), arrow: null, view: moveOf(scan.fen, san) }
  const best = sanToFigurine(r.best)
  const reason = missReason(r, san) ?? 'No perdés nada enseguida, pero el motor ve algo bastante mejor.'
  const lost = trouble(scan.fen, san)
  // Si se pierde algo, se ve en el tablero después de tu jugada; si no, se muestra la buena.
  const seen = lost !== null && reason.endsWith(lost.text)
  const text = reason.includes(best) || reason.startsWith('Había que') ? reason : `${reason} La mejor era ${best}.`
  const b = moveOf(scan.fen, r.best)
  return seen ? { ok: false, text, arrow: { from: lost.from, to: lost.to }, view: moveOf(scan.fen, san) } : { ok: false, text, arrow: { from: b.from, to: b.to }, view: { ...scan.prev!, fen: scan.fen } }
}

const TOOK: Record<string, string> = { p: 'un peón', n: 'el caballo', b: 'el alfil', r: 'la torre', q: 'la dama' }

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
  /** Solo en «jugar»: cómo se regalaba el material en las que fallaste. */
  const [missed, setMissed] = useState<GiftKind[]>([])
  const [answer, setAnswer] = useState<(ScanAnswer & { tapped: string | null; view?: PlayedAnswer['view']; line?: string[] }) | null>(null)
  /** En los que se juegan: aviso al jugar algo que no es jaque, o mientras el motor mira. */
  const [note, setNote] = useState<'no-es-jaque' | 'mirando' | null>(null)
  /** Segundo paso de «cuidar»: la jugada para salvar la pieza. `ok` queda en null mientras el motor la mira. */
  const [save, setSave] = useState<{ san: string; fen: string; from: string; to: string; ok: boolean | null; text: string } | null>(null)
  const scan = round[i]

  if (!scan) {
    const stars = scanStars(right, round.length)
    const advice = giftAdvice(missed)
    return (
      <section className="flex flex-col items-center gap-3 rounded-xl bg-surface p-5 text-center" aria-label="Resultado">
        <Guide name={game.guide} size={88} mood={stars > 0 ? 'contento' : 'pensando'} />
        <p className="text-lg font-semibold">
          {right} de {round.length}
        </p>
        <Stars n={stars} className="pop text-3xl" />
        <p className="text-sm text-muted">{best >= 3 ? `Tu mejor racha: ${best} seguidas.` : 'Tomate tu tiempo: acá no corre el reloj.'}</p>
        {advice && <p className="text-sm font-semibold">{advice}</p>}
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
    if (answer || note === 'mirando') return
    if (scan!.mode === 'jaque') return close(judgeCheck(scan!, null, false))
    if (scan!.mode === 'recaptura') return
    // Tocar la pieza que se va a mover vale lo mismo que tocar la casilla de llegada.
    const tapped = scan!.move && square === scan!.move.from ? scan!.move.to : square
    const a = judgeScan(scanFen(scan!), scan!.mode, tapped)
    const gift = scan!.mode === 'jugar' && scan!.target ? explainGift(scan!.fen, scan!.move!.san) : null
    if (gift) {
      a.text = gift.text
      if (!a.ok) setMissed([...missed, gift.kind])
    }
    setAnswer({ ...a, tapped })
    void markSeen(scan!.id).catch((e: unknown) => console.error(e))
    // Si hay que salvar la pieza, el punto se decide con la jugada.
    if (!scan!.save) score(a.ok)
  }

  function close(a: PlayedAnswer) {
    setNote(null)
    setAnswer({ ...a, tapped: null })
    void markSeen(scan!.id).catch((e: unknown) => console.error(e))
    score(a.ok)
  }

  function onPlay(m: MoveInput): boolean {
    if (answer || note === 'mirando') return false
    const mv = tryMove(scan!.fen, m)
    if (!mv) return false
    const isCheck = scan!.mode === 'jaque'
    if (isCheck && !/[+#]$/.test(mv.san)) {
      setNote('no-es-jaque')
      return false
    }
    const { ok, cp, best } = isCheck ? { ...scan!.check!, best: scan!.check!.line[0] } : scan!.recap!
    const finish = (good: boolean) => close(isCheck ? judgeCheck(scan!, mv.san, good) : judgeRecapture(scan!, mv.san, good))
    if (mv.san === best || mv.san.endsWith('#')) finish(true)
    else if (ok) finish(ok.includes(mv.san))
    else {
      setNote('mirando')
      void evaluateWithin(mv.fen, 12, ENGINE_CHECK_MS)
        .then((e) => finish(isGoodAlternative(cp ?? 0, e.score, winPercent)))
        .catch((e: unknown) => {
          console.error(e)
          setNote(null) // sin motor no se puede juzgar: queda para probar otra
        })
    }
    return true
  }

  function score(ok: boolean) {
    const c = ok ? combo + 1 : 0
    setCombo(c)
    setBest(Math.max(best, c))
    if (ok) setRight(right + 1)
    if (i + 1 === round.length) {
      void recordFocus(game.mode, right + (ok ? 1 : 0), round.length, toDateStr(new Date())).catch((e: unknown) => console.error(e))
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
  const playing = scan.mode === 'jaque' || scan.mode === 'recaptura'
  const boardFen = answer?.view ? answer.view.fen : save ? save.fen : answer ? scanFen(scan) : scan.fen
  const blue = 'rgba(36, 120, 255, 0.85)'
  const arrow = save ? null : answer ? answer.arrow : scan.move
  const marks: Record<string, 'ok' | 'bad'> = {}
  if (answer && !save && !playing) {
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
        <h1 className="text-lg font-bold leading-tight">
          {scan.recap && `Te comieron ${TOOK[scan.recap.took]} en ${scan.recap.square}. `}
          {game.question}
        </h1>
        <p className="text-sm text-muted">{game.hint}</p>
      </header>
      <Board
        key={scan.id}
        fen={boardFen}
        orientation={scan.color === 'w' ? 'white' : 'black'}
        lastMove={answer?.view ?? save ?? (answer && scan.move ? scan.move : scan.prev)}
        checkSquare={checkSquareOf(boardFen)}
        movableColor={saving || (playing && !answer) ? scan.color : null}
        onMove={playing ? onPlay : onSave}
        onSquareTap={saving || playing ? undefined : reply}
        marks={marks}
        arrows={arrow ? [{ startSquare: arrow.from, endSquare: arrow.to, color: blue }] : undefined}
      />
      {answer ? (
        <section className="note-in flex flex-col gap-2 rounded-xl bg-surface p-4 text-sm" aria-live="polite">
          <p className={`font-semibold ${answer.ok ? 'text-accent' : 'text-red-500'}`}>{answer.ok ? '¡Bien visto!' : 'No era'}{scan.move && ` · ${sanToFigurine(scan.move.san)}`}</p>
          <p>{answer.text}</p>
          {answer.line && <p className="text-muted">{answer.line.map(sanToFigurine).join(' ')}</p>}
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
              setNote(null)
              setSave(null)
            }}
          >
            {i + 1 === round.length ? 'Ver resultado' : 'Siguiente'}
          </button>
        </section>
      ) : (
        <>
          {note && <p className="text-center text-sm" role="status">{note === 'mirando' ? 'Consultando al motor…' : 'Esa jugada no da jaque. Buscá uno o tocá el botón.'}</p>}
          {game.none && (
            <button type="button" className="btn" onClick={() => reply(null)}>
              {game.none}
            </button>
          )}
        </>
      )}
    </>
  )
}
