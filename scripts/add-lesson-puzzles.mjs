// Agrega a src/content/lessonPuzzles.json ejercicios de varios temas sacados de los subconjuntos que ya están en public/puzzles
// (no hace falta bajar la base completa de Lichess, CC0). Determinístico: menor RD, después rating, después id.
// Uso: node scripts/add-lesson-puzzles.mjs   (idempotente: reemplaza cada tema y no toca los demás)
// Criterio: 1 o 2 jugadas del usuario, RD ≤ 80, solo las etiquetas permitidas de cada tema (así no se mezclan motivos
// tácticos), sin repetir puzzles de otros temas. Cada puzzle se verifica con chess.js.
import { readFileSync, writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'

const ROOT = new URL('../', import.meta.url)
const idx = JSON.parse(readFileSync(new URL('public/puzzles/index.json', ROOT), 'utf8'))
const OUT = new URL('src/content/lessonPuzzles.json', ROOT)
const have = JSON.parse(readFileSync(OUT, 'utf8'))
const T = idx.themes
const has = (mask, t) => Math.floor(mask / 2 ** T.indexOf(t)) % 2 === 1

// Un tema por entrada. `key`: clave en lessonPuzzles.json. `source`: tema de Lichess. `allowed`: las únicas etiquetas que puede
// tener el puzzle. `noEndgame`: descarta finales. `withMate` / `without`: cuántos puzzles con y sin mate.
const BASE = ['mate', 'mateIn1', 'mateIn2', 'opening', 'middlegame', 'endgame', 'kingsideAttack', 'clearance', 'short', 'oneMove']
const CONFIGS = [
  { key: 'sacrifice', source: 'sacrifice', lo: 850, hi: 1150, withMate: 4, without: 2, allowed: new Set(['sacrifice', ...BASE]), noEndgame: false },
  // Defenderse de una amenaza (lección «¿Qué quiere hacer el rival?»): solo de apertura y medio juego.
  { key: 'defensiveMoveEasy', source: 'defensiveMove', lo: 700, hi: 1100, withMate: 0, without: 6, allowed: new Set(['defensiveMove', 'opening', 'middlegame', 'short', 'oneMove']), noEndgame: true },
]

const files = ['p0400', 'p0600', 'p0800', 'p1000', 'p1200'].map((f) => JSON.parse(readFileSync(new URL(`public/puzzles/${f}.json`, ROOT), 'utf8')))

function pick(list, n) {
  const out = []
  for (const p of list) {
    if (out.length === n) break
    const c = new Chess(p.fen)
    try {
      c.move({ from: p.moves[0].slice(0, 2), to: p.moves[0].slice(2, 4), promotion: p.moves[0][4] })
      const start = c.fen()
      for (const u of p.moves.slice(1)) c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })
      out.push({ id: p.id, fen: start, line: p.moves.slice(1), rating: p.rating })
    } catch {
      continue
    }
  }
  return out
}

for (const cfg of CONFIGS) {
  // Los puzzles de otros temas no se repiten; los del propio tema se reemplazan (por eso el script es idempotente).
  const taken = new Set(Object.entries(have).filter(([k]) => k !== cfg.key).flatMap(([, v]) => v.map((p) => p.id)))
  const cands = []
  for (const rows of files) {
    for (const [id, fen, moves, rating, rd, mask] of rows) {
      if (!has(mask, cfg.source) || rating < cfg.lo || rating > cfg.hi || rd > 80 || taken.has(id)) continue
      const m = moves.split(' ')
      if (m.length < 2 || m.length > 4 || m.length % 2 !== 0) continue
      if (T.some((t) => has(mask, t) && !cfg.allowed.has(t))) continue
      if (cfg.noEndgame && has(mask, 'endgame')) continue
      cands.push({ id, fen, moves: m, rating, rd, mate: has(mask, 'mate') })
    }
  }
  cands.sort((a, b) => a.rd - b.rd || a.rating - b.rating || (a.id < b.id ? -1 : 1))
  const picked = [...pick(cands.filter((p) => p.mate), cfg.withMate), ...pick(cands.filter((p) => !p.mate), cfg.without)].sort((a, b) => a.rating - b.rating)
  have[cfg.key] = picked
  console.log(`${cfg.key}: ${picked.length} (${picked.map((p) => `${p.id}:${p.rating}`).join(', ')}) de ${cands.length} candidatos`)
}
writeFileSync(OUT, JSON.stringify(have, null, 1) + '\n')
