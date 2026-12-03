import { db as defaultDb, type ChessBroDB } from './db'

/** Contadores locales del seguro contra arrastres colgados del tablero (ver `ui/Board.tsx`). Viven en `settings`. */
export const STUCK_CANCELLED = 'diag.stuckDrag.cancelled'
export const STUCK_REMOUNTED = 'diag.stuckDrag.remounted'
export const STUCK_LAST = 'diag.stuckDrag.last'

export async function bumpDiag(key: typeof STUCK_CANCELLED | typeof STUCK_REMOUNTED, now = Date.now(), db: ChessBroDB = defaultDb): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const cur = Number((await db.settings.get(key))?.value ?? 0)
    await db.settings.put({ key, value: String(Number.isFinite(cur) ? cur + 1 : 1) })
    await db.settings.put({ key: STUCK_LAST, value: String(now) })
  })
}
