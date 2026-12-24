import { Chess } from 'chess.js'
import { toCp, winPercent, type PositionEval } from './analysis'
import { captures, checks, loose, mates, type ScanMode } from './scan'

/** Posiciones de vista rápida sacadas de una partida ya analizada (H68, H69). */
export type OwnMode = Exclude<ScanMode, 'cuidar'>

export interface OwnScan {
  ply: number
  fen: string
  /** Tu jugada: la que se propone en «jugar» y «mate». */
  san: string
  target: string | null
}

export interface OwnScanInput {
  startFen: string
  moves: readonly string[]
  me: 'w' | 'b'
  evals: readonly PositionEval[]
}

const FIRST_PLY = 8
const PER_KIND = 2

/**
 * Hasta 2 posiciones con respuesta y 2 sin nada. Mismos criterios que las fijas (`src/test/safeMoves.test.ts`), con las
 * evaluaciones guardadas en vez del motor.
 */
export function ownScans(mode: OwnMode, { startFen, moves, me, evals }: OwnScanInput): OwnScan[] {
  const c = new Chess(startFen)
  const yes: OwnScan[] = []
  const no: OwnScan[] = []
  for (const [ply, uci] of moves.entries()) {
    if (yes.length === PER_KIND && no.length === PER_KIND) break
    const fen = c.fen()
    const usable = c.turn() === me && ply >= FIRST_PLY && !c.inCheck()
    const m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
    const before = evals[ply]
    const after = evals[ply + 1]
    if (!usable || !before?.best || !after) continue
    const win = winPercent(toCp(before.score))
    const loss = win - winPercent(-toCp(after.score))
    const spot = { ply, fen, san: m.san }

    if (mode === 'cobrar') {
      if (yes.length < PER_KIND && loss >= 15) {
        const cap = captures(fen).find((x) => x.uci === before.best)
        const free = loose(fen, 'cobrar')
        if (cap && cap.gain >= 2 && free.length === 1 && free[0] === cap.to && !yes.some((x) => x.target === cap.to) && mates(fen).length === 0) yes.push({ ...spot, target: cap.to })
      } else if (no.length < PER_KIND && loss <= 4) {
        const caps = captures(fen)
        if (caps.length >= 2 && caps.every((x) => x.gain <= 0 && (x.uci !== before.best || x.gain === 0))) no.push({ ...spot, target: null })
      }
      continue
    }

    if (m.promotion || c.inCheck() || c.isGameOver() || !after.best) continue
    const next = c.fen()
    if (mode === 'mate') {
      const inOne = 'mate' in after.score && after.score.mate === 1
      if (inOne && yes.length < PER_KIND) {
        const to = loose(next, 'mate')
        if (to.length === 1 && !('mate' in before.score && before.score.mate < 0)) yes.push({ ...spot, target: to[0]! })
      } else if (!inOne && no.length < PER_KIND && loss <= 4 && mates(next).length === 0 && checks(next).length > 0) no.push({ ...spot, target: null })
      continue
    }

    if (m.captured || win < 25 || win > 92) continue
    if (loss >= 15 && yes.length < PER_KIND) {
      const free = loose(next, 'jugar')
      if (free.length !== 1 || after.best.slice(2, 4) !== free[0]) continue
      if (Math.max(...captures(next).filter((x) => x.to === free[0]).map((x) => x.gain)) < 2) continue
      yes.push({ ...spot, target: free[0]! })
    } else if (loss <= 4 && no.length < PER_KIND) {
      const caps = captures(next)
      if (caps.length === 0 || caps.some((x) => x.gain > 0) || caps.some((x) => x.uci === after.best && x.gain < 0)) continue
      no.push({ ...spot, target: null })
    }
  }
  return [...yes, ...no]
}
