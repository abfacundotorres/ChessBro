// Comprueba que las misiones armadas a partir de errores se pueden cumplir: usa posiciones de puzzles como «errores» (la
// posición de antes de tu jugada), calcula la línea del motor, arma la misión y la juega un jugador fuerte contra el rival de 800.
// GAMEMISSIONS=1 npx vitest run src/test/gameMissions.test.ts  (tarda unos minutos). GM_OUT = archivo de salida.
import { describe, expect, it } from 'vitest'
import { writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import lessonPuzzles from '../content/lessonPuzzles.json'
import { missionFromError } from '../engine/missionFromError'
import { judgeMission } from '../engine/missions'
import { chooseMove, levelAt } from '../engine/opponent'
import type { ErrorKind, MoveError } from '../engine/analysis'
import { nodeEngine } from './stockfishNode'

const run = process.env.GAMEMISSIONS ? describe : describe.skip
const RUNS = Number(process.env.GM_RUNS ?? 3)
const KIND: Record<string, ErrorKind> = { mateIn2: 'missedMate', mateIn3: 'missedMate', fork: 'missedTactic', pin: 'missedTactic', skewer: 'missedTactic', discoveredAttack: 'missedTactic', hangingPiece: 'missedTactic', deflection: 'missedTactic', trappedPiece: 'missedTactic', defensiveMoveEasy: 'hanging' }

const rngOf = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296)

run('misiones de tus partidas: se pueden cumplir', () => {
  it('un jugador fuerte las gana en casi todos los casos', async () => {
    const eng = await nodeEngine()
    const lv = levelAt(800)
    const out: string[] = []
    let made = 0
    let won = 0
    let played = 0
    const bad: string[] = []
    for (const [theme, kind] of Object.entries(KIND)) {
      const list = (lessonPuzzles as unknown as Record<string, { id: string; fen: string }[]>)[theme] ?? []
      for (const p of list) {
        const before = await eng.evaluate(p.fen, 12)
        const e: MoveError = { ply: 20, san: '?', bestUci: before.best ?? '', bestSan: '?', severity: 'blunder', kind, winLoss: 40, fenBefore: p.fen, prevUci: null, fenBeforePrev: null }
        const m = missionFromError(e, before)
        if (!m) { out.push(`${theme} ${p.id}: sin misión`); continue }
        made++
        const results: string[] = []
        for (let r = 0; r < RUNS; r++) {
          const rng = rngOf(500 + r)
          const moves: string[] = []
          const chess = new Chess(m.rules.fen)
          let st = judgeMission(m.rules, moves)
          while (st.status === 'playing' && moves.length < 40) {
            const legal = chess.moves({ verbose: true }).map((x) => x.from + x.to + (x.promotion ?? ''))
            const uci = chess.turn() === m.rules.me ? (await eng.search(chess.fen(), 10, 1))[0]?.uci : chooseMove(await eng.search(chess.fen(), lv.depth, Math.min(lv.multipv, legal.length)), legal, lv, rng) ?? undefined
            if (!uci) break
            chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
            moves.push(uci)
            st = judgeMission(m.rules, moves)
          }
          played++
          if (st.status === 'won') won++
          else bad.push(`${theme} ${p.id} (${m.kind})`)
          results.push(`${st.status}${st.reason ? `(${st.reason})` : ''}`)
        }
        out.push(`${theme} ${p.id} [${m.kind} ${JSON.stringify(m.rules.objective)}]: ${results.join(' ')}`)
      }
    }
    out.push(`\nmisiones armadas: ${made}; partidas ganadas: ${won}/${played}`)
    writeFileSync(process.env.GM_OUT ?? 'game-missions.txt', out.join('\n') + '\n')
    expect(won / Math.max(1, played), bad.join('\n')).toBeGreaterThan(0.9)
  }, 1_800_000)
})
