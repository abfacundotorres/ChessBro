// Agrega a src/content/lessonPuzzles.json ejercicios de un tema sacados de los subconjuntos que ya están en public/puzzles
// (no hace falta bajar la base completa de Lichess, CC0). Determinístico: menor RD, después rating, después id.
// Uso: node scripts/add-lesson-puzzles.mjs   (idempotente: reemplaza el tema)
// Criterio: tema principal `sacrifice`, 1 o 2 jugadas del usuario, rating 850–1150, sin otros motivos tácticos mezclados
// (solo etiquetas de fase, mate y ataque al rey), sin repetir puzzles de otros temas. Cada puzzle se verifica con chess.js.
import { readFileSync, writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'

const ROOT = new URL('../', import.meta.url)
const idx = JSON.parse(readFileSync(new URL('public/puzzles/index.json', ROOT), 'utf8'))
const OUT = new URL('src/content/lessonPuzzles.json', ROOT)
const have = JSON.parse(readFileSync(OUT, 'utf8'))
const T = idx.themes
const has = (mask, t) => Math.floor(mask / 2 ** T.indexOf(t)) % 2 === 1
const ALLOWED = new Set(['sacrifice', 'mate', 'mateIn1', 'mateIn2', 'opening', 'middlegame', 'endgame', 'kingsideAttack', 'clearance', 'short', 'oneMove'])

// tema → [rating mín, máx, cantidad de mate-en-2, cantidad sin mate]
const THEME = 'sacrifice'
const [LO, HI, WITH_MATE, WITHOUT] = [850, 1150, 4, 2]

// Los puzzles de otros temas no se repiten; los del propio tema se reemplazan (por eso el script es idempotente).
const taken = new Set(Object.entries(have).filter(([k]) => k !== THEME).flatMap(([, v]) => v.map((p) => p.id)))
const cands = []
for (const f of ['p0800', 'p1000', 'p1200']) {
  for (const [id, fen, moves, rating, rd, mask] of JSON.parse(readFileSync(new URL(`public/puzzles/${f}.json`, ROOT), 'utf8'))) {
    if (!has(mask, THEME) || rating < LO || rating > HI || rd > 80 || taken.has(id)) continue
    const m = moves.split(' ')
    if (m.length < 2 || m.length > 4 || m.length % 2 !== 0) continue
    if (T.some((t) => has(mask, t) && !ALLOWED.has(t))) continue
    cands.push({ id, fen, moves: m, rating, rd, mate: has(mask, 'mate') })
  }
}
cands.sort((a, b) => a.rd - b.rd || a.rating - b.rating || (a.id < b.id ? -1 : 1))

const pick = (list, n) => {
  const out = []
  for (const p of list) {
    const c = new Chess(p.fen)
    try {
      c.move({ from: p.moves[0].slice(0, 2), to: p.moves[0].slice(2, 4), promotion: p.moves[0][4] })
      const start = c.fen()
      for (const u of p.moves.slice(1)) c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })
      out.push({ id: p.id, fen: start, line: p.moves.slice(1), rating: p.rating })
    } catch {
      continue
    }
    if (out.length === n) break
  }
  return out
}
const picked = [...pick(cands.filter((p) => p.mate), WITH_MATE), ...pick(cands.filter((p) => !p.mate), WITHOUT)].sort((a, b) => a.rating - b.rating)
have[THEME] = picked
writeFileSync(OUT, JSON.stringify(have, null, 1) + '\n')
console.log(`${THEME}: ${picked.length} (${picked.map((p) => `${p.id}:${p.rating}`).join(', ')}) de ${cands.length} candidatos`)
