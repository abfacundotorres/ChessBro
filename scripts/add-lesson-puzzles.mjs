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
  // Lecciones de H52: un tema por lección, sin mezclar otros motivos tácticos.
  { key: 'xRayAttack', source: 'xRayAttack', lo: 850, hi: 1300, withMate: 2, without: 4, allowed: new Set(['xRayAttack', ...BASE]), noEndgame: false },
  { key: 'intermezzo', source: 'intermezzo', lo: 850, hi: 1300, withMate: 0, without: 6, allowed: new Set(['intermezzo', ...BASE]), noEndgame: false },
  { key: 'interference', source: 'interference', lo: 850, hi: 1300, withMate: 2, without: 3, allowed: new Set(['interference', ...BASE]), noEndgame: false },
  { key: 'clearance', source: 'clearance', lo: 850, hi: 1300, withMate: 2, without: 3, allowed: new Set(['clearance', ...BASE]), noEndgame: false },
  { key: 'promotion', source: 'promotion', lo: 700, hi: 1200, withMate: 0, without: 6, allowed: new Set(['promotion', 'advancedPawn', ...BASE]), noEndgame: false },
  { key: 'backRankMate', source: 'backRankMate', lo: 650, hi: 1000, withMate: 5, without: 0, allowed: new Set(['backRankMate', ...BASE]), noEndgame: false },
  { key: 'smotheredMate', source: 'smotheredMate', lo: 800, hi: 1300, withMate: 4, without: 0, allowed: new Set(['smotheredMate', ...BASE]), noEndgame: false },
  { key: 'kingsideAttack', source: 'kingsideAttack', lo: 900, hi: 1300, withMate: 3, without: 3, allowed: new Set(['kingsideAttack', ...BASE]), noEndgame: false },
  // H55: finales con puzzles de Lichess (otra tanda por tema, sin repetir las de las lecciones anteriores).
  { key: 'pawnEndgameB', source: 'pawnEndgame', lo: 900, hi: 1500, withMate: 0, without: 6, allowed: new Set(['pawnEndgame', 'advancedPawn', 'promotion', 'zugzwang', ...BASE]), noEndgame: false },
  { key: 'rookEndgameB', source: 'rookEndgame', lo: 900, hi: 1500, withMate: 0, without: 6, allowed: new Set(['rookEndgame', 'advancedPawn', 'promotion', ...BASE]), noEndgame: false },
  { key: 'zugzwang', source: 'zugzwang', lo: 800, hi: 1600, withMate: 0, without: 6, allowed: new Set(['zugzwang', 'pawnEndgame', 'advancedPawn', 'promotion', ...BASE]), noEndgame: false },
  // H57: tácticas en la apertura y en el final, jugada tranquila y defensa de nivel medio (`avoidMissions`: sin los puzzles de las misiones).
  { key: 'openingTactic', source: 'opening', lo: 600, hi: 1100, withMate: 1, without: 7, avoidMissions: true, allowed: new Set(['opening', 'fork', 'pin', 'skewer', 'hangingPiece', 'discoveredAttack', 'trappedPiece', 'capturingDefender', 'deflection', 'backRankMate', ...BASE]), noEndgame: true },
  { key: 'endgameTactic', source: 'endgame', lo: 800, hi: 1300, withMate: 1, without: 7, avoidMissions: true, allowed: new Set(['endgame', 'fork', 'pin', 'skewer', 'hangingPiece', 'discoveredAttack', 'trappedPiece', 'capturingDefender', 'deflection', 'promotion', 'advancedPawn', 'crushing', ...BASE]), noEndgame: false },
  { key: 'quietMoveB', source: 'quietMove', lo: 900, hi: 1500, withMate: 0, without: 6, avoidMissions: true, allowed: new Set(['quietMove', ...BASE]), noEndgame: false },
  { key: 'defensiveMoveB', source: 'defensiveMove', lo: 1100, hi: 1600, withMate: 0, without: 6, avoidMissions: true, allowed: new Set(['defensiveMove', 'opening', 'middlegame', 'endgame', 'short', 'oneMove']), noEndgame: false },
  // H58: lecciones de práctica para el nivel inicial (puzzles fáciles de los temas básicos, sin los de las misiones).
  { key: 'mateIn1P', source: 'mateIn1', lo: 450, hi: 850, withMate: 10, without: 0, avoidMissions: true, allowed: new Set(['mateIn1', ...BASE]), noEndgame: false },
  { key: 'hangingPieceP', source: 'hangingPiece', lo: 450, hi: 850, withMate: 0, without: 10, avoidMissions: true, allowed: new Set(['hangingPiece', ...BASE]), noEndgame: false },
  { key: 'forkP', source: 'fork', lo: 450, hi: 900, withMate: 0, without: 8, avoidMissions: true, allowed: new Set(['fork', ...BASE]), noEndgame: false },
  { key: 'pinP', source: 'pin', lo: 450, hi: 900, withMate: 0, without: 8, avoidMissions: true, allowed: new Set(['pin', ...BASE]), noEndgame: false },
  { key: 'mateIn2P', source: 'mateIn2', lo: 500, hi: 900, withMate: 8, without: 0, avoidMissions: true, allowed: new Set(['mateIn2', ...BASE]), noEndgame: false },
]

const files = ['p0400', 'p0600', 'p0800', 'p1000', 'p1200', 'p1400'].map((f) => JSON.parse(readFileSync(new URL(`public/puzzles/${f}.json`, ROOT), 'utf8')))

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
  const taken = new Set(cfg.avoidMissions ? [...readFileSync(new URL('src/content/missions.ts', ROOT), 'utf8').matchAll(/Puzzle de Lichess (\w{5})/g)].map((x) => x[1]) : [])
  for (const id of Object.entries(have).filter(([k]) => k !== cfg.key).flatMap(([, v]) => v.map((p) => p.id))) taken.add(id)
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
// H61: puzzles elegidos a mano por id (el tema no existe como etiqueta en Lichess). Tienen que estar en public/puzzles y no repetirse.
const FIXED = {
  oppositeBishops: ['macwO', 'lWCUA'],
  rookSeventh: ['fwkHh', 'eZdpJ', 'v6035', 'HLp9v'],
}
for (const [key, ids] of Object.entries(FIXED)) {
  const others = new Set(Object.entries(have).filter(([k]) => k !== key).flatMap(([, v]) => v.map((p) => p.id)))
  const rows = ids.map((id) => files.flat().find((r) => r[0] === id && !others.has(id)))
  if (rows.some((r) => !r)) throw new Error(`${key}: falta o se repite algún puzzle`)
  have[key] = pick(rows.map(([id, fen, moves, rating]) => ({ id, fen, moves: moves.split(' '), rating })), ids.length)
  console.log(`${key}: ${have[key].map((p) => `${p.id}:${p.rating}`).join(', ')}`)
}
writeFileSync(OUT, JSON.stringify(have, null, 1) + '\n')
