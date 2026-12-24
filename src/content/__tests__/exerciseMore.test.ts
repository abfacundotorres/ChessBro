import { Chess, type Square } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { LESSONS } from '../lessons'
import { HAND_MORE } from '../exerciseMore'
import { THEME_MORE, THEME_BLURBS } from '../themeBlurbs'

const exercise = (id: string) => LESSONS.flatMap((l) => l.exercises).find((e) => e.id === id)!
const play = (id: string, uci: string) => {
  const e = exercise(id)
  const c = new Chess(e.fen)
  c.move({ from: uci.slice(0, 2) as Square, to: uci.slice(2, 4) as Square })
  return c
}
const attackers = (fen: string, sq: Square, color: 'w' | 'b') => new Chess(fen).attackers(sq, color).sort()
const sentences = (t: string) => t.split(/(?<=[.?!])\s+/).filter(Boolean).length

describe('«Explicame más»: largo y cobertura', () => {
  it('cada tema con explicación corta tiene la larga, de 3 a 5 frases', () => {
    expect(Object.keys(THEME_MORE).sort()).toEqual(Object.keys(THEME_BLURBS).sort())
    for (const [k, t] of Object.entries(THEME_MORE)) {
      expect(sentences(t), k).toBeGreaterThanOrEqual(3)
      expect(sentences(t), k).toBeLessThanOrEqual(5)
      expect(t.length, k).toBeLessThan(560)
    }
  })
  it('los ejercicios a mano tienen la suya, de 3 a 5 frases, y todos los ids existen', () => {
    const hand = LESSONS.flatMap((l) => l.exercises).filter((e) => e.source !== 'lichess')
    expect(hand.length).toBe(Object.keys(HAND_MORE).length)
    for (const e of hand) {
      expect(e.more, e.id).toBeTruthy()
      expect(sentences(e.more!), e.id).toBeGreaterThanOrEqual(3)
      expect(sentences(e.more!), e.id).toBeLessThanOrEqual(5)
    }
  })
  it('los de Lichess heredan la del tema (salvo temas sin explicación general)', () => {
    const li = LESSONS.flatMap((l) => l.exercises).filter((e) => e.source === 'lichess')
    const sin = li.filter((e) => !e.more)
    expect(li.length - sin.length).toBeGreaterThan(40)
    expect(sin.length).toBeLessThan(8)
  })
})

describe('afirmaciones de los textos largos, comprobadas con chess.js', () => {
  it('mate del pasillo: peones f7, g7, h7 delante del rey y la columna d vacía', () => {
    const e = exercise('m1-pasillo')
    const c = new Chess(e.fen)
    for (const s of ['f7', 'g7', 'h7']) expect(c.get(s as Square)).toMatchObject({ type: 'p', color: 'b' })
    expect(c.get('g8')).toMatchObject({ type: 'k', color: 'b' })
    for (const r of [2, 3, 4, 5, 6, 7]) expect(c.get(`d${r}` as Square)).toBeFalsy()
    expect(play('m1-pasillo', 'd1d8').isCheckmate()).toBe(true)
  })
  it('mate del pastor: f7 lo atacan dama y alfil y solo lo defiende el rey', () => {
    const e = exercise('m1-pastor')
    expect(attackers(e.fen, 'f7', 'w')).toEqual(['c4', 'h5'])
    expect(attackers(e.fen, 'f7', 'b')).toEqual(['e8'])
    expect(play('m1-pastor', 'h5f7').isCheckmate()).toBe(true)
  })
  it('escalera: la torre de h7 cubre la fila 7 y la de g8 da jaque; el rey de a8 no tiene salida', () => {
    const c = play('m1-escalera', 'g1g8')
    expect(c.isCheckmate()).toBe(true)
    const e = new Chess(exercise('m1-escalera').fen)
    for (const s of ['a7', 'b7']) expect(e.attackers(s as Square, 'w')).toContain('h7')
  })
  it('dama y rey: el rey en f7 protege a la dama; Dg6 es ahogado', () => {
    const e = exercise('m1-dama')
    expect(new Chess(e.fen).get('f7')).toMatchObject({ type: 'k', color: 'w' })
    for (const m of e.accept) expect(play('m1-dama', m).isCheckmate(), m).toBe(true)
    const c = play('m1-dama', 'g1g6')
    expect(c.isStalemate()).toBe(true)
    expect(c.inCheck()).toBe(false)
  })
  it('mate de la coz: rey h8, torre g8 y peones g7 y h7; nada negro puede capturar el caballo en f7', () => {
    const e = exercise('m1-coz')
    const c = new Chess(e.fen)
    expect(c.get('h8')).toMatchObject({ type: 'k', color: 'b' })
    expect(c.get('g8')).toMatchObject({ type: 'r', color: 'b' })
    for (const s of ['g7', 'h7']) expect(c.get(s as Square)).toMatchObject({ type: 'p', color: 'b' })
    const after = play('m1-coz', 'g5f7')
    expect(after.isCheckmate()).toBe(true)
    expect(after.attackers('f7', 'b')).toEqual([])
  })
  it('regla del cuadrado: el cuadrado del peón, lo aceptado entra y alejarse deja al rey afuera', () => {
    // El peón negro baja por su columna; el cuadrado tiene de lado las jugadas que le faltan y se extiende hacia el rey.
    const inside = (pawn: string, toward: 'a' | 'h', sq: string) => {
      const side = Number(pawn[1]) - 1
      const df = (sq.charCodeAt(0) - pawn.charCodeAt(0)) * (toward === 'h' ? 1 : -1)
      const rank = Number(sq[1])
      return df >= 0 && df <= side && rank >= 1 && rank <= Number(pawn[1])
    }
    // sq-1: peón a4 (le faltan 3: cuadrado a–d × 1–4). El rey de e1 empieza afuera.
    expect(inside('a4', 'h', 'e1')).toBe(false)
    for (const m of exercise('sq-1').accept) expect(inside('a4', 'h', m.slice(2)), m).toBe(true)
    // sq-3: peón a3 (faltan 2: a–c × 1–3). El rey de d1 empieza afuera.
    expect(inside('a3', 'h', 'd1')).toBe(false)
    for (const m of exercise('sq-3').accept) expect(inside('a3', 'h', m.slice(2)), m).toBe(true)
    // sq-7: peón g3 (faltan 2: e–g × 1–3). El rey de e1 ya está en el borde; alejarse (d2) lo deja afuera.
    expect(inside('g3', 'a', 'e1')).toBe(true)
    for (const m of exercise('sq-7').accept) expect(inside('g3', 'a', m.slice(2)), m).toBe(true)
    expect(inside('g3', 'a', 'd2')).toBe(false)
  })
  it('finales de peones: las casillas que el texto dice que controla el rey', () => {
    const king = (id: string, uci: string, sq: string) => expect(play(id, uci).attackers(sq as Square, 'w'), `${id} ${sq}`).toContain(uci.slice(2, 4))
    king('op-1', 'c5d6', 'e6')
    king('op-1', 'c5d6', 'e7')
    king('op-2', 'g7f6', 'e6')
    king('op-2', 'g7f6', 'e7')
    king('op-2', 'g7f6', 'e5') // protege al peón
    king('op-3', 'c4d5', 'e5')
    king('op-3', 'c4d5', 'e6')
    king('op-3', 'c4d5', 'e4') // protege al peón
    const black = (id: string, uci: string, sq: string) => expect(play(id, uci).attackers(sq as Square, 'b'), `${id} ${sq}`).toContain(uci.slice(2, 4))
    black('hd-1', 'g5f6', 'e5')
    black('hd-1', 'g5f6', 'e6')
    for (const s of ['e6', 'e7', 'e8']) {
      black('hd-2', 'g6f7', s)
      black('hd-3', 'c6d7', s)
    }
    // El rey negro de d5 ataca al peón de e5 en op-2 (el texto lo dice); g6 no toca la columna e en hd-2.
    expect(attackers(exercise('op-2').fen, 'e5', 'b')).toContain('d5')
    expect(new Chess(exercise('hd-2').fen).attackers('e6', 'b')).not.toContain('g6')
  })
  it('mates clásicos: cada mate es mate y las casillas que dicen los textos están cubiertas', () => {
    const mated = (id: string, uci: string) => {
      const c = play(id, uci)
      expect(c.isCheckmate(), id).toBe(true)
      return c
    }
    const an1 = mated('mc-anastasia-1', 'd3h3')
    expect(an1.attackers('g8', 'w')).toContain('e7')
    expect(an1.attackers('g6', 'w')).toContain('e7')
    expect(an1.attackers('h6', 'w')).toContain('h3')
    expect(an1.get('g7')).toMatchObject({ type: 'p', color: 'b' })
    const an2 = mated('mc-anastasia-2', 'e3a3')
    expect(an2.attackers('b8', 'w')).toContain('d7')
    expect(an2.attackers('b6', 'w')).toContain('d7')
    expect(an2.attackers('a6', 'w')).toContain('a3')
    expect(an2.get('b7')).toMatchObject({ type: 'p', color: 'b' })
    const ar1 = mated('mc-arabe-1', 'c7h7')
    expect(ar1.attackers('h7', 'w')).toContain('f6')
    expect(ar1.attackers('g8', 'w')).toContain('f6')
    expect(ar1.attackers('g7', 'w')).toContain('h7')
    const ar2 = mated('mc-arabe-2', 'f7a7')
    expect(ar2.attackers('a7', 'w')).toContain('c6')
    expect(ar2.attackers('b8', 'w')).toContain('c6')
    expect(ar2.attackers('b7', 'w')).toContain('a7')
    const bo1 = mated('mc-boden-1', 'f1a6')
    expect(bo1.attackers('b8', 'w')).toContain('f4')
    expect(bo1.attackers('c7', 'w')).toContain('f4')
    expect(bo1.get('d8')).toMatchObject({ type: 'r', color: 'b' })
    expect(bo1.get('d7')).toMatchObject({ type: 'n', color: 'b' })
    const bo2 = mated('mc-boden-2', 'c1h6')
    expect(bo2.attackers('g8', 'w')).toContain('c4')
    expect(bo2.attackers('f7', 'w')).toContain('c4')
    expect(bo2.get('e8')).toMatchObject({ type: 'r', color: 'b' })
    expect(bo2.get('e7')).toMatchObject({ type: 'n', color: 'b' })
  })
})

describe('torre contra peón (H53)', () => {
  it('tp-1 y tp-2: el rey está en jaque del peón, el peón ataca la torre y solo hay dos casillas', () => {
    for (const [id, pawn, rook, safe, bad] of [['tp-1', 'b2', 'a1', 'b1', 'd1'], ['tp-2', 'g2', 'h1', 'g1', 'e1']] as const) {
      const e = exercise(id)
      const c = new Chess(e.fen)
      expect(c.inCheck(), id).toBe(true)
      expect(attackers(e.fen, rook, 'b'), id).toContain(pawn)
      expect(c.moves({ verbose: true }).map((m) => m.to).sort(), id).toEqual([bad, safe].sort())
    }
  })
  it('tp-1 y tp-2: tras el rey a la casilla buena, si el peón captura la torre y corona, recapturás y quedan solo los reyes', () => {
    for (const [id, kfrom, safe, from, to] of [['tp-1', 'c1', 'b1', 'b2', 'a1'], ['tp-2', 'f1', 'g1', 'g2', 'h1']] as const) {
      const c = new Chess(exercise(id).fen)
      c.move({ from: kfrom, to: safe })
      c.move({ from, to, promotion: 'q' })
      c.move({ from: safe, to })
      expect(c.isInsufficientMaterial(), id).toBe(true)
    }
  })
  it('tp-3: nadie defiende el peón de a2 y la torre de a1 lo ataca', () => {
    const e = exercise('tp-3')
    expect(attackers(e.fen, 'a2', 'b')).toEqual([])
    expect(attackers(e.fen, 'a2', 'w')).toContain('a1')
    expect(new Chess(e.fen).get('d3')).toMatchObject({ type: 'k', color: 'b' })
  })
})

describe('torre en la séptima (H61)', () => {
  it('sp-1: c7 no tiene defensa; tras Td7 y b6 queda atacado dos veces, y cxb6 pierde la torre', () => {
    const c = play('sp-1', 'a1a7')
    expect(c.attackers('c7', 'w')).toEqual(['a7'])
    expect(c.attackers('c7', 'b')).toEqual([])
    c.move('Rd7')
    c.move('b6')
    expect(c.attackers('c7', 'w').sort()).toEqual(['a7', 'b6'])
    c.move('cxb6')
    expect(c.attackers('d7', 'b')).toEqual([])
    expect(c.move('Rxd7').captured).toBe('r')
    // El jaque en a8: el rey sale por h7.
    expect(play('sp-1', 'a1a8').moves()).toContain('Kh7')
  })
  it('sp-2: la torre ataca a7 y h7, ninguna jugada negra cuida los dos y el rey solo va a d8 o f8', () => {
    const c = play('sp-2', 'b2b7')
    expect(c.attackers('a7', 'w')).toEqual(['b7'])
    expect(c.attackers('h7', 'w')).toEqual(['b7'])
    expect(c.moves({ verbose: true }).filter((m) => m.piece === 'k').map((m) => m.to).sort()).toEqual(['d8', 'f8'])
    for (const m of c.moves({ verbose: true })) {
      const d = new Chess(m.after)
      const loose = (['a7', 'h7'] as Square[]).some((s) => d.get(s)?.type === 'p' && d.attackers(s, 'b').length === 0 && d.attackers(s, 'w').includes('b7'))
      // Las excepciones mueven uno de los peones atacados; ninguna los defiende a los dos en su lugar.
      if (m.piece !== 'p') expect(loose, m.san).toBe(true)
    }
  })
  it('sp-3: cada jaque deja una sola jugada y termina en mate', () => {
    const c = play('sp-3', 'e7g7')
    expect(c.attackers('g7', 'w')).toContain('b7')
    expect(c.moves()).toEqual(['Kh8'])
    c.move('Kh8')
    c.move('Rxh7+')
    expect(c.moves()).toEqual(['Kg8'])
    c.move('Kg8')
    c.move('Rbg7')
    expect(c.isCheckmate()).toBe(true)
  })
  it('paso 1: la torre de b7 ataca f7 y el rey solo puede ir a f8 o h8', () => {
    const c = new Chess(LESSONS.find((l) => l.id === 'torre-septima')!.steps[0]!.fen!)
    expect(c.attackers('f7', 'w')).toEqual(['b7'])
    expect(c.moves({ verbose: true }).filter((m) => m.piece === 'k').map((m) => m.to).sort()).toEqual(['f8', 'h8'])
  })
})

describe('alfiles de colores opuestos (H61)', () => {
  const color = (s: string) => new Chess().squareColor(s as Square)
  const pieces = (fen: string, type: string, side: 'w' | 'b') => new Chess(fen).board().flat().filter((p) => p?.type === type && p.color === side).map((p) => p!.square as string)
  it('todas las posiciones (con el diagrama y los puzzles) tienen un alfil por bando y de colores opuestos', () => {
    const l = LESSONS.find((x) => x.id === 'alfiles-opuestos')!
    const fens = [...l.steps.flatMap((s) => (s.fen ? [s.fen] : [])), ...l.exercises.map((e) => e.fen)]
    expect(fens.length).toBe(9)
    for (const f of fens) {
      const [w, b] = [pieces(f, 'b', 'w'), pieces(f, 'b', 'b')]
      expect([w.length, b.length], f).toEqual([1, 1])
      expect(color(w[0]!), f).not.toBe(color(b[0]!))
    }
  })
  it('bloqueo: e2 y b3 son casillas blancas, el alfil negro es de negras, y las cubrís', () => {
    const d = LESSONS.find((x) => x.id === 'alfiles-opuestos')!.steps[1]!.fen!
    expect(new Chess(d).get('e2')).toMatchObject({ type: 'k', color: 'w' })
    for (const f of [d, exercise('ob-1').fen, exercise('ob-2').fen]) expect(color(pieces(f, 'b', 'b')[0]!), f).toBe('dark')
    expect([color('e2'), color('b3')]).toEqual(['light', 'light'])
    for (const s of ['d4', 'e3']) expect(color(s)).toBe('dark')
    expect(play('ob-1', 'g4f3').attackers('e2', 'w')).toContain('f3')
    expect(play('ob-2', 'd1b3').attackers('a2', 'w')).toContain('b3')
    expect(attackers(exercise('ob-2').fen, 'c3', 'w')).toContain('d4')
  })
  it('ob-3: a3 está atacado y sin defensa; después el alfil cubre b2 y si lo entregás quedan tablas', () => {
    expect(attackers(exercise('ob-3').fen, 'a3', 'w')).toEqual(['d6'])
    expect(attackers(exercise('ob-3').fen, 'a3', 'b')).toEqual([])
    const c = play('ob-3', 'd6a3')
    expect(pieces(c.fen(), 'p', 'b')).toEqual(['b3'])
    c.move('b2')
    c.move('Bxb2')
    expect(pieces(c.fen(), 'p', 'b')).toEqual([])
    expect(new Chess('8/8/6b1/3k4/8/8/8/3K4 w - - 0 1').isInsufficientMaterial()).toBe(true)
  })
  it('ob-4 y ob-5: el avance saca al peón del alcance del alfil', () => {
    for (const [id, from, to, bishop] of [['ob-4', 'a5', 'a6', 'd2'], ['ob-5', 'b5', 'b6', 'c4']] as const) {
      expect(attackers(exercise(id).fen, from, 'b'), id).toContain(bishop)
      expect(color(to), id).not.toBe(color(bishop))
      expect(play(id, from + to).attackers(to, 'b'), id).toEqual([])
    }
    // ob-4: con el alfil en e3, el peón propio de d4 tapa la diagonal hacia a7; ob-5: el alfil de a5 protege b6.
    const c = play('ob-4', 'a5a6')
    c.move('Be3')
    expect(c.attackers('a7', 'b')).toEqual([])
    c.move('a7')
    c.move('Bxd4')
    expect(c.moves()).toContain('a8=Q')
    expect(play('ob-5', 'b5b6').attackers('b6', 'w')).toContain('a5')
  })
  it('ob-6: el rey en h5 cubre g6, que vigila el alfil; si captura ahí, recapturás y queda el peón de h6', () => {
    expect(attackers(exercise('ob-6').fen, 'g6', 'b')).toEqual(['b1'])
    const c = play('ob-6', 'g4h5')
    expect(c.attackers('g6', 'w')).toContain('h5')
    for (const m of ['Kd5', 'g6', 'Bxg6+', 'Kxg6']) c.move(m)
    expect(pieces(c.fen(), 'p', 'w')).toEqual(['h6'])
  })
})
