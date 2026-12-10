import { describe, expect, it } from 'vitest'
import { Chess } from 'chess.js'
import { missionFromError } from '../missionFromError'
import { judgeMission } from '../missions'
import type { MoveError, PositionEval } from '../analysis'

const err = (fen: string, kind: MoveError['kind'], severity: MoveError['severity'] = 'blunder'): MoveError => ({
  ply: 10, san: 'a3', bestUci: 'x', bestSan: 'x', severity, kind, winLoss: 40, fenBefore: fen, prevUci: null, fenBeforePrev: null,
})

describe('misión a partir de un error', () => {
  it('mate perdido: dar mate en (mate + 2) y la línea del motor lo cumple', () => {
    const fen = '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1'
    const before: PositionEval = { score: { mate: 1 }, best: 'd1d8', pv: ['d1d8'] }
    const m = missionFromError(err(fen, 'missedMate'), before)!
    expect(m.kind).toBe('mate')
    expect(m.rules.objective).toEqual({ kind: 'mate', maxMoves: 3 })
    expect(judgeMission(m.rules, ['d1d8']).status).toBe('won')
  })

  it('táctica perdida: gana el material que gana la línea del motor (tope 5) y la línea lo cumple', () => {
    // La dama blanca toma una torre colgada y el negro recaptura nada: +5.
    const fen = 'r3k3/8/8/8/8/8/8/R3K2Q w - - 0 1'
    const pv = ['h1a8', 'e8d7']
    const m = missionFromError(err(fen, 'missedTactic'), { score: { cp: 500 }, best: 'h1a8', pv })!
    expect(m.kind).toBe('win')
    expect(m.rules.objective).toMatchObject({ kind: 'material', gain: 5 })
    expect(judgeMission(m.rules, pv).status).toBe('won')
  })

  it('una táctica perdida que era mate forzado se vuelve misión de mate', () => {
    const fen = '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1'
    const m = missionFromError(err(fen, 'missedTactic'), { score: { mate: 1 }, best: 'd1d8', pv: ['d1d8'] })!
    expect(m).toMatchObject({ kind: 'mate', rules: { objective: { kind: 'mate', maxMoves: 3 } } })
  })

  it('táctica que no gana material (o con ganancia 1): no hay misión', () => {
    const fen = '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1'
    expect(missionFromError(err(fen, 'missedTactic'), { score: { cp: 100 }, best: 'e2e4', pv: ['e2e4', 'e8d7'] })).toBeNull()
  })

  it('material colgado: aguantar 3 jugadas con la pérdida de la línea del motor (mínimo 1)', () => {
    const fen = 'r3k3/8/8/8/8/8/8/R3K3 w - - 0 1'
    const before: PositionEval = { score: { cp: 0 }, best: 'a1a8', pv: ['a1a8', 'e8d7', 'a8a1', 'd7e7'] }
    const m = missionFromError(err(fen, 'hanging'), before)!
    expect(m.kind).toBe('hold')
    expect(m.rules.objective).toEqual({ kind: 'survive', maxLoss: 1, maxMoves: 3 })
  })

  it('si ni la mejor jugada evita el mate, o la línea pierde demasiado, no hay misión', () => {
    const fen = 'r3k3/8/8/8/8/8/8/R3K3 w - - 0 1'
    expect(missionFromError(err(fen, 'allowedMate'), { score: { mate: -2 }, best: 'a1a2', pv: ['a1a2', 'a8a2'] })).toBeNull()
    const lose = '4k3/8/8/8/8/8/8/Q3K2r w - - 0 1'
    expect(missionFromError(err(lose, 'hanging'), { score: { cp: -900 }, best: 'a1h1', pv: ['a1h1', 'e8d7'] })).toBeNull()
  })

  it('ignora imprecisiones y errores de otro tipo', () => {
    const fen = 'r3k3/8/8/8/8/8/8/R3K2Q w - - 0 1'
    const before: PositionEval = { score: { cp: 500 }, best: 'h1a8', pv: ['h1a8', 'e8d7'] }
    expect(missionFromError(err(fen, 'missedTactic', 'inaccuracy'), before)).toBeNull()
    for (const k of ['opening', 'endgame', 'positional'] as const) expect(missionFromError(err(fen, k), before), k).toBeNull()
    expect(new Chess(fen).turn()).toBe('w')
  })
})
