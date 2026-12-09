import { db as defaultDb, type ChessBroDB } from './db'
import { getSetting, setSetting } from './games'

/** Mejor puntaje (1 a 3 estrellas) de cada misión. Va en `settings`, así que el backup lo incluye sin migración. */
export const MISSIONS_KEY = 'missions.progress'

export type MissionProgress = Record<string, number>

export function parseProgress(raw: string | null | undefined): MissionProgress {
  try {
    const v = JSON.parse(raw ?? '{}') as unknown
    if (typeof v !== 'object' || v === null || Array.isArray(v)) return {}
    const out: MissionProgress = {}
    for (const [id, n] of Object.entries(v)) if (typeof n === 'number' && n >= 1 && n <= 3) out[id] = Math.round(n)
    return out
  } catch {
    return {}
  }
}

export async function getMissionProgress(db: ChessBroDB = defaultDb): Promise<MissionProgress> {
  return parseProgress(await getSetting(MISSIONS_KEY, db))
}

/** Guarda las estrellas si superan la mejor marca. Devuelve la mejor marca resultante. */
export async function recordMission(id: string, stars: number, db: ChessBroDB = defaultDb): Promise<number> {
  const all = await getMissionProgress(db)
  const best = Math.max(all[id] ?? 0, Math.min(3, Math.max(0, Math.round(stars))))
  if (best > (all[id] ?? 0)) await setSetting(MISSIONS_KEY, JSON.stringify({ ...all, [id]: best }), db)
  return best
}
