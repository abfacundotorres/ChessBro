import { scanRound, toSafe, type Scan } from '../content/scans'
import { ownScans } from '../engine/ownScans'
import { db as defaultDb, type ChessBroDB } from './db'
import { getSetting, setSetting } from './games'

const SEEN_KEY = 'scans.seen'
const MAX_SEEN = 300
const RECENT_GAMES = 30

/** Posiciones de «¿La jugás?» de tus partidas analizadas más recientes. */
export async function loadOwnScans(db: ChessBroDB = defaultDb): Promise<Scan[]> {
  const games = (await db.games.toArray()).filter((g) => g.analysis).sort((a, b) => b.createdAt - a.createdAt).slice(0, RECENT_GAMES)
  return games.flatMap((g) => {
    try {
      return ownScans({ startFen: g.startFen, moves: g.moves, me: g.me, evals: g.analysis!.evals }).map((s) => ({
        ...toSafe(s),
        game: { id: g.id, ply: s.ply, rival: (g.me === 'w' ? g.black : g.white).name },
      }))
    } catch (e) {
      console.error('Partida que no se pudo recorrer', g.id, e) // una partida dañada no deja sin juego a las demás
      return []
    }
  })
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

/** Tanda de «¿La jugás?»: primero lo que no viste, y de eso, lo de tus partidas nuevas. */
export async function safeRound(n: number, db: ChessBroDB = defaultDb): Promise<Scan[]> {
  const [own, seen] = await Promise.all([loadOwnScans(db), getSeen(db)])
  return scanRound('jugar', n, Math.random, own, seen)
}
