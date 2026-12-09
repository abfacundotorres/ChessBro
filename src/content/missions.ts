import type { GuideName } from '../ui/Guides'
import type { MissionRules } from '../engine/missions'

/**
 * Misiones (H42): mini-partidas con un objetivo, contra la app, con un guía que habla antes y después de cada jugada.
 * Las posiciones de los endgames son clásicas; las tácticas salen de puzzles de Lichess de `lessonPuzzles.json` (el rival
 * ya hizo su jugada y toca ganar material). Un test de simulación con Stockfish (`MISSIONS=1`) comprueba que cada misión
 * se puede cumplir dentro del límite de jugadas contra el rival que le toca.
 */
export type MissionGroup = 'finales' | 'mates' | 'tacticas'

export const GROUP_LABEL: Record<MissionGroup, string> = {
  finales: 'Finales: la técnica',
  mates: 'Mates en pocas jugadas',
  tacticas: 'Tácticas: ganá material',
}

export interface Mission extends MissionRules {
  id: string
  group: MissionGroup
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
    group: 'finales',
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
    group: 'finales',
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
    group: 'finales',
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
    group: 'finales',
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
    group: 'tacticas',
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
    group: 'tacticas',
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
    group: 'tacticas',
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
    group: 'tacticas',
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
  {
    id: 'torre-mate',
    group: 'finales',
    title: 'Rey y torre: el mate básico',
    guide: 'torre',
    fen: '8/8/8/4k3/8/8/8/R3K3 w - - 0 1',
    me: 'w',
    objective: { kind: 'mate', maxMoves: 40 },
    points: 400,
    intro: 'Con una sola torre también se puede, pero hace falta el rey. La torre corta al rey rival una fila; el tuyo se acerca para ayudar y, al final, la torre da el jaque en el borde.',
    goal: 'Dá mate en 40 jugadas o menos, sin ahogarlo.',
    tip: 'Con la torre, cortale al rey una fila entera. Acercá tu rey frente al suyo y cuando estén enfrentados, jaque con la torre para empujarlo al borde.',
    win: '¡Mate! Torre y rey: la técnica que más se usa en los finales.',
  },
  {
    id: 'mate-en-2',
    group: 'mates',
    title: 'Mate en dos',
    guide: 'dama',
    // Puzzle de Lichess Yacpz (mate en 2), juegan negras.
    fen: '8/8/2r5/3k4/3rp3/1P6/1P4Q1/1K6 b - - 1 56',
    me: 'b',
    objective: { kind: 'mate', maxMoves: 3 },
    points: 600,
    intro: 'Tu rey rival está solo y vos tenés dos torres. Antes de mover, contá los jaques: a veces la primera jugada no da jaque, pero deja al rey sin salida.',
    goal: 'Dá mate en 3 jugadas o menos.',
    tip: 'Buscá una jugada que le quite casillas al rey y deje preparado el mate en la siguiente.',
    win: '¡Mate en dos! Primero encerrás, después rematás.',
  },
  {
    id: 'doble-jaque',
    group: 'mates',
    title: 'El doble jaque',
    guide: 'caballo',
    // Puzzle de Lichess G6odh (doble jaque), juegan blancas.
    fen: 'r7/1p4pk/2n2rNp/2qBp3/p1PpQP2/3P3P/8/1R2b1K1 w - - 0 30',
    me: 'w',
    objective: { kind: 'mate', maxMoves: 4 },
    points: 600,
    intro: 'Un doble jaque son dos piezas dando jaque a la vez: no se puede tapar ni capturar las dos, así que el rey tiene que moverse. ¡Y a veces ya no le queda adónde!',
    goal: 'Dá mate en 4 jugadas o menos.',
    tip: 'Buscá una jugada de pieza que descubra el jaque de otra y a la vez dé jaque ella misma.',
    win: '¡Doble jaque! Imposible pararlo.',
  },
  {
    id: 'atraccion',
    group: 'mates',
    title: 'Atraer al rey',
    guide: 'rey',
    // Puzzle de Lichess ABxQE (atracción), juegan negras. Hay que regalar una pieza para dar el mate.
    fen: '5rk1/5ppp/1p1r3q/4p3/p7/P3b1P1/1PQ3PN/N3RR1K b - - 5 26',
    me: 'b',
    objective: { kind: 'mate', maxMoves: 4 },
    points: 600,
    intro: 'A veces conviene regalar una pieza: si el rey rival captura, queda justo donde lo queremos. Pensá cuánto vale el mate comparado con la pieza.',
    goal: 'Dá mate en 4 jugadas o menos.',
    tip: 'Mirá la columna del rey enemigo: ¿qué pasa si una pieza suya tiene que capturar y deja libre la casilla clave?',
    win: '¡Sacrificio y mate! Una dama por una partida ganada.',
  },
  {
    id: 'mate-en-3',
    group: 'mates',
    title: 'Mate en tres',
    guide: 'dama',
    // Puzzle de Lichess riKur (mate en 3), juegan blancas.
    fen: 'rnb1q2r/k1B3p1/p2b1n1p/1p3p2/4p3/1Q6/PP3PPP/RN2KB1R w KQ - 0 18',
    me: 'w',
    objective: { kind: 'mate', maxMoves: 5 },
    points: 600,
    intro: 'El rey rival tiene a su propio ejército pegado y casi sin aire. Una dama bien puesta, con jaques seguidos, le termina de cerrar todo.',
    goal: 'Dá mate en 5 jugadas o menos.',
    tip: 'Empezá por la jugada de dama que da jaque y obliga una respuesta; después mirá a qué casilla escapa.',
    win: '¡Mate! Cada jaque lo fue cerrando.',
  },
  {
    id: 'descubierta',
    group: 'tacticas',
    title: 'El ataque descubierto',
    guide: 'alfil',
    // Puzzle de Lichess y16z9 (ataque descubierto), juegan negras.
    fen: '8/p4ppk/1p2p2p/4nq2/P7/1P1r3P/2Q2PP1/3R1R1K b - - 10 30',
    me: 'b',
    objective: { kind: 'material', gain: 5, maxMoves: 5 },
    points: 600,
    intro: 'Cuando movés una pieza y destapás a otra que ataca, el rival tiene dos problemas a la vez. Si el movimiento además da jaque, es una máquina de ganar material.',
    goal: 'Ganá al menos 5 puntos de material en 5 jugadas.',
    tip: 'Buscá una pieza tuya que esté tapando a otra y pensá adónde puede ir con una amenaza.',
    win: '¡Descubierta! La pieza que se movió y la que se destapó atacaron juntas.',
  },
  {
    id: 'atrapada',
    group: 'tacticas',
    title: 'Pieza sin salida',
    guide: 'caballo',
    // Puzzle de Lichess 2QUwp (pieza atrapada), juegan negras.
    fen: '8/4kp2/4pRp1/1p2P3/p1pP4/P1P2Kn1/1P6/8 b - - 9 49',
    me: 'b',
    objective: { kind: 'material', gain: 3, maxMoves: 6 },
    points: 600,
    intro: 'Una pieza atrapada es la que no tiene a dónde ir sin ser capturada. Si la ves, no hace falta atacarla fuerte: alcanza con llegar antes.',
    goal: 'Ganá al menos 3 puntos de material en 6 jugadas.',
    tip: 'Mirá la torre rival y contá sus casillas libres: ¿cuántas son seguras?',
    win: '¡La atrapaste! No tenía salida.',
  },
  {
    id: 'rayos-x',
    group: 'tacticas',
    title: 'Ensartar con la torre',
    guide: 'torre',
    // Puzzle de Lichess 078kF (ensartada), juegan negras.
    fen: 'r7/5ppp/8/1pk5/2b5/5P2/PK1R2PP/2R5 b - - 3 32',
    me: 'b',
    objective: { kind: 'material', gain: 5, maxMoves: 5 },
    points: 600,
    intro: 'Cuando el rey rival está en una línea con otra pieza, un jaque lo obliga a moverse y la otra queda a tiro. Mirá primero adónde está el rey.',
    goal: 'Ganá al menos 5 puntos de material en 5 jugadas.',
    tip: 'Buscá un jaque con la torre desde lejos: el rey tiene que apartarse y quizá deje algo atrás.',
    win: '¡Ensartada! El rey se movió y cayó la torre.',
  },
  {
    id: 'horquilla-dama',
    group: 'tacticas',
    title: 'La horquilla que da jaque',
    guide: 'dama',
    // Puzzle de Lichess 7gkHr (fork), juegan negras.
    fen: 'r5k1/pp3p1p/6p1/q3N3/5Q2/bPn1P1P1/P4P1P/1R1R2K1 b - - 2 26',
    me: 'b',
    objective: { kind: 'material', gain: 5, maxMoves: 6 },
    points: 600,
    intro: 'Una horquilla es un ataque doble. Si una de las dos piezas atacadas es el rey, el rival no puede salvar la otra: tiene que atender el jaque.',
    goal: 'Ganá al menos 5 puntos de material en 6 jugadas.',
    tip: 'Buscá una casilla desde la que una pieza tuya dé jaque y, a la vez, ataque algo valioso.',
    win: '¡Horquilla con jaque! No había forma de salvar las dos.',
  },
  {
    id: 'mate-sin-escape',
    group: 'mates',
    title: 'Mate sin escape',
    guide: 'torre',
    // Puzzle de Lichess cFq9b (mateIn2), juegan negras.
    fen: '4r3/p3Np2/6pk/6qp/1Q6/8/PPPR1P1P/1K6 b - - 2 34',
    me: 'b',
    objective: { kind: 'mate', maxMoves: 3 },
    points: 600,
    intro: 'Cuando el rey rival tiene las casillas de escape tapadas por sus propias piezas, un jaque puede ser mate. Revisá qué casillas le quedan antes de mover.',
    goal: 'Dá mate en 3 jugadas o menos.',
    tip: 'Contá las casillas libres del rey y buscá un jaque que no le deje ninguna.',
    win: '¡Mate! Sus propias piezas le cerraron el paso.',
  },
  {
    id: 'sacrificio-mate',
    group: 'mates',
    title: 'El sacrificio que da mate',
    guide: 'dama',
    // Puzzle de Lichess iwe6K (sacrifice), juegan negras.
    fen: 'r1b1kb1r/1pqp1p2/p3p3/2p1n1Bp/P3P1n1/1BNP3P/1PP1NPP1/R2Q1RK1 b kq - 0 11',
    me: 'b',
    objective: { kind: 'mate', maxMoves: 4 },
    points: 800,
    intro: 'Regalar una pieza no es perder si el rey rival queda sin salida. Antes de sacrificar, fijate que el mate sea forzado.',
    goal: 'Dá mate en 4 jugadas o menos.',
    tip: 'Buscá un jaque que el rival tenga que capturar y que le abra el camino a tu otra pieza.',
    win: '¡Sacrificio y mate! Valió cada punto regalado.',
  },
  {
    id: 'mate-en-3-b',
    group: 'mates',
    title: 'Mate en tres: el cerco',
    guide: 'dama',
    // Puzzle de Lichess ke9Fs (mateIn3), juegan blancas.
    fen: '2r3k1/1Q3ppp/p3p3/3qP3/1P6/P1rp4/5PPP/2R3K1 w - - 0 28',
    me: 'w',
    objective: { kind: 'mate', maxMoves: 5 },
    points: 800,
    intro: 'Tres jugadas parecen muchas, pero con jaques seguidos el rival casi no elige. Ordená tu plan: cada jaque tiene que dejarle menos opciones.',
    goal: 'Dá mate en 5 jugadas o menos.',
    tip: 'Empezá por los jaques: listá cuáles tenés y cuál le deja menos respuestas.',
    win: '¡Mate en tres! Los jaques lo fueron encerrando.',
  },
  {
    id: 'clavada-gana',
    group: 'tacticas',
    title: 'La clavada que gana',
    guide: 'alfil',
    // Puzzle de Lichess 4msxG (pin), juegan blancas.
    fen: '4q1k1/1Q3pp1/2p4p/3p4/1P6/1r4P1/5P1P/R5K1 w - - 2 31',
    me: 'w',
    objective: { kind: 'material', gain: 3, maxMoves: 6 },
    points: 600,
    intro: 'Una pieza clavada no puede moverse sin dejar a otra más valiosa expuesta. Si la atacás otra vez, la ganás.',
    goal: 'Ganá al menos 3 puntos de material en 6 jugadas.',
    tip: 'Buscá una pieza rival que quede en línea con el rey o con una pieza mayor, y atacala de nuevo.',
    win: '¡Clavada! No podía escaparse.',
  },
  {
    id: 'descubierta-doble',
    group: 'tacticas',
    title: 'Descubierta con premio',
    guide: 'alfil',
    // Puzzle de Lichess MOAjJ (discoveredAttack), juegan negras.
    fen: 'r5k1/pp3ppp/7q/3p4/5nP1/2PB4/PP1Q1PP1/4R1K1 b - - 0 22',
    me: 'b',
    objective: { kind: 'material', gain: 5, maxMoves: 6 },
    points: 800,
    intro: 'Al mover una pieza destapás el ataque de otra. Si la que se mueve amenaza algo también, el rival no llega a las dos cosas.',
    goal: 'Ganá al menos 5 puntos de material en 6 jugadas.',
    tip: 'Fijate qué pieza tuya tapa una línea y adónde puede ir con jaque o con una amenaza.',
    win: '¡Descubierta! Dos amenazas, una sola respuesta posible.',
  },
  {
    id: 'desviar-defensor',
    group: 'tacticas',
    title: 'Desviar al defensor',
    guide: 'torre',
    // Puzzle de Lichess QlhHO (deflection), juegan blancas.
    fen: '2kr3r/1ppb1ppp/p1p5/3nPN2/5P2/2q1B3/P1PQ2PP/1R3RK1 w - - 0 16',
    me: 'w',
    objective: { kind: 'material', gain: 5, maxMoves: 6 },
    points: 800,
    intro: 'A veces una pieza clave tiene un solo trabajo: proteger algo. Si la obligás a irse, lo que cuidaba queda desprotegido.',
    goal: 'Ganá al menos 5 puntos de material en 6 jugadas.',
    tip: 'Preguntate qué pieza rival defiende lo importante y cómo forzarla a moverse.',
    win: '¡Desviación! Se fue el defensor y cayó lo que cuidaba.',
  },
  {
    id: 'corona-tactica',
    group: 'tacticas',
    title: 'Coronar con trampa',
    guide: 'peon',
    // Puzzle de Lichess S5iby (advancedPawn), juegan negras.
    fen: '8/P1n5/2N2kPK/8/1P6/3p4/8/8 b - - 0 60',
    me: 'b',
    objective: { kind: 'promote', maxMoves: 6 },
    points: 800,
    intro: 'Un peón pasado avanzado vale casi como una dama. Si además tus piezas le limpian el camino, coronás.',
    goal: 'Corona un peón en 6 jugadas o menos.',
    tip: 'Mirá qué pieza rival frena al peón y cómo sacarla de en medio con tempo.',
    win: '¡Corona! El peón llegó a destino.',
  },
]

const GROUP_ORDER: MissionGroup[] = ['finales', 'mates', 'tacticas']
// Orden de la lista y de «siguiente misión»: por grupo (la sort es estable, dentro de cada grupo queda el orden escrito).
MISSIONS.sort((a, b) => GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group))

export const missionById = (id: string): Mission | undefined => MISSIONS.find((m) => m.id === id)

/** Frase del guía después de tu jugada, según cómo salió (el texto de la explicación viene del análisis). */
export const GUIDE_CHEER: Record<'best' | 'good' | 'inaccuracy' | 'mistake' | 'blunder', string[]> = {
  best: ['¡Esa es!', '¡Justo lo que buscaba!', '¡Qué jugadón!'],
  good: ['Bien jugado.', 'Buen paso.', 'Vamos bien.'],
  inaccuracy: ['Hmm, había algo mejor.', 'Casi: se podía más.'],
  mistake: ['Ojo, eso no fue lo mejor.', 'Cuidado: eso se paga.'],
  blunder: ['¡Uy! Eso nos complica.', '¡Ay! Mirá lo que dejaste.'],
}
