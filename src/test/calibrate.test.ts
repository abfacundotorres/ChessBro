// Herramienta de calibración (opt-in): analiza con Stockfish partidas públicas ya bajadas y resume cómo juega el usuario.
// CALIBRATE=1 CAL_IN=carpeta-con-json-de-chess.com CAL_USER=usuario CAL_N=40 CAL_OUT=informe.json npx vitest run src/test/calibrate.test.ts
import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { analyzeGame, type PositionEval } from '../engine/analysis'
import { nodeEngine } from './stockfishNode'

const run = process.env.CALIBRATE ? describe : describe.skip
const DEPTH = Number(process.env.CAL_DEPTH ?? 10)

interface CcGame { pgn: string; time_class: string; rules: string; end_time: number; white: { username: string; rating: number; result: string }; black: { username: string; rating: number; result: string } }

run('calibración con partidas reales', () => {
  it('analiza y resume', async () => {
    const dir = process.env.CAL_IN!
    const user = process.env.CAL_USER!.toLowerCase()
    const all: CcGame[] = readdirSync(dir).filter((f) => f.endsWith('.json')).flatMap((f) => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')).games as CcGame[])
    const games = all.filter((g) => g.rules === 'chess' && g.time_class === 'blitz' && g.pgn).sort((a, b) => b.end_time - a.end_time)
    // Una de cada tres, para no cargar solo con la racha más reciente.
    const pick = games.filter((_, i) => i % 3 === 0).slice(0, Number(process.env.CAL_N ?? 40))
    const eng = await nodeEngine()
    const out: unknown[] = []
    for (const g of pick) {
      const me = g.white.username.toLowerCase() === user ? 'w' : 'b'
      const c = new Chess()
      try { c.loadPgn(g.pgn) } catch { continue }
      const hist = c.history({ verbose: true })
      if (hist.length < 12) continue
      const moves = hist.map((m) => `${m.from}${m.to}${m.promotion ?? ''}`)
      const replay = new Chess()
      const evals: PositionEval[] = [await eng.evaluate(replay.fen(), DEPTH)]
      for (const m of moves) {
        replay.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] })
        evals.push(replay.isGameOver() ? { score: replay.isCheckmate() ? { mate: 0 } : { cp: 0 }, depth: DEPTH, pv: [], best: undefined } as unknown as PositionEval : await eng.evaluate(replay.fen(), DEPTH))
      }
      const a = analyzeGame({ startFen: new Chess().fen(), moves, evals, me })
      const mine = me === 'w' ? g.white : g.black
      const opp = me === 'w' ? g.black : g.white
      out.push({ me, plies: moves.length, result: mine.result, rating: mine.rating, oppRating: opp.rating, accuracy: a.accuracy, avgWinLoss: Math.round(a.avgWinLoss * 10) / 10, counts: a.counts, kinds: a.errors.filter((e) => e.severity !== 'inaccuracy').map((e) => ({ kind: e.kind, sev: e.severity, ply: e.ply })) })
    }
    writeFileSync(process.env.CAL_OUT!, JSON.stringify(out))
    expect(out.length).toBeGreaterThan(5)
  }, 3_000_000)
})
