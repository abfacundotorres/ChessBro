import { describe, expect, it } from 'vitest'
import { replay } from '../game'
import { finishMark, finishResult, isSlip, leadState } from '../finishLead'

describe('rematar una ventaja', () => {
  it('estado de la ventaja y jugada que la suelta', () => {
    expect([900, 300, 299, 121, 120, -50].map(leadState)).toEqual(['winning', 'winning', 'shrunk', 'shrunk', 'gone', 'gone'])
    expect(isSlip(500, 0)).toBe(true)
    expect(isSlip(500, 200)).toBe(false)
    expect(isSlip(50, 0)).toBe(false) // ya no la tenía: no se cuenta dos veces
  })
  it('resultado: mate a favor, mate en contra, ahogado y en juego', () => {
    const mate = replay('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', [{ from: 'd1', to: 'd8' }]).status
    expect(finishResult(mate, 'w')).toBe('won')
    expect(finishResult(mate, 'b')).toBe('lost')
    const stale = replay('8/8/7K/4kq1P/8/8/8/8 b - - 0 67', [{ from: 'e5', to: 'f6' }]).status
    expect(finishResult(stale, 'b')).toBe('draw')
    expect(finishResult({ kind: 'playing' }, 'w')).toBe('playing')
  })
  it('la marca completa pide no soltar la ventaja ni usar pistas', () => {
    expect([finishMark(0, 0), finishMark(1, 0), finishMark(0, 1)]).toEqual([2, 1, 1])
  })
})
