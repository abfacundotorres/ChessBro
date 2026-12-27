import { expect, it } from 'vitest'
import type { GameAnalysis, MoveError, PositionEval } from '../analysis'
import { bestMoveText } from '../commentary'
import { replayMoments } from '../lastGame'

const err = (p: Partial<MoveError>): MoveError => ({ ply: 0, san: '', bestUci: '', bestSan: '', severity: 'blunder', kind: 'positional', winLoss: 32, fenBefore: '', prevUci: null, fenBeforePrev: null, ...p })
const why = (e: MoveError, pv: string[], reply: string[]) => {
  const evals: PositionEval[] = [{ score: { cp: 0 }, best: pv[0]!, pv }, { score: { cp: 0 }, best: reply[0]!, pv: reply }]
  return replayMoments({ errors: [e] } as unknown as GameAnalysis, evals)[0]!.why
}

it('explica con lo que se ve en el tablero o, si no se ve, con el costo y la línea', () => {
  const tower = err({ kind: 'hanging', san: 'Re7', bestUci: 'e5e4', bestSan: 'e4', fenBefore: '3rr1k1/6pp/R4p2/p3pP2/3b4/BP6/P1P3PP/1R5K b - - 2 24' })
  expect(why(tower, ['e5e4'], ['a3e7'])).toBe('El alfil de a3 ataca tu torre de e7 y nadie la cuida. La mejor era e4.')
  const quiet = err({ san: 'Qd5', bestUci: 'f5f4', bestSan: 'f4', fenBefore: '3q1r1k/2p1n2p/6p1/5p2/4p2P/1Q2B3/2P2P1P/1R4K1 b - - 0 24' })
  expect(why(quiet, ['f5f4', 'b3c3'], ['b3c3'])).toMatch(/^♕d5 te costó unos 32 puntos.*f4.*Podía seguir: f4 ♕c3\+$/)
  expect(why({ ...quiet, kind: 'allowedMate' }, ['f5f4'], ['b3c3'])).toMatch(/^Después de ♕d5 el rival tiene mate forzado\./)
})

it('«pone a salvo» nombra la pieza que dejó de estar en peligro', () => {
  // Dama de d4 atacada por la torre de d8 y peón de a2 por la de a8: a2-a3 no salva nada; ♕c3 salva la dama.
  const fen = 'r2r2k1/5ppp/8/8/3Q4/8/P4PPP/6K1 w - - 0 1'
  expect(bestMoveText(err({ san: 'h3', bestUci: 'd4c3', bestSan: 'Qc3', fenBefore: fen }))).toContain('pone a salvo la dama en d4')
  expect(bestMoveText(err({ san: 'h3', bestUci: 'a2a3', bestSan: 'a3', fenBefore: fen }))).not.toContain('pone a salvo la dama')
})
