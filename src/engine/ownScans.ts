import { Chess, type Move, type Square } from 'chess.js'
import { toCp, winPercent, type PositionEval } from './analysis'
import { checkPrize } from './checkMove'
import { missReason, prize, recaptures } from './recapture'
import { captures, checks, loose, mates, passTurn, type ScanMode } from './scan'

/** Posiciones de vista rápida sacadas de una partida ya analizada (H68, H69). */
export interface OwnScan {
  ply: number
  fen: string
  /** Tu jugada: la que se propone en «jugar» y «mate». */
  san: string
  target: string | null
  /** Solo en «cuidar», «cobrar» y «jaque»: la mejor jugada y su evaluación, para aceptar otras que también salven. */
  best?: string
  cp?: number
  /** Solo en «jaque» y «recaptura»: la mejor jugada y lo que sigue. */
  line?: string[]
  /** Solo en «recaptura»: lo que te acaban de comer. */
  took?: { from: string; square: string; piece: string }
}

export interface OwnScanInput {
  startFen: string
  moves: readonly string[]
  me: 'w' | 'b'
  evals: readonly PositionEval[]
}

const FIRST_PLY = 8
const sanOf = (fen: string, uci: string) => new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san
const sansOf = (fen: string, pv: readonly string[]) => {
  const c = new Chess(fen)
  return pv.map((u) => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san)
}
const PER_KIND = 2

/**
 * Hasta 2 posiciones con respuesta y 2 sin nada. Mismos criterios que las fijas (`src/test/safeMoves.test.ts`), con las
 * evaluaciones guardadas en vez del motor.
 */
export function ownScans(mode: ScanMode, { startFen, moves, me, evals }: OwnScanInput): OwnScan[] {
  const c = new Chess(startFen)
  const yes: OwnScan[] = []
  const no: OwnScan[] = []
  let last: Move | null = null
  for (const [ply, uci] of moves.entries()) {
    if (yes.length === PER_KIND && no.length === PER_KIND) break
    const fen = c.fen()
    const usable = c.turn() === me && ply >= FIRST_PLY && !c.inCheck()
    const rival = last
    const m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
    last = m
    const before = evals[ply]
    const after = evals[ply + 1]
    if (!usable || !before?.best || !after) continue
    const win = winPercent(toCp(before.score))
    const loss = win - winPercent(-toCp(after.score))
    const spot = { ply, fen, san: m.san }

    if (mode === 'recaptura') {
      if (loss < 15 || !rival?.captured) continue
      const back = recaptures(fen, rival.to)
      if (back.length === 0) continue
      const isMate = 'mate' in before.score && before.score.mate > 0
      const line = sansOf(fen, before.pv.slice(0, isMate ? 5 : 3))
      const best = sanOf(fen, before.best)
      const r = { fen, square: rival.to, best, line }
      const isBack = back.some((x) => x.san === best)
      const list = isBack ? no : yes
      // Solo si lo que pasó se puede explicar mirando el tablero.
      if (list.length === PER_KIND || missReason(r, m.san) === null || (isBack && !prize(r))) continue
      list.push({ ...spot, target: isBack ? null : before.best.slice(2, 4), best, cp: toCp(before.score), line, took: { from: rival.from, square: rival.to, piece: rival.captured } })
      continue
    }

    if (mode === 'jaque') {
      // Solo con jaque bueno: de los que no sirven no hay evaluación guardada.
      if (loss < 15 || yes.length === PER_KIND || /[+#]$/.test(m.san)) continue
      const isMate = 'mate' in before.score && before.score.mate > 0
      const line = sansOf(fen, before.pv.slice(0, isMate ? 5 : 3))
      if (checkPrize(fen, line) && !yes.some((x) => x.best === line[0])) yes.push({ ...spot, target: before.best.slice(2, 4), best: line[0], cp: toCp(before.score), line })
      continue
    }

    if (mode === 'cobrar') {
      if (yes.length < PER_KIND && loss >= 15) {
        const cap = captures(fen).find((x) => x.uci === before.best)
        const free = loose(fen, 'cobrar')
        if (cap && cap.gain >= 2 && free.length === 1 && free[0] === cap.to && !yes.some((x) => x.target === cap.to) && mates(fen).length === 0) yes.push({ ...spot, target: cap.to, best: sanOf(fen, before.best), cp: toCp(before.score) })
      } else if (no.length < PER_KIND && loss <= 4) {
        const caps = captures(fen)
        if (caps.length >= 2 && caps.every((x) => x.gain <= 0 && (x.uci !== before.best || x.gain === 0))) no.push({ ...spot, target: null })
      }
      continue
    }

    if (mode === 'cuidar') {
      const turned = passTurn(fen)
      if (!turned || after.best === null) continue
      const free = loose(fen, 'cuidar')
      if (loss >= 15 && yes.length < PER_KIND) {
        // Ya estaba atacada, la jugada no la salvó y el rival se la comió (según el motor).
        if (free.length !== 1 || after.best.slice(2, 4) !== free[0] || c.get(free[0] as Square)?.color !== me) continue
        if (!captures(turned).some((x) => x.to === free[0] && x.gain >= 2) || yes.some((x) => x.target === free[0])) continue
        yes.push({ ...spot, target: free[0]!, best: sanOf(fen, before.best), cp: toCp(before.score) })
      } else if (loss <= 4 && no.length < PER_KIND && free.length === 0 && captures(turned).length >= 2 && mates(turned).length === 0) no.push({ ...spot, target: null })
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
