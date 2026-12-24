import { Chess } from 'chess.js'
import type { Color } from '../engine/game'
import type { ScanMode } from '../engine/scan'
import raw from './scans.json'

/**
 * Posiciones de apertura para los mini-juegos de vista rápida (H66). Salen de `src/test/scans.test.ts`: comienzos de las
 * líneas de la biblioteca con una última jugada del rival, filtradas con Stockfish, más posiciones reales del Taller.
 */
export interface Scan {
  id: string
  mode: ScanMode
  moves: string
  fen: string
  color: Color
  /** Casilla que hay que tocar, o null si no hay nada. */
  target: string | null
  prev: { from: string; to: string }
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

export const allScans = (): Scan[] => RAW.map(toScan)

/** Tanda de `n`, con más o menos la mitad sin nada que tocar y sin un orden que lo delate. */
export function scanRound(mode: ScanMode, n: number, rng: () => number = Math.random): Scan[] {
  const mix = <T,>(l: T[]) => l.map((x) => ({ x, r: rng() })).sort((a, b) => a.r - b.r).map((o) => o.x)
  const all = RAW.filter((s) => s.mode === mode)
  const yes = Math.round(n / 2) + Math.floor(rng() * 3) - 1
  return mix([...mix(all.filter((s) => s.target)).slice(0, yes), ...mix(all.filter((s) => !s.target)).slice(0, n - yes)]).map(toScan)
}
