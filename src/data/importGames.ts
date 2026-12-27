import { fetchChesscomGames } from './chesscom'
import { db as defaultDb, type ChessBroDB } from './db'
import { saveImported } from './games'
import { fetchLichessGames, type ImportedGame } from './lichess'

export interface ImportUsers {
  lichess: string | null
  chesscom: string | null
}
export interface ImportResult {
  found: number
  fresh: number
  /** Qué falló, por sitio. */
  notes: string[]
}

function errText(e: unknown, site: string): string {
  return e instanceof Error && !['TypeError', 'TimeoutError', 'AbortError'].includes(e.name) ? e.message : `Sin conexión con ${site}. Probá más tarde.`
}

/** Trae las últimas partidas de cada sitio y guarda las nuevas. Si un sitio falla, el otro sigue. */
export async function importGames(users: ImportUsers, opts: { max?: number; signal?: AbortSignal; db?: ChessBroDB } = {}): Promise<ImportResult> {
  const { max = 20, signal, db = defaultDb } = opts
  const jobs: [string, string | null, (u: string) => Promise<ImportedGame[]>][] = [
    ['Lichess', users.lichess, (u) => fetchLichessGames(u, max, signal)],
    ['Chess.com', users.chesscom, (u) => fetchChesscomGames(u, max, signal)],
  ]
  const out: ImportResult = { found: 0, fresh: 0, notes: [] }
  for (const [site, user, fetcher] of jobs) {
    if (!user) continue
    try {
      const list = await fetcher(user)
      out.found += list.length
      out.fresh += await saveImported(list, Date.now(), db)
    } catch (e) {
      out.notes.push(`${site}: ${errText(e, site)}`)
    }
  }
  return out
}
