// Busca posiciones de apertura para los mini-juegos «¿Hay algo gratis?» y «¿Te están por comer algo?».
// SCANS=<archivo> SCAN_MODE=cobrar|cuidar SCAN_YES=1|0 [SCAN_N=24] npx vitest run src/test/scans.test.ts
// Escribe un JSON con [{ mode, target, moves }]. Después se juntan en src/content/scans.json.
import { expect, it } from 'vitest'
import { writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { DEEP_LINES } from '../content/openingLines'
import { captures, loose, viewFen, type ScanMode } from '../engine/scan'
import { toCp } from '../engine/analysis'
import { nodeEngine } from './stockfishNode'

it.runIf(process.env.SCANS)('genera posiciones', async () => {
  const mode = (process.env.SCAN_MODE ?? 'cobrar') as ScanMode
  const yes = process.env.SCAN_YES === '1'
  const N = Number(process.env.SCAN_N ?? 24)
  let seed = yes ? 11 : 23
  const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296
  const eng = await nodeEngine()
  // Comienzos de las líneas, justo antes de una jugada del rival.
  const starts = new Map<string, { opening: string; moves: string[]; book: string }>()
  for (const l of DEEP_LINES)
    for (let k = l.color === 'w' ? 1 : 2; k < Math.min(13, l.moves.length); k += 2) starts.set(l.moves.slice(0, k + 1).join(' '), { opening: l.opening ?? '', moves: l.moves.slice(0, k), book: l.moves[k]! })
  const pool = [...starts.values()].map((s) => ({ s, r: rnd() })).sort((a, b) => a.r - b.r).map((x) => x.s)
  const out: { mode: ScanMode; target: string | null; moves: string[] }[] = []
  const perOpening = new Map<string, number>()
  const perTarget = new Map<string, number>()
  const seen = new Set<string>()
  const t0 = Date.now()
  for (const { opening, moves, book } of pool) {
    if (out.length >= N || Date.now() - t0 > 80_000) break
    if ((perOpening.get(opening) ?? 0) >= 2) continue
    const c = new Chess()
    for (const m of moves) c.move(m)
    // Jugadas creíbles del rival: la del libro, o desarrollar / mover un peón sin regalarse en la casilla de llegada.
    const alts = c.moves({ verbose: true }).filter((m) => m.san === book || (!m.captured && 'pnbq'.includes(m.piece) && !'ah'.includes(m.to[0]!) ))
    alts.sort((a, b) => (b.san === book ? 1 : 0) - (a.san === book ? 1 : 0) || rnd() - 0.5)
    for (const m of alts.slice(0, yes ? 14 : 5)) {
      const d = new Chess(c.fen())
      d.move(m.san)
      const fen = d.fen()
      const v = viewFen(fen, mode)
      if (!v || d.inCheck()) continue
      const caps = captures(v)
      const free = loose(fen, mode)
      if (yes ? free.length !== 1 : free.length > 0 || caps.length === 0) continue
      const target = free[0] ?? null
      if (yes && mode === 'cobrar' && target === m.to && rnd() < 0.7) continue
      const key = `${target ?? caps[0]!.to}${caps.find((x) => x.to === (target ?? caps[0]!.to))!.captured}`
      const board = fen.split(' ')[0]!
      if (seen.has(board) || (perTarget.get(key) ?? 0) >= 4) continue
      const lines = await eng.search(v, 12, 4)
      const best = lines[0]!
      const cap = caps.find((x) => x.uci === best.uci)
      if (yes) {
        if (best.uci.slice(2, 4) !== target) continue
        const other = lines.find((l) => l.uci.slice(2, 4) !== target)
        if (!other || toCp(best.score) - toCp(other.score) < 90) continue
      } else if (cap && cap.gain < 0) continue // la mejor es un sacrificio: confunde
      else if (mode === 'cuidar' && toCp(best.score) - -toCp((await eng.search(fen, 12, 1))[0]!.score) > 200) continue // hay una amenaza más larga
      seen.add(board)
      perTarget.set(key, (perTarget.get(key) ?? 0) + 1)
      perOpening.set(opening, (perOpening.get(opening) ?? 0) + 1)
      out.push({ mode, target, moves: [...moves, m.san] })
      break
    }
  }
  writeFileSync(process.env.SCANS!, JSON.stringify(out))
  console.log(mode, yes, out.length, `${Date.now() - t0} ms`)
  expect(out.length).toBeGreaterThan(0)
}, 200_000)
