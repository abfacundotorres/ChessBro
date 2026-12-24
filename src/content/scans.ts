import { Chess } from 'chess.js'
import type { Color } from '../engine/game'
import type { ScanMode } from '../engine/scan'
import raw from './scans.json'
import safe from './safeMoves.json'
import mate from './mateMoves.json'
import cash from './cashSpots.json'

/**
 * Posiciones de apertura para los mini-juegos de vista rápida (H66). Salen de `src/test/scans.test.ts`: comienzos de las
 * líneas de la biblioteca con una última jugada del rival, filtradas con Stockfish, más posiciones reales del Taller.
 * Las de «jugar» (H67), «mate» y parte de las de «cobrar» (H69) son de partidas propias, de la jugada 11 en adelante (`src/test/safeMoves.test.ts`).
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
  /** Solo en «jugar» y «mate»: la jugada propuesta y la posición que queda. */
  move?: { from: string; to: string; san: string; after: string }
  /** Si salió de una partida tuya analizada (H68). */
  game?: { id: string; ply: number; rival: string }
}

interface Raw {
  mode: ScanMode
  target: string | null
  moves: string
}
const RAW = raw as Raw[]

const rawId = (r: Raw) => `${r.mode}:${r.moves.replaceAll(' ', '-')}`

function toScan(r: Raw): Scan {
  const c = new Chess()
  let prev = { from: '', to: '' }
  for (const s of r.moves.split(' ')) {
    const m = c.move(s)
    prev = { from: m.from, to: m.to }
  }
  return { id: rawId(r), mode: r.mode, moves: r.moves, fen: c.fen(), color: c.turn(), target: r.target, prev }
}

interface MoveSpot {
  fen: string
  san: string
  target: string | null
}
interface Spot {
  fen: string
  target: string | null
}
const moveId = (mode: ScanMode, r: MoveSpot) => `${mode}:${r.fen}:${r.san}`
const spotId = (r: Spot) => `cobrar:${r.fen}`

/** «jugar» y «mate»: una jugada propuesta sobre una posición. */
export function moveScan(mode: 'jugar' | 'mate', r: MoveSpot): Scan {
  const c = new Chess(r.fen)
  const color = c.turn()
  const m = c.move(r.san)
  return { id: moveId(mode, r), mode, moves: '', fen: r.fen, color, target: r.target, prev: null, move: { from: m.from, to: m.to, san: m.san, after: c.fen() } }
}

/** «cobrar» desde una posición suelta. */
export const cashScan = (r: Spot): Scan => ({ id: spotId(r), mode: 'cobrar', moves: '', fen: r.fen, color: r.fen.split(' ')[1] === 'b' ? 'b' : 'w', target: r.target, prev: null })

interface Lazy {
  id: string
  target: string | null
  build: () => Scan
}
const fixed = (mode: ScanMode): Lazy[] => [
  ...RAW.filter((r) => r.mode === mode).map((r) => ({ id: rawId(r), target: r.target, build: () => toScan(r) })),
  ...(mode === 'cobrar' ? cash.map((r) => ({ id: spotId(r), target: r.target, build: () => cashScan(r) })) : []),
  ...(mode === 'jugar' || mode === 'mate' ? (mode === 'jugar' ? safe : mate).map((r) => ({ id: moveId(mode, r), target: r.target, build: () => moveScan(mode, r) })) : []),
]

export const allScans = (): Scan[] => (['cobrar', 'cuidar', 'jugar', 'mate'] as const).flatMap((m) => fixed(m).map((s) => s.build()))

/** Posición en la que se mira qué se puede capturar. */
export const scanFen = (s: Scan) => s.move?.after ?? s.fen

/**
 * Tanda de `n`, con más o menos la mitad sin nada que tocar y sin un orden que lo delate. Van primero las posiciones que
 * no viste (`own`, las de tus partidas, antes que las fijas) y después las que viste hace más tiempo.
 */
export function scanRound(mode: ScanMode, n: number, rng: () => number = Math.random, own: readonly Scan[] = [], seen: readonly string[] = []): Scan[] {
  const mix = <T,>(l: T[]) => l.map((x) => ({ x, r: rng() })).sort((a, b) => a.r - b.r).map((o) => o.x)
  const at = new Map(seen.map((id, i) => [id, i + 2]))
  const ownIds = new Set(own.map((s) => s.id))
  const all = [
    ...own.map((s) => ({ id: s.id, target: s.target, rank: at.get(s.id) ?? 0, build: () => s })),
    ...fixed(mode).filter((s) => !ownIds.has(s.id)).map((s) => ({ ...s, rank: at.get(s.id) ?? 1 })),
  ]
  const pick = (yes: boolean, k: number) => mix(all.filter((s) => (s.target !== null) === yes)).sort((a, b) => a.rank - b.rank).slice(0, k)
  const yes = Math.round(n / 2) + Math.floor(rng() * 3) - 1
  return mix([...pick(true, yes), ...pick(false, n - yes)]).map((x) => x.build())
}
