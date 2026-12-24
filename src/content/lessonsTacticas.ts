import type { Lesson } from './lessons'
import { choice, lichess, pos } from './lessonKit'

/**
 * Lecciones tácticas de H52: un tema de Lichess por lección (puzzles de `lessonPuzzles.json`, generados por
 * `scripts/add-lesson-puzzles.mjs`: una o dos jugadas tuyas, solo ese motivo). Los desafíos de opción múltiple
 * son de concepto, sin posición, así que no afirman nada del tablero.
 */
export const TACTIC_LESSONS: Lesson[] = [
  {
    id: 'pasillo',
    band: 'b1',
    title: 'Pasillo y mate ahogado',
    summary: 'Los dos mates que más se repiten: el rey encerrado por sus propios peones o por sus propias piezas.',
    practice: 'backRankMate',
    steps: [
      {
        title: 'El rey encerrado',
        text: 'En el mate del pasillo, el rey no escapa porque sus propios peones tapan las casillas de la segunda fila. Una torre o una dama que llega a la última fila da jaque y no hay a dónde ir.',
        challenge: choice(
          '¿Qué hace posible el mate del pasillo?',
          ['Los peones del propio rey le tapan las casillas de escape', 'Que el rey está en el centro', 'Que el rival no tiene torres'],
          0,
          'El jaque en la última fila solo es mate si el rey no tiene casillas libres en la fila de adelante, y casi siempre las ocupan sus propios peones.',
        ),
      },
      {
        title: 'Cómo verlo',
        text: 'Antes de cada jugada, contá las casillas libres del rey rival. Si tiene cero o una y vos podés dar jaque en su fila, buscá el mate. Si la que corre peligro es tu rey, hacele «un agujerito» (un peón una casilla adelante) antes de que haga falta.',
      },
      {
        title: 'El mate asfixiado',
        text: 'Es el mismo problema con otro dibujo: el rey está rodeado de sus propias piezas y un caballo da jaque. Como el caballo salta, no se puede bloquear, y solo se lo evita capturándolo. Casi siempre aparece después de un sacrificio de dama o torre que obliga al rey a quedarse encerrado.',
        challenge: choice(
          '¿Por qué un caballo es ideal para dar mate asfixiado?',
          ['Porque da jaque saltando y no se puede bloquear', 'Porque es la pieza que más vale', 'Porque se mueve en línea recta'],
          0,
          'Las demás piezas dan jaque por una línea que se puede tapar. El caballo salta: o lo capturás, o movés el rey, y si el rey no tiene casillas es mate.',
        ),
      },
    ],
    exercises: [
      ...lichess('backRankMate', 'El rey no tiene casillas libres en su fila y el jaque en la última fila no se puede tapar ni capturar.', 5),
      ...lichess('smotheredMate', 'El rey está rodeado de sus propias piezas y el caballo da jaque saltando.', 4),
    ],
  },
  {
    id: 'coronar',
    band: 'b1',
    title: 'Coronar con táctica',
    summary: 'El peón que llega a la última fila vale una dama: cuándo vale la pena forzarlo.',
    practice: 'promotion',
    steps: [
      {
        title: 'Un peón con futuro',
        text: 'Un peón cerca de la última fila vale mucho más que un peón: vale una dama en camino. Si el rival tiene que gastar jugadas para frenarlo, esas jugadas son tuyas. Antes de cualquier plan, mirá si hay un peón pasado cerca de coronar.',
        challenge: choice(
          '¿Qué tan valioso es un peón a una casilla de coronar?',
          ['Casi como una dama, porque el rival tiene que frenarlo ya', 'Igual que cualquier peón', 'Menos que un caballo siempre'],
          0,
          'Coronar en dama gana 8 puntos de material de un golpe. Por eso el rival debe capturar o bloquear el peón antes, y eso suele costarle una pieza o una jugada clave.',
        ),
      },
      {
        title: 'Despejar el camino',
        text: 'Muchas veces el peón está listo pero hay una pieza en el medio. Un jaque, una captura o una amenaza que obligue a esa pieza a irse (o cambiarse) abre la casilla. Fijate qué pieza rival custodia la casilla de coronación y cómo sacarla.',
      },
      {
        title: 'Coronar y dar jaque',
        text: 'Coronar casi siempre es en dama, pero si la nueva dama da jaque o mate, es todavía mejor. Y a veces conviene otra pieza (por ejemplo un caballo que da jaque y ataca a la dama rival). Mirá siempre qué pieza deja mejor al rey rival.',
      },
    ],
    exercises: lichess('promotion', 'El peón llega a la última fila porque el rival está ocupado: coronar gana más que cualquier captura.', 6),
  },
  {
    id: 'rayosx',
    band: 'b2',
    title: 'Rayos X',
    summary: 'Una pieza de largo alcance mira «a través» de otra y cobra cuando la del medio se va.',
    practice: 'xRayAttack',
    steps: [
      {
        title: 'Ver a través',
        text: 'Una torre, un alfil o una dama pueden apuntar a una casilla aunque haya una pieza en el medio. Mientras la pieza del medio esté ahí, el ataque no es real. Pero si se mueve, se cambia o se captura, el ataque aparece de golpe.',
        challenge: choice(
          '¿Cuándo se vuelve real un ataque de rayos X?',
          ['Cuando la pieza del medio se va o se cambia', 'Nunca, es solo una idea', 'Cuando el rival enroca'],
          0,
          'La pieza del medio tapa el ataque. Si queda sin tapar (porque se mueve o se cambia) la pieza de largo alcance ve lo que había detrás.',
        ),
      },
      {
        title: 'Por qué sirve',
        text: 'Una pieza que cree estar protegida puede dejar de estarlo si su defensora está «mirando» a través de otra pieza que se va a cambiar. Al contar defensores, contá también los rayos X: la torre que está detrás de la dama cuenta como segunda defensora.',
      },
      {
        title: 'Cómo buscarlos',
        text: 'Buscá dos piezas rivales en la misma línea de una de tus piezas de largo alcance, o una pieza que defiende y otra detrás. Preguntate: ¿qué pasa si cambio la pieza del medio? Si la respuesta es «cobro lo de atrás», ya tenés la jugada.',
      },
    ],
    exercises: lichess('xRayAttack', 'Tu pieza de largo alcance ataca a través de otra: cuando la del medio se cambia o se va, cobra lo que había detrás.', 6),
  },
  {
    id: 'intermedia',
    band: 'b2',
    title: 'La jugada intermedia',
    summary: 'Antes de recapturar, intercalá una amenaza mayor que el rival tiene que atender.',
    practice: 'intermezzo',
    steps: [
      {
        title: 'No siempre recapturás',
        text: 'Te capturan una pieza y lo natural es recapturar. Pero a veces conviene meter antes un jaque o una amenaza más grande: el rival tiene que responder, y recién después recapturás con ganancia. Esa es la jugada intermedia (zwischenzug).',
        challenge: choice(
          '¿Qué es una jugada intermedia?',
          ['Una amenaza que se intercala antes de la respuesta obvia', 'Una jugada de peón en el centro', 'Una jugada que ofrece tablas'],
          0,
          'Se juega antes de la captura o la respuesta esperada y obliga al rival a atender algo más urgente; la captura queda pendiente y suele mejorar.',
        ),
      },
      {
        title: 'Cuándo sospechar',
        text: 'Cuando el rival captura algo y la recaptura te parece obligada, frená un segundo y preguntate si tenés un jaque o una amenaza mayor que una recaptura. Lo mismo del otro lado: antes de capturar, fijate si el rival tiene una intermedia.',
      },
      {
        title: 'Cómo practicar',
        text: 'En los ejercicios, el rival acaba de hacer algo y la respuesta «normal» no es la mejor. Mirá primero los jaques y las amenazas contra piezas grandes, y calculá qué pasa si después recapturás.',
      },
    ],
    exercises: lichess('intermezzo', 'Una amenaza mayor se intercala antes de la respuesta obvia: el rival atiende lo urgente y la captura queda pendiente.', 6),
  },
  {
    id: 'interferencia',
    band: 'b2',
    title: 'Interferencia y despeje',
    summary: 'Cortar la comunicación entre dos piezas rivales, o liberar la línea de las tuyas.',
    practice: 'interference',
    steps: [
      {
        title: 'Interferencia',
        text: 'Dos piezas rivales se protegen mirándose por una línea. Si ponés una pieza tuya justo en el medio (aunque la puedan capturar), cortás esa conexión y una de las dos queda sin defensa. Se ve poco porque la pieza que se interpone parece estar regalada.',
        challenge: choice(
          '¿Qué busca una interferencia?',
          ['Cortar la línea por la que dos piezas rivales se defienden', 'Cambiar damas', 'Ganar un tiempo de desarrollo'],
          0,
          'La pieza que se interpone rompe la comunicación entre las dos rivales, y la que quedaba defendida por la otra cae.',
        ),
      },
      {
        title: 'Despeje',
        text: 'El despeje es lo contrario: son tus propias piezas las que estorban. Movés una de ellas, de preferencia con jaque o amenaza, para dejar libre una casilla o una línea a otra pieza tuya. Si el movimiento tiene una amenaza propia, el rival no tiene tiempo de reaccionar.',
      },
      {
        title: 'Cómo buscarlas',
        text: 'Para la interferencia mirá las piezas rivales que se defienden por una línea. Para el despeje, mirá qué casilla quisieras usar y qué pieza tuya la ocupa. Después buscá la jugada con amenaza que mueva a la que estorba.',
      },
    ],
    exercises: [...lichess('interference', 'La pieza que se interpone corta la comunicación entre dos piezas rivales y una de ellas queda sin defensa.', 5), ...lichess('clearance', 'Se mueve una pieza propia con una amenaza para liberar una casilla o una línea.', 5)],
  },
  {
    id: 'ataque-rey',
    band: 'b2',
    title: 'Ataque al rey',
    summary: 'Cuándo lanzarte contra el rey: piezas disponibles, líneas abiertas y escudo roto.',
    practice: 'kingsideAttack',
    steps: [
      {
        title: 'Piezas en el ataque',
        text: 'Atacar con una sola pieza casi nunca funciona. Contá cuántas piezas tuyas pueden llegar al flanco del rey rival y cuántas lo defienden. Con tres o más atacando y menos defensores, el ataque tiene chances.',
        challenge: choice(
          '¿Con cuántas piezas suele funcionar un ataque contra el rey?',
          ['Con tres o más, y más que las que defienden', 'Con una sola pieza bien colocada', 'Con ninguna, solo con peones'],
          0,
          'Una pieza sola se defiende fácil. El ataque necesita superioridad local: más atacantes que defensores en esa zona.',
        ),
      },
      {
        title: 'Líneas abiertas y escudo roto',
        text: 'El rey está más seguro tras sus peones. Cuando una columna, una fila o una diagonal se abren hacia él, o faltan peones del escudo, las piezas largas (torres, dama, alfil) tienen camino. Un sacrificio puede abrir esas líneas justo cuando más conviene.',
      },
      {
        title: 'Calcular siempre',
        text: 'Un ataque al rey es una serie de jugadas forzadas: jaques, capturas y amenazas de mate. Antes de lanzarte, calculá hasta el final al menos la línea principal y las defensas obvias. Si no lo calculás, puede ser solo un regalo.',
      },
    ],
    exercises: lichess('kingsideAttack', 'Hay más atacantes que defensores y las líneas hacia el rey están abiertas: cada jugada es forzada.', 6),
  },
  {
    id: 'torre-peon',
    band: 'b3',
    title: 'Torre contra peón',
    summary: 'Cuando el peón está a un paso de coronar: cuándo la torre lo para y cuándo hay que correr a salvar las tablas.',
    practice: 'rookEndgame',
    steps: [
      {
        title: 'Un peón en la séptima fila',
        text: 'Un peón a un paso de coronar es peligroso aunque tengas una torre de más. Si tu rey está lejos, la torre sola no siempre alcanza: la corona puede costarte la torre. Por eso el rey tiene que llegar a tiempo.',
        challenge: choice(
          '¿Qué suele decidir un final de torre contra peón en la séptima?',
          ['Qué tan cerca está cada rey del peón', 'Quién tiene más tiempo en el reloj', 'De qué color es la casilla de coronación'],
          0,
          'Si tu rey está cerca, la torre captura o frena al peón sin problema. Si está lejos, el rey rival acompaña al peón y todo se complica.',
        ),
      },
      {
        title: 'Cuando el rey te rescata',
        text: 'A veces el peón rival da jaque a tu rey al mismo tiempo que ataca la torre. Mirá qué casillas cubre un peón: ataca en diagonal, una casilla hacia adelante. Elegí la casilla del rey que te permita recapturar al coronar, aunque dejes la torre.',
      },
      {
        title: 'Las tablas también son un resultado',
        text: 'Con un rey rival cerca del peón, perder la torre para quedarte con el rey solo contra el rey solo puede ser un buen negocio: es tablas. Aprendé a reconocer cuándo salvar la partida vale más que apuntar a ganar.',
      },
    ],
    exercises: [
      pos('tp-1', '8/8/8/8/8/2k5/1p6/R1K5 w - - 0 1', 'hold', ['c1b1', 'b2a1r'], ['c1b1'], 'Ir a b1: si el peón corona capturando la torre, recapturás y quedan solo los reyes.'),
      pos('tp-2', '8/8/8/8/8/5k2/6p1/5K1R w - - 0 1', 'hold', ['f1g1', 'g2h1b'], ['f1g1'], 'Ir a g1: si el peón corona capturando la torre, recapturás y quedan solo los reyes.'),
      pos('tp-3', '8/8/8/8/8/3k4/p7/R1K5 w - - 0 1', 'win', ['a1a2', 'd3e3'], ['a1a2', 'c1b2', 'c1d1'], 'El rey negro está lejos del peón: la torre lo captura (o el rey lo acorrala) y ganás.'),
    ],
  },
  {
    id: 'torre-septima',
    band: 'b2',
    title: 'La torre en la séptima fila',
    summary: 'Qué gana una torre metida entre los peones rivales, y qué pasa cuando son dos.',
    practice: 'rookEndgame',
    steps: [
      {
        title: 'Dos trabajos a la vez',
        text: 'Mirá la torre blanca de b7. Ataca el peón de f7 y, al mismo tiempo, no deja que el rey negro salga: solo puede moverse a f8 o h8. En la séptima fila una torre come peones y encierra al rey. Para las negras, esa fila es la segunda.',
        fen: '6k1/1R3ppp/8/8/8/6P1/r4PKP/8 b - - 0 1',
        highlights: ['b7', 'f7'],
        challenge: choice(
          '¿Por qué los peones rivales suelen ser blancos fáciles en la séptima?',
          ['Porque muchos todavía están en su casilla inicial y ningún otro peón los defiende', 'Porque ahí valen menos', 'Porque los peones no pueden defender piezas'],
          0,
          'Un peón que no se movió no puede estar defendido por otro peón: lo tiene que cuidar una pieza, que queda atada.',
        ),
      },
      {
        title: 'El jaque puede esperar',
        text: 'Cuando la torre entra en campo rival, dar jaque en la última fila tienta. Pero muchas veces ese jaque solo ayuda al rey a salir. Antes de darlo, compará: ¿qué peones ataco si me quedo en la séptima?',
      },
      {
        title: 'Un jaque que gana una pieza',
        text: 'Si el rey rival está en la séptima junto con una pieza suya, un jaque de torre por esa fila puede atacar las dos cosas. El rey tiene que moverse y la pieza cae. Buscá siempre qué hay al otro lado del rey y al otro lado de tu torre.',
      },
      {
        title: 'Dos torres en la séptima',
        text: 'Dos torres juntas en la séptima son un arma de mate: una da jaque y la otra la defiende por la misma fila. Con el rey en el rincón, muchas veces alcanza con capturar los peones con jaque, uno por uno.',
        challenge: choice(
          'Dos torres tuyas están en la séptima. ¿Qué mirás primero?',
          ['Los jaques: una torre los da y la otra la defiende', 'Cómo cambiar una de las dos', 'Cómo traerlas de vuelta a defender'],
          0,
          'Las dos torres se protegen entre sí por la fila, así que el rey no puede capturar a la que da jaque.',
        ),
      },
    ],
    exercises: [
      pos('sp-1', '6k1/2p2pp1/3r3p/1P6/2P5/5P1P/7K/R7 w - - 0 1', 'win', ['a1a7', 'd6d7'], ['a1a7'], 'La torre en la séptima ataca el peón de c7, que está sin defensa. El jaque en a8 no gana nada.'),
      pos('sp-2', 'r3k3/p6p/6p1/P7/P7/5P1P/1R4K1/8 w - - 0 1', 'win', ['b2b7', 'a8d8'], ['b2b7'], 'La torre ataca a7 y h7 a la vez y encierra al rey en la última fila.'),
      {
        id: 'sp-3',
        fen: '5rk1/1R2R1pp/8/8/8/q7/5PPP/6K1 w - - 0 1',
        goal: { kind: 'mate', in: 3 },
        line: ['e7g7', 'g8h8', 'g7h7', 'h8g8', 'b7g7'],
        accept: ['e7g7'],
        why: 'Las dos torres se defienden por la séptima: capturan en g7 y h7 con jaque, y la segunda da mate en g7.',
      },
      ...lichess('rookSeventh', 'La torre entra en la séptima con jaque: el rey tiene que moverse y cae lo que estaba en esa fila, o llega el mate.', 4),
    ],
  },
  {
    id: 'alfiles-opuestos',
    band: 'b3',
    title: 'Alfiles de colores opuestos',
    summary: 'Por qué se salvan finales con dos peones de menos, y cómo ganarlos cuando se puede.',
    practice: 'endgame',
    steps: [
      {
        title: 'Cada uno en su color',
        text: 'Si tu alfil corre por las casillas blancas y el del rival por las negras, nunca se van a cruzar. Lo que un alfil controla, el otro no lo puede discutir. Por eso estos finales terminan en tablas mucho más seguido que otros.',
        challenge: choice(
          'El alfil rival corre por casillas negras. ¿Dónde está segura tu pieza de ese alfil?',
          ['En una casilla blanca', 'En una casilla negra', 'En cualquier casilla del borde'],
          0,
          'Un alfil no cambia nunca de color: en una casilla blanca, el alfil de casillas negras no te puede atacar.',
        ),
      },
      {
        title: 'El bloqueo',
        text: 'Las negras tienen dos peones de más y no pueden ganar. El rey blanco está en e2, una casilla blanca, y el alfil negro solo corre por las negras: nadie lo puede echar de ahí. Para defender, buscá frenar los peones en casillas del color de tu alfil.',
        fen: '5b2/8/8/3B4/1k1p4/4p3/4K3/8 b - - 0 1',
        highlights: ['e2'],
      },
      {
        title: 'El último peón',
        text: 'Si al rival le queda un solo peón, tu alfil se puede entregar por él: rey y alfil contra rey solo es tablas, porque no hay forma de dar mate. Al revés, si vas ganando, cuidá tus peones: con uno solo casi nunca alcanza.',
      },
      {
        title: 'Cómo se gana',
        text: 'El que ataca necesita peones que el rival no pueda frenar a la vez: separados, o muy avanzados y con el rey al lado. Cada paso cambia al peón de color, así que un avance a tiempo lo saca del alcance del alfil rival.',
        challenge: choice(
          'Tenés dos peones pasados en un final de alfiles de colores opuestos. ¿Qué suele ser mejor?',
          ['Que estén lejos uno del otro', 'Que estén uno detrás del otro', 'Que estén frenados en el color de tu alfil'],
          0,
          'Si están lejos, el rey y el alfil rivales tienen que repartirse, y es más difícil frenar los dos.',
        ),
      },
    ],
    exercises: [
      pos('ob-1', '5b2/8/8/8/1k1p2K1/3Bp3/8/8 w - - 0 1', 'hold', ['g4f3', 'f8d6'], ['g4f3'], 'El rey llega a cubrir e2, una casilla blanca que el alfil negro no puede atacar: los peones no pasan.'),
      pos('ob-2', '8/8/8/1k6/1p1K4/p7/8/2bB4 w - - 0 1', 'hold', ['d1b3', 'c1b2'], ['d1b3'], 'El alfil frena los dos peones desde b3, y el alfil negro no puede atacarlo en una casilla blanca.'),
      pos('ob-3', '8/8/3B2b1/3k4/8/pp6/8/3K4 w - - 0 1', 'hold', ['d6a3', 'd5c4'], ['d6a3'], 'Queda un solo peón y tu alfil cubre b2: si avanza, lo capturás y son tablas.'),
      pos('ob-4', '8/7B/5k2/P6p/3P3K/8/3b4/8 w - - 0 1', 'win', ['a5a6', 'f6g7'], ['a5a6'], 'En a6 el peón pisa una casilla blanca: el alfil negro ya no lo puede tocar y corona.'),
      pos('ob-5', '8/8/2P1kp2/BP6/2b5/6K1/8/8 w - - 0 1', 'win', ['b5b6', 'e6f7'], ['b5b6'], 'El peón se escapa del alfil al pasar a una casilla negra, y hay dos peones para frenar.'),
      pos('ob-6', '8/8/3k3P/6P1/6K1/8/3B4/1b6 w - - 0 1', 'win', ['g4h5', 'd6d5'], ['g4h5'], 'El rey apoya el avance a g6, la casilla blanca que vigila el alfil negro.'),
      ...lichess('oppositeBishops', 'Un avance a tiempo: el alfil rival no llega a frenar al peón y el tuyo cuida lo demás.', 2),
    ],
  },
  {
    id: 'finales-peones',
    band: 'b3',
    title: 'Finales de peones: cada tiempo cuenta',
    summary: 'Puzzles reales de finales con solo reyes y peones: oposición, carreras y jugadas de espera.',
    practice: 'pawnEndgame',
    steps: [
      {
        title: 'Aquí cada jugada pesa',
        text: 'En un final de peones no hay piezas que compensen un error: una sola jugada de más o de menos decide si coronás o no. Por eso se calcula con más cuidado que en ningún otro momento.',
        challenge: choice(
          '¿Por qué hay que calcular tanto en los finales de peones?',
          ['Porque un solo tiempo de diferencia puede decidir la partida', 'Porque las piezas valen menos', 'Porque no se puede dar mate'],
          0,
          'Sin piezas que ayuden, la carrera o la oposición se deciden por un tiempo. Contá las jugadas de cada bando hasta coronar.',
        ),
      },
      {
        title: 'El rey es una pieza activa',
        text: 'En el final el rey deja de esconderse y se vuelve la pieza más fuerte: acercalo al centro y a los peones. Un rey activo gana peones, frena a los peones rivales y se interpone cuando hace falta.',
      },
      {
        title: 'Cómo practicar',
        text: 'En cada ejercicio, antes de mover, contá cuántas jugadas necesita cada bando para coronar y fijate qué casillas controla cada rey. A veces la jugada ganadora es un movimiento de rey que parece lento.',
      },
    ],
    exercises: lichess('pawnEndgameB', 'Contá las jugadas de cada bando hasta coronar y mirá qué casillas controla cada rey: el tiempo decide.', 6),
  },
  {
    id: 'finales-torre',
    band: 'b3',
    title: 'Finales de torre en práctica',
    summary: 'Posiciones reales: torre activa, peón pasado y rey rival cortado.',
    practice: 'rookEndgame',
    steps: [
      {
        title: 'Actividad antes que material',
        text: 'En un final de torres, una torre activa vale más que un peón de más. Si tu torre está atada a defender, el rival hace lo que quiere; si está libre detrás de un peón pasado o en la séptima fila, es la que manda.',
        challenge: choice(
          '¿Qué suele importar más en un final de torres?',
          ['La actividad de la torre', 'Tener la torre lo más cerca posible de tu rey', 'Cambiar siempre las torres'],
          0,
          'Una torre activa ataca peones y limita al rey rival. Una torre pasiva se queda sin juego, aunque tengas más material.',
        ),
      },
      {
        title: 'Cortar al rey',
        text: 'Una torre en una fila o columna que el rey rival no puede cruzar lo mantiene lejos de la acción. Es la idea detrás de la posición de Lucena, y aparece en muchos puzzles.',
      },
      {
        title: 'En los ejercicios',
        text: 'Mirá primero dónde está tu torre y qué puede hacer: ¿puede ir detrás del peón pasado? ¿Puede cortar al rey? ¿Hay un jaque que gane un tiempo? Después calculá.',
      },
    ],
    exercises: lichess('rookEndgameB', 'Buscá cómo activar tu torre: detrás de un peón pasado, cortando al rey rival o con un jaque que gane un tiempo.', 6),
  },
  {
    id: 'zugzwang',
    band: 'b4',
    title: 'Zugzwang',
    summary: 'Cuando mover es lo peor que le puede pasar al rival.',
    practice: 'zugzwang',
    steps: [
      {
        title: 'Deber de mover',
        text: 'En ajedrez no se puede pasar el turno. A veces una posición es buena para quien no mueve: cualquier jugada del rival empeora su situación. Eso es zugzwang.',
        challenge: choice(
          '¿Qué es un zugzwang?',
          ['Una posición donde cualquier jugada del que mueve lo perjudica', 'Un jaque doble', 'Un cambio de damas'],
          0,
          'Como no se puede pasar, el que tiene que mover se ve obligado a empeorar su posición.',
        ),
      },
      {
        title: 'Dónde aparece',
        text: 'Sobre todo en finales de peones y de pocas piezas, donde cada pieza tiene pocas jugadas. Ayuda contar las jugadas útiles que le quedan al rival: si todas pierden algo, solo tenés que esperar con una jugada que no cambie nada.',
      },
      {
        title: 'Cómo practicar',
        text: 'En los ejercicios, fijate qué jugadas tiene el rival y cuáles lo perjudican. A veces la mejor jugada es una de espera que mantiene la posición y le pasa el problema al rival.',
      },
    ],
    exercises: lichess('zugzwang', 'El rival se queda sin jugadas que no empeoren su posición: buscá la que mantiene el cerco.', 6),
  },
  {
    id: 'tacticas-apertura',
    band: 'b1',
    title: 'Tácticas en la apertura',
    summary: 'Los golpes que aparecen en las primeras jugadas: piezas sin proteger y ataques dobles.',
    practice: 'opening',
    steps: [
      {
        title: 'Se gana (y se pierde) temprano',
        text: 'En tu nivel muchas partidas se deciden en las primeras diez jugadas: una pieza que quedó sin proteger, un caballo que se mueve dos veces o un peón que se deja capturar con ventaja. No hace falta saber teoría para aprovecharlo: hace falta mirar.',
        challenge: choice(
          '¿Qué conviene revisar antes de mover en la apertura?',
          ['Si el rival dejó una pieza sin proteger o un ataque doble', 'Cuántas jugadas de teoría recuerdo', 'Si mi peón de la torre puede avanzar'],
          0,
          'Las primeras jugadas del rival suelen dejar algo colgado o un ataque doble. Mirarlo antes de seguir tu plan es lo que más rinde.',
        ),
      },
      {
        title: 'Tres cosas para mirar',
        text: '1) ¿Qué piezas rivales están sin protección?\n2) ¿Hay una casilla desde la que mi caballo o mi dama ataquen dos cosas?\n3) ¿La última jugada del rival abrió una línea hacia su rey o su dama?\n\nSi alguna respuesta es «sí», calculá antes de desarrollar otra pieza.',
      },
      {
        title: 'En los ejercicios',
        text: 'Son posiciones de apertura de partidas reales. Buscá primero las capturas y los jaques; muchas veces el golpe es una captura que parece perder material pero gana más después.',
      },
    ],
    exercises: lichess('openingTactic', 'Una apertura con una pieza floja o un ataque doble: mirá capturas y jaques antes de seguir tu plan.', 8),
  },
  {
    id: 'tacticas-final',
    band: 'b3',
    title: 'Tácticas en el final',
    summary: 'Con pocas piezas también hay golpes: ataques dobles, coronaciones y piezas sin protección.',
    practice: 'endgame',
    steps: [
      {
        title: 'Menos piezas, mismas ideas',
        text: 'Las tácticas no desaparecen cuando se cambian las damas: horquillas, clavadas y coronaciones forzadas siguen ahí. La diferencia es que el rey está más expuesto y cada pieza pesa más.',
        challenge: choice(
          '¿Qué cambia en las tácticas de un final?',
          ['El rey está más expuesto y cada pieza pesa más', 'Ya no hay horquillas', 'Solo cuentan los peones'],
          0,
          'Con pocas piezas, un ataque doble o una clavada sobre el rey decide rápido. Las ideas son las mismas que en el medio juego.',
        ),
      },
      {
        title: 'El rey como blanco',
        text: 'En los finales el rey no tiene dónde esconderse. Un jaque que además ataca otra pieza (horquilla con jaque) es muy común. Antes de mover, fijate en qué casillas puede dar jaque tu pieza.',
      },
      {
        title: 'En los ejercicios',
        text: 'Son finales de partidas reales. Antes de mover, mirá si algún jaque ataca otra pieza a la vez y si algún peón puede coronar con ayuda de un jaque.',
      },
    ],
    exercises: lichess('endgameTactic', 'Con pocas piezas, un jaque que ataca otra cosa o una coronación forzada suele decidir.', 8),
  },
  {
    id: 'jugada-tranquila',
    band: 'b3',
    title: 'La jugada tranquila',
    summary: 'A veces no hay jaque ni captura: la ganadora es la que deja al rival sin respuesta.',
    practice: 'quietMove',
    steps: [
      {
        title: 'Sin jaque ni captura',
        text: 'Hasta ahora buscaste jaques, capturas y amenazas. A veces la mejor jugada no es ninguna de esas: es una jugada tranquila que prepara una amenaza imparable o le quita al rival su única defensa.',
        challenge: choice(
          '¿Qué tiene de especial una jugada tranquila ganadora?',
          ['No da jaque ni captura, pero deja al rival sin buena defensa', 'Siempre es un movimiento de peón', 'Nunca crea amenazas'],
          0,
          'Su fuerza es la amenaza que prepara: el rival no tiene cómo pararla.',
        ),
      },
      {
        title: 'Cómo encontrarla',
        text: 'Preguntate qué harías si pudieras mover dos veces seguidas. Esa segunda jugada es la amenaza; la primera es la tranquila que la prepara. Después fijate si el rival tiene una forma de pararla.',
      },
      {
        title: 'En los ejercicios',
        text: 'Cuando no ves jaques ni capturas que ganen, no te frustres: ya sabés que la solución puede ser una jugada callada. Buscá la amenaza que querrías hacer y cómo preparar el terreno.',
      },
    ],
    exercises: lichess('quietMoveB', 'No hay jaque ni captura que gane: la solución es una jugada callada que prepara una amenaza imparable.', 6),
  },
  {
    id: 'defensa-activa',
    band: 'b3',
    title: 'Defensa precisa',
    summary: 'Cuando el rival ataca fuerte: una sola jugada salva la posición.',
    practice: 'defensiveMove',
    steps: [
      {
        title: 'Defender también es calcular',
        text: 'Cuando te atacan, la mayoría de las jugadas pierde. Hay que encontrar la que para la amenaza sin crear otra debilidad. Es la misma disciplina que atacar: calcular las respuestas forzadas del rival.',
        challenge: choice(
          '¿Qué conviene hacer primero al defender?',
          ['Identificar la amenaza del rival', 'Contraatacar sin mirar', 'Cambiar damas a cualquier precio'],
          0,
          'Sin saber qué amenaza hay, cualquier defensa es adivinar. Primero entender, después elegir la respuesta que la para sin regalar nada.',
        ),
      },
      {
        title: 'Las cuatro respuestas',
        text: 'Casi siempre se defiende de una de cuatro formas: mover la pieza amenazada, defenderla, tapar la línea o capturar al atacante. En los ejercicios más difíciles, además, hay que elegir cuál de las cuatro no deja otra debilidad.',
      },
      {
        title: 'Cuando hay varias amenazas',
        text: 'A veces el rival amenaza dos cosas. Buscá una jugada que pare las dos, o una que gane un tiempo con jaque para resolver ambas. Si no la hay, perder lo menos valioso es mejor que perder lo más importante.',
      },
    ],
    exercises: lichess('defensiveMoveB', 'Leé la amenaza y buscá la respuesta que la para sin dejar otra debilidad.', 6),
  },
  {
    id: 'practica-mate1',
    band: 'b0',
    title: 'Práctica: mate en una',
    summary: 'Diez posiciones fáciles para entrenar el ojo: ¿cuál jaque no tiene salida?',
    practice: 'mateIn1',
    steps: [
      {
        title: 'El método',
        text: 'Recorré todos tus jaques, de a uno. Para cada uno preguntate tres cosas: ¿el rey puede capturar a la pieza que da jaque? ¿Puede taparse la línea? ¿Tiene una casilla libre para escapar? Si las tres respuestas son «no», es mate.',
        challenge: choice('¿Cuándo un jaque es mate?', ['Cuando el rey no puede capturar, tapar ni escapar', 'Cuando la pieza que da jaque es la dama', 'Cuando el rey está en el centro'], 0, 'Un jaque es mate solo si no hay captura, bloqueo ni casilla libre para el rey.'),
      },
      {
        title: 'Cómo practicar',
        text: 'No te quedes con el primer jaque que ves: probalos todos. Los puzzles de esta lección tienen una sola idea cada uno, y con práctica la vas a reconocer de un vistazo.',
      },
    ],
    exercises: lichess('mateIn1P', 'Probá todos los jaques: el que no deja casilla, captura ni bloqueo es el mate.', 10),
  },
  {
    id: 'practica-colgadas',
    band: 'b0',
    title: 'Práctica: piezas colgadas',
    summary: 'Diez posiciones para entrenar el hábito de ver qué está sin protección.',
    practice: 'hangingPiece',
    steps: [
      {
        title: 'La pregunta de siempre',
        text: 'Antes de cada jugada, mirá qué piezas del rival no tienen defensa (o las ataca algo de menos valor). Y mirá también las tuyas: la mayoría de las partidas de tu nivel se deciden por una pieza que quedó colgada.',
        challenge: choice('¿Cuándo una pieza está colgada?', ['Cuando nadie la protege', 'Cuando está en el borde del tablero', 'Cuando es un peón'], 0, 'Una pieza sin protección se puede capturar gratis; hay que mirarlo en las dos direcciones.'),
      },
      {
        title: 'Cómo practicar',
        text: 'En cada ejercicio hay material que se puede ganar. Fijate antes de capturar si la captura te deja algo desprotegido a vos.',
      },
    ],
    exercises: lichess('hangingPieceP', 'Buscá la pieza sin protección y asegurate de que capturarla no te deje otra colgada.', 10),
  },
  {
    id: 'practica-horquilla',
    band: 'b1',
    title: 'Práctica: horquillas',
    summary: 'Ocho posiciones para encontrar la casilla desde la que una pieza ataca dos.',
    practice: 'fork',
    steps: [
      {
        title: 'Una pieza, dos blancos',
        text: 'La horquilla es un ataque doble: una sola pieza amenaza a dos del rival y solo puede salvar una. Los caballos son los reyes de la horquilla porque nadie les tapa el camino.',
        challenge: choice('¿Por qué un ataque doble gana material?', ['Porque el rival solo puede salvar una de las dos piezas', 'Porque siempre da jaque mate', 'Porque ataca al rey'], 0, 'Con dos piezas amenazadas, el rival salva una y vos capturás la otra.'),
      },
      {
        title: 'Cómo practicar',
        text: 'Buscá casillas donde tu pieza ataque a dos piezas valiosas o a una pieza y al rey. Verificá que la casilla no esté atacada por el rival.',
      },
    ],
    exercises: lichess('forkP', 'Buscá la casilla desde la que tu pieza ataca dos cosas a la vez, y que el rival no pueda capturarla.', 8),
  },
  {
    id: 'practica-clavada',
    band: 'b1',
    title: 'Práctica: clavadas',
    summary: 'Ocho posiciones para aprovechar a la pieza que no se puede mover.',
    practice: 'pin',
    steps: [
      {
        title: 'La pieza inmovilizada',
        text: 'Una clavada inmoviliza una pieza rival porque, si se mueve, deja expuesta otra más valiosa que está detrás. Una pieza clavada ya no defiende bien: podés atacarla con un peón o con otra pieza.',
        challenge: choice('¿Qué le pasa a una pieza clavada?', ['No se puede mover sin exponer algo más valioso', 'Desaparece del tablero', 'Siempre da jaque'], 0, 'Mover la pieza clavada deja a la de atrás sin protección; por eso queda inmovilizada.'),
      },
      {
        title: 'Cómo practicar',
        text: 'Buscá piezas rivales alineadas con su rey o con su dama en una línea que tu alfil, torre o dama controle.',
      },
    ],
    exercises: lichess('pinP', 'Mirá qué pieza rival está alineada con otra más valiosa y no puede moverse sin perder algo.', 8),
  },
  {
    id: 'practica-mate2',
    band: 'b1',
    title: 'Práctica: mate en dos',
    summary: 'Ocho posiciones para entrenar el mate en dos jugadas.',
    practice: 'mateIn2',
    steps: [
      {
        title: 'Primero los jaques',
        text: 'En un mate en dos, la primera jugada suele ser un jaque o una amenaza que el rival no puede parar, y la segunda da el mate. Recorré los jaques y, para cada uno, mirá a qué casillas puede ir el rey.',
        challenge: choice('¿Qué suele hacer la primera jugada de un mate en dos?', ['Obligar al rival a una única respuesta', 'Cambiar damas', 'Retirar una pieza'], 0, 'Si la respuesta del rival es forzada, podés calcular el mate de la segunda jugada con seguridad.'),
      },
      {
        title: 'Cómo practicar',
        text: 'Si un jaque deja al rey una sola casilla, mirá si desde ahí hay mate. Contá siempre las casillas libres del rey.',
      },
    ],
    exercises: lichess('mateIn2P', 'Probá los jaques: la respuesta del rival es forzada y la segunda jugada da el mate.', 8),
  },
]
