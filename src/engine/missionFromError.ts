import { Chess, type Square } from 'chess.js'
import type { MoveError, PositionEval } from './analysis'
import { materialBalance, type MissionRules } from './missions'

/**
 * Convierte un error de tus partidas en una misión: la posición es la de antes de tu jugada y el objetivo sale de la
 * línea principal que calculó el motor (`before.pv`), así que siempre se puede cumplir si se juega como ella:
 *  - tenías mate forzado → dar mate en (mate + 2) jugadas;
 *  - había una táctica que ganaba material → ganar ese material (hasta 5 puntos);
 *  - dejaste material en el aire o permitiste un mate → aguantar 3 jugadas perdiendo lo mismo que la línea del motor (mínimo 1).
 * Devuelve null si el error no da una misión clara (imprecisiones, apertura, final, posicional, o la mejor línea no gana nada).
 */
export type GameMissionKind = 'mate' | 'win' | 'hold'

export interface ErrorMission {
  rules: MissionRules
  kind: GameMissionKind
}

const PAIRS = 3

/** Material (para quien mueve primero) después de cada respuesta del rival siguiendo `pv`: gains[k] = tras k+1 jugadas tuyas. */
function gainsAlong(fen: string, pv: readonly string[]): number[] {
  const chess = new Chess(fen)
  const me = chess.turn()
  const start = materialBalance(fen, me)
  const gains: number[] = []
  for (let i = 0; i + 1 < pv.length && gains.length < PAIRS; i += 2) {
    try {
      for (const uci of [pv[i]!, pv[i + 1]!]) chess.move({ from: uci.slice(0, 2) as Square, to: uci.slice(2, 4) as Square, promotion: uci[4] })
    } catch {
      break
    }
    gains.push(materialBalance(chess.fen(), me) - start)
  }
  return gains
}

export function missionFromError(e: MoveError, before: PositionEval): ErrorMission | null {
  if (e.severity === 'inaccuracy') return null
  const me = new Chess(e.fenBefore).turn()
  const score = before.score
  // Una «táctica perdida» que en realidad era mate forzado se juega como misión de mate.
  if (e.kind === 'missedMate' || (e.kind === 'missedTactic' && 'mate' in score && score.mate > 0)) {
    if (!('mate' in score) || score.mate <= 0) return null
    return { kind: 'mate', rules: { fen: e.fenBefore, me, objective: { kind: 'mate', maxMoves: score.mate + 2 } } }
  }
  const gains = gainsAlong(e.fenBefore, before.pv)
  if (e.kind === 'missedTactic') {
    const best = Math.max(0, ...gains)
    if (best < 2) return null
    const k = gains.indexOf(best)
    return { kind: 'win', rules: { fen: e.fenBefore, me, objective: { kind: 'material', gain: Math.min(5, best), maxMoves: Math.max(5, k + 4) } } }
  }
  if (e.kind === 'hanging' || e.kind === 'allowedMate') {
    if ('mate' in score && score.mate < 0) return null // ni la mejor jugada evita el mate: no hay defensa que enseñar
    if (gains.length === 0) return null
    const loss = Math.max(0, -(gains.at(-1) ?? 0))
    if (loss > 2) return null
    return { kind: 'hold', rules: { fen: e.fenBefore, me, objective: { kind: 'survive', maxLoss: Math.max(1, loss), maxMoves: 3 } } }
  }
  return null
}
