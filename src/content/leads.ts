import { Chess } from 'chess.js'
import type { Color } from '../engine/game'

/**
 * Cerrar partidas ganadas (H64): posiciones reales de Facu en las que iba ganando y la jugada que soltó la ventaja.
 * Salen de 600 partidas completas (300 de Chess.com y 300 de Lichess) revisadas con Stockfish. Un test comprueba con
 * Stockfish que la respuesta mantiene la ventaja y que lo jugado la pierde, y con chess.js lo que afirma cada texto.
 */
export type LeadGroup = 'mate' | 'captura' | 'atacada' | 'cierre'

export interface LeadPosition {
  id: string
  group: LeadGroup
  title: string
  fen: string
  /** Jugada previa del rival (UCI). */
  prev: string
  answer: string
  /** Otras jugadas buenas. */
  alt: string[]
  /** Lo que se jugó en la partida. */
  played: string
  /** Cómo se castiga lo jugado (SAN, desde la respuesta del rival). Vacío si termina ahí (ahogado). */
  refute: string[]
  /** Evaluación (cp, desde quien mueve). */
  bestCp: number
  why: string
}

/** Las cuatro preguntas: cada grupo practica una. */
export const LEAD_GROUPS: { id: LeadGroup; title: string; text: string }[] = [
  { id: 'mate', title: '¿Me amenaza mate?', text: 'Había una amenaza de mate y jugaste otra cosa.' },
  { id: 'captura', title: '¿Quién defiende lo que capturo?', text: 'La captura tentadora costaba una pieza grande.' },
  { id: 'atacada', title: '¿Qué pieza mía está atacada?', text: 'Una pieza quedó en el aire o fue a una casilla controlada.' },
  { id: 'cierre', title: '¿Cómo lo termino sin riesgos?', text: 'Ahogados, jaques sin fin, peones por coronar y cambios.' },
]

export const LEAD_STATS: string[] = [
  'En 600 partidas tuyas revisadas enteras, en 425 tuviste una ventaja de 3 puntos o más según el motor. Perdiste 138 de esas.',
  'Esos 3 puntos no siempre son material: a veces era una táctica que todavía no habías visto. En 74 de las 179 jugadas que más claro soltaron la ventaja ya tenías 2 puntos de material o más.',
  'Lo que más veces dio vuelta la partida fue una pieza colgada.',
  'No es el reloj: en Lichess ganaste 216 partidas por tiempo y perdiste 64. Podés gastar unos segundos en las cuatro preguntas.',
]

export const LEADS: LeadPosition[] = [
  {
    id: 'mate-g7-f6',
    group: 'mate',
    title: 'Un caballo sobre la mesa',
    fen: 'r5k1/pp5p/3p1PnQ/qp6/3P1n1B/5P2/P1bNr2P/R4K1R b - - 1 25',
    prev: 'e1f1',
    answer: 'Qc7',
    alt: ['Re7'],
    played: 'Qxd2',
    refute: ['Qg7#'],
    bestCp: 586,
    why: 'La dama blanca de h6 amenaza mate en g7, apoyada por su peón de f6. ♛c7 cuida esa casilla. Capturar en d2 gana un caballo, pero no frena el mate: cuando vas ganando, la amenaza del rival va primero.',
  },
  {
    id: 'mate-g7-columna',
    group: 'mate',
    title: 'Dama y torre contra tu enroque',
    fen: '4rr1k/p1p2pp1/1p2b2p/2qpQ3/8/3B2R1/PPP3PP/R6K b - - 9 20',
    prev: 'h5e5',
    answer: 'f6',
    alt: ['Bg4'],
    played: 'f5',
    refute: ['Qxg7#'],
    bestCp: 389,
    why: 'La dama de e5 y la torre de g3 apuntan juntas a g7. Con f6 tapás la diagonal de la dama y además la atacás. Con f5 la diagonal sigue abierta y te dan mate.',
  },
  {
    id: 'mate-g2-diagonal',
    group: 'mate',
    title: 'La diagonal del alfil de b7',
    fen: '5rk1/pb3pp1/6qp/2n5/1N1p4/1P1P4/2PQ1PPP/4RRK1 w - - 3 27',
    prev: 'a6b7',
    answer: 'f3',
    alt: ['f4'],
    played: 'c3',
    refute: ['Qxg2#'],
    bestCp: 365,
    why: 'La dama de g6 ataca g2 y el alfil de b7 la apoya desde lejos. Con f3 cerrás la diagonal del alfil. Con c3 atacás el peón de d4, pero el mate llega antes.',
  },
  {
    id: 'mate-g2-bateria',
    group: 'mate',
    title: 'Dama y alfil en la misma diagonal',
    fen: '3r3k/pb1n2pp/2q1B3/1p2P3/1b1P4/8/P2B2PP/R2Q1RK1 w - - 2 23',
    prev: 'c7c6',
    answer: 'Bh3',
    alt: ['d5'],
    played: 'Bxd7',
    refute: ['Qxg2#'],
    bestCp: 536,
    why: 'La dama de c6 y el alfil de b7 apuntan a g2, y la dama también ataca tu alfil de e6. ♗h3 resuelve las dos cosas: lo salva y cuida g2. Capturar en d7 gana un caballo y pierde la partida.',
  },
  {
    id: 'mate-h2',
    group: 'mate',
    title: 'La columna h abierta',
    fen: 'r3kb1r/pp3p2/3q4/3p1bB1/1P4p1/2NP1N2/1P2BPP1/R2Q1RK1 w kq - 0 16',
    prev: 'h5g4',
    answer: 'Nh4',
    alt: ['Re1', 'g3'],
    played: 'Nh2',
    refute: ['Qxh2#'],
    bestCp: 604,
    why: 'El peón de g4 ataca tu caballo, pero lo grave es otra cosa: la dama de d6 y la torre de h8 apuntan a h2. En h4 el caballo tapa la columna de la torre. En h2 lo captura la dama con mate.',
  },
  {
    id: 'mate-fila',
    group: 'mate',
    title: 'Tu rey en la esquina',
    fen: '6r1/ppp3r1/5R2/3PP3/PP1k4/8/2B1R2P/7K w - - 1 39',
    prev: 'h8g8',
    answer: 'Rf1',
    alt: ['Rf4+', 'Re1'],
    played: 'e6',
    refute: ['Rg1#'],
    bestCp: 638,
    why: 'Las dos torres negras dominan la columna g y tu rey de h1 no tiene salida. ♖f1 cuida g1, que es donde entra el mate. El avance del peón puede esperar una jugada.',
  },
  {
    id: 'captura-f7',
    group: 'captura',
    title: 'Un sacrificio que no hace falta',
    fen: '3r4/Q4pkp/6p1/5r1n/1PB1p3/2P4P/P4PP1/4R1K1 w - - 3 25',
    prev: 'f6h5',
    answer: 'Rxe4',
    alt: ['a4', 'Bb3'],
    played: 'Qxf7+',
    refute: ['Rxf7'],
    bestCp: 770,
    why: 'La torre de f5 defiende f7: después de ♜xf7, ♗xf7 y ♚xf7 entregaste dama y alfil por una torre y un peón. En cambio, el peón de e4 no lo defiende nadie. Con ventaja, elegí la captura simple.',
  },
  {
    id: 'captura-d5',
    group: 'captura',
    title: 'Un peón defendido',
    fen: '8/pb4k1/5bpp/2pp1p2/P7/1P4NP/2PQ1PP1/6K1 w - - 0 24',
    prev: 'b6c5',
    answer: 'Qf4',
    alt: ['Qa5', 'h4'],
    played: 'Qxd5',
    refute: ['Bxd5'],
    bestCp: 810,
    why: 'El alfil de b7 defiende el peón de d5, así que capturarlo cuesta la dama. ♕f4 la deja activa y segura. Antes de capturar, contá quién puede recapturar.',
  },
  {
    id: 'captura-h5',
    group: 'captura',
    title: 'El peón de h5',
    fen: '3r4/pk4p1/1p3p2/2br3p/2RP4/4B2P/PP3PP1/3Q2K1 w - - 0 22',
    prev: 'h7h5',
    answer: 'Qf3',
    alt: ['Kf1', 'a3'],
    played: 'Qxh5',
    refute: ['Rxh5'],
    bestCp: 807,
    why: 'La torre de d5 defiende el peón de h5 a lo largo de la fila. Con ♕f3 la clavás contra el rey de b7: no puede salir de esa diagonal. Las torres defienden de lejos, así que mirá la fila entera.',
  },
  {
    id: 'captura-g5',
    group: 'captura',
    title: 'Te atacan la dama',
    fen: 'r2q2n1/1k6/p1bb4/2pp2p1/P7/1PNB1PQP/3P1K2/R1B2R2 w - - 6 24',
    prev: 'e7d6',
    answer: 'Qg2',
    alt: ['Qg1', 'Qg4'],
    played: 'Qxg5',
    refute: ['Qxg5'],
    bestCp: 313,
    why: 'El alfil de d6 ataca tu dama, y hay que moverla. El peón de g5 parece gratis, pero lo cuida la dama de d8. En g2 está segura y conservás toda la ventaja.',
  },
  {
    id: 'captura-d4',
    group: 'captura',
    title: 'La torre y el peón de d4',
    fen: 'r5k1/p2r1ppp/2p5/1p2Bb2/3P2n1/3P4/P4PPP/3RR1K1 b - - 1 21',
    prev: 'f4e5',
    answer: 'Nxe5',
    alt: ['Be6', 'Re7'],
    played: 'Rxd4',
    refute: ['Bxd4'],
    bestCp: 621,
    why: 'El alfil de e5 defiende el peón de d4: capturarlo con la torre pierde material. ♞xe5 cambia justamente a ese defensor. Cuando vas ganando, cada cambio de piezas te acerca a la victoria.',
  },
  {
    id: 'atacada-e4',
    group: 'atacada',
    title: 'Tu caballo en e4',
    fen: 'r5k1/pp4p1/4r2p/2pRP3/4n3/8/PPP3PP/4R1K1 b - - 0 21',
    prev: 'd1d5',
    answer: 'Ng5',
    alt: ['Nf6'],
    played: 'Rae8',
    refute: ['Rxe4'],
    bestCp: 472,
    why: 'La torre de e1 ataca tu caballo y nadie lo defiende: el peón blanco de e5 le tapa la columna a tu torre de e6. Llevalo a g5. Traer la otra torre a e8 no lo cuida, porque la columna sigue tapada.',
  },
  {
    id: 'atacada-c2',
    group: 'atacada',
    title: 'Un peón llegó a b3',
    fen: 'r5k1/pp3ppp/1q6/6Pb/3P4/1p4P1/PPN2KBP/R1B1R3 w - - 0 22',
    prev: 'c4b3',
    answer: 'axb3',
    alt: ['Ne3'],
    played: 'Be3',
    refute: ['bxc2'],
    bestCp: 340,
    why: 'El peón de b3 ataca tu caballo de c2, que no tiene defensa. Lo más simple es capturarlo con el peón de a2. Si seguís desarrollando con ♗e3, perdés el caballo.',
  },
  {
    id: 'atacada-c5',
    group: 'atacada',
    title: 'Dos piezas atacadas',
    fen: 'r1bq1rk1/p2p1p1p/6p1/1pbQP3/8/2P5/PPP2PPP/R1B2RK1 b - - 0 14',
    prev: 'd3d5',
    answer: 'Qc7',
    alt: ['Qb6'],
    played: 'Rb8',
    refute: ['Qxc5'],
    bestCp: 478,
    why: 'La dama de d5 ataca tu torre de a8 y tu alfil de c5, que no tiene defensa. ♛c7 cuida el alfil y, si la dama captura en a8, ♝b7 la ataca. Con ♜b8 salvás la torre y entregás el alfil.',
  },
  {
    id: 'atacada-e3',
    group: 'atacada',
    title: 'Dónde poner la torre',
    fen: '4rrk1/Bpp3p1/3p4/3P3n/2B5/P6P/7P/1R4K1 b - - 2 29',
    prev: 'c1b1',
    answer: 'Re4',
    alt: ['Rf4'],
    played: 'Re3',
    refute: ['Bxe3'],
    bestCp: 513,
    why: 'El alfil de a7 controla toda la diagonal hasta e3. En e4 la torre está segura y ataca el alfil de c4. Antes de soltar una pieza, mirá quién controla la casilla de llegada, también desde lejos.',
  },
  {
    id: 'atacada-a8',
    group: 'atacada',
    title: 'El alfil de g2 mira lejos',
    fen: 'r5k1/p2R1pp1/1p5p/2p1P3/P1b2P2/2n3PP/6B1/4K3 b - - 0 26',
    prev: 'e4e5',
    answer: 'Rc8',
    alt: ['Rb8', 'Rf8'],
    played: 'Nxa4',
    refute: ['Bxa8'],
    bestCp: 499,
    why: 'El alfil de g2 recorre toda la diagonal y ataca tu torre de a8. Movela a c8 y seguís ganando. El peón de a4 puede esperar: vale uno, y la torre, cinco.',
  },
  {
    id: 'atacada-g3',
    group: 'atacada',
    title: 'Dama y torre atacadas a la vez',
    fen: '1n4rk/1p3p2/1p3p1p/1Pp1R3/2P1B3/3P2QP/r5P1/6K1 w - - 2 31',
    prev: 'h7h8',
    answer: 'Qf4',
    alt: ['Qh4', 'Qe3'],
    played: 'Rh5',
    refute: ['Rxg3'],
    bestCp: 787,
    why: 'La torre de g8 ataca tu dama y el peón de f6 ataca tu torre. Primero salvá la más valiosa: con ♕f4, si el peón captura en e5, recapturás con jaque. ♖h5 salva la torre y pierde la dama.',
  },
  {
    id: 'atacada-d1',
    group: 'atacada',
    title: 'Una torre sin defensa',
    fen: '7r/R1p1Qpkp/8/4p1Bn/4P3/5q2/P1P2P1P/3R2K1 w - - 3 21',
    prev: 'f8g7',
    answer: 'Qxe5+',
    alt: ['Rd3'],
    played: 'Rb7',
    refute: ['Qg4+', 'Kf1', 'Qxd1+'],
    bestCp: 662,
    why: 'La dama de f3 ataca tu torre de d1, que no tiene defensa. Con ♕xe5+ ganás un peón con jaque y, en la próxima, ♖d3 salva la torre y ataca la dama. Con ♖b7 la torre de d1 queda para el rival.',
  },
  {
    id: 'ahogado-torres',
    group: 'cierre',
    title: 'Doce puntos arriba',
    fen: '6R1/5R2/5P2/7p/7k/7P/6P1/7K w - - 0 49',
    prev: 'h6h5',
    answer: 'Rc8',
    alt: ['Rd8', 'Rb8', 'Ra8'],
    played: 'Re7',
    refute: [],
    bestCp: 1021,
    why: 'Tu torre de g8 le quita toda la columna g al rey de h4. Si movés la otra torre a e7, no tiene jugadas y no está en jaque: ahogado, tablas. Sacando la torre de g8 puede moverse por la columna g y seguís ganando.',
  },
  {
    id: 'ahogado-dama',
    group: 'cierre',
    title: 'Dama y rey contra rey y peón',
    fen: '8/8/7K/4kq1P/8/8/8/8 b - - 0 67',
    prev: 'h4h5',
    answer: 'Qf7',
    alt: ['Ke6', 'Qg4'],
    played: 'Kf6',
    refute: [],
    bestCp: 1500,
    why: 'Acercar el rey a f6 deja al rey blanco sin casillas y sin jaque: tablas por ahogado. Con ♛f7 le queda g5. Antes de cada jugada, comprobá que el rival tenga al menos una.',
  },
  {
    id: 'peon-c7',
    group: 'cierre',
    title: 'El peón está por coronar',
    fen: '8/p1P5/4k1p1/4B1P1/5PK1/2q5/8/8 b - - 2 47',
    prev: 'g3g4',
    answer: 'Qc4',
    alt: ['Qc5', 'Qc2', 'Qc6'],
    played: 'Qe1',
    refute: ['c8=Q+'],
    bestCp: 638,
    why: 'El alfil de e5 ataca tu dama, pero no podés soltar la columna c: ahí corona el peón de c7. ♛c4 está a salvo y sigue cuidando c8. En e1 perdés de vista el peón y aparece otra dama.',
  },
  {
    id: 'peon-f7',
    group: 'cierre',
    title: 'El caballo ya hace su trabajo',
    fen: '2k5/ppp2P1K/4n2B/7P/6r1/8/P7/8 b - - 0 37',
    prev: 'f6f7',
    answer: 'Kd7',
    alt: ['Kd8'],
    played: 'Nf8+',
    refute: ['Bxf8'],
    bestCp: 556,
    why: 'El caballo de e6 ya cuida f8: si el peón corona, lo capturás. Usá la jugada para acercar el rey. Con ♞f8+ regalás el caballo, porque el alfil de h6 también llega a esa casilla.',
  },
  {
    id: 'cambio-torres',
    group: 'cierre',
    title: 'Un peón de más en el final',
    fen: '8/p2r2p1/5k1p/5p2/5P1P/4RP2/4K3/8 b - - 0 35',
    prev: 'h2h4',
    answer: 'Re7',
    alt: [],
    played: 'g6',
    refute: ['Ra3'],
    bestCp: 650,
    why: 'Ofrecé el cambio de torres: la blanca está clavada contra el rey y no puede escapar. Sin torres, tu peón de más pesa mucho más. Con g6 la torre blanca se activa en a3 y ataca el peón de a7.',
  },
  {
    id: 'cambio-damas',
    group: 'cierre',
    title: 'Cambiá las damas',
    fen: 'r1bq1rkb/pp1p3n/2p4P/4p1NQ/4P1P1/2NP4/PP3P2/n4K1R b - - 3 17',
    prev: 'b1c3',
    answer: 'Qxg5',
    alt: ['Qe8'],
    played: 'Nxg5',
    refute: ['Qg6+', 'Bg7', 'Qxg7#'],
    bestCp: 946,
    why: 'Capturá con la dama: después de ♕xg5+ y ♞xg5 no quedan damas y tu ventaja es enorme. Si capturás con el caballo, la dama blanca entra por g6 y te da mate.',
  },
  {
    id: 'perpetuo-f2',
    group: 'cierre',
    title: 'Que no te dé jaques sin fin',
    fen: '8/6k1/p1P3p1/8/PP1P3Q/R4PK1/3q2P1/5r2 w - - 9 42',
    prev: 'f6g7',
    answer: 'Qe7+',
    alt: [],
    played: 'Qg4',
    refute: ['Qf2+', 'Kf4', 'Qxd4+'],
    bestCp: 682,
    why: 'Con ♕g4 la dama negra empieza a dar jaques desde f2 y no los podés frenar: tablas. ♕e7+ lleva tu dama hacia e3, donde protege al rey. Cuando vas ganando, primero cortá los jaques.',
  },
  {
    id: 'perpetuo-h5',
    group: 'cierre',
    title: 'Una torre gratis en h1',
    fen: 'r6r/p4k1p/8/2Np4/5p2/8/P2KQPPP/q6R b - - 1 25',
    prev: 'e1d2',
    answer: 'Qb2+',
    alt: ['Qxa2+'],
    played: 'Qxh1',
    refute: ['Qh5+', 'Kf6', 'Qh6+'],
    bestCp: 510,
    why: 'Si capturás en h1, tu dama queda lejos y la blanca da jaques desde h5 sin parar: tablas. Con ♛b2+ el que da los jaques sos vos. Antes de alejar la dama, mirá qué jaques le quedan al rival.',
  },
]

export interface LeadPuzzle {
  color: Color
  uci: string
  san: string
  alt: string[]
  prev: { from: string; to: string }
}

const uciOf = (m: { from: string; to: string; promotion?: string }) => `${m.from}${m.to}${m.promotion ?? ''}`

export function toLeadPuzzle(p: LeadPosition): LeadPuzzle {
  const m = new Chess(p.fen).move(p.answer)
  return { color: m.color, uci: uciOf(m), san: m.san, alt: p.alt.map((a) => uciOf(new Chess(p.fen).move(a))), prev: { from: p.prev.slice(0, 2), to: p.prev.slice(2, 4) } }
}
