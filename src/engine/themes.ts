import { Chess, type Square } from 'chess.js'
import type { GameAnalysis, MoveError, PositionEval } from './analysis'
import { checkPrize } from './checkMove'
import { recaptures } from './recapture'
import { captures, mates, passTurn } from './scan'

/** «Qué te cuesta más» (H74): en qué situación pasó cada error. Un mismo error puede contar en más de una. */
export const THEME_IDS = ['atacada', 'regalo', 'gratis', 'jaque', 'recaptura', 'mate', 'apertura'] as const
export type ThemeId = (typeof THEME_IDS)[number]

export interface ThemeError {
  error: Pick<MoveError, 'fenBefore' | 'san' | 'ply' | 'prevUci' | 'fenBeforePrev' | 'winLoss' | 'severity' | 'kind'>
  /** Línea del motor desde antes de tu jugada (UCI). */
  bestPv: readonly string[]
  /** Respuesta del rival según el motor (UCI). */
  reply: string | null
}

/** Primeras jugadas de cada bando que cuentan como apertura. */
const OPENING_PLIES = 20
const WORTH = 2
const move = (u: string) => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })

export function themesOf({ error: e, bestPv, reply }: ThemeError): ThemeId[] {
  if (e.severity === 'inaccuracy') return []
  const out: ThemeId[] = []
  const fen = e.fenBefore
  const c = new Chess(fen)
  const me = c.turn()
  const inCheck = c.inCheck()
  const m = c.move(e.san)

  if (e.kind === 'hanging' && reply) {
    // La pieza que se pierde ya estaba atacada y tu jugada no la tocó, o la regaló tu jugada.
    const to = reply.slice(2, 4)
    const turned = m.to !== to && c.get(to as Square)?.color === me && !inCheck ? passTurn(fen) : null
    out.push(turned && captures(turned).some((x) => x.to === to && x.gain >= WORTH) ? 'atacada' : 'regalo')
  }
  const best = bestPv[0]
  if (best) {
    const b = new Chess(fen)
    const line = [b.move(move(best))]
    if (line[0]!.captured && captures(fen).some((x) => x.uci === best && x.gain >= WORTH)) out.push('gratis')
    if (/[+#]$/.test(line[0]!.san) && !/[+#]$/.test(m.san)) {
      for (const u of bestPv.slice(1, 5)) line.push(b.move(move(u)))
      const sans = line.map((x) => x.san)
      const upTo = sans.findIndex((s) => s.endsWith('#'))
      if (checkPrize(fen, sans.slice(0, upTo === -1 ? 3 : upTo + 1))) out.push('jaque')
    }
  }
  if (e.prevUci && e.fenBeforePrev) {
    const prev = new Chess(e.fenBeforePrev).move(move(e.prevUci))
    if (prev.captured && recaptures(fen, prev.to).length > 0) out.push('recaptura')
  }
  if (e.kind === 'allowedMate' && mates(m.after).length > 0) out.push('mate')
  if (e.ply < OPENING_PLIES) out.push('apertura')
  return out
}

export interface ThemeTally {
  /** Errores en la partida. */
  n: number
  /** Puntos de probabilidad de ganar perdidos en esos errores. */
  cost: number
}
export type GameThemes = Record<ThemeId, ThemeTally>

export function tally(errors: readonly ThemeError[]): GameThemes {
  const out = Object.fromEntries(THEME_IDS.map((t) => [t, { n: 0, cost: 0 }])) as GameThemes
  for (const x of errors) {
    for (const t of themesOf(x)) {
      out[t].n++
      out[t].cost += x.error.winLoss
    }
  }
  return out
}

export const themesOfGame = (a: GameAnalysis, evals: readonly PositionEval[]): GameThemes =>
  tally(a.errors.map((error) => ({ error, bestPv: evals[error.ply]?.pv ?? [], reply: evals[error.ply + 1]?.best ?? null })))

/** Promedios por partida de un grupo de partidas. */
export interface ThemeRef {
  /** Errores por partida y su varianza entre partidas. */
  perGame: number
  variance: number
  /** Puntos de probabilidad de ganar perdidos por partida. */
  cost: number
}
export type ThemeStats = Record<ThemeId, ThemeRef>

export function themeStats(games: readonly GameThemes[]): ThemeStats {
  const n = Math.max(1, games.length)
  return Object.fromEntries(
    THEME_IDS.map((t) => {
      const perGame = games.reduce((a, g) => a + g[t].n, 0) / n
      const variance = games.reduce((a, g) => a + (g[t].n - perGame) ** 2, 0) / Math.max(1, games.length - 1)
      return [t, { perGame, variance, cost: games.reduce((a, g) => a + g[t].cost, 0) / n }]
    }),
  ) as ThemeStats
}

/** «faltan»: es tan poco frecuente que, con estas partidas, ni bajando a cero se notaría. */
export type ThemeVerdict = 'pocas' | 'faltan' | 'baja' | 'sube' | 'igual'
/** Partidas nuevas necesarias para comparar. */
export const MIN_NEW = 20

/**
 * Compara tus partidas nuevas con las de referencia. Son siete comparaciones a la vez, así que pide una diferencia que el azar
 * daría 1 vez de cada 100 (no de cada 20). La varianza sale de la referencia, que tiene más partidas.
 */
export function themeVerdict(ref: ThemeRef, refGames: number, now: ThemeRef, games: number): ThemeVerdict {
  if (games < MIN_NEW) return 'pocas'
  const margin = 2.58 * Math.sqrt(ref.variance * (1 / refGames + 1 / games))
  const d = now.perGame - ref.perGame
  if (d > margin) return 'sube'
  if (margin >= ref.perGame) return 'faltan'
  return d < -margin ? 'baja' : 'igual'
}

/** De la que más puntos cuesta por partida a la que menos. */
export const ranked = (s: ThemeStats): ThemeId[] => [...THEME_IDS].sort((a, b) => s[b].cost - s[a].cost)
