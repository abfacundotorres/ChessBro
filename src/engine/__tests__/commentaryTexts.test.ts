import { expect, it } from 'vitest'
import type { MoveError } from '../analysis'
import { explainError } from '../commentary'

const e: MoveError = { ply: 17, san: 'Na5', bestUci: 'f8e7', bestSan: 'Be7', severity: 'blunder', kind: 'opening', winLoss: 37, fenBefore: 'r2qkb1r/ppp2pp1/2n1b2p/3n4/2BP4/5N2/PP3PPP/RNBQR1K1 b kq - 3 9', prevUci: null, fenBeforePrev: null }

it('no arranca frases en minúscula y habla de la flecha solo donde la hay', () => {
  const kinds = ['opening', 'endgame', 'positional', 'hanging', 'missedTactic'] as const
  const texts = kinds.flatMap((kind) => Array.from({ length: 30 }, (_, s) => [explainError({ ...e, kind }, { seed: s }), explainError({ ...e, kind }, { seed: s, onBoard: false })] as const))
  for (const t of texts.flat()) expect(t).not.toMatch(/[.!?] (el|la) (peón|caballo|alfil|torre|dama|rey) a /)
  expect(texts.some(([withArrow]) => /flecha azul|en azul/.test(withArrow))).toBe(true)
  for (const [, plain] of texts) expect(plain).not.toMatch(/flecha|azul|antes de seguir/)
})
