import { weekStart } from './plan'

export interface TrendGame {
  /** ms desde epoch (cuándo se jugó). */
  createdAt: number
  accuracy: number
  blunders: number
  mistakes: number
}

export interface WeekPoint {
  /** Lunes de la semana ('YYYY-MM-DD'). */
  week: string
  games: number
  accuracy: number
  blundersPerGame: number
}

/** Partidas mínimas en una semana para dibujar su punto (con menos es ruido). */
export const MIN_WEEK_GAMES = 2

function localDate(ms: number): string {
  const d = new Date(ms)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/** Agrupa las partidas analizadas por semana (lunes a domingo, hora local), de la más vieja a la más nueva. */
export function weeklyTrend(games: readonly TrendGame[]): WeekPoint[] {
  const by = new Map<string, TrendGame[]>()
  for (const g of games) {
    const w = weekStart(localDate(g.createdAt))
    by.set(w, [...(by.get(w) ?? []), g])
  }
  return [...by.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([week, gs]) => ({
      week,
      games: gs.length,
      accuracy: gs.reduce((s, g) => s + g.accuracy, 0) / gs.length,
      blundersPerGame: gs.reduce((s, g) => s + g.blunders, 0) / gs.length,
    }))
}

export interface TrendVerdict {
  kind: 'poca-muestra' | 'mejora' | 'igual' | 'baja'
  /** Cambio de precisión en puntos (reciente menos anterior); solo con muestra suficiente. */
  delta?: number
}

/**
 * Compara la precisión de la mitad más nueva de las partidas contra la mitad más vieja (mínimo 8 partidas).
 * Un cambio de menos de 3 puntos se toma como «igual»: entre partidas sueltas la precisión oscila más que eso.
 */
export function verdict(games: readonly TrendGame[]): TrendVerdict {
  if (games.length < 8) return { kind: 'poca-muestra' }
  const sorted = [...games].sort((a, b) => a.createdAt - b.createdAt)
  const half = Math.floor(sorted.length / 2)
  const avg = (gs: TrendGame[]) => gs.reduce((s, g) => s + g.accuracy, 0) / gs.length
  const delta = avg(sorted.slice(sorted.length - half)) - avg(sorted.slice(0, half))
  return { kind: Math.abs(delta) < 3 ? 'igual' : delta > 0 ? 'mejora' : 'baja', delta }
}
