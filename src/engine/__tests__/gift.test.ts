import { describe, expect, it } from 'vitest'
import { Chess, type Square } from 'chess.js'
import { allScans } from '../../content/scans'
import { explainGift, giftAdvice, giftOf } from '../gift'
import { captures, passTurn, pickCapture } from '../scan'

const fenAfter = (sans: string) => {
  const c = new Chess()
  for (const s of sans.split(' ')) c.move(s)
  return c.fen()
}

describe('cómo se regala material', () => {
  it('distingue la casilla de llegada, lo que cuidabas, la línea que abriste y lo que ya atacaban', () => {
    expect(explainGift(fenAfter('e4 e5 Bc4 Nf6'), 'Ba6')?.kind).toBe('llegada')
    expect(explainGift(fenAfter('e4 a6 Bc4 b5'), 'a3')).toMatchObject({ kind: 'antes', text: expect.stringMatching(/^Tu alfil ya estaba en peligro/) as string })
    // El caballo de c3 cuidaba el peón de e4 (♞xe4).
    expect(giftOf(fenAfter('e4 e5 Nc3 Nf6'), 'Nb1', 'f6', 'e4')).toEqual({ kind: 'cuidaba', how: 'Tu caballo de c3 cuidaba el peón de e4, y se fue.' })
    // El peón de b2 cerraba la diagonal del alfil de g7 hacia la torre.
    expect(giftOf('4k3/6b1/8/8/8/8/1P6/R3K3 w - - 0 1', 'b3', 'g7', 'a1')).toEqual({ kind: 'linea', how: 'Al mover tu peón de b2 abriste el camino hacia tu torre.' })
    expect(giftOf('4k3/6b1/8/8/8/8/1P6/R3K3 w - - 0 1', 'b4', 'g7', 'a1').kind).toBe('linea')
    // La dama de d1 cuidaba el alfil de g4; el caballo se mete en el medio.
    expect(giftOf('2b1k3/8/8/8/6B1/2N5/8/3QK3 w - - 0 1', 'Ne2', 'c8', 'g4')).toEqual({ kind: 'cuidaba', how: 'En e2, tu caballo tapa a tu dama de d1, que cuidaba el alfil de g4.' })
    expect(explainGift(fenAfter('e4 e5'), 'Nf3')).toBeNull()
  })
  it('en todas las posiciones de «¿La jugás?», lo que dice se cumple en el tablero', () => {
    const kinds: Record<string, number> = {}
    for (const s of allScans().filter((x) => x.mode === 'jugar' && x.target)) {
      const before = new Chess(s.fen)
      const me = before.turn()
      const m = new Chess(s.fen).move(s.move!.san)
      const after = new Chess(m.after)
      const to = s.target as Square
      const lost = pickCapture(m.after, 'jugar')!
      const { kind, text } = explainGift(s.fen, m.san)!
      const label = `${s.fen} ${m.san}: ${text}`
      kinds[kind] = (kinds[kind] ?? 0) + 1
      expect(lost.to, label).toBe(to)
      if (kind === 'llegada') expect(m.to, label).toBe(to)
      else expect(m.to, label).not.toBe(to)
      if (kind === 'cuidaba') {
        const q = (/^Tu \S+ de (..) cuidaba/.exec(text) ?? /tapa a tu \S+ de (..),/.exec(text))![1] as Square
        expect(before.attackers(to, me), label).toContain(q)
        expect(after.attackers(to, me), label).not.toContain(q === m.from ? m.to : q)
      }
      if (kind === 'linea') {
        // El que captura ya estaba ahí y no llegaba.
        expect(before.get(lost.from as Square), label).toBeTruthy()
        expect(before.attackers(to, me === 'w' ? 'b' : 'w'), label).not.toContain(lost.from)
      }
      if (kind === 'antes') expect(captures(passTurn(s.fen)!).some((x) => x.to === to && x.gain > 0), label).toBe(true)
      expect(text, label).not.toMatch(/undefined|^ /)
    }
    expect(kinds.llegada).toBeGreaterThanOrEqual(30)
    expect(kinds.cuidaba).toBeGreaterThanOrEqual(12)
    expect(kinds.linea).toBeGreaterThanOrEqual(5)
    expect(kinds.otra ?? 0).toBe(0)
  }, 40_000)
  it('capturar no delata la respuesta', () => {
    const caps = allScans().filter((x) => x.mode === 'jugar' && new Chess(x.fen).move(x.move!.san).captured)
    const bad = caps.filter((x) => x.target).length
    expect(caps.length).toBeGreaterThanOrEqual(20)
    expect(bad / caps.length).toBeLessThan(0.65)
    expect(bad / caps.length).toBeGreaterThan(0.35)
  })
  it('el consejo del final pide un patrón claro', () => {
    expect(giftAdvice(['llegada'])).toBeNull()
    expect(giftAdvice(['llegada', 'llegada', 'cuidaba', 'linea'])).toBeNull()
    expect(giftAdvice(['cuidaba', 'linea', 'llegada'])).toMatch(/2 en lo que quedó atrás/)
    expect(giftAdvice(['llegada', 'llegada'])).toMatch(/casilla de llegada/)
    expect(giftAdvice(['antes', 'antes', 'antes'])).toMatch(/3 en las que ya te atacaban/)
  })
})
