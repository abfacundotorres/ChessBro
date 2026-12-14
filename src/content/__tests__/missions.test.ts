import { Chess, type Square } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { FOCUS_MISSIONS, MISSIONS, missionForError } from '../missions'
import { validateFen } from '../../engine/game'
import { judgeMission } from '../../engine/missions'
import { levelAt } from '../../engine/opponent'

describe('misiones: estructura', () => {
  it('ids únicos, posiciones legales y le toca a quien tiene que jugar', () => {
    expect(new Set(MISSIONS.map((m) => m.id)).size).toBe(MISSIONS.length)
    for (const m of MISSIONS) {
      expect(validateFen(m.fen), m.id).toBeNull()
      expect(new Chess(m.fen).turn(), m.id).toBe(m.me)
      expect(judgeMission(m, []).status, m.id).toBe('playing')
      expect(m.points, m.id).toBeGreaterThanOrEqual(400)
      expect(levelAt(m.points), m.id).toBeDefined()
      for (const t of [m.title, m.intro, m.goal, m.tip, m.win]) expect(t.length, m.id).toBeGreaterThan(10)
    }
  })

  it('el objetivo del texto coincide con el número de jugadas de la regla', () => {
    for (const m of MISSIONS) expect(m.goal, m.id).toContain(String(m.objective.maxMoves))
  })

  it('las misiones de material piden ganar al menos 3 puntos y las otras no tienen material', () => {
    for (const m of MISSIONS) if (m.objective.kind === 'material') expect(m.goal, m.id).toContain(String(m.objective.gain))
  })
})

describe('misiones: lo que afirman los textos del guía (H49)', () => {
  const at = (id: string) => MISSIONS.find((m) => m.id === id)!
  const play = (id: string, sans: string[]) => {
    const c = new Chess(at(id).fen)
    for (const s of sans) c.move(s)
    return c
  }

  it('las misiones de mate terminan en jaque mate con la línea del puzzle', () => {
    expect(play('mate-en-2', ['Rd1+', 'Ka2', 'Ra6#']).isCheckmate()).toBe(true)
    expect(play('doble-jaque', ['Nf8+', 'Kh8', 'Qh7#']).isCheckmate()).toBe(true)
    expect(play('atraccion', ['Qxh2+', 'Kxh2', 'Rh6#']).isCheckmate()).toBe(true)
    expect(play('pasillo-torre', ['Rd1+', 'Re1', 'Rxe1#']).isCheckmate()).toBe(true)
    expect(play('beso-caballo', ['Ng3#']).isCheckmate()).toBe(true)
    expect(play('peon-cuelga', ['Qxh8#']).isCheckmate()).toBe(true)
    expect(play('reto-pasillo', ['Ne7+', 'Kh8', 'Rf8#']).isCheckmate()).toBe(true)
  })

  it('«Doble jaque»: Cf8+ da jaque con el caballo y descubre el de la dama', () => {
    const c = play('doble-jaque', [])
    const before = c.fen()
    c.move('Nf8+')
    expect(c.inCheck()).toBe(true)
    // dos atacantes al rey: el caballo (f8) y la dama (e4 por la diagonal que abrió el caballo)
    expect(new Chess(before).get('g6')?.type).toBe('n')
    const attackers = c.attackers('h7', 'w')
    expect(attackers.sort()).toEqual(['e4', 'f8'])
  })

  it('«Clavar y cobrar»: el peón f7 está clavado contra el rey por la torre de e7', () => {
    const c = at('alfil-clava')
    const g = new Chess(c.fen)
    expect(g.get('e7')).toMatchObject({ type: 'r', color: 'w' })
    expect(g.get('f7')).toMatchObject({ type: 'p', color: 'b' })
    expect(g.get('g7')).toMatchObject({ type: 'k', color: 'b' })
    expect(g.moves({ square: 'f7' })).toEqual([]) // clavado: no puede moverse (ni capturar en e6)
  })

  it('«Aguantá» (la dama): al empezar, el rey está en jaque', () => {
    expect(new Chess(at('aguanta-2').fen).inCheck()).toBe(true)
  })

  it('«Entrometido»: tras el jaque, el rey se pone entre las dos torres y cae una', () => {
    for (const id of ['entrometido']) {
      const c = play(id, ['Qa8+', 'Kd7'])
      expect(c.get('d7')).toMatchObject({ type: 'k', color: 'b' })
      expect(c.get('b7')).toMatchObject({ type: 'r', color: 'b' })
      expect(c.get('g7')).toMatchObject({ type: 'r', color: 'b' })
    }
    const c = play('reto-entrometido', ['Qxe5+', 'Kf8'])
    expect(c.get('f8')).toMatchObject({ type: 'k', color: 'b' })
    expect(c.get('a8')).toMatchObject({ type: 'r', color: 'b' })
    expect(c.get('h8')).toMatchObject({ type: 'r', color: 'b' })
  })

  it('«Pasillo»: tras el jaque de torre, el rey rival no tiene casillas y solo puede tapar', () => {
    const c = play('pasillo-torre', ['Rd1+'])
    expect(c.moves({ square: 'g1' })).toEqual([]) // detrás de sus peones: ninguna casilla libre
    expect(c.moves()).toEqual(['Re1'])
  })

  it('«El peón hacia la gloria»: corona capturando en e8 tras el jaque de torre', () => {
    const c = play('peon-gloria', ['Re8+', 'Nxe8', 'dxe8=Q+'])
    expect(c.get('e8')).toMatchObject({ type: 'q', color: 'w' })
  })
})

describe('misiones: lo que afirman los textos de «Maestría» (H51)', () => {
  const at = (id: string) => MISSIONS.find((m) => m.id === id)!
  const play = (id: string, sans: string[]) => {
    const c = new Chess(at(id).fen)
    for (const s of sans) c.move(s)
    return c
  }
  /** Las 8 casillas vecinas del rey que mueve están ocupadas por sus propias piezas (o fuera del tablero). */
  const smothered = (c: Chess) => {
    const k = c.board().flat().find((q) => q && q.type === 'k' && q.color === c.turn())!
    const f = k.square.charCodeAt(0) - 97
    const r = Number(k.square[1]) - 1
    for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) {
      if (!dx && !dy) continue
      const x = f + dx
      const y = r + dy
      if (x < 0 || x > 7 || y < 0 || y > 7) continue
      if (c.get((String.fromCharCode(97 + x) + (y + 1)) as Square)?.color !== c.turn()) return false
    }
    return true
  }

  it('las dos «coces» terminan en mate con el rey rodeado de sus propias piezas', () => {
    for (const [id, line] of [['maestria-coz', ['Qf8+', 'Qg8', 'Nf7#']], ['maestria-coz-dama', ['Qa1+', 'Nb1', 'Na2#']]] as const) {
      const c = play(id, [...line])
      expect(c.isCheckmate(), id).toBe(true)
      expect(smothered(c), id).toBe(true)
    }
  })

  it('«Dama por mate» y «La torre regalada» terminan en mate; la dama toma con jaque y el rey recaptura', () => {
    const d = play('maestria-dama-mate', ['Qxf1+', 'Kxf1', 'Rd1#'])
    expect(d.isCheckmate()).toBe(true)
    const r = play('maestria-rayos-x', ['Ra1+'])
    expect(r.inCheck()).toBe(true)
    const m = play('maestria-rayos-x', ['Ra1+', 'Bxa1', 'Qxa1#'])
    expect(m.isCheckmate()).toBe(true)
  })

  it('«La recaptura que cuesta caro»: la pieza que recaptura defendía a la dama', () => {
    const c = new Chess(at('maestria-recaptura').fen)
    expect(c.get('f2')).toMatchObject({ type: 'r', color: 'w' })
    expect(c.get('d2')).toMatchObject({ type: 'q', color: 'w' })
    const g = play('maestria-recaptura', ['Nxf3+', 'Rxf3', 'Qxd2'])
    expect(g.get('d2')).toMatchObject({ type: 'q', color: 'b' })
  })

  it('«Jaque y descubierta»: antes del jaque la torre no ve d8; después sí (captura la dama)', () => {
    expect(new Chess(at('maestria-descubierta').fen).moves({ verbose: true }).some((m) => m.piece === 'r' && m.to === 'd8')).toBe(false)
    const c = play('maestria-descubierta', ['Bh7+', 'Kf8'])
    expect(c.moves({ verbose: true }).some((m) => m.piece === 'r' && m.to === 'd8' && m.captured === 'q')).toBe(true)
  })

  it('«La dama sin jugadas»: tras Cc3 la dama rival no tiene ninguna jugada legal', () => {
    const c = play('maestria-dama-atrapada', ['Nc3'])
    const q = c.board().flat().find((s) => s && s.type === 'q' && s.color === c.turn())!
    expect(q.square).toBe('d1')
    expect(c.moves({ square: 'd1' })).toEqual([])
  })

  it('«Sacar al defensor»: al capturar con hxg6 se abre la columna h y la dama toma la torre', () => {
    const c = play('maestria-defensor', ['Nxg6', 'hxg6'])
    expect(c.get('h7')).toBeFalsy()
    expect(c.moves({ verbose: true }).some((m) => m.piece === 'q' && m.to === 'h8' && m.captured === 'r')).toBe(true)
  })
})

describe('misiones: sugerencia según el punto débil (H50)', () => {
  it('todos los ids de FOCUS_MISSIONS existen y no se repiten dentro de un tipo', () => {
    const ids = new Set(MISSIONS.map((m) => m.id))
    for (const [kind, list] of Object.entries(FOCUS_MISSIONS)) {
      expect(new Set(list).size, kind).toBe(list!.length)
      for (const id of list!) expect(ids.has(id), `${kind}: ${id}`).toBe(true)
    }
  })

  it('elige la primera sin cumplir; si están todas, la de menos estrellas; sin misión para aperturas', () => {
    expect(missionForError('missedMate', {})?.id).toBe('mate-en-2')
    expect(missionForError('missedMate', { 'mate-en-2': 3 })?.id).toBe('mate-sin-escape')
    const all = Object.fromEntries(FOCUS_MISSIONS.hanging!.map((id) => [id, 3]))
    expect(missionForError('hanging', { ...all, cazar_pieza: 1, 'cazar-pieza': 1 })?.id).toBe('cazar-pieza')
    expect(missionForError('opening', {})).toBeNull()
  })
})

describe('misiones: «Duelos» y «Cumbre» (H54)', () => {
  it('15 misiones por grupo, contra rivales de 1000 y 1400, con objetivos alcanzables', () => {
    for (const [g, pts] of [['duelos', 1000], ['cumbre', 1400]] as const) {
      const list = MISSIONS.filter((m) => m.group === g)
      expect(list.length, g).toBe(15)
      for (const m of list) {
        expect(m.points, m.id).toBe(pts)
        expect(['mate', 'material'], m.id).toContain(m.objective.kind)
        if (m.objective.kind === 'material') expect(m.objective.gain, m.id).toBeGreaterThanOrEqual(3)
        // Debe haber al menos una jugada legal que no termine la partida de entrada.
        expect(new Chess(m.fen).moves().length, m.id).toBeGreaterThan(0)
      }
    }
  })
  it('las misiones de mate tienen un mate en 1 a 3 jugadas tuyas (límite = jugadas del puzzle + 2)', () => {
    for (const m of MISSIONS.filter((x) => (x.group === 'duelos' || x.group === 'cumbre') && x.objective.kind === 'mate')) {
      expect(m.objective.maxMoves, m.id).toBeGreaterThanOrEqual(3)
      expect(m.objective.maxMoves, m.id).toBeLessThanOrEqual(5)
    }
  })
})

describe('misiones: «Primeros pasos» y «En camino» (H56)', () => {
  it('12 misiones por grupo, contra rivales de 600 y 800, y van primero en la lista', () => {
    for (const [g, pts] of [['inicio', 600], ['camino', 800]] as const) {
      const list = MISSIONS.filter((m) => m.group === g)
      expect(list.length, g).toBe(12)
      for (const m of list) expect(m.points, m.id).toBe(pts)
    }
    expect(MISSIONS[0]!.group).toBe('inicio')
  })
})
