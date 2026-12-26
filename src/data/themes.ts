import { THEME_REF } from '../content/themeInfo'
import { themesOfGame, type GameThemes } from '../engine/themes'
import { db as defaultDb, type ChessBroDB } from './db'

/** Partidas nuevas que se miran, desde la más reciente. */
export const MAX_NEW = 100
const cache = new Map<string, GameThemes>()

/**
 * Situaciones de cada error en tus partidas nuevas: importadas, analizadas y jugadas después de las de referencia.
 * Contra la app no cuentan (hay ayudas). Cede el paso entre partidas para no trabar la pantalla.
 */
export async function loadThemes(db: ChessBroDB = defaultDb): Promise<GameThemes[]> {
  const games = (await db.games.toArray())
    .filter((g) => g.analysis && g.source !== 'app' && g.createdAt > THEME_REF.until)
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, MAX_NEW)
  const out: GameThemes[] = []
  for (const g of games) {
    const key = `${g.id}:${g.analysis!.analyzedAt}`
    let t = cache.get(key)
    if (!t) {
      await new Promise((r) => setTimeout(r, 0))
      try {
        t = themesOfGame(g.analysis!.summary, g.analysis!.evals)
      } catch (e) {
        console.error('Partida que no se pudo recorrer', g.id, e)
        continue
      }
      cache.set(key, t)
    }
    out.push(t)
  }
  return out
}
