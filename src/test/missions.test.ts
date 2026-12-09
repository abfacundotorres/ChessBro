// Comprueba que cada misión se puede cumplir: un «jugador» fuerte (la mejor jugada del motor) contra el rival que le toca.
// MISSIONS=1 npx vitest run src/test/missions.test.ts  (tarda un par de minutos). MISSION_RUNS = partidas por misión (3 por defecto).
// Escribe el detalle en MISSIONS_OUT (por defecto missions.txt).
import { describe, expect, it } from 'vitest'
import { writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { MISSIONS } from '../content/missions'
import { judgeMission } from '../engine/missions'
import { chooseMove, levelAt } from '../engine/opponent'
import { nodeEngine } from './stockfishNode'

const run = process.env.MISSIONS ? describe : describe.skip
const RUNS = Number(process.env.MISSION_RUNS ?? 3)
const USER_DEPTH = 10

// Distancia en jugadas de una pieza (caballo o rey) en tablero vacío: sirve para guiar al «jugador» en las misiones de llegar.
function geoDist(piece: string, from: string, to: string): number {
  const f = [from.charCodeAt(0) - 97, Number(from[1]) - 1]
  const t = [to.charCodeAt(0) - 97, Number(to[1]) - 1]
  if (piece === 'k') return Math.max(Math.abs(f[0]! - t[0]!), Math.abs(f[1]! - t[1]!))
  const steps = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]
  const seen = new Set([f.join()])
  let layer = [f]
  for (let d = 0; layer.length; d++) {
    if (layer.some((c) => c[0] === t[0] && c[1] === t[1])) return d
    const next: number[][] = []
    for (const c of layer) for (const [dx, dy] of steps) {
      const n = [c[0]! + dx!, c[1]! + dy!]
      if (n[0]! < 0 || n[0]! > 7 || n[1]! < 0 || n[1]! > 7 || seen.has(n.join())) continue
      seen.add(n.join()); next.push(n)
    }
    layer = next
  }
  return 99
}

function rngOf(seed: number) {
  return () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296)
}

run('misiones: se pueden cumplir', () => {
  it('un jugador fuerte las gana dentro del límite contra el rival de cada una', async () => {
    const eng = await nodeEngine()
    const out: string[] = []
    const failures: string[] = []
    for (const m of MISSIONS) {
      const lv = levelAt(m.points)
      const results: string[] = []
      for (let r = 0; r < RUNS; r++) {
        const rng = rngOf(1000 + r)
        const moves: string[] = []
        const chess = new Chess(m.fen)
        let state = judgeMission(m, moves)
        while (state.status === 'playing' && moves.length < 80) {
          const legal = chess.moves({ verbose: true }).map((x) => x.from + x.to + (x.promotion ?? ''))
          let uci: string | undefined
          const o = m.objective
          if (chess.turn() === m.me && o.kind === 'reach') {
            const all = chess.moves({ verbose: true }).filter((x) => x.piece === o.piece)
            // Un jugador atento no se para donde lo capturan (si puede evitarlo).
            const safe = all.filter((x) => { const c2 = new Chess(chess.fen()); c2.move(x); return !x.captured && !c2.isAttacked(x.to, c2.turn()) })
            const mine = all.some((x) => x.to === o.square) ? all.filter((x) => x.to === o.square) : safe.length ? safe : all
            mine.sort((a, b) => geoDist(o.piece, a.to, o.square) - geoDist(o.piece, b.to, o.square))
            uci = mine[0] ? mine[0].from + mine[0].to : undefined
          } else if (chess.turn() === m.me) uci = (await eng.search(chess.fen(), USER_DEPTH, 1))[0]?.uci
          else uci = chooseMove(await eng.search(chess.fen(), lv.depth, Math.min(lv.multipv, legal.length)), legal, lv, rng) ?? undefined
          if (!uci) break
          chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
          moves.push(uci)
          state = judgeMission(m, moves)
        }
        results.push(`${state.status}${state.status === 'lost' ? `(${state.reason})` : ''} en ${state.myMoves}/${m.objective.maxMoves}`)
        if (state.status !== 'won') failures.push(`${m.id} (partida ${r + 1}): ${results.at(-1)}`)
      }
      out.push(`${m.id}: ${results.join(' · ')}`)
    }
    writeFileSync(process.env.MISSIONS_OUT ?? 'missions.txt', out.join('\n') + '\n')
    expect(failures, failures.join('\n')).toEqual([])
  }, 900_000)
})
