import { THEME_IDS, type ThemeId } from './themes'

/** «Tu foco» (H76): un juego por vez, el de la situación que más te cuesta, una ronda por día durante 10 días. */
export const FOCUS_DAYS = 10
/** Diferencia mínima (puntos sobre 10) entre las dos mitades para decir que cambió: con 50 posiciones por mitad, menos que eso lo da el azar. */
export const CLEAR_CHANGE = 2

export interface FocusDay {
  date: string
  right: number
  of: number
}
export interface FocusState {
  theme: ThemeId | null
  /** Primera ronda de cada día. */
  days: FocusDay[]
  /** Focos ya terminados, del más viejo al más nuevo. */
  past: ThemeId[]
}
export const NO_FOCUS: FocusState = { theme: null, days: [], past: [] }

export const focusDone = (s: FocusState) => s.days.length >= FOCUS_DAYS
export const playedToday = (s: FocusState, today: string) => s.days.some((d) => d.date === today)

/** Empieza un foco nuevo; si había uno terminado, pasa a los anteriores. */
export const startFocus = (s: FocusState, theme: ThemeId): FocusState => ({ theme, days: [], past: s.theme && focusDone(s) ? [...s.past.filter((t) => t !== s.theme), s.theme] : s.past })

/** Suma la ronda si es la primera del día: las siguientes son práctica extra y no cambian la medida. */
export const addRound = (s: FocusState, theme: ThemeId, day: FocusDay): FocusState =>
  s.theme !== theme || focusDone(s) || playedToday(s, day.date) ? s : { ...s, days: [...s.days, day] }

/** El siguiente foco: el que más cuesta (`order`) entre los que no hiciste; si ya los hiciste todos, el que más cuesta sin repetir el último. */
export function pickFocus(order: readonly ThemeId[], s: FocusState): ThemeId {
  const last = s.theme && focusDone(s) ? s.theme : s.past.at(-1)
  const seen = new Set([...s.past, ...(last ? [last] : [])])
  return order.find((t) => !seen.has(t)) ?? order.find((t) => t !== last) ?? order[0]!
}

export interface FocusResult {
  kind: 'mejoro' | 'bajo' | 'igual'
  /** Aciertos sobre 10 en los primeros y en los últimos 5 días. */
  first: number
  last: number
}

export function focusResult(s: FocusState): FocusResult | null {
  if (!focusDone(s)) return null
  const half = FOCUS_DAYS / 2
  const avg = (l: FocusDay[]) => (10 * l.reduce((a, d) => a + d.right, 0)) / Math.max(1, l.reduce((a, d) => a + d.of, 0))
  const first = avg(s.days.slice(0, half))
  const last = avg(s.days.slice(half, FOCUS_DAYS))
  const d = last - first
  return { kind: d >= CLEAR_CHANGE ? 'mejoro' : d <= -CLEAR_CHANGE ? 'bajo' : 'igual', first, last }
}

/** Lee lo guardado sin confiar en su forma. */
export function parseFocus(raw: string | null): FocusState {
  try {
    const v = JSON.parse(raw ?? '{}') as Partial<Record<keyof FocusState, unknown>>
    const isTheme = (t: unknown): t is ThemeId => THEME_IDS.includes(t as ThemeId)
    const isDay = (d: unknown): d is FocusDay => {
      const x = d as FocusDay | null
      return typeof x?.date === 'string' && Number.isFinite(x.right) && Number.isFinite(x.of) && x.of > 0 && x.right >= 0 && x.right <= x.of
    }
    return {
      theme: isTheme(v.theme) ? v.theme : null,
      days: isTheme(v.theme) && Array.isArray(v.days) ? v.days.filter(isDay).slice(0, FOCUS_DAYS) : [],
      past: Array.isArray(v.past) ? v.past.filter(isTheme) : [],
    }
  } catch {
    return NO_FOCUS
  }
}
