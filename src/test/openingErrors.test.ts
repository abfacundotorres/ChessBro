// Herramienta de análisis (opt-in): pasa por Stockfish partidas públicas de Chess.com ya bajadas y guarda los errores.
// OE_IN=carpeta-con-json OE_USER=usuario OE_OUT=salida.json [OE_PLIES=20 (0 = partida entera)] [OE_MAX=partidas más recientes]
// [OE_SHARD=0/4] [OE_DEPTH=10] npx vitest run src/test/openingErrors.test.ts
import { it } from 'vitest'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { analyzeGame, type PositionEval } from '../engine/analysis'
import { parseChesscomGame } from '../data/chesscom'
import { nodeEngine } from './stockfishNode'

it.runIf(process.env.OE_IN)('errores de partidas reales', async () => {
  const dir = process.env.OE_IN!
  const depth = Number(process.env.OE_DEPTH ?? 10)
  const plies = Number(process.env.OE_PLIES ?? 20)
  const [shard, shards] = (process.env.OE_SHARD ?? '0/1').split('/').map(Number) as [number, number]
  const raw = readdirSync(dir).filter((f) => f.endsWith('.json')).flatMap((f) => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')).games as { end_time: number; time_class: string }[])
  const games = raw
    .filter((g) => g.time_class === 'blitz' || g.time_class === 'rapid')
    .sort((a, b) => b.end_time - a.end_time)
    .slice(0, Number(process.env.OE_MAX ?? 1e9))
    .filter((_, i) => i % shards === shard)
  const eng = await nodeEngine()
  const cache = new Map<string, PositionEval>()
  const out: unknown[] = []
  for (const g of games) {
    const p = parseChesscomGame(g, process.env.OE_USER!)
    if (!p) continue
    const moves = plies ? p.moves.slice(0, plies) : p.moves
    const c = new Chess(p.startFen)
    const evals: PositionEval[] = []
    for (let i = 0; i <= moves.length; i++) {
      const key = c.fen().split(' ').slice(0, 4).join(' ')
      let e = cache.get(key)
      if (!e) {
        e = c.isCheckmate() ? { score: { mate: 0 }, best: null, pv: [] } : c.isGameOver() ? { score: { cp: 0 }, best: null, pv: [] } : await eng.evaluate(c.fen(), depth)
        cache.set(key, e)
      }
      evals.push(e)
      const m = moves[i]
      if (m) c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] })
    }
    const a = analyzeGame({ startFen: p.startFen, moves, evals, me: p.me })
    out.push({ end: g.end_time, cls: g.time_class, me: p.me, winner: p.winner, opening: p.opening, plies: p.moves.length, sans: c.history().slice(0, 20), accuracy: a.accuracy, errors: a.errors.map((e) => ({ ...e, pv: evals[e.ply + 1]!.pv.slice(0, 4), bestPv: evals[e.ply]!.pv.slice(0, 5) })), cp: evals.map((e) => ('cp' in e.score ? e.score.cp : e.score.mate > 0 ? 9999 : -9999)) })
  }
  writeFileSync(process.env.OE_OUT!, JSON.stringify(out))
}, 3_000_000)
