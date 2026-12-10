import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { ChessBroDB, type GameRecord } from '../db'
import { gameMission, gameMissionId, getGameMission, listGameMissions, parseGameMissionId } from '../gameMissions'
import type { MoveError, PositionEval } from '../../engine/analysis'
import { judgeMission } from '../../engine/missions'

let db: ChessBroDB
beforeEach(() => {
  db = new ChessBroDB(`gm-${Math.random()}`)
})

const FEN = '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1'
const error = (ply: number, kind: MoveError['kind'], winLoss: number): MoveError => ({
  ply, san: 'h3', bestUci: 'd1d8', bestSan: 'Rd8#', severity: 'blunder', kind, winLoss, fenBefore: FEN, prevUci: null, fenBeforePrev: null,
})
const evalAt: PositionEval = { score: { mate: 1 }, best: 'd1d8', pv: ['d1d8'] }

function game(id: string, createdAt: number, errors: MoveError[]): GameRecord {
  const evals: PositionEval[] = Array.from({ length: 40 }, () => evalAt)
  return {
    id, createdAt, speed: 'rapid', rated: true, status: 'resign', white: { name: 'yo', rating: 600 }, black: { name: 'Rival', rating: 650 },
    winner: null, me: 'w', startFen: FEN, moves: [], opening: null, importedAt: createdAt,
    analysis: { depth: 12, evals, summary: { errors, avgWinLoss: 10, accuracy: 70, counts: { inaccuracy: 0, mistake: 0, blunder: errors.length } }, analyzedAt: createdAt },
  }
}

describe('misiones de tus partidas', () => {
  it('ids: se arman y se leen de vuelta (también con ":" dentro del id de la partida)', () => {
    expect(parseGameMissionId(gameMissionId('abc', 12))).toEqual({ gameId: 'abc', ply: 12 })
    expect(parseGameMissionId(gameMissionId('app:1', 3))).toEqual({ gameId: 'app:1', ply: 3 })
    expect(parseGameMissionId('escalera')).toBeNull()
  })

  it('arma la misión de un mate perdido, con la jugada que hiciste en el texto, y se cumple con la jugada del motor', () => {
    const g = game('g1', 1000, [error(10, 'missedMate', 50)])
    const m = gameMission(g, 10)!
    expect(m.group).toBe('partidas')
    expect(m.intro).toContain('Contra Rival')
    expect(m.intro).toContain('jugaste h3')
    expect(m.goal).toContain('3')
    expect(judgeMission(m, ['d1d8']).status).toBe('won')
    expect(gameMission(g, 11)).toBeNull() // no hay error en esa jugada
  })

  it('lista las más recientes, máximo 2 por partida y con los errores más graves primero; las de otro tipo no cuentan', async () => {
    await db.games.bulkPut([
      game('viejo', 1000, [error(2, 'missedMate', 30)]),
      game('nuevo', 2000, [error(4, 'missedMate', 20), error(6, 'missedMate', 60), error(8, 'missedMate', 40), error(9, 'positional', 90)]),
    ])
    const list = await listGameMissions(db)
    expect(list.map((m) => m.id)).toEqual(['g:nuevo:6', 'g:nuevo:8', 'g:viejo:2'])
  })

  it('recupera una misión por id y devuelve null si la partida no existe', async () => {
    await db.games.put(game('g1', 1000, [error(10, 'missedMate', 50)]))
    expect((await getGameMission('g:g1:10', db))?.id).toBe('g:g1:10')
    expect(await getGameMission('g:nada:10', db)).toBeNull()
    expect(await getGameMission('escalera', db)).toBeNull()
  })
})
