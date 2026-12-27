import { THEME_REF, THEMES } from '../content/themeInfo'
import { addRound, focusDone, parseFocus, pickFocus, startFocus, type FocusState } from '../engine/focus'
import type { ScanMode } from '../engine/scan'
import { MIN_NEW, ranked, THEME_IDS, themeStats } from '../engine/themes'
import { db as defaultDb, type ChessBroDB } from './db'
import { getSetting, setSetting } from './games'
import { loadThemes } from './themes'

/** «Tu foco»: va en `settings`, así entra en el backup. */
export const FOCUS_KEY = 'focus'

export const getFocus = async (db: ChessBroDB = defaultDb): Promise<FocusState> => parseFocus(await getSetting(FOCUS_KEY, db))

/** Situaciones con juego propio, de la que más cuesta a la que menos: con tus partidas nuevas si alcanzan, o con el punto de partida. */
async function order(db: ChessBroDB) {
  const games = await loadThemes(db)
  return ranked(games.length >= MIN_NEW ? themeStats(games) : THEME_REF.themes).filter((t) => THEMES[t].mode !== null)
}

/** Empieza el primer foco, o el siguiente si el actual terminó. Con uno en curso no cambia nada. */
export async function nextFocus(db: ChessBroDB = defaultDb): Promise<void> {
  const list = await order(db)
  await db.transaction('rw', db.settings, async () => {
    const s = await getFocus(db)
    if (s.theme && !focusDone(s)) return
    await setSetting(FOCUS_KEY, JSON.stringify(startFocus(s, pickFocus(list, s))), db)
  })
}

/** Anota una ronda terminada, si es del juego del foco. */
export async function recordFocus(mode: ScanMode, right: number, of: number, date: string, db: ChessBroDB = defaultDb): Promise<void> {
  const theme = THEME_IDS.find((t) => THEMES[t].mode === mode)
  if (!theme) return
  await db.transaction('rw', db.settings, async () => {
    const s = await getFocus(db)
    const next = addRound(s, theme, { date, right, of })
    if (next !== s) await setSetting(FOCUS_KEY, JSON.stringify(next), db)
  })
}
