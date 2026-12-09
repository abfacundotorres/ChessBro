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
          if (chess.turn() === m.me) uci = (await eng.search(chess.fen(), USER_DEPTH, 1))[0]?.uci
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
