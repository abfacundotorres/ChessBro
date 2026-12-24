// Arma posiciones para «¿La jugás?» con errores de partidas reales (salida de openingErrors.test.ts con OE_PLIES=0).
// SAFE_IN=a.json,b.json SAFE_OUT=salida.json [SAFE_SHARD=0/4] [SAFE_N=8] npx vitest run src/test/safeMoves.test.ts
import { expect, it } from 'vitest'
import { readFileSync, writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { captures, loose, sideOf } from '../engine/scan'
import { toCp, winPercent } from '../engine/analysis'
import { nodeEngine } from './stockfishNode'

interface Err { ply: number; san: string; bestSan: string; winLoss: number; fenBefore: string; kind: string }

it.runIf(process.env.SAFE_IN)('genera posiciones', async () => {
  const [shard, shards] = (process.env.SAFE_SHARD ?? '0/1').split('/').map(Number) as [number, number]
  const N = Number(process.env.SAFE_N ?? 8)
  const games = process.env.SAFE_IN!.split(',').flatMap((f) => JSON.parse(readFileSync(f, 'utf8')) as { errors: Err[] }[])
  const eng = await nodeEngine()
  const win = async (fen: string) => winPercent(toCp((await eng.evaluate(fen, 14)).score))
  const out: { fen: string; san: string; target: string | null }[] = []
  const count = (yes: boolean) => out.filter((o) => (o.target !== null) === yes).length
  const kinds = new Map<string, number>()
  const t0 = Date.now()
  for (const [i, g] of games.entries()) {
    if (i % shards !== shard) continue
    if ((count(true) >= N && count(false) >= N) || Date.now() - t0 > 90_000) break
    for (const e of g.errors.filter((x) => x.ply >= 20 && x.ply < 60)) {
      // Si faltan de las dos, alterna: la que se jugó (insegura) o la mejor (segura).
      const wantBad = count(true) <= count(false)
      const san = wantBad ? e.san : e.bestSan
      const c = new Chess(e.fenBefore)
      if (c.inCheck() || c.moves().length < 12) continue
      const m = c.move(san)
      if (m.captured || m.promotion || c.isGameOver() || c.inCheck()) continue
      const after = c.fen()
      const free = loose(after, 'cobrar')
      const before = await win(e.fenBefore)
      if (before < 25 || before > 92) continue
      if (wantBad) {
        const top = captures(after).filter((x) => x.to === free[0]).sort((a, b) => b.gain - a.gain)[0]
        if (free.length !== 1 || !top || top.gain < 2) continue
        const reply = await eng.evaluate(after, 14)
        if (reply.best?.slice(2, 4) !== free[0] || before - (100 - winPercent(toCp(reply.score))) < 15) continue
      } else {
        // Tiene que tentar: alguna pieza tuya puede ser capturada, pero está bien cuidada.
        if (free.length > 0 || captures(after).length === 0) continue
        const reply = await eng.evaluate(after, 14)
        if (before - (100 - winPercent(toCp(reply.score))) > 4) continue
        const cap = captures(after).find((x) => x.uci === reply.best)
        if (cap && cap.gain < 0) continue
      }
      const k = `${m.piece}${wantBad}${sideOf(e.fenBefore)}`
      if ((kinds.get(k) ?? 0) >= 3) continue
      kinds.set(k, (kinds.get(k) ?? 0) + 1)
      out.push({ fen: e.fenBefore, san: m.san, target: wantBad ? free[0]! : null })
      break
    }
  }
  writeFileSync(process.env.SAFE_OUT!, JSON.stringify(out))
  expect(out.length).toBeGreaterThan(0)
}, 200_000)
