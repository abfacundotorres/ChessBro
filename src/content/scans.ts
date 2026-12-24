import { Chess } from 'chess.js'
import type { Color } from '../engine/game'
import type { ScanMode } from '../engine/scan'
import raw from './scans.json'
import safe from './safeMoves.json'

/**
 * Posiciones de apertura para los mini-juegos de vista rápida (H66). Salen de `src/test/scans.test.ts`: comienzos de las
 * líneas de la biblioteca con una última jugada del rival, filtradas con Stockfish, más posiciones reales del Taller.
 * Las de «jugar» (H67) son de partidas propias, jugadas 11 a 30 (`src/test/safeMoves.test.ts`): la jugada que se hizo o la mejor.
 */
export interface Scan {
  id: string
  mode: ScanMode
  moves: string
  fen: string
  color: Color
  /** Casilla que hay que tocar, o null si no hay nada. */
  target: string | null
  prev: { from: string; to: string } | null
  /** Solo en «jugar»: la jugada propuesta y la posición que queda. */
  move?: { from: string; to: string; san: string; after: string }
}

interface Raw {
  mode: ScanMode
  target: string | null
  moves: string
}
const RAW = raw as Raw[]

function toScan(r: Raw): Scan {
  const c = new Chess()
  let prev = { from: '', to: '' }
  for (const s of r.moves.split(' ')) {
    const m = c.move(s)
    prev = { from: m.from, to: m.to }
  }
  return { id: `${r.mode}:${r.moves.replaceAll(' ', '-')}`, mode: r.mode, moves: r.moves, fen: c.fen(), color: c.turn(), target: r.target, prev }
}

function toSafe(r: { fen: string; san: string; target: string | null }): Scan {
  const c = new Chess(r.fen)
  const color = c.turn()
  const m = c.move(r.san)
  return { id: `jugar:${r.fen}:${r.san}`, mode: 'jugar', moves: '', fen: r.fen, color, target: r.target, prev: null, move: { from: m.from, to: m.to, san: m.san, after: c.fen() } }
}

export const allScans = (): Scan[] => [...RAW.map(toScan), ...safe.map(toSafe)]

/** Posición en la que se mira qué se puede capturar. */
export const scanFen = (s: Scan) => s.move?.after ?? s.fen

/** Tanda de `n`, con más o menos la mitad sin nada que tocar y sin un orden que lo delate. */
export function scanRound(mode: ScanMode, n: number, rng: () => number = Math.random): Scan[] {
  const mix = <T,>(l: T[]) => l.map((x) => ({ x, r: rng() })).sort((a, b) => a.r - b.r).map((o) => o.x)
  const all: { target: string | null; build: () => Scan }[] =
    mode === 'jugar' ? safe.map((r) => ({ target: r.target, build: () => toSafe(r) })) : RAW.filter((s) => s.mode === mode).map((r) => ({ target: r.target, build: () => toScan(r) }))
  const yes = Math.round(n / 2) + Math.floor(rng() * 3) - 1
  return mix([...mix(all.filter((s) => s.target)).slice(0, yes), ...mix(all.filter((s) => !s.target)).slice(0, n - yes)]).map((x) => x.build())
}
