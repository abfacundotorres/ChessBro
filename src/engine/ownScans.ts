import { Chess } from 'chess.js'
import { toCp, winPercent, type PositionEval } from './analysis'
import { captures, loose } from './scan'

/** Posiciones de «¿La jugás?» sacadas de una partida ya analizada (H68): jugadas tuyas que dejaban una pieza en el aire y otras que tentaban pero eran seguras. */
export interface OwnScan {
  ply: number
  fen: string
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

/** Mismos criterios que las posiciones fijas (`src/test/safeMoves.test.ts`), con las evaluaciones guardadas en vez del motor. */
export function ownScans({ startFen, moves, me, evals }: OwnScanInput): OwnScan[] {
  const c = new Chess(startFen)
  const bad: OwnScan[] = []
  const safe: OwnScan[] = []
  for (const [ply, uci] of moves.entries()) {
    const fen = c.fen()
    const mine = c.turn() === me
    const quiet = mine && ply >= FIRST_PLY && !c.inCheck()
    const m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
    if (!quiet || m.captured || m.promotion || c.inCheck() || c.isGameOver()) continue
    const before = evals[ply]
    const after = evals[ply + 1]
    if (!before || !after?.best) continue
    const win = winPercent(toCp(before.score))
    const loss = win - winPercent(-toCp(after.score))
    if (win < 25 || win > 92) continue
    const next = c.fen()
    if (loss >= 15 && bad.length < PER_KIND) {
      const free = loose(next, 'jugar')
      if (free.length !== 1 || after.best.slice(2, 4) !== free[0]) continue
      if (Math.max(...captures(next).filter((x) => x.to === free[0]).map((x) => x.gain)) < 2) continue
      bad.push({ ply, fen, san: m.san, target: free[0]! })
    } else if (loss <= 4 && safe.length < PER_KIND) {
      const caps = captures(next)
      if (caps.length === 0 || caps.some((x) => x.gain > 0) || caps.some((x) => x.uci === after.best && x.gain < 0)) continue
      safe.push({ ply, fen, san: m.san, target: null })
    }
    if (bad.length === PER_KIND && safe.length === PER_KIND) break
  }
  return [...bad, ...safe]
}
