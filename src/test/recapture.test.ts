// Arma las posiciones de «Te comieron, ¿y ahora?» (H73) con errores de partidas reales (salida de openingErrors.test.ts con OE_PLIES=0):
// el rival acaba de capturar, se puede recapturar y la jugada hecha fue un error.
// RECAP_GOOD es otra lista de jugadas, con el mismo formato, en las que se recapturó bien: equilibran las tandas.
// RECAP_IN=a.json,b.json RECAP_GOOD=c.json RECAP_OUT=salida.json [RECAP_SHARD=0/3] npx vitest run src/test/recapture.test.ts
import { expect, it } from 'vitest'
import { readFileSync, writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { toCp, winPercent } from '../engine/analysis'
import { explainable, recaptures } from '../engine/recapture'
import { nodeEngine } from './stockfishNode'

interface Err { ply: number; san: string; winLoss: number; severity: string; fenBefore: string; fenBeforePrev: string; prevUci: string }

it.runIf(process.env.RECAP_IN)('genera posiciones', async () => {
  const [shard, shards] = (process.env.RECAP_SHARD ?? '0/1').split('/').map(Number) as [number, number]
  const errors = process.env.RECAP_IN!.split(',').flatMap((f) => JSON.parse(readFileSync(f, 'utf8')) as { errors: Err[] }[]).flatMap((g) => g.errors.filter((e) => e.ply >= 12 && e.winLoss >= 15 && e.prevUci))
  const good = process.env.RECAP_GOOD ? (JSON.parse(readFileSync(process.env.RECAP_GOOD, 'utf8')) as Err[]) : []
  const eng = await nodeEngine()
  const out: unknown[] = []
  let found = 0
  const scan = async (list: Err[], wantBack: boolean, limit: number, ms: number) => {
    const t0 = Date.now()
    found = 0
    for (const [i, e] of list.entries()) {
      if (i % shards !== shard) continue
      if (Date.now() - t0 > ms || found >= limit) break
      const prev = new Chess(e.fenBeforePrev).move({ from: e.prevUci.slice(0, 2), to: e.prevUci.slice(2, 4), promotion: e.prevUci[4] })
      const legal = new Chess(e.fenBefore).moves({ verbose: true })
      const back = recaptures(e.fenBefore, prev.to)
      if (!prev.captured || back.length === 0 || legal.length < 8 || new Chess(e.fenBefore).inCheck()) continue
      const before = await eng.evaluate(e.fenBefore, 14)
      const win = winPercent(toCp(before.score))
      if (win < 15 || win > 97) continue
      const line: string[] = []
      const b = new Chess(e.fenBefore)
      const mate = 'mate' in before.score && before.score.mate > 0
      for (const u of before.pv.slice(0, mate ? 5 : 3)) line.push(b.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san)
      const best = line[0]!
      const isBack = back.some((m) => m.san === best)
      if (wantBack && !isBack) continue
      const loss = new Map<string, number>()
      for (const m of legal) loss.set(m.san, m.san.endsWith('#') ? 0 : win - winPercent(-toCp((await eng.evaluate(m.after, 12)).score)))
      const ok = [...loss].filter(([, x]) => x < 10).map(([san]) => san)
      // Sin zona gris en lo que se pregunta: una recaptura vale o pierde bastante.
      if (!ok.includes(best) || ok.length > 4 || back.some((m) => loss.get(m.san)! >= 10 && loss.get(m.san)! < 13)) continue
      const fine = back.filter((m) => ok.includes(m.san))
      if (isBack ? fine.length !== ok.length : fine.length > 0) continue
      if (!explainable({ fen: e.fenBefore, square: prev.to, best, line }, ok)) continue
      out.push({ fen: e.fenBefore, from: prev.from, square: prev.to, took: prev.captured, best, ok, line })
      found++
    }
  }
  await scan(errors, false, 40, 85_000)
  await scan(good, true, 6, 25_000)
  writeFileSync(process.env.RECAP_OUT!, JSON.stringify(out))
  expect(out.length).toBeGreaterThan(0)
}, 200_000)
