/**
 * La versión larga (`more`) de los ejercicios escritos a mano, por id. Los de Lichess usan la del tema (`THEME_MORE`).
 * Cada afirmación sobre casillas y piezas la comprueba `__tests__/exerciseMore.test.ts` con chess.js; el resultado
 * (ganar, tablas) lo verifica Stockfish en `lessons.test.ts`. Las explicaciones en sí no las verifica ningún programa: revisarlas.
 */
export const HAND_MORE: Record<string, string> = {
  'm1-pasillo':
    'El rey negro está en g8 y sus propios peones (f7, g7 y h7) le tapan la fila de adelante: no tiene ninguna casilla libre. La torre llega por la columna d, que está vacía, y da jaque desde d8; no hay ninguna pieza negra que la capture o la tape. Para que no te pase a vos, hacele una «ventanita» a tu rey (un movimiento de peón como h3) o dejá una pieza cuidando la última fila.',
  'm1-pastor':
    'Las blancas atacan f7 con dos piezas, la dama y el alfil de c4, y ahí solo lo defiende el rey. Por eso la dama puede capturar con jaque: el rey no puede recapturarla porque el alfil la protege, y no le queda ninguna casilla libre alrededor. f7 (y f2 para las blancas) es la casilla más débil al principio de la partida, porque solo la cuida el rey. Antes de mover, mirá siempre cuántas piezas atacan esa casilla y cuántas la defienden.',
  'm1-escalera':
    'Es la técnica de la escalera: una torre corta una fila entera y la otra da jaque en la siguiente. Acá la de h7 cubre toda la fila 7 y la de g8 da jaque en la fila 8, así que el rey negro de a8 no puede ir a a7, b7 ni b8. Con dos torres se empuja al rey hasta el borde, fila por fila, alternando los jaques. Sirve para cualquier final con dos torres contra el rey solo.',
  'm1-dama':
    'Con la dama y el rey contra el rey solo, el mate sale cuando tu rey ayuda a cubrir casillas y protege a la dama, como acá, con el rey en f7. Por eso el rey negro no puede capturarla. Ojo con el ahogado: si jugás Dg6, el rey negro no está en jaque pero tampoco tiene ninguna jugada legal, y la partida es tablas. Antes de mover, comprobá que le des jaque o que le quede al menos una jugada.',
  'm1-coz':
    'El rey negro está en h8, con su torre en g8 y sus peones en g7 y h7: él mismo se tapó todas las salidas. El caballo salta a f7 y da jaque; como el jaque de un caballo no se puede tapar y ninguna pieza negra puede capturarlo, es mate. Se llama «mate de la coz» (o mate ahogado). Cuidá que tu rey no quede encerrado en el rincón por tus propias piezas, y vigilá los caballos rivales.',
  'mc-anastasia-1':
    'El caballo de e7 cubre g8 y g6, el peón de g7 le tapa el paso al rey por delante y la torre da jaque por la columna h desde h3. El rey no puede quedarse en esa columna (h6 y h8 no sirven) ni ir a g8, g6 o g7, y nadie puede tapar ni capturar la torre. Es el mate de Anastasia. Para evitarlo, no dejes que un caballo rival se instale en e7 delante de tu rey enrocado.',
  'mc-anastasia-2':
    'Es la misma forma, pero del lado de la dama: el caballo de d7 cubre b8 y b6, el peón de b7 tapa al rey y la torre da jaque por la columna a desde a3. El rey de a7 no puede quedarse en esa columna (a6 y a8 no sirven) ni ir a b8 o b6, y en b7 está su propio peón. La torre de c8 no llega a defender. Buscá siempre qué casillas le quedan al rey antes de dar el jaque.',
  'mc-arabe-1':
    'El rey negro está en h8 y la torre llega a h7, a su lado. Normalmente el rey la capturaría, pero el caballo de f6 la protege. Además el caballo cubre g8 y la torre cubre g7, así que el rey no tiene adónde ir. Es el mate árabe: torre y caballo trabajando juntos contra un rey en el rincón.',
  'mc-arabe-2':
    'Es el mate árabe del lado de la dama: el rey está en a8 y la torre llega a a7, protegida por el caballo de c6. El caballo cubre también b8 y la torre cubre b7, así que el rey no tiene salida. Sin el caballo, la torre sola se perdería: el rey la capturaría. Cuando tengas torre y caballo cerca del rincón rival, buscá este patrón.',
  'mc-boden-1':
    'El rey negro está en c8 y las dos piezas que lo rodean, la torre de d8 y el caballo de d7, le tapan esas casillas. El alfil de f4 cubre b8 y c7, y el alfil que llega a a6 da jaque por la diagonal a6–c8. No hay forma de tapar la diagonal ni de capturar el alfil. Es el mate de Boden: dos alfiles en diagonales que se cruzan.',
  'mc-boden-2':
    'Es el mate de Boden del otro lado del tablero: el rey está en f8, con la torre en e8 y el caballo en e7 pegados. El alfil de c4 cubre g8 y f7, y el que llega a h6 da jaque por la diagonal h6–f8. El rey no tiene casillas libres ni nadie puede capturar el alfil. Para no caer, no dejes a tu rey rodeado de tus propias piezas y con dos diagonales abiertas.',
  'sq-1':
    'La regla del cuadrado: imaginá un cuadrado cuyo lado es la cantidad de casillas que le faltan al peón para coronar, a partir de la casilla del peón. Acá al peón de a4 le faltan tres jugadas, así que el cuadrado va de a4 a d1. Si el rey entra en el cuadrado cuando le toca mover, alcanza al peón; si queda afuera, el peón corona. El rey de e1 está justo afuera, pero como te toca a vos, Rd1 o Rd2 lo meten adentro.',
  'sq-3':
    'Al peón de a3 le faltan dos jugadas, así que el cuadrado va de a3 a c1. El rey de d1 está afuera, pero te toca mover y con Rc1 o Rc2 entrás en el cuadrado. Desde ahí llegás a b2 a tiempo: aunque el peón corone en a1, el rey lo captura. Antes de mover, contá cuántas jugadas le faltan al peón y trazá el cuadrado.',
  'sq-7':
    'Al peón de g3 le faltan dos jugadas, así que el cuadrado va de e3 a g1. El rey de e1 está en el borde del cuadrado, pero eso solo alcanza si te acercás: con Re2 o Rf1 llegás a tiempo, mientras que alejarte (por ejemplo a d2) lo deja afuera. Con el rey en el borde del cuadrado no podés perder tiempo: cada jugada tiene que acercarlo al peón.',
  'op-1':
    'Desde d6 el rey blanco controla e6 y e7, así que el rey negro no puede acercarse al peón de e5 por esas casillas. En los finales de rey y peón la idea es siempre la misma: el rey va primero y el peón lo sigue, cubierto por el rey. Lo mismo vale al revés: cuando defendés, buscá impedir que el rey rival llegue primero a esas casillas.',
  'op-2':
    'El rey negro de d5 ataca al peón de e5. Con Rf6 el rey blanco lo protege y, además, controla e6 y e7, por donde el negro intentaría pasar. Primero asegurá el peón con tu rey y recién después pensá en empujarlo: un peón sin protección en un final suele perderse.',
  'op-3':
    'Desde d5 el rey blanco protege el peón de e4 y controla e5 y e6, así que el rey negro de f6 no puede acercarse al peón por delante. La idea es siempre la misma: el rey va primero y el peón lo sigue, cubierto por el rey. Antes de empujar el peón, preguntate quién controla las casillas de adelante.',
  'hd-1':
    'El que defiende tiene que poner su rey frente al peón, no al costado. Desde f6 el rey negro controla e5 y e6, las dos casillas que siguen al peón de e4; mientras las controle, al peón le cuesta avanzar. Para defender un final de rey y peón, buscá siempre ocupar o controlar las casillas de adelante del peón.',
  'hd-2':
    'Desde f7 el rey negro controla e6, e7 y e8: toda la columna por donde el peón de e5 tiene que avanzar. Quedarse de costado, en g6, lo deja lejos de esas casillas. Defender es cuestión de ubicar el rey frente al peón y no perderlo de vista.',
  'hd-3':
    'Desde d7 el rey negro controla e6, e7 y e8, la columna del peón de e5, aunque el rey blanco esté cerca en g4. Esa es la jugada que salva la partida: adelantarse al peón alcanza para hacer tablas. Antes de mover el rey, preguntate qué casillas de la columna del peón vas a controlar desde la nueva casilla.',
  'tp-1':
    'El peón negro de b2 da jaque a tu rey en c1 y además ataca la torre de a1. Tu rey tiene que moverse, y la casilla que salva es b1: desde ahí, si el peón corona capturando la torre en a1, la recapturás. Quedan los dos reyes solos y la partida es tablas. Con el rey en d1 el peón corona sin que puedas capturarlo y perdés.',
  'tp-2':
    'El peón negro de g2 da jaque a tu rey en f1 y además ataca la torre de h1. Tu rey tiene que moverse, y la casilla que salva es g1: si el peón corona capturando la torre en h1, recapturás con el rey. Quedan los dos reyes solos y la partida es tablas. Es la misma idea del ejercicio anterior, del otro lado del tablero.',
  'tp-3':
    'El rey negro está en d3, lejos del peón de a2, así que nadie lo defiende. Tu torre de a1 ya lo ataca por la columna a y la puede capturar de inmediato. Después queda torre contra rey solo, que es una posición ganada. Si el rey negro estuviera pegado al peón, la cuenta sería otra.',
  'ob-1':
    'Los peones negros de d4 y e3 están en casillas negras, igual que su alfil de f8. Desde f3 tu rey cubre e2, que es blanca: ese alfil nunca la va a poder atacar. Si el peón avanza a e2, lo capturás. Con dos peones de menos, la partida es tablas porque los peones no pueden pasar.',
  'ob-2':
    'El alfil se planta en b3, justo delante del peón de b4, y desde ahí también cubre a2. Los dos peones quedan frenados. La casilla b3 es blanca y el alfil negro de c1 corre por las negras, así que no puede echarte. El único que podría molestar es el rey, y el tuyo, en d4, está cerca para defender.',
  'ob-3':
    'El peón de a3 está atacado por tu alfil de d6 y no lo defiende nadie. Después de capturarlo queda un solo peón, el de b3, y el alfil desde a3 cubre b2. Si el peón avanza, lo capturás aunque te cueste el alfil: rey y alfil contra rey solo es tablas. Contra un último peón, el alfil siempre puede valer medio punto.',
  'ob-4':
    'El alfil negro de d2 ataca al peón de a5, que está en casilla negra. En a6 pisa una casilla blanca y ese alfil ya no lo puede tocar. Tampoco llega a cubrir a7 a tiempo, porque tu propio peón de d4 tapa la diagonal que va de g1 a a7. El rey negro está en f6, demasiado lejos, y el peón corona.',
  'ob-5':
    'El alfil negro de c4 ataca al peón de b5, que está en casilla blanca. Al avanzar a b6 pasa a una casilla negra, fuera de su alcance, y además lo protege tu alfil de a5. Ahora hay dos peones en la sexta y el rey negro de e6 no puede frenarlos a los dos. Cuando un alfil rival ataque tu peón, fijate si un paso adelante lo cambia de color.',
  'ob-6':
    'Tus peones de g5 y h6 están en casillas negras, y el alfil negro de b1 vigila g6, que es blanca. Con el rey en h5 cubrís g6 y el avance del peón queda apoyado. Si el alfil lo captura ahí, recapturás con el rey y el otro peón sigue vivo. Si perdés un tiempo, el rey negro de d6 llega a frenarlos: por eso el rey va primero.',
  'sp-1':
    'Dar jaque en a8 tienta, pero el rey sale por h7 y no ganaste nada. En a7 la torre ataca el peón de c7, que no defiende nadie. Si las negras lo cuidan con la torre en d7, avanzás el peón a b6 y lo atacás por segunda vez. El peón de c7 no puede capturar en b6, porque dejaría su torre sin protección frente a la tuya.',
  'sp-2':
    'Desde b7 la torre ataca dos peones a la vez, el de a7 y el de h7, y las negras no pueden cuidar los dos. Además el rey negro de e8 queda encerrado en la última fila: solo puede ir a d8 o f8. Es el doble trabajo típico de la séptima: comer peones y encerrar al rey. Primero ubicá la torre; los peones caen después.',
  'sp-3':
    'Con las dos torres en la séptima, la primera captura en g7 con jaque y la otra la defiende desde b7. El rey solo puede ir a h8, porque su propia torre le tapa f8. Después la torre captura en h7, otra vez con jaque, y el rey vuelve a g8. Entonces la segunda torre llega a g7 y es mate.',
}
