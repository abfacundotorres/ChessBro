import { afterEach, describe, expect, it, vi } from 'vitest'
import { openingFromEco } from '../chesscom'
import { fetchLichessGames } from '../lichess'
import { parsePgnFile, speedOf } from '../pgn'

const li = (id: string, day: string, extra = '', moves = '1. e4 e5 2. Nf3 { [%clk 0:02:59] } Nc6 3. Bc4 (3. Bb5 a6) 1-0') =>
  `[Event "rated blitz game"]\n[Site "https://lichess.org/${id}"]\n[White "Yo"]\n[Black "Otro"]\n[Result "1-0"]\n[UTCDate "${day}"]\n[UTCTime "10:00:00"]\n[WhiteElo "1200"]\n[BlackElo "?"]\n[Variant "Standard"]\n[TimeControl "180+0"]\n[Termination "Time forfeit"]\n${extra}\n${moves}\n`

describe('partidas desde un archivo PGN', () => {
  it('arma la partida con el mismo id que la descarga', () => {
    const { games, usable, total } = parsePgnFile(li('abcd1234', '2026.12.20'), ['yo', null])
    expect({ usable, total }).toEqual({ usable: 1, total: 1 })
    expect(games[0]).toMatchObject({ id: 'abcd1234', source: 'lichess', createdAt: Date.UTC(2026, 11, 20, 10), speed: 'blitz', rated: true, status: 'outoftime', winner: 'white', me: 'w', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4'], black: { name: 'Otro', rating: null } })
  })
  it('reconoce Chess.com y las partidas con negras', () => {
    const pgn = '[Event "Live Chess"]\r\n[Site "Chess.com"]\r\n[White "Otro"]\r\n[Black "Yo"]\r\n[Result "1/2-1/2"]\r\n[UTCDate "2026.12.01"]\r\n[UTCTime "10:00:00"]\r\n[TimeControl "600"]\r\n[Link "https://www.chess.com/game/live/184727190848"]\r\n\r\n1. d4 d5 2. c4 e6 1/2-1/2\r\n'
    expect(parsePgnFile(pgn, ['YO']).games[0]).toMatchObject({ id: 'cc-184727190848', source: 'chesscom', me: 'b', winner: null, status: 'draw', speed: 'rapid' })
  })
  it('deja afuera lo que no sirve y toma las más nuevas', () => {
    const file = [li('aaaaaaaa', '2026.12.01'), li('bbbbbbbb', '2026.12.03'), li('cccccccc', '2026.12.02'), li('dddddddd', '2026.12.04').replace('"Yo"', '"Nadie"'), li('eeeeeeee', '2026.12.05').replace('180+0', '60+0'), li('ffffffff', '2026.12.06').replace('Standard', 'Atomic'), li('gggggggg', '2026.12.07').replace('[Result "1-0"]', '[Result "*"]')].join('\n\n')
    const r = parsePgnFile(file, ['yo'], 2)
    expect(r.games.map((g) => g.id)).toEqual(['bbbbbbbb', 'cccccccc'])
    expect(r).toMatchObject({ usable: 3, total: 7 })
    expect(parsePgnFile('hola', ['yo'])).toEqual({ games: [], usable: 0, total: 0 })
    expect(parsePgnFile(li('hhhhhhhh', '2026.12.01', '', '1. e4 e4 2. d4 d5 1-0'), ['yo']).games).toEqual([])
  })
  it('ritmos', () => {
    expect(['60+0', '120+1', '180+0', '300+3', '600', '1800+20', '1/86400', '-', undefined].map(speedOf)).toEqual(['bullet', 'bullet', 'blitz', 'blitz', 'rapid', 'classical', 'correspondence', 'correspondence', 'rapid'])
  })
})

it('el nombre de la apertura no arrastra jugadas', () => {
  expect(openingFromEco('https://www.chess.com/openings/Old-Benoni-Defense-Benoni-Indian-Defense...4.e4-d6')).toBe('Old Benoni Defense Benoni Indian Defense')
})

describe('404 de Lichess', () => {
  afterEach(() => vi.unstubAllGlobals())
  it('distingue usuario inexistente de descarga bloqueada', async () => {
    let exists = true
    vi.stubGlobal('fetch', (url: string) => Promise.resolve(new Response('{}', { status: url.includes('/api/user/') && exists ? 200 : 404 })))
    await expect(fetchLichessGames('yo')).rejects.toThrow(/existe, pero Lichess no deja/)
    exists = false
    await expect(fetchLichessGames('yo')).rejects.toThrow(/No encontré ese usuario/)
  })
})
