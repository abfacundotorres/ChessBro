// Arma posiciones para los juegos de vista rápida con errores de partidas reales (salida de openingErrors.test.ts con OE_PLIES=0).
// SAFE_KIND: jugar («¿La jugás?», jugadas 11 a 30), mate («¿Te dan mate?»), cobrar («¿Hay algo gratis?») o cuidar («¿Te están por comer algo?», con las jugadas que salvan), de la jugada 11 en adelante.
// SAFE_SKIP: JSON con posiciones que ya están (para agregar sin repetir). SAFE_HOW: solo regalos de esos tipos (`engine/gift.ts`). SAFE_CAP=1: las seguras, solo capturas. SAFE_PER: cuántas parecidas se aceptan (3).
// SAFE_KIND=mate SAFE_IN=a.json,b.json SAFE_OUT=salida.json [SAFE_SHARD=0/4] [SAFE_N=8] npx vitest run src/test/safeMoves.test.ts
import { expect, it } from 'vitest'
import { readFileSync, writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { giftOf } from '../engine/gift'
import { captures, checks, loose, mates, passTurn, sideOf } from '../engine/scan'
import { toCp, winPercent } from '../engine/analysis'
import { nodeEngine } from './stockfishNode'

const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 }

interface Err { ply: number; san: string; bestSan: string; winLoss: number; fenBefore: string; kind: string }

it.runIf(process.env.SAFE_IN)('genera posiciones', async () => {
  const kind = (process.env.SAFE_KIND ?? 'jugar') as 'jugar' | 'mate' | 'cobrar' | 'cuidar'
  const [shard, shards] = (process.env.SAFE_SHARD ?? '0/1').split('/').map(Number) as [number, number]
  const N = Number(process.env.SAFE_N ?? 8)
  const games = process.env.SAFE_IN!.split(',').flatMap((f) => JSON.parse(readFileSync(f, 'utf8')) as { errors: Err[] }[])
  const eng = await nodeEngine()
  const winOf = async (fen: string) => winPercent(toCp((await eng.evaluate(fen, 14)).score))
  const out: { fen: string; san?: string; target: string | null; best?: string; ok?: string[] }[] = []
  const count = (yes: boolean) => out.filter((o) => (o.target !== null) === yes).length
  const kinds = new Map<string, number>()
  const HOW = process.env.SAFE_HOW?.split(',')
  const PER = Number(process.env.SAFE_PER ?? 3)
  const skip = new Set(process.env.SAFE_SKIP ? (JSON.parse(readFileSync(process.env.SAFE_SKIP, 'utf8')) as { fen: string }[]).map((x) => x.fen) : [])
  const fresh = (k: string) => {
    if ((kinds.get(k) ?? 0) >= PER) return false
    kinds.set(k, (kinds.get(k) ?? 0) + 1)
    return true
  }

  /** «jugar» y «mate»: la jugada hecha (insegura) o la mejor (segura). */
  async function propose(e: Err, wantBad: boolean): Promise<boolean> {
    const san = wantBad ? e.san : e.bestSan
    const c = new Chess(e.fenBefore)
    if (skip.has(e.fenBefore) || c.inCheck() || c.moves().length < 12) return false
    const m = c.move(san)
    if (m.promotion || c.isGameOver() || c.inCheck()) return false
    const after = c.fen()
    const free = loose(after, kind)
    let how = ''
    if (kind === 'mate') {
      // Las seguras tienen que tentar: el rival tiene algún jaque, pero ninguno es mate.
      if (wantBad ? free.length !== 1 : free.length > 0 || checks(after).length === 0) return false
      const before = await eng.evaluate(e.fenBefore, 14)
      if ('mate' in before.score && before.score.mate < 0) return false
      if (!wantBad && winPercent(toCp(before.score)) - (100 - (await winOf(after))) > 4) return false
    } else {
      const lost = wantBad && free.length === 1 ? captures(after).filter((x) => x.to === free[0]).sort((a, b) => b.gain - a.gain)[0] : undefined
      if (lost) how = giftOf(e.fenBefore, m.san, lost.from, lost.to).kind
      if (wantBad ? !lost || how === 'otra' || (HOW && !HOW.includes(how)) : (process.env.SAFE_CAP && !m.captured) || free.length > 0 || captures(after).length === 0) return false
      const before = await winOf(e.fenBefore)
      if (before < 25 || before > 92) return false
      if (wantBad) {
        const top = captures(after).filter((x) => x.to === free[0]).sort((a, b) => b.gain - a.gain)[0]
        // Si capturaste, lo que perdés tiene que superar lo que ganaste.
        if (free.length !== 1 || !top || top.gain - (m.captured ? VALUE[m.captured]! : 0) < 2) return false
        const reply = await eng.evaluate(after, 14)
        if (reply.best?.slice(2, 4) !== free[0] || before - (100 - winPercent(toCp(reply.score))) < 15) return false
      } else {
        // Tiene que tentar: alguna pieza tuya puede ser capturada, pero está bien cuidada.
        if (free.length > 0 || captures(after).length === 0) return false
        const reply = await eng.evaluate(after, 14)
        if (before - (100 - winPercent(toCp(reply.score))) > 4) return false
        const cap = captures(after).find((x) => x.uci === reply.best)
        if (cap && cap.gain < 0) return false
      }
    }
    if (!fresh(`${m.piece}${wantBad}${sideOf(e.fenBefore)}${how}${m.captured ? 'x' : ''}`)) return false
    out.push({ fen: e.fenBefore, san: m.san, target: wantBad ? free[0]! : null })
    return true
  }

  /** «cobrar»: lo que quedó gratis y no se capturó, o una posición donde ninguna captura gana. */
  async function cash(e: Err, wantFree: boolean): Promise<boolean> {
    if (new Chess(e.fenBefore).inCheck()) return false
    const free = loose(e.fenBefore, 'cobrar')
    const caps = captures(e.fenBefore)
    if (wantFree ? free.length !== 1 || e.winLoss < 15 || mates(e.fenBefore).length > 0 : free.length > 0 || caps.length < 2) return false
    const lines = await eng.search(e.fenBefore, 14, 1)
    const best = lines[0]!
    const cap = caps.find((x) => x.uci === best.uci)
    if (wantFree ? !cap || cap.to !== free[0] || cap.gain < 2 : cap !== undefined && cap.gain < 0) return false
    if (!fresh(`${cap?.captured ?? '-'}${cap?.piece ?? '-'}${wantFree}${sideOf(e.fenBefore)}`)) return false
    out.push({ fen: e.fenBefore, target: wantFree ? free[0]! : null })
    return true
  }

  /** «cuidar»: lo que ya estaba atacado y quedó igual (con las jugadas que pierden menos de 10 puntos), o una posición sin nada en peligro. */
  async function guard(e: Err, wantThreat: boolean): Promise<boolean> {
    const turned = passTurn(e.fenBefore)
    if (!turned) return false
    const free = loose(e.fenBefore, 'cuidar')
    const caps = captures(turned)
    const reply = async () => (await eng.search(turned, 14, 1))[0]!.uci
    if (!wantThreat) {
      if (free.length > 0 || caps.length < 2 || mates(turned).length > 0) return false
      const best = await reply()
      const cap = caps.find((x) => x.uci === best)
      if (cap && cap.gain < 0) return false
      if (!fresh(`no${sideOf(e.fenBefore)}${new Chess(e.fenBefore).move(e.bestSan).piece}`)) return false
      out.push({ fen: e.fenBefore, target: null })
      return true
    }
    const top = caps.find((x) => x.to === free[0] && x.gain >= 2)
    if (free.length !== 1 || !top) return false
    const played = new Chess(e.fenBefore)
    played.move(e.san)
    if (!loose(played.fen(), 'cobrar').includes(free[0]!) || (await reply()).slice(2, 4) !== free[0]) return false
    const before = await eng.evaluate(e.fenBefore, 14)
    const win = winPercent(toCp(before.score))
    if (win < 20 || win > 95) return false
    const legal = new Chess(e.fenBefore).moves({ verbose: true })
    const ok: string[] = []
    for (const m of legal) if (m.san.endsWith('#') || win - winPercent(-toCp((await eng.evaluate(m.after, 12)).score)) < 10) ok.push(m.san)
    const bestSan = legal.find((m) => m.from + m.to + (m.promotion ?? '') === before.best)?.san
    if (!bestSan || !ok.includes(bestSan) || ok.length > legal.length / 2) return false
    if (!fresh(`${top.captured}${top.piece}${sideOf(e.fenBefore)}`)) return false
    out.push({ fen: e.fenBefore, target: free[0]!, best: bestSan, ok })
    return true
  }

  const t0 = Date.now()
  for (const [i, g] of games.entries()) {
    if (i % shards !== shard) continue
    if ((count(true) >= N && count(false) >= N) || Date.now() - t0 > 60_000) break
    for (const e of g.errors.filter((x) => x.ply >= 20 && (kind !== 'jugar' || x.ply < 60))) {
      const yes = count(true) < N && (kind === 'mate' ? e.kind === 'allowedMate' : kind === 'cobrar' ? e.kind === 'missedTactic' : kind === 'cuidar' ? e.kind === 'hanging' : count(true) <= count(false))
      if (!yes && count(false) >= N) continue
      if (kind !== 'jugar' && !yes && e.kind !== 'positional') continue
      if (await (kind === 'cobrar' ? cash(e, yes) : kind === 'cuidar' ? guard(e, yes) : propose(e, yes))) break
    }
  }
  writeFileSync(process.env.SAFE_OUT!, JSON.stringify(out))
  expect(out.length).toBeGreaterThan(0)
}, 200_000)
