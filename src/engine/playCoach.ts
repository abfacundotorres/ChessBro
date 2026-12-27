import { Chess } from 'chess.js'
import { analyzeGame, winPercent, toCp, type MoveError, type PositionEval } from './analysis'
import { explainError } from './commentary'

export type FeedbackTone = 'best' | 'good' | 'inaccuracy' | 'mistake' | 'blunder'

export interface Feedback {
  tone: FeedbackTone
  headline: string
  text: string
  /** Mejor jugada del motor (UCI y SAN) cuando conviene mostrarla (siempre que no la hayas jugado). */
  bestUci: string | null
  bestSan: string | null
  /** El error completo, si lo hubo (para guardar o explicar más). */
  error: MoveError | null
}

export interface FeedbackInput {
  fenBefore: string
  /** Tu jugada en UCI. */
  played: string
  /** Eval antes de tu jugada (tu punto de vista) y después (el del rival). */
  before: PositionEval
  after: PositionEval
  /** La jugada anterior del rival y la posición previa, para el comentario (opcionales). */
  prevUci?: string | null
  fenBeforePrev?: string | null
}

const HEADLINE: Record<Exclude<FeedbackTone, 'best' | 'good'>, string> = {
  inaccuracy: 'Había algo mejor',
  mistake: 'Error',
  blunder: 'Ojo: error grave',
}

/**
 * Aviso después de tu jugada. Reusa el análisis de partidas (mismos umbrales y mismas explicaciones) con una partida
 * de una sola jugada, así que lo que te dice acá es lo mismo que te diría el análisis de esa partida.
 */
export function feedbackFor({ fenBefore, played, before, after, prevUci = null, fenBeforePrev = null }: FeedbackInput): Feedback {
  const me = fenBefore.split(' ')[1] === 'b' ? 'b' : 'w'
  const summary = analyzeGame({ startFen: fenBefore, moves: [played], evals: [before, after], me })
  const err = summary.errors[0]
  if (err) {
    const e: MoveError = { ...err, prevUci, fenBeforePrev }
    return { tone: e.severity, headline: HEADLINE[e.severity], text: explainError(e, { lines: { bestPv: before.pv, reply: after.best } }), bestUci: e.bestUci, bestSan: e.bestSan, error: e }
  }
  const loss = Math.max(0, winPercent(toCp(before.score)) - winPercent(-toCp(after.score)))
  if (before.best === played) return { tone: 'best', headline: '¡La mejor jugada!', text: 'Es la que más recomienda el motor.', bestUci: null, bestSan: null, error: null }
  let bestSan: string | null = null
  if (before.best) {
    try {
      bestSan = new Chess(fenBefore).move({ from: before.best.slice(0, 2), to: before.best.slice(2, 4), promotion: before.best[4] }).san
    } catch {
      bestSan = null
    }
  }
  return {
    tone: 'good',
    headline: 'Bien',
    text: loss < 2 ? 'Jugada sólida: el motor ve casi lo mismo que con la suya.' : 'Jugada razonable: perdés muy poco respecto de la mejor.',
    bestUci: before.best,
    bestSan,
    error: null,
  }
}
