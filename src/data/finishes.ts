import { toCp } from '../engine/analysis'
import type { LostLead } from '../engine/lostLeads'
import { db as defaultDb, type ChessBroDB } from './db'
import { getSetting, setSetting } from './games'

/** Posiciones ganadas que ya remataste contra la app (1 = con ayuda, 2 = sin soltar la ventaja). Va en `settings`: entra en el backup. */
export const FINISHES_KEY = 'leads.finished'
export const RIVAL_KEY = 'leads.rival'

/** Rivales para rematar (escala propia de `engine/opponent.ts`, no es un Elo). */
export const RIVALS = [600, 1000, 1400] as const
export const DEFAULT_RIVAL = 1000

export type Finishes = Record<string, number>

export function parseFinishes(raw: string | null | undefined): Finishes {
  try {
    const v = JSON.parse(raw ?? '{}') as unknown
    if (typeof v !== 'object' || v === null || Array.isArray(v)) return {}
    return Object.fromEntries(Object.entries(v).filter(([, n]) => n === 1 || n === 2)) as Finishes
  } catch {
    return {}
  }
}

export async function getFinishes(db: ChessBroDB = defaultDb): Promise<Finishes> {
  return parseFinishes(await getSetting(FINISHES_KEY, db))
}

/** Guarda la marca si mejora la anterior. */
export async function recordFinish(id: string, mark: 1 | 2, db: ChessBroDB = defaultDb): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const all = await getFinishes(db)
    if (mark > (all[id] ?? 0)) await setSetting(FINISHES_KEY, JSON.stringify({ ...all, [id]: mark }), db)
  })
}

export const parseRival = (raw: string | null | undefined): number => (RIVALS as readonly number[]).find((r) => String(r) === raw) ?? DEFAULT_RIVAL

/** La ventaja que tenías antes de la jugada `ply` de una partida tuya, o null si no está ese error. */
export async function getLostLead(gameId: string, ply: number, db: ChessBroDB = defaultDb): Promise<LostLead | null> {
  const g = await db.games.get(gameId)
  const error = g?.analysis?.summary.errors.find((e) => e.ply === ply)
  const before = g?.analysis?.evals[ply]
  const after = g?.analysis?.evals[ply + 1]
  if (!g || !error || !before || !after) return null
  return { gameId, color: g.me, error, before: toCp(before.score), after: -toCp(after.score) }
}
