// Comprueba que cada nivel del rival le gana al anterior. LEVELS=1 npx vitest run src/test/levels.test.ts (tarda varios minutos).
// LEVEL_PAIRS="700:600,625:600" compara esos puntos de la escala fina (el primero contra el segundo) en vez de los 6 niveles.
// LEVEL_GAMES = partidas por par (por defecto 10, mitad con cada color). Escribe el marcador de cada par en LEVELS_OUT (por defecto levels.txt).
import { describe, expect, it } from 'vitest'
import { writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { nodeEngine } from './stockfishNode'
import { LEVELS, chooseMove, levelAt, type Level } from '../engine/opponent'
import { toCp, winPercent } from '../engine/analysis'

const run = process.env.LEVELS ? describe : describe.skip
const GAMES = Number(process.env.LEVEL_GAMES ?? 10)
const MAX_PLIES = 160

function rngOf(seed: number) {
  return () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296)
}

/** 1 = ganó `a` (blancas si aWhite), 0 = tablas, -1 = ganó `b`. Si no termina en MAX_PLIES, se adjudica por evaluación (más de 70 % = victoria). */
async function play(a: Level, b: Level, aWhite: boolean, seed: number): Promise<number> {
  const eng = await nodeEngine()
  const rng = rngOf(seed)
  const c = new Chess()
  while (!c.isGameOver() && c.history().length < MAX_PLIES) {
    const whiteMoves = c.turn() === 'w'
    const lv = whiteMoves === aWhite ? a : b
    const legal = c.moves({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? ''))
    const lines = await eng.search(c.fen(), lv.depth, Math.min(lv.multipv, legal.length))
    const uci = chooseMove(lines, legal, lv, rng)!
    c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
  }
  const sign = (white: boolean) => (white === aWhite ? 1 : -1)
  if (c.isCheckmate()) return sign(c.turn() === 'b')
  if (c.isGameOver()) return 0
  const e = await eng.evaluate(c.fen(), 8)
  const whiteWin = winPercent(toCp(e.score) * (c.turn() === 'w' ? 1 : -1))
  return whiteWin > 70 ? sign(true) : whiteWin < 30 ? sign(false) : 0
}

run('niveles del rival', () => {
  it.skipIf(!process.env.LEVEL_PAIRS)('pares de la escala fina', async () => {
    const lines: string[] = []
    for (const [k, pair] of (process.env.LEVEL_PAIRS ?? '').split(',').entries()) {
      const [a, b] = pair.split(':').map(Number) as [number, number]
      let w = 0
      let l = 0
      for (let g = 0; g < GAMES; g++) {
        const r = await play(levelAt(a), levelAt(b), g % 2 === 0, 7000 * (k + 1) + g)
        if (r > 0) w++
        if (r < 0) l++
      }
      lines.push(`${a} vs ${b}: ${w} ganadas, ${GAMES - w - l} tablas, ${l} perdidas`)
      writeFileSync(process.env.LEVELS_OUT ?? 'levels.txt', `${lines.join('\n')}\n`)
    }
  }, 3_000_000)

  it.skipIf(!!process.env.LEVEL_PAIRS)('cada nivel le gana al anterior', async () => {
    const lines: string[] = []
    for (let i = 1; i < LEVELS.length; i++) {
      let score = 0
      let w = 0
      let l = 0
      for (let g = 0; g < GAMES; g++) {
        const r = await play(LEVELS[i]!, LEVELS[i - 1]!, g % 2 === 0, 1000 * i + g)
        score += r
        if (r > 0) w++
        if (r < 0) l++
      }
      lines.push(`nivel ${LEVELS[i]!.id} vs ${LEVELS[i - 1]!.id}: ${w} ganadas, ${GAMES - w - l} tablas, ${l} perdidas`)
      writeFileSync(process.env.LEVELS_OUT ?? 'levels.txt', `${lines.join('\n')}\n`)
      expect(score).toBeGreaterThan(0)
    }
  }, 3_000_000)
})
