import { Chess } from 'chess.js'
import type { Challenge, ChoiceChallenge, TapChallenge } from '../engine/challenge'
import type { Exercise } from '../engine/lesson'
import { tapAnswer } from '../engine/structure'
import PUZZLES from './lessonPuzzles.json'
import { THEME_MORE } from './themeBlurbs'

/** Herramientas para escribir lecciones. */

/** Temas de los puzzles de lección que se explican con la clave de otro tema. */
const THEME_KEY: Record<string, string> = { mateIn3: 'mateLong', defensiveMoveEasy: 'defensiveMove', pawnEndgameB: 'pawnEndgame', rookEndgameB: 'rookEndgame', mateIn1P: 'mateIn1', hangingPieceP: 'hangingPiece', forkP: 'fork', pinP: 'pin', mateIn2P: 'mateIn2', quietMoveB: 'quietMove', openingTactic: 'opening', endgameTactic: 'endgame', defensiveMoveB: 'defensiveMove', oppositeBishops: 'endgame', rookSeventh: 'endgame' }

type RawPuzzle = { id: string; fen: string; line: string[]; rating: number }

/** Si el puzzle termina en mate con tu primera jugada, cualquier jugada que dé mate vale (no solo la del puzzle). */
function acceptFor(p: RawPuzzle): string[] {
  const first = p.line[0]!
  if (p.line.length !== 1) return [first]
  try {
    const c = new Chess(p.fen)
    const mates = c.moves({ verbose: true }).filter((m) => {
      const t = new Chess(p.fen)
      t.move(m)
      return t.isCheckmate()
    })
    const all = mates.map((m) => `${m.from}${m.to}${m.promotion ?? ''}`)
    return all.includes(first) ? [first, ...all.filter((u) => u !== first)] : [first]
  } catch {
    return [first]
  }
}

/**
 * Ejercicios a partir de puzzles de Lichess de un tema. `skip` salta los primeros (los que ya usa
 * otra lección del mismo tema), así dos lecciones no repiten un puzzle.
 */
export function lichess(theme: string, why: string, take = 4, skip = 0): Exercise[] {
  const more = THEME_MORE[THEME_KEY[theme] ?? theme]
  const list = ((PUZZLES as Record<string, RawPuzzle[]>)[theme] ?? []).slice(skip, skip + take)
  return list.map((p) => ({
    id: `li-${p.id}`,
    fen: p.fen,
    goal: { kind: 'win' as const },
    line: p.line,
    accept: acceptFor(p),
    why,
    ...(more ? { more } : {}),
    source: 'lichess' as const,
  }))
}

/** Ejercicio escrito a mano de finales (win/hold). La respuesta del rival es solo ilustrativa. */
export function pos(id: string, fen: string, goal: 'win' | 'hold', line: [string, string], accept: string[], why: string): Exercise {
  return { id, fen, goal: { kind: goal }, line, accept, why }
}

export function mate1(id: string, fen: string, line: string, accept: string[], why: string): Exercise {
  return { id, fen, goal: { kind: 'mate', in: 1 }, line: [line], accept, why }
}

/** Opción múltiple. `answer` es el índice (0-based) de la correcta; `fact` lo verifica un test contra `fen`. */
export function choice(question: string, options: string[], answer: number, why: string, fen?: string, fact?: ChoiceChallenge['fact']): Challenge {
  return { kind: 'choice', question, options, answer, why, ...(fen ? { fen } : {}), ...(fact ? { fact } : {}) }
}

/** FEN después de una serie de jugadas (SAN) desde la posición inicial. Lanza si alguna es ilegal. */
export function fenAfter(sans: readonly string[]): string {
  const c = new Chess()
  for (const san of sans) c.move(san)
  return c.fen()
}

/** Elegir una jugada; las opciones y la respuesta van en UCI. Un test las verifica con Stockfish. */
export function pick(prompt: string, fen: string, options: string[], answer: string, why: string): Challenge {
  return { kind: 'move', prompt, fen, options, answer, why }
}

/**
 * Tocar casillas. Con `answer` explícito, un test lo contrasta con la regla; sin él, se calcula
 * con la regla (útil cuando son muchas casillas, como las de una columna abierta).
 */
export function tap(
  prompt: string,
  fen: string,
  rule: TapChallenge['rule'],
  side: TapChallenge['side'],
  mode: TapChallenge['mode'],
  why: string,
  answer?: string[],
  orientation?: 'white' | 'black',
  /** Casilla de la pieza (regla 'moves'). */
  square?: string,
): TapChallenge {
  return {
    kind: 'tap',
    prompt,
    fen,
    rule,
    side,
    mode,
    answer: answer ?? tapAnswer(rule, fen, side, square),
    why,
    ...(orientation ? { orientation } : {}),
    ...(square ? { square } : {}),
  }
}
