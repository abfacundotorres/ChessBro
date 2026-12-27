import { describe, expect, it } from 'vitest'
import { addRound, FOCUS_DAYS, focusDone, focusResult, NO_FOCUS, parseFocus, pickFocus, playedToday, startFocus, type FocusState } from '../focus'

const run = (rights: number[], base: FocusState = startFocus(NO_FOCUS, 'regalo')) => rights.reduce((s, right, i) => addRound(s, 'regalo', { date: `2027-01-${10 + i}`, right, of: 10 }), base)

describe('tu foco', () => {
  it('cuenta la primera ronda de cada día, solo del juego del foco, hasta 10 días', () => {
    let s = run([5])
    expect(playedToday(s, '2027-01-10')).toBe(true)
    expect(playedToday(s, '2027-01-11')).toBe(false)
    expect(addRound(s, 'regalo', { date: '2027-01-10', right: 10, of: 10 })).toBe(s)
    expect(addRound(s, 'jaque', { date: '2027-01-11', right: 10, of: 10 })).toBe(s)
    s = run(Array.from({ length: FOCUS_DAYS }, () => 5))
    expect(focusDone(s)).toBe(true)
    expect(addRound(s, 'regalo', { date: '2027-02-01', right: 9, of: 10 })).toBe(s)
  })
  it('compara mitades y no festeja diferencias chicas', () => {
    expect(focusResult(run([5]))).toBeNull()
    expect(focusResult(run([4, 5, 5, 5, 6, 7, 8, 7, 8, 8]))).toMatchObject({ kind: 'mejoro', first: 5, last: 7.6 })
    expect(focusResult(run([5, 5, 5, 5, 5, 6, 6, 7, 6, 7]))?.kind).toBe('igual')
    expect(focusResult(run([8, 8, 8, 8, 8, 5, 5, 5, 5, 5]))?.kind).toBe('bajo')
  })
  it('elige lo que más cuesta sin repetir, y cuando se terminan vuelve a empezar', () => {
    const order = ['regalo', 'recaptura', 'gratis'] as const
    expect(pickFocus(order, NO_FOCUS)).toBe('regalo')
    let s = run(Array.from({ length: 10 }, () => 5))
    expect(pickFocus(order, s)).toBe('recaptura')
    s = startFocus(s, 'recaptura')
    expect(s).toEqual({ theme: 'recaptura', days: [], past: ['regalo'] })
    expect(pickFocus(order, { theme: null, days: [], past: ['regalo', 'recaptura', 'gratis'] })).toBe('regalo')
    expect(pickFocus(order, { theme: null, days: [], past: ['recaptura', 'gratis', 'regalo'] })).toBe('recaptura')
  })
  it('no se rompe con datos dañados', () => {
    expect(parseFocus(null)).toEqual(NO_FOCUS)
    expect(parseFocus('{mal')).toEqual(NO_FOCUS)
    expect(parseFocus('{"theme":"nada","days":[{"date":"x","right":1,"of":2}],"past":["jaque","otro"]}')).toEqual({ theme: null, days: [], past: ['jaque'] })
    expect(parseFocus('{"theme":"jaque","days":[null,{"date":"x","right":3,"of":2},{"date":"2027-01-01","right":3,"of":10}]}').days).toHaveLength(1)
  })
})
