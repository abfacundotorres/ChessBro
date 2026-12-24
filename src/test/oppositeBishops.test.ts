// Herramienta de autoría (opt-in): busca con Stockfish posiciones de alfiles de colores opuestos con pocas jugadas buenas.
// OB=<cantidad> OBOUT=<archivo> npx vitest run src/test/oppositeBishops.test.ts
import { it } from 'vitest'
import { writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { toCp, winPercent } from '../engine/analysis'
import { nodeEngine } from './stockfishNode'
const sq = (f: number, r: number) => 'abcdefgh'[f]! + (r + 1)
const dark = (s: string) => ('abcdefgh'.indexOf(s[0]!) + Number(s[1])) % 2 === 0
let seed = 12345
const rnd = (n: number) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n }
it.runIf(process.env.OB)('buscar', async () => {
  const eng = await nodeEngine()
  const out: string[] = []
  const N = Number(process.env.OB)
  for (let i = 0; i < N; i++) {
    const used = new Set<string>()
    const pick = (fl: number, fh: number, rl: number, rh: number) => { for (;;) { const s = sq(fl + rnd(fh - fl + 1), rl + rnd(rh - rl + 1)); if (!used.has(s)) { used.add(s); return s } } }
    const wp = [pick(0, 7, 2, 5)]; if (rnd(2)) wp.push(pick(0, 7, 2, 5))
    const bp = rnd(3) === 0 ? [pick(0, 7, 2, 5)] : []
    const wk = pick(0, 7, 0, 7), bk = pick(0, 7, 0, 7)
    const wb = pick(0, 7, 0, 7); let bb = pick(0, 7, 0, 7); let t = 0
    while (dark(bb) === dark(wb) && t++ < 20) { used.delete(bb); bb = pick(0, 7, 0, 7) }
    if (dark(bb) === dark(wb)) continue
    const grid: string[][] = Array.from({ length: 8 }, () => Array(8).fill(''))
    const put = (s: string, p: string) => { grid[8 - Number(s[1])]![ 'abcdefgh'.indexOf(s[0]!)] = p }
    wp.forEach((s) => put(s, 'P')); bp.forEach((s) => put(s, 'p')); put(wk, 'K'); put(bk, 'k'); put(wb, 'B'); put(bb, 'b')
    const fen = grid.map((r) => { let o = '', e = 0; for (const c of r) { if (c) { if (e) o += e; e = 0; o += c } else e++ } return o + (e || '') }).join('/') + ' w - - 0 1'
    let c: Chess; try { c = new Chess(fen) } catch { continue }
    if (c.isGameOver() || c.inCheck()) continue
    const tmp = new Chess(fen.replace(' w ', ' b ')); if (tmp.inCheck()) continue
    const base = await eng.evaluate(fen, 10); const be = toCp(base.score)
    if (be < 150 && be > -50) continue
    const moves = c.moves({ verbose: true }); const all: Record<string, number> = {}
    for (const m of moves) { const d = new Chess(fen); d.move(m); if (d.isDraw()) { all[m.san] = 0; continue } const e = await eng.evaluate(d.fen(), 10); all[m.san] = -toCp(e.score) }
    const best = Math.max(...Object.values(all))
    const good = Object.entries(all).filter(([, v]) => winPercent(best) - winPercent(v) < 8).map(([k]) => k)
    out.push(`${fen} | best ${best} good ${good.length}/${moves.length} [${good.join(' ')}] bp=${bp.length}`)
  }
  writeFileSync(process.env.OBOUT!, out.join('\n'))
}, 3_000_000)
