import { db as defaultDb, type ChessBroDB } from './db'
import { getSetting, setSetting } from './games'
import { parseProgress, type MissionProgress } from './missions'

/** Mejores estrellas de la aventura de las aperturas (`d:<villano>`, `s:<juego>`). Va en `settings`: entra en el backup. */
export const ADVENTURE_KEY = 'adventure.stars'

export async function getAdventure(db: ChessBroDB = defaultDb): Promise<MissionProgress> {
  return parseProgress(await getSetting(ADVENTURE_KEY, db))
}

/** Guarda las estrellas si superan la mejor marca. */
export async function recordAdventure(id: string, stars: number, db: ChessBroDB = defaultDb): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const all = await getAdventure(db)
    if (stars > (all[id] ?? 0)) await setSetting(ADVENTURE_KEY, JSON.stringify({ ...all, [id]: Math.min(3, stars) }), db)
  })
}
