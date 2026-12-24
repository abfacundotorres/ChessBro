import { describe, expect, it } from 'vitest'
import { Chess } from 'chess.js'
import { captures, judgeScan, loose, passTurn } from '../scan'

const after = (moves: string) => {
  const c = new Chess()
  for (const m of moves.split(' ')) c.move(m)
  return c.fen()
}

describe('vista rápida', () => {
  it('peón sin defensa: se cobra; defendido: no', () => {
    expect(loose(after('e4 e5 Nf3 Bc5'), 'cobrar')).toEqual(['e5'])
    expect(loose(after('e4 e5 Nf3 Nc6'), 'cobrar')).toEqual([])
    const a = judgeScan(after('e4 e5 Nf3 Nc6'), 'cobrar', 'e5')
    expect(a.ok).toBe(false)
    expect(a.text).toBe('No hay nada gratis. El peón de e5 tiene defensa: el caballo de c6 recaptura y perderías material.')
  })
  it('cuenta los cambios: atacado dos veces y defendido una, cae', () => {
    // Torres en d1 y d2 contra un peón de d5 que solo cuida la torre de d8.
    const fen = '3r2k1/5ppp/8/3p4/8/8/3R1PPP/3R2K1 w - - 0 1'
    expect(captures(fen).find((c) => c.uci === 'd2d5')?.gain).toBe(1)
    expect(captures('3r2k1/5ppp/8/3p4/8/8/5PPP/3R2K1 w - - 0 1')[0]?.gain).toBe(-4)
  })
  it('cuidar: mira la jugada del rival; en jaque no se pregunta', () => {
    expect(loose(after('e4 Nf6'), 'cuidar')).toEqual(['e4'])
    expect(judgeScan(after('e4 Nf6'), 'cuidar', 'e4').text).toBe('El caballo de f6 ataca tu peón de e4 y nadie lo cuida.')
    expect(passTurn(after('e4 e5 Qh5 Nc6 Qxf7+'))).toBeNull()
  })
  it('mate en una: nombra la jugada y el rey; si no hay, cuenta las respuestas al jaque', () => {
    const f = after('f3 e5 g4')
    expect(judgeScan(f, 'mate', 'h4')).toEqual({ ok: true, text: 'Con ♕h4# te dan mate: tu rey de e1 no tiene salida.', arrow: { from: 'd8', to: 'h4' } })
    expect(judgeScan(f, 'mate', null).ok).toBe(false)
    expect(judgeScan(after('f3 e5 e4'), 'mate', null)).toEqual({ ok: true, text: 'No hay mate en una: a ♕h4+ podés responder con 2 jugadas legales.', arrow: { from: 'd8', to: 'h4' } })
    expect(judgeScan(after('e4'), 'mate', null)).toEqual({ ok: true, text: 'No hay mate: el rival no tiene ni un jaque.', arrow: null })
  })
})
