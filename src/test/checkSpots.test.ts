// Arma las posiciones de «¿Tenés un jaque bueno?» (H72) con errores de partidas reales (salida de openingErrors.test.ts con OE_PLIES=0).
// Con jaque bueno: la mejor jugada era un jaque y no se jugó. Sin jaque bueno: se dio un jaque que era un error.
// CHECK_IN=a.json,b.json CHECK_OUT=salida.json [CHECK_SHARD=0/3] [CHECK_N=14] npx vitest run src/test/checkSpots.test.ts
import { expect, it } from 'vitest'
import { readFileSync, writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { toCp, winPercent } from '../engine/analysis'
import { checkPrize, checksOf } from '../engine/checkMove'
import { nodeEngine } from './stockfishNode'

interface Err { ply: number; san: string; bestSan: string; winLoss: number; severity: string; fenBefore: string }

it.runIf(process.env.CHECK_IN)('genera posiciones', async () => {
  const [shard, shards] = (process.env.CHECK_SHARD ?? '0/1').split('/').map(Number) as [number, number]
  const N = Number(process.env.CHECK_N ?? 14)
  const errors = process.env.CHECK_IN!.split(',').flatMap((f) => JSON.parse(readFileSync(f, 'utf8')) as { errors: Err[] }[]).flatMap((g) => g.errors.filter((e) => e.ply >= 20 && e.winLoss >= 15))
  const good = errors.filter((e) => /[+#]$/.test(e.bestSan) && !/[+#]$/.test(e.san))
  const bad = errors.filter((e) => /\+$/.test(e.san) && !/[+#]$/.test(e.bestSan))
  const eng = await nodeEngine()
  const out: { fen: string; ok: string[]; line: string[]; bait?: string }[] = []
  const kinds = new Map<string, number>()
  const t0 = Date.now()
  for (const [yes, list] of [[true, good], [false, bad]] as const) {
    let n = 0
    for (const [i, e] of list.entries()) {
      if (i % shards !== shard || n >= N) continue
      if (Date.now() - t0 > (yes ? 45_000 : 80_000)) break
      const c = new Chess(e.fenBefore)
      if (c.inCheck()) continue
      const before = await eng.evaluate(e.fenBefore, 14)
      const win = winPercent(toCp(before.score))
      if (win < 20 || (!yes && win > 97)) continue
      const line: string[] = []
      const isMate = 'mate' in before.score && before.score.mate > 0
      for (const u of before.pv.slice(0, isMate ? 9 : 3)) line.push(c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san)
      const prize = yes ? checkPrize(e.fenBefore, line) : null
      if (yes ? !prize : /[+#]$/.test(line[0]!)) continue
      const losses = []
      for (const m of new Chess(e.fenBefore).moves({ verbose: true })) {
        const check = /[+#]$/.test(m.san)
        if (!yes && !check) continue
        losses.push({ san: m.san, check, loss: m.san.endsWith('#') ? 0 : win - winPercent(-toCp((await eng.evaluate(m.after, 12)).score)) })
      }
      // Sin ambigüedad: si hay jaque bueno, lo demás pierde bastante; si no hay, todos los jaques pierden bastante.
      if (losses.some((x) => (yes ? !x.check && x.loss < 12 : x.loss < 12))) continue
      const ok = losses.filter((x) => x.check && x.loss < 10).map((x) => x.san)
      if (yes && !ok.includes(line[0]!)) continue
      const k = yes ? `${prize!.kind}${line[0]![0]}` : `no${e.san[0]}`
      if ((kinds.get(k) ?? 0) >= 4) continue
      kinds.set(k, (kinds.get(k) ?? 0) + 1)
      out.push(yes ? { fen: e.fenBefore, ok, line } : { fen: e.fenBefore, ok: [], line: [], bait: e.san })
      expect(checksOf(e.fenBefore).length).toBeGreaterThan(0)
      n++
    }
  }
  writeFileSync(process.env.CHECK_OUT!, JSON.stringify(out))
}, 200_000)
