import { colorOf, routineId, routineRound, type RoutineSpot } from '../content/routine'
import { checkScan, moveScan, recapScan, scanRound, spotScan, type Scan } from '../content/scans'
import { ownScans, type OwnScan } from '../engine/ownScans'
import type { ScanMode } from '../engine/scan'
import { db as defaultDb, type ChessBroDB } from './db'
import { getSetting, setSetting } from './games'

const SEEN_KEY = 'scans.seen'
const MAX_SEEN = 600
const RECENT_GAMES = 30

type Found = OwnScan & { game: { id: string; ply: number; rival: string } }

async function fromGames(mode: ScanMode, db: ChessBroDB): Promise<Found[]> {
  const games = (await db.games.toArray()).filter((g) => g.analysis).sort((a, b) => b.createdAt - a.createdAt).slice(0, RECENT_GAMES)
  return games.flatMap((g) => {
    try {
      return ownScans(mode, { startFen: g.startFen, moves: g.moves, me: g.me, evals: g.analysis!.evals }).map((s) => ({
        ...s,
        game: { id: g.id, ply: s.ply, rival: (g.me === 'w' ? g.black : g.white).name },
      }))
    } catch (e) {
      console.error('Partida que no se pudo recorrer', g.id, e) // una partida dañada no deja sin juego a las demás
      return []
    }
  })
}

/** Posiciones de un juego de vista rápida, de tus partidas analizadas más recientes. */
export async function loadOwnScans(mode: ScanMode, db: ChessBroDB = defaultDb): Promise<Scan[]> {
  if (mode === 'jaque') return (await fromGames(mode, db)).map((s) => ({ ...checkScan({ fen: s.fen, line: s.line!, cp: s.cp }), game: s.game }))
  if (mode === 'recaptura') return (await fromGames(mode, db)).map((s) => ({ ...recapScan({ fen: s.fen, from: s.took!.from, square: s.took!.square, took: s.took!.piece, best: s.best!, line: s.line!, cp: s.cp }), game: s.game }))
  return (await fromGames(mode, db)).map((s) => ({ ...(mode === 'cobrar' || mode === 'cuidar' ? spotScan(mode, s) : moveScan(mode, s)), game: s.game }))
}

/** Tanda de «La rutina»: suma lo que te atacaban, lo que quedó gratis y los jaques buenos de tus partidas analizadas. */
export async function loadRoutine(db: ChessBroDB = defaultDb): Promise<RoutineSpot[]> {
  const [guard, cash, check, seen] = await Promise.all([fromGames('cuidar', db), fromGames('cobrar', db), fromGames('jaque', db), getSeen(db)])
  const spot = (kind: 'ataca' | 'gratis' | 'jaque') => (s: Found): RoutineSpot[] =>
    s.target && s.best && s.cp !== undefined ? [{ id: routineId(s.fen), fen: s.fen, color: colorOf(s.fen), kind, best: s.best, cp: s.cp, line: s.line, game: s.game }] : []
  return routineRound([...guard.flatMap(spot('ataca')), ...cash.flatMap(spot('gratis')), ...check.flatMap(spot('jaque'))], seen)
}

export async function getSeen(db: ChessBroDB = defaultDb): Promise<string[]> {
  try {
    const v: unknown = JSON.parse((await getSetting(SEEN_KEY, db)) ?? '[]')
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

/** Anota una posición contestada (la última, al final). */
export async function markSeen(id: string, db: ChessBroDB = defaultDb): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const seen = (await getSeen(db)).filter((x) => x !== id)
    await setSetting(SEEN_KEY, JSON.stringify([...seen, id].slice(-MAX_SEEN)), db)
  })
}

/** Tanda de un juego: primero lo que no viste, y de eso, lo de tus partidas nuevas. */
export async function loadRound(mode: ScanMode, n: number, db: ChessBroDB = defaultDb): Promise<Scan[]> {
  const [own, seen] = await Promise.all([loadOwnScans(mode, db), getSeen(db)])
  return scanRound(mode, n, Math.random, own, seen)
}
