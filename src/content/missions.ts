import type { GuideName } from '../ui/Guides'
import type { MissionRules } from '../engine/missions'

/**
 * Misiones (H42): mini-partidas con un objetivo, contra la app, con un guía que habla antes y después de cada jugada.
 * Las posiciones de los endgames son clásicas; las tácticas salen de puzzles de Lichess de `lessonPuzzles.json` (el rival
 * ya hizo su jugada y toca ganar material). Un test de simulación con Stockfish (`MISSIONS=1`) comprueba que cada misión
 * se puede cumplir dentro del límite de jugadas contra el rival que le toca.
 */
export interface Mission extends MissionRules {
  id: string
  title: string
  guide: GuideName
  /** Dificultad del rival en la escala 400–1800 de `engine/opponent.ts`. */
  points: number
  /** Lo que dice el guía al empezar. */
  intro: string
  /** El objetivo, en una frase corta. */
  goal: string
  /** Pista general (no una jugada). */
  tip: string
  /** Lo que dice al ganar. */
  win: string
}

export const MISSIONS: Mission[] = [
  {
    id: 'escalera',
    title: 'La escalera de torres',
    guide: 'torre',
    fen: '8/8/8/4k3/8/8/8/R3K2R w - - 0 1',
    me: 'w',
    objective: { kind: 'mate', maxMoves: 24 },
    points: 400,
    intro: '¡Somos dos torres! Cada una corta una fila: una empuja al rey y la otra lo encierra, escalón por escalón. Llevalo hasta el borde y dale el mate.',
    goal: 'Dá mate en 24 jugadas o menos.',
    tip: 'Poné una torre en una fila lejos del rey para cortarle el paso y mové la otra al lado, con jaque, para empujarlo.',
    win: '¡Escalera completa! Dos torres coordinadas no dejan salida.',
  },
  {
    id: 'dama-rey',
    title: 'Dama y rey: el cerco',
    guide: 'dama',
    fen: '8/8/8/4k3/8/8/8/3QK3 w - - 0 1',
    me: 'w',
    objective: { kind: 'mate', maxMoves: 20 },
    points: 400,
    intro: 'Con la dama alcanza para cercarlo, pero ojo con el ahogado: si el rey no tiene jugadas y no está en jaque, es tablas. Acercá tu rey para ayudar.',
    goal: 'Dá mate en 20 jugadas o menos, sin ahogarlo.',
    tip: 'Primero achicá el espacio con la dama a un caballo de distancia del rey; después subí tu rey y rematá.',
    win: '¡Mate! Cerco perfecto.',
  },
  {
    id: 'peon-corona',
    title: 'El peón que quiere ser dama',
    guide: 'peon',
    fen: '8/5k2/8/2K1P3/8/8/8/8 w - - 0 1',
    me: 'w',
    objective: { kind: 'promote', maxMoves: 14 },
    points: 400,
    intro: 'Soy chiquito, pero llego lejos. Si mi rey va adelante y me abre el camino, coronamos. Primero el rey, después yo.',
    goal: 'Corona el peón en 14 jugadas o menos.',
    tip: 'Mové el rey por delante del peón (no al costado): el rey rival tiene que quedarse atrás.',
    win: '¡Corona! Ahora sí, soy una dama.',
  },
  {
    id: 'peon-escolta',
    title: 'Escoltá al peón',
    guide: 'rey',
    fen: '8/8/5k2/8/2K1P3/8/8/8 w - - 0 1',
    me: 'w',
    objective: { kind: 'promote', maxMoves: 24 },
    points: 400,
    intro: 'Yo soy la escolta. El peón no puede avanzar solo: tengo que ir pegado, ganándole casillas al rey rival.',
    goal: 'Corona el peón en 24 jugadas o menos.',
    tip: 'Antes de empujar el peón, preguntate quién controla la casilla de adelante.',
    win: '¡Escolta cumplida! El peón llegó.',
  },
  {
    id: 'caballo-salta',
    title: 'El caballo salta',
    guide: 'caballo',
    // Puzzle de Lichess cZ4yc (horquilla), juegan negras.
    fen: '2Q5/4prkp/3p4/1q1P2P1/2n2p2/1R6/1PP5/1K5R b - - 11 42',
    me: 'b',
    objective: { kind: 'material', gain: 3, maxMoves: 6 },
    points: 600,
    intro: 'Yo salto donde nadie me espera. Buscá una casilla desde la que ataque dos cosas valiosas a la vez: el rival solo puede salvar una.',
    goal: 'Ganá al menos 3 puntos de material en 6 jugadas.',
    tip: 'Fijate qué piezas rivales están sin defensa y si un salto del caballo las ataca juntas.',
    win: '¡Horquilla! Una cae sí o sí.',
  },
  {
    id: 'alfil-clava',
    title: 'Clavar y cobrar',
    guide: 'alfil',
    // Puzzle de Lichess gx08N (clavada), juegan blancas.
    fen: '3r4/p1NnRpkp/6p1/2pP4/p7/8/P2r1PP1/4R1K1 w - - 0 30',
    me: 'w',
    objective: { kind: 'material', gain: 3, maxMoves: 6 },
    points: 600,
    intro: 'Cuando una pieza no se puede mover porque dejaría algo más valioso atrás, está clavada. Buscá una pieza rival que dependa de otra y aprovechala.',
    goal: 'Ganá al menos 3 puntos de material en 6 jugadas.',
    tip: 'Mirá qué piezas rivales se protegen entre sí y qué pasa si una de ellas desaparece.',
    win: '¡Bien visto! Esa pieza no podía hacer nada.',
  },
  {
    id: 'torre-ensarta',
    title: 'La ensartada',
    guide: 'torre',
    // Puzzle de Lichess FOdM8 (ensartada), juegan negras.
    fen: '8/4N3/5R2/kp1pp3/2b3P1/P1P2K2/2P3P1/7r b - - 2 55',
    me: 'b',
    objective: { kind: 'material', gain: 3, maxMoves: 6 },
    points: 600,
    intro: 'La ensartada es lo contrario de la clavada: atacás una pieza valiosa y, cuando se aparta, cae la que estaba detrás. ¿La ves?',
    goal: 'Ganá al menos 3 puntos de material en 6 jugadas.',
    tip: 'Buscá una línea con una pieza valiosa del rival y otra detrás en la misma fila, columna o diagonal.',
    win: '¡Ensartada! La de adelante se movió y cayó la de atrás.',
  },
  {
    id: 'peon-cuelga',
    title: 'La pieza colgada',
    guide: 'peon',
    // Puzzle de Lichess 5b2vZ (pieza colgada), juegan blancas.
    fen: 'r3k2r/1p1qpp1p/6p1/p2P4/1b1QP3/8/P4PPP/2R2KNR w kq - 0 16',
    me: 'w',
    objective: { kind: 'material', gain: 3, maxMoves: 5 },
    points: 600,
    intro: 'A veces el rival deja algo sin defensa y no se da cuenta. Antes de pensar en ataques, revisá si hay una pieza que podés tomar gratis.',
    goal: 'Ganá al menos 3 puntos de material en 5 jugadas.',
    tip: 'Para cada pieza rival, preguntate: ¿quién la defiende?',
    win: '¡Gratis! Siempre mirá primero qué dejó sin defensa.',
  },
]

export const missionById = (id: string): Mission | undefined => MISSIONS.find((m) => m.id === id)

/** Frase del guía después de tu jugada, según cómo salió (el texto de la explicación viene del análisis). */
export const GUIDE_CHEER: Record<'best' | 'good' | 'inaccuracy' | 'mistake' | 'blunder', string[]> = {
  best: ['¡Esa es!', '¡Justo lo que buscaba!', '¡Qué jugadón!'],
  good: ['Bien jugado.', 'Buen paso.', 'Vamos bien.'],
  inaccuracy: ['Hmm, había algo mejor.', 'Casi: se podía más.'],
  mistake: ['Ojo, eso no fue lo mejor.', 'Cuidado: eso se paga.'],
  blunder: ['¡Uy! Eso nos complica.', '¡Ay! Mirá lo que dejaste.'],
}
