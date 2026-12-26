import { describe, expect, it } from 'vitest'
import { Chess } from 'chess.js'
import { THEME_REF, THEMES } from '../../content/themeInfo'
import { SCAN_GAMES } from '../../content/adventure'
import { ranked, tally, THEME_IDS, themesOf, themeStats, themeVerdict, type GameThemes, type ThemeError } from '../themes'

/** Error al final de `sans`; `line` y `reply` en SAN. */
function err(sans: string, line: string, reply: string | null, extra: Partial<ThemeError['error']> = {}): ThemeError {
  const c = new Chess()
  for (const s of sans.split(' ')) c.move(s)
  const h = c.history({ verbose: true })
  const m = h.at(-1)!
  const prev = h.at(-2)!
  const uci = (x: { from: string; to: string }) => x.from + x.to
  const b = new Chess(m.before)
  return {
    error: { fenBefore: m.before, san: m.san, ply: 30, prevUci: uci(prev), fenBeforePrev: prev.before, winLoss: 20, severity: 'blunder', kind: 'positional', ...extra },
    bestPv: line.split(' ').map((s) => uci(b.move(s))),
    reply: reply && uci(c.move(reply)),
  }
}

describe('en qué situación pasó cada error', () => {
  it('distingue regalar con la jugada de no salvar lo que ya atacaban', () => {
    expect(themesOf(err('e4 e5 Bc4 Nf6 Ba6', 'd3', 'Nxa6', { kind: 'hanging' }))).toEqual(['regalo'])
    // 3…b5 ya atacaba el alfil de c4 (lo defiende nadie) y 4.a3 no hizo nada.
    expect(themesOf(err('e4 a6 Bc4 b5 a3', 'Bb3', 'bxc4', { kind: 'hanging' }))).toEqual(['atacada'])
  })
  it('algo gratis, un jaque que ganaba y el mate en una', () => {
    expect(themesOf(err('e4 e5 Nf3 Nc6 a3', 'Bc4', null))).toEqual([])
    expect(themesOf(err('e4 e5 Nf3 Qg5 a3', 'Nxg5', null))).toEqual(['gratis'])
    expect(themesOf(err('e4 e5 Bc4 Nc6 Qh5 Nf6 a3', 'Qxf7#', null))).toEqual(['jaque'])
    expect(themesOf(err('f3 e5 g4', 'Nc3', 'Qh4#', { kind: 'allowedMate' }))).toEqual(['mate'])
  })
  it('te comieron y podías recapturar; la apertura; y las imprecisiones no cuentan', () => {
    const e = err('e4 d6 Nf3 Bg4 h3 Bxf3 a3', 'Qxf3', null)
    expect(themesOf(e)).toEqual(['gratis', 'recaptura'])
    expect(themesOf({ ...e, error: { ...e.error, ply: 19 } })).toEqual(['gratis', 'recaptura', 'apertura'])
    expect(themesOf({ ...e, error: { ...e.error, severity: 'inaccuracy' } })).toEqual([])
    expect(tally([e, e]).recaptura).toEqual({ n: 2, cost: 40 })
  })
})

describe('comparación con el punto de partida', () => {
  const games = (counts: number[]): GameThemes[] => counts.map((n) => Object.fromEntries(THEME_IDS.map((t) => [t, { n: t === 'mate' ? n : 0, cost: t === 'mate' ? n * 10 : 0 }])) as GameThemes)
  const rep = (n: number, ...l: number[]) => games(Array.from({ length: n }, (_, i) => l[i % l.length]!))
  it('promedios y orden por lo que cuesta', () => {
    const s = themeStats(rep(4, 0, 2))
    expect(s.mate.perGame).toBe(1)
    expect(s.mate.variance).toBeCloseTo(4 / 3)
    expect(ranked(s)[0]).toBe('mate')
    expect(themeStats([]).mate).toEqual({ perGame: 0, variance: 0, cost: 0 })
  })
  it('solo dice que cambió con partidas suficientes y una diferencia grande', () => {
    const ref = themeStats(rep(150, 0, 1, 2)).mate
    const v = (n: number, ...l: number[]) => themeVerdict(ref, 150, themeStats(rep(n, ...l)).mate, n)
    expect(v(19, 0)).toBe('pocas')
    expect(v(20, 0)).toBe('baja')
    expect(v(20, 1, 0, 1, 1)).toBe('igual')
    expect(v(20, 2)).toBe('sube')
    // Situación rara: 20 partidas en cero no alcanzan; muchas más, sí.
    const rare = themeStats(rep(150, 0, 0, 0, 0, 0, 0, 1)).mate
    const zero = (n: number) => themeVerdict(rare, 150, themeStats(rep(n, 0)).mate, n)
    expect([zero(20), zero(400)]).toEqual(['faltan', 'baja'])
  })
  it('el punto de partida trae todas las situaciones, y cada una lleva a un juego que existe', () => {
    expect(THEME_REF.games).toBeGreaterThanOrEqual(100)
    for (const t of THEME_IDS) {
      expect(THEME_REF.themes[t].perGame, t).toBeGreaterThan(0)
      expect(THEME_REF.themes[t].variance, t).toBeGreaterThan(0)
      const g = SCAN_GAMES.find((x) => x.mode === THEMES[t].mode)
      if (THEMES[t].mode) expect(THEMES[t].train).toBe(g?.title)
    }
  })
})
