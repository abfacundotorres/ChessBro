import { db as defaultDb, type ChessBroDB } from './db'
import { getSetting, setSetting } from './games'

/** Resultados de «La rutina»: van en `settings`, así entran en el backup. */
export const ROUTINE_KEY = 'routine'
export const MAX_RECENT = 60
export interface RoutineLog {
  /** Último día en que terminaste una tanda ('YYYY-MM-DD'). */
  done: string | null
  /** 'o' = bien a la primera; '0' a '3' = la pregunta que faltó. */
  recent: string
}

export async function getRoutine(db: ChessBroDB = defaultDb): Promise<RoutineLog> {
  try {
    const v = JSON.parse((await getSetting(ROUTINE_KEY, db)) ?? '{}') as Partial<RoutineLog>
    return { done: typeof v.done === 'string' ? v.done : null, recent: typeof v.recent === 'string' ? v.recent.replace(/[^o0-3]/g, '') : '' }
  } catch {
    return { done: null, recent: '' }
  }
}

async function update(f: (l: RoutineLog) => RoutineLog, db: ChessBroDB) {
  await db.transaction('rw', db.settings, async () => setSetting(ROUTINE_KEY, JSON.stringify(f(await getRoutine(db))), db))
}
export const recordRoutine = (result: string, db: ChessBroDB = defaultDb) => update((l) => ({ ...l, recent: (l.recent + result).slice(-MAX_RECENT) }), db)
export const finishRoutine = (today: string, db: ChessBroDB = defaultDb) => update((l) => ({ ...l, done: today }), db)
