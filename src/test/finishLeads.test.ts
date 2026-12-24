// Comprueba que las posiciones de «Cerrar partidas ganadas» se pueden rematar: la mejor jugada del motor contra el rival que se equivoca.
// FINISH=1 [FINISH_RIVAL=1400] [FINISH_RUNS=2] [FINISH_SHARD=0/4] [FINISH_OUT=archivo] npx vitest run src/test/finishLeads.test.ts
import { expect, it } from 'vitest'
import { writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { LEADS } from '../content/leads'
import { toCp } from '../engine/analysis'
import { leadState } from '../engine/finishLead'
import { chooseMove, levelAt } from '../engine/opponent'
import { nodeEngine } from './stockfishNode'

it.runIf(process.env.FINISH)('un jugador fuerte remata todas', async () => {
  const eng = await nodeEngine()
  const level = levelAt(Number(process.env.FINISH_RIVAL ?? 1400))
  const [shard, shards] = (process.env.FINISH_SHARD ?? '0/1').split('/').map(Number) as [number, number]
  const out: string[] = []
  const bad: string[] = []
  for (const p of LEADS.filter((_, i) => i % shards === shard)) {
    for (let r = 0; r < Number(process.env.FINISH_RUNS ?? 2); r++) {
      let seed = 1000 + r
      const rng = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296
      const c = new Chess(p.fen)
      const me = c.turn()
      // Al empezar, la app tiene que ver ventaja con la misma profundidad que usa la pantalla.
      const start = toCp((await eng.evaluate(p.fen, 12)).score)
      if (leadState(start) === 'gone') bad.push(`${p.id}: arranca sin ventaja (${start})`)
      let mine = 0
      while (!c.isGameOver() && mine < 120) {
        let uci: string | null | undefined
        if (c.turn() === me) {
          uci = (await eng.evaluate(c.fen(), 12)).best
          mine++
        } else {
          const legal = c.moves({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? ''))
          uci = chooseMove(await eng.search(c.fen(), level.depth, Math.min(level.multipv, legal.length)), legal, level, rng)
        }
        if (!uci) break
        c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
      }
      const won = c.isCheckmate() && c.turn() !== me
      out.push(`${p.id} #${r + 1}: ${won ? 'mate' : c.isGameOver() ? 'NO GANADA' : 'sin terminar'} en ${mine} (inicio ${start})`)
      if (!won) bad.push(out.at(-1)!)
    }
  }
  if (process.env.FINISH_OUT) writeFileSync(process.env.FINISH_OUT, out.join('\n') + '\n')
  expect(bad, bad.join('\n')).toEqual([])
}, 900_000)
