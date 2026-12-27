import { hashString } from '../engine/daily'
import { sanLineToUci, START_FEN, validateFen } from '../engine/game'
import { openingFromEco, pgnMoves } from './chesscom'
import type { ImportedGame } from './lichess'

/** Partidas que se toman de un archivo, desde la más nueva: un historial entero no se llega a analizar en el teléfono. */
export const MAX_FROM_FILE = 100

type Tags = Record<string, string>

function tagsOf(pgn: string): Tags {
  const out: Tags = {}
  for (const m of pgn.matchAll(/^\[(\w+) "((?:[^"\\]|\\.)*)"\]/gm)) out[m[1]!] = m[2]!
  return out
}

/** Ritmo según el reloj, con los cortes de Lichess (duración estimada = base + 40 incrementos). */
export function speedOf(timeControl: string | undefined): string {
  if (!timeControl || timeControl === '?') return 'rapid'
  if (timeControl === '-' || timeControl.includes('/')) return 'correspondence'
  const [base = 0, inc = 0] = timeControl.split('+').map(Number)
  const est = base + 40 * inc
  return est < 180 ? 'bullet' : est < 480 ? 'blitz' : est < 1500 ? 'rapid' : 'classical'
}

function dateOf(t: Tags): number {
  const day = (t.UTCDate ?? t.Date ?? '').replaceAll('.', '-')
  const ms = Date.parse(`${day}T${t.UTCTime ?? '12:00:00'}Z`)
  return Number.isNaN(ms) ? 0 : ms
}

/** El mismo id que usa la importación por usuario, para no duplicar partidas. */
function idOf(t: Tags, pgn: string): { id: string; source?: ImportedGame['source'] } {
  const links = `${t.Site ?? ''} ${t.Link ?? ''}`
  const li = /lichess\.org\/(\w{8})/.exec(links)
  if (li) return { id: li[1]!, source: 'lichess' }
  const cc = /chess\.com\/\S*?(\d{5,})/.exec(links)
  if (cc) return { id: `cc-${cc[1]}`, source: 'chesscom' }
  return { id: `pgn-${dateOf(t)}-${hashString(pgn).toString(36)}`, source: 'pgn' }
}

function toGame(pgn: string, t: Tags, names: ReadonlySet<string>): ImportedGame | null {
  const white = t.White ?? '?'
  const black = t.Black ?? '?'
  const me = names.has(white.toLowerCase()) ? 'w' : names.has(black.toLowerCase()) ? 'b' : null
  if (!me) return null
  const startFen = t.FEN && validateFen(t.FEN) === null ? t.FEN : START_FEN
  const sans = pgnMoves(pgn)
  const moves = sans.length < 4 ? null : sanLineToUci(startFen, sans)
  if (!moves) return null
  const decisive = t.Result !== '1/2-1/2'
  const elo = (v: string | undefined) => (v && /^\d+$/.test(v) ? Number(v) : null)
  return {
    ...idOf(t, pgn),
    createdAt: dateOf(t),
    speed: speedOf(t.TimeControl),
    rated: /\brated\b/i.test(t.Event ?? ''),
    status: /time/i.test(t.Termination ?? '') ? 'outoftime' : sans.at(-1)!.endsWith('#') ? 'mate' : decisive ? 'resign' : 'draw',
    white: { name: white, rating: elo(t.WhiteElo) },
    black: { name: black, rating: elo(t.BlackElo) },
    winner: t.Result === '1-0' ? 'white' : t.Result === '0-1' ? 'black' : null,
    me,
    startFen,
    moves,
    opening: openingFromEco(t.ECOUrl) ?? (t.Opening && t.Opening !== '?' ? t.Opening : null),
  }
}

export interface PgnImport {
  games: ImportedGame[]
  /** Partidas tuyas que sirven en el archivo (sin bullet, variantes ni sin terminar), aunque no se tomen todas. */
  usable: number
  /** Partidas del archivo. */
  total: number
}

/** Lee un archivo PGN (Lichess, Chess.com u otro) y arma las partidas más nuevas del usuario. */
export function parsePgnFile(text: string, usernames: readonly (string | null)[], max = MAX_FROM_FILE): PgnImport {
  const all = text
    .replace(/^\uFEFF/, '')
    .replaceAll('\r\n', '\n')
    .split(/\n(?=\[Event )/)
    .filter((p) => p.trim().startsWith('['))
    .map((pgn) => ({ pgn: pgn.trim(), t: tagsOf(pgn) }))
  const names = new Set(usernames.filter((u): u is string => !!u).map((u) => u.toLowerCase()))
  const mine = all
    .filter(({ t }) => names.has((t.White ?? '').toLowerCase()) || names.has((t.Black ?? '').toLowerCase()))
    .filter(({ t }) => ['1-0', '0-1', '1/2-1/2'].includes(t.Result ?? '') && /^(standard|from position|chess|)$/i.test(t.Variant ?? '') && speedOf(t.TimeControl) !== 'bullet')
    .sort((a, b) => dateOf(b.t) - dateOf(a.t))
  const games: ImportedGame[] = []
  for (const { pgn, t } of mine) {
    if (games.length >= max) break
    const g = toGame(pgn, t, names)
    if (g) games.push(g)
  }
  return { games, usable: mine.length, total: all.length }
}
