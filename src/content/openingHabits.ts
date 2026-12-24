import { Chess } from 'chess.js'
import type { Color } from '../engine/game'

/**
 * Taller de aperturas (H62, H63): las posiciones donde más se repite el mismo error en las partidas reales de Facu
 * (4595 blitz y rápidas de Chess.com y Lichess, mayo de 2025 a diciembre de 2026; primeras 10 jugadas con Stockfish).
 * `times`/`of`: veces que jugó una de `usual` sobre veces que tuvo la posición. Un test verifica con Stockfish que la
 * respuesta y las alternativas son buenas y que lo habitual es peor, y con chess.js lo que afirma cada texto.
 */
export type HabitGroup = 'gratis' | 'dama' | 'centro' | 'aire' | 'golpe'

export interface Habit {
  id: string
  group: HabitGroup
  title: string
  /** Jugadas hasta la posición (SAN inglés). */
  moves: string[]
  answer: string
  /** Otras jugadas buenas. */
  alt: string[]
  /** Lo que venía jugando. */
  usual: string[]
  times: number
  of: number
  /** Evaluación de la posición (cp, desde quien mueve), para que el motor pueda aceptar otras jugadas. */
  bestCp: number
  why: string
  to: string
  toLabel: string
}

export const HABIT_GROUPS: { id: HabitGroup; title: string; text: string }[] = [
  { id: 'gratis', title: 'Hay un peón gratis', text: 'El rival dejó algo sin defensa y no lo cobraste.' },
  { id: 'dama', title: 'La dama blanca en d4', text: 'Cómo responder con negras sin debilitarte.' },
  { id: 'centro', title: 'La respuesta en el centro', text: 'Alekhine, Escandinava y Pirc: la segunda y tercera jugada.' },
  { id: 'aire', title: 'Piezas en el aire', text: 'Una pieza tuya queda atacada y sin defensa.' },
  { id: 'golpe', title: 'Golpes tempranos', text: 'Sacrificios en f7 y damas que salen antes de tiempo.' },
]

export const HABIT_STATS: string[] = [
  'Las posiciones de «Lo que más se repite» salen de 4595 partidas blitz y rápidas de Chess.com y Lichess (mayo de 2025 a diciembre de 2026), con las primeras 10 jugadas revisadas por Stockfish.',
  'Mejoraste: hasta abril de 2026 había un error grave en las primeras 10 jugadas en 43 de cada 100 partidas; desde agosto, en 32 de cada 100.',
  'Se nota en el resultado: sin errores graves al empezar sacaste el 56 % de los puntos; con alguno, el 42 %.',
  'La apertura no es todo: en 600 partidas revisadas enteras, 6 de cada 10 errores graves llegaron entre las jugadas 11 y 30.',
  'De 425 partidas en las que llegaste a +3 o más, perdiste 138. Lo que más las dio vuelta fue una pieza colgada.',
]

export const HABITS: Habit[] = [
  {
    id: 'e5-ac5',
    group: 'gratis',
    title: 'El alfil negro salió a c5',
    moves: ['e4', 'e5', 'Nf3', 'Bc5'],
    answer: 'Nxe5',
    alt: [],
    usual: ['Nc3', 'Bc4'],
    times: 32,
    of: 44,
    bestCp: 152,
    why: 'El alfil en c5 no cuida el peón de e5, y ningún otro lo defiende: tu caballo de f3 lo captura gratis. Cuando el rival no contesta a un ataque, primero fijate si podés cobrar. Desarrollar puede esperar una jugada.',
    to: '/lecciones/practica-colgadas',
    toLabel: 'Practicar piezas colgadas',
  },
  {
    id: 'e5-petroff',
    group: 'gratis',
    title: 'Otro alfil en c5',
    moves: ['e4', 'e5', 'Nf3', 'Nf6', 'Nc3', 'Bc5'],
    answer: 'Nxe5',
    alt: [],
    usual: ['h3', 'Bc4'],
    times: 5,
    of: 8,
    bestCp: 127,
    why: 'Las negras sacaron el alfil a c5 y se olvidaron de e5. Tu caballo de f3 ya lo ataca y nadie lo cuida. Después de cada jugada rival, mirá si algo quedó sin defensa: acá es un peón del centro.',
    to: '/aperturas/petroff',
    toLabel: 'Ver la Defensa Petroff',
  },
  {
    id: 'e5-italiana-ac5',
    group: 'gratis',
    title: 'Alfiles en c4 y c5',
    moves: ['e4', 'e5', 'Nf3', 'Bc5', 'Bc4', 'Nf6'],
    answer: 'Nxe5',
    alt: [],
    usual: ['Ng5', 'd3', 'h3', 'Nc3'],
    times: 13,
    of: 22,
    bestCp: 174,
    why: 'Las negras desarrollan, pero e5 sigue sin defensa: tu caballo de f3 captura el peón y además se suma al alfil contra f7. Con ♘g5 también atacás f7, pero las negras enrocan y la torre y el rey lo cuidan. Y el peón de e5 sigue ahí.',
    to: '/lecciones/practica-colgadas',
    toLabel: 'Practicar piezas colgadas',
  },
  {
    id: 'e5-c6',
    group: 'gratis',
    title: 'Las negras jugaron 2…c6',
    moves: ['e4', 'e5', 'Nf3', 'c6'],
    answer: 'Nxe5',
    alt: ['d4'],
    usual: ['Bc4', 'Nc3'],
    times: 7,
    of: 10,
    bestCp: 116,
    why: 'El peón en c6 no cuida e5 y además le ocupa la casilla al caballo de b8, que es quien suele defenderlo. Capturalo con el caballo. Si sacás el alfil a c4, las negras avanzan d5 y lo atacan.',
    to: '/lecciones/practica-colgadas',
    toLabel: 'Practicar piezas colgadas',
  },
  {
    id: 'e4-alfil',
    group: 'gratis',
    title: 'Las blancas atacan e5',
    moves: ['e4', 'e5', 'Bc4', 'Nf6', 'Nf3'],
    answer: 'Nxe4',
    alt: ['d5'],
    usual: ['h6', 'Bc5', 'c6'],
    times: 15,
    of: 41,
    bestCp: 35,
    why: 'Las blancas atacan tu peón de e5, pero dejaron el suyo de e4 sin defensa y tu caballo de f6 lo puede capturar. Si jugás h6, c6 o ♝c5, tu peón de e5 sigue sin nadie que lo cuide y lo perdés.',
    to: '/aperturas/alfil',
    toLabel: 'Ver la Apertura del Alfil',
  },
  {
    id: 'dama-d4',
    group: 'dama',
    title: 'La dama en d4, desde la Escocesa',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'd4', 'exd4', 'Nxd4', 'Nxd4', 'Qxd4'],
    answer: 'Qf6',
    alt: ['c6', 'd6'],
    usual: ['c5', 'Nf6'],
    times: 47,
    of: 49,
    bestCp: -63,
    why: 'Con ♛f6 ofrecés cambiar damas y la blanca deja de mandar en el centro. Echarla con c5 parece natural, pero después ningún peón tuyo puede cuidar d5. Y con ♞f6 las blancas avanzan e5 y tu caballo tiene que volver a moverse.',
    to: '/aperturas/escocesa',
    toLabel: 'Ver la Escocesa',
  },
  {
    id: 'dama-d4-caballos',
    group: 'dama',
    title: 'La dama en d4 con caballos afuera',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Nc3', 'Nf6', 'd4', 'exd4', 'Nxd4', 'Nxd4', 'Qxd4'],
    answer: 'd6',
    alt: [],
    usual: ['c5', 'b6'],
    times: 18,
    of: 25,
    bestCp: -111,
    why: 'La amenaza es e5, que ataca tu caballo de f6. El peón en d6 cuida esa casilla y además abre paso al alfil de c8. Con b6 el avance e5 llega igual, y con c5 dejás d5 sin ningún peón que la cuide.',
    to: '/aperturas/cuatro-caballos',
    toLabel: 'Ver Cuatro Caballos',
  },
  {
    id: 'dama-d4-italiana',
    group: 'dama',
    title: 'La misma dama, desde la Italiana',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'h6', 'Nc3', 'Nf6', 'd4', 'exd4', 'Nxd4', 'Nxd4', 'Qxd4'],
    answer: 'd6',
    alt: [],
    usual: ['b6', 'c5'],
    times: 8,
    of: 8,
    bestCp: -131,
    why: 'Es la misma idea que en Cuatro Caballos: cuidar e5 con el peón de d6 antes de que las blancas avancen. Con b6 llega e5 y ataca tu caballo de f6. Primero frená la amenaza y después sacá las piezas.',
    to: '/aperturas/italiana',
    toLabel: 'Ver la Italiana',
  },
  {
    id: 'alekhine',
    group: 'centro',
    title: 'Contra 1…♞f6',
    moves: ['e4', 'Nf6'],
    answer: 'e5',
    alt: ['Nc3'],
    usual: ['Nf3'],
    times: 14,
    of: 41,
    bestCp: 61,
    why: 'El caballo negro ataca tu peón de e4. Con e5 lo atacás vos a él y tiene que irse, mientras ganás espacio. Si jugás ♘f3, nadie cuida e4 y lo perdés.',
    to: '/aperturas/alekhine',
    toLabel: 'Ver la Defensa Alekhine',
  },
  {
    id: 'escandinava',
    group: 'centro',
    title: 'Contra 1…d5',
    moves: ['e4', 'd5'],
    answer: 'exd5',
    alt: [],
    usual: ['Nf3', 'Nc3', 'f3'],
    times: 78,
    of: 350,
    bestCp: 64,
    why: 'Capturar en d5 es lo más simple: si la dama recaptura, la atacás con ♘c3 y ganás un tiempo. Con ♘f3 el peón negro captura en e4 y ataca tu caballo. Con ♘c3 avanza a d4 y también lo ataca.',
    to: '/aperturas/escandinava',
    toLabel: 'Ver la Escandinava',
  },
  {
    id: 'pirc',
    group: 'centro',
    title: 'Contra la Pirc',
    moves: ['e4', 'd6', 'Nf3', 'Nf6'],
    answer: 'Nc3',
    alt: ['d3'],
    usual: ['Bc4'],
    times: 10,
    of: 36,
    bestCp: 46,
    why: 'El caballo de f6 ataca tu peón de e4 y nadie lo defiende. Con ♘c3 lo cuidás y desarrollás a la vez. Si sacás el alfil a c4, el caballo negro se lleva el peón.',
    to: '/aperturas/pirc-moderna',
    toLabel: 'Ver Pirc y Moderna',
  },
  {
    id: 'cg5-dama',
    group: 'aire',
    title: 'La Italiana, cuarta jugada',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'],
    answer: 'c3',
    alt: ['d3', 'Nc3', 'O-O', 'h3'],
    usual: ['Ng5'],
    times: 13,
    of: 82,
    bestCp: 22,
    why: 'Con ♘g5 querés atacar f7, pero la dama negra de d8 captura el caballo y nadie lo recaptura. Esa idea solo se puede pensar cuando un caballo negro en f6 le tapa la diagonal a la dama. Acá alcanza con c3, d3, ♘c3 o enrocar.',
    to: '/aperturas/italiana',
    toLabel: 'Ver la Italiana',
  },
  {
    id: 'escandinava-caballo',
    group: 'aire',
    title: 'Te atacan el caballo de f3',
    moves: ['e4', 'd5', 'Nf3', 'dxe4'],
    answer: 'Ng5',
    alt: ['Ne5'],
    usual: ['Nd4', 'Nh4'],
    times: 13,
    of: 41,
    bestCp: -94,
    why: 'En g5 el caballo está a salvo y ataca el peón de e4. En d4 lo captura la dama de d8, y en h4 las negras avanzan g5 y no tiene escape. Antes de mover una pieza atacada, mirá quién ve la casilla de llegada.',
    to: '/aperturas/escandinava',
    toLabel: 'Ver la Escandinava',
  },
  {
    id: 'philidor-ae6',
    group: 'aire',
    title: 'Tu alfil de c4 está atacado',
    moves: ['e4', 'e5', 'Nf3', 'd6', 'Bc4', 'Be6'],
    answer: 'Bxe6',
    alt: [],
    usual: ['Nc3'],
    times: 3,
    of: 18,
    bestCp: 112,
    why: 'El alfil negro de e6 ataca al tuyo de c4, que no tiene defensa. Cambiándolo, las negras recapturan con el peón de f7 y su rey queda más débil. Si seguís desarrollando con ♘c3, perdés el alfil.',
    to: '/aperturas/philidor',
    toLabel: 'Ver la Philidor',
  },
  {
    id: 'ruy-cd4',
    group: 'aire',
    title: 'Te atacan el alfil de b5',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'Nd4'],
    answer: 'Nxd4',
    alt: ['Be2', 'Bc4', 'Ba4'],
    usual: ['Nxe5'],
    times: 2,
    of: 6,
    bestCp: 64,
    why: 'El caballo de d4 ataca tu alfil de b5, que no tiene defensa. Lo más simple es capturar ese caballo. Si te tentás con el peón de e5, las negras se llevan el alfil: valía tres peones y ganaste uno.',
    to: '/aperturas/ruy',
    toLabel: 'Ver la Ruy López',
  },
  {
    id: 'caballo-d5-directo',
    group: 'aire',
    title: 'El peón ataca tu caballo de c6',
    moves: ['e4', 'e5', 'd4', 'Nc6', 'd5'],
    answer: 'Nce7',
    alt: ['Nb8'],
    usual: ['Nd4'],
    times: 5,
    of: 5,
    bestCp: -62,
    why: 'En d4 el caballo parece activo, pero queda encerrado: las blancas lo atacan con c3 y no tiene ninguna casilla segura. Volvé a e7: desde ahí puede salir por g6. Antes de avanzar una pieza, fijate si tiene cómo volver.',
    to: '/lecciones/practica-colgadas',
    toLabel: 'Practicar piezas colgadas',
  },
  {
    id: 'caballo-d5-escocesa',
    group: 'aire',
    title: 'Otra vez el peón contra tu caballo',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'd4', 'd6', 'd5'],
    answer: 'Nce7',
    alt: ['Nb8'],
    usual: ['Nd4'],
    times: 4,
    of: 4,
    bestCp: -85,
    why: 'Con ♞d4 las blancas cambian caballos: recapturás con el peón de e5 y la dama de d1 se lleva ese peón, que nadie defiende. Con ♞ce7 perdés un poco de tiempo, pero no perdés nada.',
    to: '/aperturas/escocesa',
    toLabel: 'Ver la Escocesa',
  },
  {
    id: 'dos-caballos-negras',
    group: 'golpe',
    title: 'Defenderse de ♘g5',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5', 'd5', 'exd5'],
    answer: 'Na5',
    alt: ['b5', 'Nd4'],
    usual: ['Nxd5'],
    times: 28,
    of: 28,
    bestCp: 0,
    why: 'El salto a a5 ataca el alfil de c4 y te saca de problemas. Recapturar en d5 parece lógico, pero deja que las blancas sacrifiquen en f7: tu rey tiene que capturar y después ♕f3 da jaque y ataca tu caballo de d5.',
    to: '/aperturas/italiana',
    toLabel: 'Ver la Italiana',
  },
  {
    id: 'dos-caballos-blancas',
    group: 'golpe',
    title: 'Las negras recapturaron en d5',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5', 'd5', 'exd5', 'Nxd5'],
    answer: 'Nxf7',
    alt: ['d4'],
    usual: ['d3', 'Qf3'],
    times: 26,
    of: 33,
    bestCp: 102,
    why: 'Capturás en f7 y el rey tiene que recapturar para no perder material. Después ♕f3 da jaque y ataca por segunda vez el caballo de d5. Si jugás ♕f3 antes, la dama negra captura tu caballo de g5; con d3 perdés el momento.',
    to: '/aperturas/italiana',
    toLabel: 'Ver la Italiana',
  },
  {
    id: 'alfil-dama-b3',
    group: 'golpe',
    title: 'La dama blanca salió temprano',
    moves: ['e4', 'e5', 'Bc4', 'Nf6', 'Qf3', 'Nc6', 'Qb3'],
    answer: 'Nd4',
    alt: [],
    usual: ['Qe7'],
    times: 2,
    of: 3,
    bestCp: 473,
    why: 'El caballo en d4 ataca la dama de b3. Las blancas pueden dar jaque en f7, pero no es mate: el rey va a e7 y la dama sigue atacada. Cuando el rival saca la dama temprano, buscá atacarla desarrollando.',
    to: '/aperturas/alfil',
    toLabel: 'Ver la Apertura del Alfil',
  },
  {
    id: 'b6-alfil-e4',
    group: 'golpe',
    title: 'El alfil negro capturó en e4',
    moves: ['e4', 'b6', 'Nf3', 'Bb7', 'Bc4', 'Bxe4'],
    answer: 'Bxf7+',
    alt: [],
    usual: ['d3'],
    times: 4,
    of: 4,
    bestCp: 102,
    why: 'Perdiste el peón de e4, pero hay un golpe: capturás en f7 con jaque y, si el rey recaptura, ♘g5 da otro jaque y ataca el alfil de e4. Recuperás la pieza y el rey negro ya no puede enrocar. Con d3 el alfil se va y te quedás con un peón menos.',
    to: '/lecciones/practica-horquilla',
    toLabel: 'Practicar horquillas',
  },
]

export interface HabitPuzzle {
  fen: string
  color: Color
  uci: string
  san: string
  alt: string[]
  prev: { from: string; to: string } | null
}

const uciOf = (m: { from: string; to: string; promotion?: string }) => `${m.from}${m.to}${m.promotion ?? ''}`

/** Posición lista para el tablero, con las respuestas en UCI. */
export function toHabitPuzzle(h: Habit): HabitPuzzle {
  const c = new Chess()
  let prev: HabitPuzzle['prev'] = null
  for (const s of h.moves) {
    const m = c.move(s)
    prev = { from: m.from, to: m.to }
  }
  const fen = c.fen()
  const m = new Chess(fen).move(h.answer)
  return { fen, color: c.turn(), uci: uciOf(m), san: m.san, alt: h.alt.map((a) => uciOf(new Chess(fen).move(a))), prev }
}
