// Arma las posiciones de «La rutina» (H71) con las propias que tienen algo para ver: agrega la mejor jugada y todas las que pierden menos de 10 puntos.
// ROUTINE_OUT=salida.json [ROUTINE_SHARD=0/3] npx vitest run src/test/routine.test.ts
import { expect, it } from 'vitest'
import { writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { toCp, winPercent } from '../engine/analysis'
import safe from '../content/safeMoves.json'
import mate from '../content/mateMoves.json'
import cash from '../content/cashSpots.json'
import { nodeEngine } from './stockfishNode'

it.runIf(process.env.ROUTINE_OUT)('genera posiciones', async () => {
  const [shard, shards] = (process.env.ROUTINE_SHARD ?? '0/1').split('/').map(Number) as [number, number]
  const eng = await nodeEngine()
  const all = [...safe.map((s) => ({ ...s, kind: 'cae' })), ...mate.map((s) => ({ ...s, kind: 'mate' })), ...cash.map((s) => ({ ...s, kind: 'gratis' }))].filter((s) => s.target)
  const out: { fen: string; kind: string; best: string; ok: string[] }[] = []
  for (const [i, s] of all.entries()) {
    if (i % shards !== shard) continue
    const before = await eng.evaluate(s.fen, 14)
    const win = winPercent(toCp(before.score))
    const legal = new Chess(s.fen).moves({ verbose: true })
    const best = legal.find((m) => m.from + m.to + (m.promotion ?? '') === before.best)?.san
    const ok: string[] = []
    for (const m of legal) if (m.san.endsWith('#') || win - winPercent(-toCp((await eng.evaluate(m.after, 12)).score)) < 10) ok.push(m.san)
    // Si casi todo sirve, no hay nada que ver.
    if (best && ok.includes(best) && ok.length <= legal.length / 2) out.push({ fen: s.fen, kind: s.kind, best, ok })
  }
  writeFileSync(process.env.ROUTINE_OUT!, JSON.stringify(out))
  expect(out.length).toBeGreaterThan(0)
}, 200_000)
