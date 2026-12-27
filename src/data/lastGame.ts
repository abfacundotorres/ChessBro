import { db as defaultDb, type ChessBroDB, type GameRecord } from './db'
import { CHESSCOM_USER, getSetting, LICHESS_USER, setSetting } from './games'

/** «Tu última partida»: cuáles ya repasaste. Va en `settings`, así entra en el backup. */
export const REPLAY_KEY = 'replay'
/** Solo se ofrecen las más recientes: lo viejo ya lo cubre «Qué te cuesta más». */
export const RECENT_GAMES = 10
const MAX_SEEN = 60

export interface ReplayLog {
  seen: string[]
  /** Último día en que repasaste una ('YYYY-MM-DD'). */
  done: string | null
}

export async function getReplay(db: ChessBroDB = defaultDb): Promise<ReplayLog> {
  try {
    const v = JSON.parse((await getSetting(REPLAY_KEY, db)) ?? '{}') as Partial<ReplayLog>
    return { seen: Array.isArray(v.seen) ? v.seen.filter((x) => typeof x === 'string') : [], done: typeof v.done === 'string' ? v.done : null }
  } catch {
    return { seen: [], done: null }
  }
}

export async function markReplayed(id: string, today: string, db: ChessBroDB = defaultDb): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const { seen } = await getReplay(db)
    await setSetting(REPLAY_KEY, JSON.stringify({ seen: [...seen.filter((x) => x !== id), id].slice(-MAX_SEEN), done: today }), db)
  })
}

/** La más nueva sin repasar entre las últimas partidas importadas (contra la app no cuentan: ya tienen su resumen). */
export async function nextReplay(db: ChessBroDB = defaultDb): Promise<GameRecord | null> {
  const { seen } = await getReplay(db)
  const recent = await db.games.orderBy('createdAt').reverse().filter((g) => g.source !== 'app').limit(RECENT_GAMES).toArray()
  return recent.find((g) => !seen.includes(g.id)) ?? null
}

export async function importUsers(db: ChessBroDB = defaultDb) {
  const [lichess, chesscom] = await Promise.all([getSetting(LICHESS_USER, db), getSetting(CHESSCOM_USER, db)])
  return { lichess, chesscom }
}
