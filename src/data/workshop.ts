import { toCp } from '../engine/analysis'
import { workshopItems, type WorkshopItem } from '../engine/openingWorkshop'
import { START_FEN } from '../engine/game'
import { lostLeads, type LostLead } from '../engine/lostLeads'
import { db as defaultDb, type ChessBroDB, type GameRecord } from './db'
import { getSetting, setSetting } from './games'

/** Avance del Taller de aperturas. Va en `settings`, así que el backup lo incluye sin migración. */
export const WORKSHOP_KEY = 'workshop.progress'
/** Días distintos en que hay que acertar a la primera para dar una posición por aprendida. */
export const LEARNED_DAYS = 3

export interface WorkshopMark {
  /** Días distintos con acierto a la primera, seguidos (un fallo vuelve a cero). */
  days: number
  /** Último día que se practicó ('YYYY-MM-DD'). */
  last: string
}
export type WorkshopProgress = Record<string, WorkshopMark>

export function parseWorkshop(raw: string | null | undefined): WorkshopProgress {
  try {
    const v = JSON.parse(raw ?? '{}') as unknown
    if (typeof v !== 'object' || v === null || Array.isArray(v)) return {}
    const out: WorkshopProgress = {}
    for (const [id, m] of Object.entries(v)) {
      const x = m as Partial<WorkshopMark> | null
      if (x && typeof x.days === 'number' && x.days >= 0 && typeof x.last === 'string') out[id] = { days: Math.round(x.days), last: x.last }
    }
    return out
  } catch {
    return {}
  }
}

/** Un acierto a la primera suma un día (solo uno por fecha); un fallo vuelve a cero. */
export function nextMark(prev: WorkshopMark | undefined, clean: boolean, today: string): WorkshopMark {
  if (!clean) return { days: 0, last: today }
  if (prev && prev.last === today) return prev
  return { days: (prev?.days ?? 0) + 1, last: today }
}

export async function getWorkshop(db: ChessBroDB = defaultDb): Promise<WorkshopProgress> {
  return parseWorkshop(await getSetting(WORKSHOP_KEY, db))
}

export async function recordWorkshop(id: string, clean: boolean, today: string, db: ChessBroDB = defaultDb): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const all = await getWorkshop(db)
    await setSetting(WORKSHOP_KEY, JSON.stringify({ ...all, [id]: nextMark(all[id], clean, today) }), db)
  })
}

/** Orden de práctica: primero lo que no salió nunca o falló, después lo menos practicado; lo aprendido, al final. */
export function practiceOrder<T>(items: readonly T[], idOf: (t: T) => string, progress: WorkshopProgress): T[] {
  return [...items].sort((a, b) => (progress[idOf(a)]?.days ?? 0) - (progress[idOf(b)]?.days ?? 0))
}

const cpAt = (g: GameRecord, ply: number) => {
  const e = g.analysis!.evals[ply]
  return e ? toCp(e.score) : null
}

/** Jugadas tuyas que soltaron una ventaja clara, de todas las partidas analizadas en la app. */
export async function myLostLeads(db: ChessBroDB = defaultDb): Promise<{ analyzed: number; pending: number; items: LostLead[] }> {
  const games = await db.games.toArray()
  const done = games.filter((g) => g.analysis !== undefined)
  return {
    analyzed: done.length,
    pending: games.length - done.length,
    items: lostLeads(done.map((g) => ({ id: g.id, createdAt: g.createdAt, me: g.me, errors: g.analysis!.summary.errors, cpBefore: (ply: number) => cpAt(g, ply) }))),
  }
}

/** Tus errores de apertura, de todas las partidas analizadas en la app (Chess.com, Lichess y las jugadas contra ChessBro). */
export async function myOpeningErrors(db: ChessBroDB = defaultDb): Promise<{ analyzed: number; pending: number; items: WorkshopItem[] }> {
  const games = (await db.games.toArray()).filter((g) => g.startFen === START_FEN)
  const done = games.filter((g) => g.analysis !== undefined)
  return {
    analyzed: done.length,
    pending: games.length - done.length,
    items: workshopItems(
      done.map((g) => ({
        id: g.id,
        createdAt: g.createdAt,
        me: g.me,
        opening: g.opening,
        errors: g.analysis!.summary.errors,
        cpBefore: (ply: number) => cpAt(g, ply),
      })),
    ),
  }
}
