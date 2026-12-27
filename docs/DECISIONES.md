# Decisiones y supuestos

## H0
- **Licencia GPL-3.0-or-later** desde el inicio, porque en H2 se empaqueta Stockfish (GPL-3).
- **Notación figurativa** (♘f3) en la UI: es la que se ve en Lichess y no depende del idioma
  (la española R/D/T/A/C no se usa online). Internamente se guarda SAN inglés y jugadas from/to.
- **Estado de partida = posición inicial + lista de jugadas**, y la vista se deriva con
  `replay()`. Así funcionan deshacer y la triple repetición (que necesita historia).
- **(Reemplazado en H36: solo clic-clic.)** El tablero aceptaba clic-clic y arrastre. Clic-clic es más cómodo con una mano en el celular.
- **Coronación con selector** (no se corona dama automáticamente: la subpromoción es parte de la táctica).
- **Colores del tablero gris azulado** (alto contraste, cómodo en claro y oscuro).
- **Tema claro/oscuro según el sistema**, sin selector manual por ahora.
- **CSP sin 'unsafe-inline'**: los estilos dinámicos del tablero se aplican por CSSOM (React),
  que la CSP no bloquea. Verificado en el build sin violaciones.
- **El SW pide confirmación para actualizar** (banner) en vez de recargar solo en medio de un ejercicio.
- **El usuario de Lichess es un ajuste opcional** (H2), no se escribe en el código.

## H1
- **Subset de puzzles de Lichess (CC0)**: 20.458 puzzles entre 400 y 2400, filtrados por
  RD ≤ 80, popularidad ≥ 80 y ≥ 300 partidas jugadas. Por franja de 100 puntos se toman los
  450 más jugados + los 50 más jugados de cada tema (cobertura de temas en todos los niveles).
  Se versiona la salida (2,3 MB, `public/puzzles/`), no la base cruda. Un test reproduce
  la solución de cada puzzle con chess.js.
- **Descompresión**: la base usa zstd *seekable* (un frame "skippable" al inicio) que el
  zstd de Node 22 no lee. Se descomprime con `zstd -d --long=31` o con Python `zstandard`.
- **31 temas propios** (máscara de bits de 32 bits) que agrupan los de Lichess; el orden de
  `src/content/themes.json` define los bits y no se puede reordenar sin regenerar los puzzles.
- **Rating Glicko-2** (τ = 0,5), inicial 1300 ± 300: por debajo de 1200 online el rating de
  puzzles suele estar en 1100–1400. RD acotado a [45, 350] para que siga moviéndose.
  Se muestra "?" mientras RD > 110 (provisional). Los primeros puzzles mueven mucho el rating.
- **Se puntúa al primer error** (o pista/solución) y no se espera al final: así "Siguiente"
  no sirve para esquivar un fallo. Después del error se puede seguir intentando.
- **Mate alternativo vale**: como en Lichess, cualquier jugada que da mate es correcta.
- **Ventana de selección** de −75 a +150 respecto del rating (un poco por encima, para que
  cueste), que se agranda si no hay candidatos. No se repiten puzzles ya intentados.
- **Repaso espaciado tipo Leitner** solo para puzzles fallados: 1, 3, 7, 16, 35 días;
  fallar vuelve a la caja 0; acertar en la última caja lo retira. Los repasos no cambian
  el rating. La tarjeta guarda una copia del puzzle para no depender de los chunks cargados.
- **El rating y los temas del puzzle se muestran recién al terminar**, para no sesgar.
- **Backup JSON** (export/import con validación zod) en Ajustes: los datos viven solo en
  IndexedDB y el navegador puede borrarlos.
- **Entorno de Claude Code "ChessBro"** con acceso a `database.lichess.org` y `lichess.org`.

## H2
- **Stockfish 19 lite single-thread** (1,8 MB, GPL-3) versionado en `public/engine/` con su
  licencia, en vez de depender del paquete npm (205 MB por todas las variantes). Corre en un
  Web Worker; la CSP suma `'wasm-unsafe-eval'`. Se precachea: funciona offline.
- **Profundidad 14** por posición (~0,1–0,2 s en desktop; estimado ~1 s en un celular medio,
  ~30–90 s por partida). Se puede cancelar. Las evaluaciones se guardan para no recalcular.
- **Importación desde Lichess**: `GET /api/games/user/{usuario}` en ndjson, últimas 20
  partidas blitz/rápidas/clásicas/correspondencia (sin bullet: demasiado rápido para aprender).
  No necesita token. La CSP suma `connect-src https://lichess.org`.
  **No se pudo probar contra Lichess real desde el entorno de desarrollo** (la exportación
  de partidas responde 404 a ese servidor aunque el resto de la API funciona); se probó con
  respuestas simuladas con el formato de la especificación OpenAPI oficial.
- **Clasificación de errores**: umbrales de Lichess sobre probabilidad de ganar (10/20/30
  puntos = imprecisión/error/error grave). Tipo, en orden de prioridad: permitiste mate,
  se te pasó un mate, pieza colgada (el rival gana ≥ 2 puntos de material en 3 jugadas,
  empezando con una captura), táctica no vista (la mejor jugada era jaque o captura y ganaba
  material o ≥ +3), apertura (jugada ≤ 12), final (material sin peones ≤ 26), posicional.
  Son heurísticas: aciertan en lo grueso, no en cada caso.
- **Solo los errores tácticos graves (error y error grave) se vuelven ejercicios**: tienen una
  respuesta clara. Los de apertura/posicionales/finales se muestran en la partida pero no
  entran al repaso. Los ejercicios vencen el mismo día, para practicarlos en caliente.
- **En los ejercicios de partidas propias se aceptan alternativas**: si la jugada no es la del
  motor, se evalúa con Stockfish (profundidad 12) y vale si pierde < 10 puntos de probabilidad
  de ganar respecto de la mejor.
- **Diagnóstico sin test aparte**: la fase provisional del rating de puzzles (RD > 110, ~20–30
  puzzles) cumple la función del test de ubicación. La banda actual es la más baja cuyos
  criterios medibles no se cumplen; hacen falta ≥ 5 partidas analizadas para el criterio de
  errores graves. Los criterios que la app todavía no mide (finales contra el motor) se
  muestran como pendientes y no bloquean.
- **Backup v2** incluye partidas, análisis y ajustes; sigue importando backups v1.
- Cambiar de modo (nuevos/repaso) o de tema carga otro puzzle al instante.

## H3
- **Dos tipos de ejercicios en las lecciones**: los *tácticos* (horquilla, clavada, descubierta…) salen de
  puzzles de Lichess elegidos por `scripts/build-lesson-puzzles.mjs` (los más populares y fáciles de cada
  tema, un solo motivo por puzzle, sin repetir entre lecciones); los de *mates y finales* están escritos
  a mano y los verifica un test con Stockfish.
- **Verificación con el motor de los ejercicios escritos a mano** (`src/test/verifyExercise.ts`): para cada
  posición evalúa TODAS las jugadas legales (profundidad 12) y exige que `accept` sea exactamente el conjunto
  de jugadas buenas (< 8 puntos de probabilidad de ganar menos que la mejor; para mate en n, las que dan
  mate en ≤ n). Si el motor encuentra otra jugada tan buena, el test falla: o se agrega a `accept` o se cambia
  la posición. Los mates en 2+ exigen clave única. Así nunca se marca como error una jugada correcta.
- **Las respuestas del rival en los ejercicios de finales son ilustrativas**: se muestra la línea del motor,
  pero el ejercicio es de una jugada (la clave).
- **`validateFen` ahora rechaza posiciones ilegales** (el bando que no mueve está en jaque), que chess.js
  acepta. Salió de un error propio: tres ejercicios de oposición tenían el rey negro en jaque con las blancas
  a mover y el motor los evaluaba igual.
- **Finales jugables contra el motor**: el rival juega a profundidad 10 y se calcula en el teléfono. Los
  límites de jugadas (25 dama, 29 torre, 40 rey y peón, 30 para salvar tablas) se comprobaron con una
  simulación motor contra motor en los tests. Mate de torre "en menos de 30 jugadas" = 29 jugadas propias.
- **Pistas en finales**: muestran la mejor jugada del motor (profundidad 12) pero la partida deja de contar
  para el progreso (el criterio del diagnóstico usa solo victorias sin pistas).
- **Diagnóstico**: el criterio "mate de torre en < 30 jugadas" de la banda 1100–1400 ahora se mide con el
  mejor resultado sin pistas del final de torre. Lucena/Philidor siguen pendientes hasta H5.
- **Lecciones de lectura sin ejercicios** (apertura, mate de dama/torre) se marcan como terminadas al leerlas.
- **No se implementaron** "Cálculo: jaques, capturas, amenazas" ni "Repertorio mínimo" como lecciones: la
  primera ya está en *Chequeo de seguridad*; el repertorio es H4.
- **La barra de navegación** pasó a: Inicio · Lecciones · Táctica · Partidas · Ajustes. El tablero libre
  se abre desde Inicio.

## Clases lúdicas (entre H3 y H4)
- **Pedido**: lecciones nuevas hasta 1400 que sean lúdicas y pedagógicas, usando información de internet.
  Se eligió: historias y personajes, mini-juegos en el tablero, desafíos con estrellas y rachas, y
  adivinanzas; fuentes cualesquiera, reescritas.
- **Cómo se usó internet**: se hicieron búsquedas web para contrastar los conceptos (estructura de
  peones, alfil bueno/malo y avanzadas, columnas abiertas y séptima fila, desarrollo y tempo, cambios
  cuando se va ganando, seguridad del rey). Solo se leyeron los resúmenes de la búsqueda, no las páginas
  completas. Se tomaron las ideas en las que coinciden varias fuentes y **se descartaron las cifras sueltas**
  (por ejemplo, "el par de alfiles vale cinco peones"), que son reglas empíricas. **Todo el texto es propio**;
  los enlaces de "Para seguir leyendo" son lecturas relacionadas, no material copiado.
- **Siete lecciones nuevas**: La balanza de las piezas, La carrera del desarrollo (banda 800–1100); Los
  peones, El alfil/el caballo y su balcón, La torre pide columnas abiertas, El refugio del rey, Cómo cerrar
  una partida ganada (banda 1100–1400). Cada una trae historia con personajes y 3 a 5 desafíos.
- **Tres tipos de desafío, todos verificables**:
  - *Tocar casillas* (mini-juego): la respuesta sale de funciones puras con tests
    (`engine/structure.ts`: aislados, doblados, pasados, piezas colgadas, avanzadas, columnas abiertas,
    alfil malo, piezas sin desarrollar). El test exige que la respuesta que escribí coincida con la calculada.
  - *Elegir jugada*: Stockfish verifica que la respuesta es buena y que cada distractor es claramente peor
    (≥ 12 puntos de probabilidad de ganar). Solo se usa donde la diferencia es objetiva (regalar material,
    dejarse mate): **no se pueden "verificar" preguntas de estilo** como "¿cuál desarrolla mejor?".
  - *Opción múltiple*: para conceptos que no se pueden calcular (valores aproximados, planes). Las
    respuestas vienen de lo que coincide en varias fuentes y se redactaron con las salvedades del caso
    (por ejemplo, que cambiar piezas cuando se va ganando solo sirve si el final resultante se gana).
- **El verificador encontró un error mío**: en la defensa contra el mate del pastor yo había puesto ...♘f6
  como respuesta correcta; es justo la jugada que permite ♕xf7 mate. Las buenas son ...♕e7 y ...g6.
- **Definiciones simplificadas, dichas como tales en la lección**: "alfil malo" = 4 o más peones propios en
  el color de su casilla y ≤ 5 jugadas posibles; "pieza colgada" = atacada y sin defensa, o atacada por una
  pieza de menor valor (no considera clavadas ni rayos X); "avanzada" = casilla vacía en la 4.ª–6.ª fila
  (desde cada bando), defendida por un peón y que ningún peón rival puede atacar.
- **Estrellas**: 3 sin errores; 2 si los errores no pasan de uno cada cuatro desafíos (mínimo uno); 1 si hay
  más. Cada intento equivocado y cada "ver solución" cuenta. Se guarda la mejor marca. Las lecciones de pura
  lectura (apertura, mates de dama y torre) no tienen puntaje.
- **Racha**: días seguidos con alguna práctica (puzzle, ejercicio o desafío de lección, final). Sigue viva si
  practicaste hoy o ayer. Se guarda por día en Dexie v4 (`activity`), entra en el backup v4.
- **Bug del tablero encontrado probando**: al terminar de mover una pieza del rival en un final, mi script
  leyó el tablero a mitad de la animación; no era un error de la app, pero confirmó que el tablero necesita
  ~150 ms para estabilizarse tras cada jugada.

## H4
- **Repertorio elegido (mi recomendación, aceptada)**: con blancas 1.e4; con negras 1…e5 contra 1.e4,
  1…d5 contra 1.d4 y 1…e5 contra 1.c4. Criterio: pocas ideas, poca teoría, estructuras repetidas (Italiana
  tranquila, Alapin, Avance francés, Londres/Colle) y buen rendimiento a nivel 800–1600. 24 líneas: 13 con
  blancas y 11 con negras, de 5 a 9 jugadas propias cada una.
- **Qué NO cubre**: el Gambito de Rey, 1.d4 con ideas raras (Blackmar, Trompowsky…), 1.Cf3 que no transponga
  y la Siciliana con 2.c3 evitada por las negras con …e6 o …Cc6. Esas partidas se juegan con los principios
  de la apertura; si aparecen seguido en tus partidas importadas, se agregan líneas.
- **Verificación**: un test juega cada línea con Stockfish: ninguna jugada propia puede perder más de 8
  puntos de probabilidad de ganar respecto de la mejor, ninguna respuesta del rival puede regalar más de 15
  (si no, la línea enseña a ganarle a un rival que no existe) y la posición final tiene que ser sana
  (≥ −60 cp para quien la juega). Otro test comprueba que el repertorio no se contradiga (una sola jugada por
  posición y color). **El motor verifica las jugadas, no las explicaciones**: las ideas, planes y notas son
  texto mío, sin consulta a fuentes externas en esta etapa; conviene que los revises. Un error mío que
  salió en la revisión: había escrito que las negras "recapturan con el peón h" en el Londres (eso lo hacen
  las blancas).
- **Tarjetas de repaso**: una por cada posición en la que te toca mover. Dos líneas que llegan a la misma
  posición (transposición) comparten la tarjeta. Se crean al practicar una línea completa y vencen al día
  siguiente. Cajas de 1, 3, 7, 16 y 35 días como los puzzles, pero **nunca se "gradúan"**: una tarjeta
  dominada vuelve cada 35 días para no olvidar la línea.
- **El resultado de una tarjeta cuenta en el primer intento**: si fallás o pedís la respuesta, vuelve mañana
  desde la primera caja, aunque después encuentres la jugada. (Bug encontrado probando: antes de arreglarlo,
  una tarjeta fallada quedaba como vencida y sin fallo anotado.)
- **Practicar vs. estudiar**: *Estudiar* recorre la línea con la idea, el plan y las notas; *Practicar* te
  hace jugar tus jugadas contra las respuestas del rival de la línea. Una jugada legal pero distinta de la
  línea cuenta como error, aunque sea buena: el repertorio entrena una respuesta concreta.
- **Plan semanal**: las horas por semana (2 a 5, por defecto 3) fijan las metas: 12 puzzles por hora, 1–2
  lecciones, 1–2 líneas nuevas y 1–3 partidas lentas analizadas (30 min cada una). La semana va de lunes a
  domingo. Es una **guía**: nada se bloquea ni se penaliza si no se cumple.
- **"Para hoy"**: primero lo que vence (repertorio y puzzles fallados), después puzzles, lección, línea
  nueva y partidas. Se recorta al tiempo de una sesión (se tolera pasarse un 25 %); el resto queda en "si te
  queda tiempo". La próxima línea alterna de color según cuál tengas menos practicado.
- **Dexie v5** (`repcards`, `replines`) y backup v5, compatible con los anteriores.
- **Navegación**: el repertorio y el plan se abren desde Inicio (tarjeta "Para hoy" y módulos); la barra
  inferior sigue con cinco pestañas.

## Estilo de estudio: Juego o Serio
- **Pedido**: elegir al inicio entre "juego" y "serio". Se pregunta en la primera apertura (pantalla de
  bienvenida) y se puede cambiar en Ajustes. Se guarda en la tabla de ajustes y entra en el backup.
- **Juego** es lo que ya había: historias y personajes, adivinanzas, mini-juegos, estrellas y racha.
- **Serio** usa el mismo contenido (mismas posiciones, mismos ejercicios, mismas respuestas) con otro registro:
  - Las siete lecciones lúdicas tienen una versión técnica (`src/content/lessonsSerias.ts`): sin personajes
    ni metáforas, con títulos como "Estructura de peones" o "Convertir una ventaja".
  - Los desafíos pasan a llamarse "Ejercicio" y la devolución es "Correcto." / "Incorrecto.".
  - No se muestran estrellas, rachas ni emojis. **Se siguen registrando por debajo**: si cambiás a Juego, las
    estrellas y la racha ya están. El plan semanal y el avance de las lecciones se muestran igual.
- **Lo que no cambia con el estilo**: las lecciones de la banda 800–1400 anteriores a las lúdicas (mates,
  horquilla, clavada, finales…) ya estaban escritas en un registro neutro y se muestran igual en ambos
  estilos. Los puzzles, los finales, el repertorio y el análisis de partidas tampoco cambian.
- **Un test** exige que cada versión seria tenga un texto por cada paso, que no queden personajes ni metáforas
  lúdicas, y que las posiciones y respuestas sean idénticas a las de la versión juego.
- **Regla para el contenido nuevo (H5)**: toda lección con tono lúdico debe traer también su versión seria.

## H5
- **Contenido de las bandas 1400–1600 y 1600–1800**: seis lecciones nuevas, cada una en estilo Juego y Serio.
  1400–1600: la posición de Lucena, la defensa Philidor y torres activas (regla de Tarrasch).
  1600–1800: calcular con método, profilaxis y transición del medio juego al final.
  Los conceptos se contrastaron con fuentes (Wikipedia, Chess.com, ChessBase, Chess Programming y artículos sobre
  cálculo y profilaxis), que figuran en "Para seguir leyendo". El texto es propio; **la explicación de cada
  lección no la verifica ningún test**, solo las posiciones, los ejercicios y las adivinanzas de jugadas.
- **Lucena y Philidor son finales jugables, no ejercicios de una jugada.** Probé posiciones con el motor y en las dos
  hay muchas jugadas que mantienen el resultado, así que no existe "la jugada clave" única que enseñan estas
  técnicas (son varias jugadas de técnica). Para practicarlas hay finales contra Stockfish y las lecciones explican
  el método (el puente; la muralla en la sexta y los jaques desde atrás).
- **Objetivo nuevo "coronar"** (`promote`): se gana al coronar y conservar la dama después de la respuesta del rival,
  en 25 jugadas como máximo; se pierde si capturan el peón o se acaban las jugadas. No exige usar el "puente": el
  motor, jugando de blancas, corona por otro camino (cambio de torres). Lo que se verifica es la coronación, no la
  técnica; la técnica la explica la lección.
- **Error propio con el motor como juez**: mi primera posición de Lucena tenía el rey negro en d8, demasiado cerca;
  no es la de Lucena y el motor no la ganaba con 18 de profundidad. La posición canónica (rey negro en f7, cortado
  por la torre de e1) sí se gana. La prueba de motor contra motor lo detectó.
- **Explicaciones de las adivinanzas de cálculo, comprobadas contra la línea real**: escribí las explicaciones antes
  de mirar las variantes; al verificarlas corregí la de ♗d5 (no ataca la torre: es un desvío, ♗d5 ♖xd5 exd5).
- **Diagnóstico**: los criterios de la banda 1400–1600 ("ganar y defender Lucena/Philidor contra el motor") ya se miden:
  hace falta una victoria sin pistas en cada final. Dejan de ser "pendientes".
- **Repertorio ampliado a 31 líneas** (16 con blancas, 15 con negras): Pirc, Alapin contra …e6 y …Cc6, Gambito de Rey
  rehusado, Gambito Evans, Londres con 2.Af4 y Gambito de Dama con 2.Cf3. **Se descartó Dos Caballos (3…Cf6)**:
  contradecía la decisión del repertorio de responder 3.Ac4 con …Ac5, y el test de consistencia lo detectó. Esto es
  una decisión de repertorio, no un error del motor: si querés jugar Dos Caballos, hay que cambiar las líneas del
  Giuoco, no sumar otra.
- **Prueba de punta a punta sin conexión** (`scripts/e2e-offline.mjs`, con Playwright): abre la app con red, espera
  al service worker, corta la red y recorre 15 pantallas a 360 px sin desborde horizontal, juega contra Stockfish
  desconectado, resuelve un puzzle, un mini-juego, practica una línea del repertorio, exporta un backup y verifica el
  modo oscuro y la ausencia de errores de consola. **No corre en el CI** (necesita Chromium); se corre a mano.
- **Pulido**: título agregado al tablero libre (era la única pantalla sin encabezado); el plan semanal ya no usa
  palabras del estilo Juego en el estilo Serio; el diagnóstico ya no muestra paréntesis anidados.
- **Lo que no se probó**: la importación real desde Lichess (el entorno de desarrollo no puede llegar a la exportación
  de partidas), el rendimiento del análisis en un teléfono real y la instalación como app en iOS/Android.

## Primeros pasos, aperturas desde cero e ícono nuevo
- **Pedido**: (1) empezar desde más atrás (500–600 de Elo en Chess.com), (2) enseñar aperturas, (3) un ícono menos
  negro, más divertido y lindo.
- **Punto de partida a elegir** (segundo paso de la bienvenida, cambiable en Ajustes): *Recién empiezo*, *Hasta 800*,
  *800–1200*, *Más de 1200*. Define el rating inicial de puzzles (600, 800, 1100, 1400), desde qué banda se evalúa
  el diagnóstico y con qué lección arranca el plan. **Los Elo son orientativos**: Chess.com, Lichess y los puzzles
  miden en escalas distintas; el rating de puzzles se ajusta solo con los primeros 20–30 resultados.
  Quien ya conoce las reglas ("Hasta 800") arranca en "No regalar piezas"; las lecciones de reglas siguen en la lista.
- **Banda nueva 400–800** (primeros pasos), con criterios de salida: puzzles ≥ 950, menos de 2,5 errores graves por
  partida y mate de dama y rey en 25 jugadas. Se reubicaron en ella las lecciones que más suben a ese nivel:
  chequeo de seguridad, la balanza de las piezas, mate en 1, desarrollo, principios de apertura y mate de dama.
- **Seis lecciones nuevas**, cada una en Juego y Serio: el movimiento de cada pieza, jugadas especiales (enroque, al
  paso, coronación), jaque / mate / tablas, tu primera apertura (la Italiana, paso a paso con el porqué de cada
  jugada), aperturas con negras y trampas frecuentes (mate del loco, mate del pastor y su defensa, trampa de Légal).
- **Todo lo verificable se verifica por código**: las casillas de "a dónde puede ir esta pieza" salen de las jugadas
  legales de chess.js (incluidos el enroque y la captura al paso); un test comprueba con chess.js que una posición es
  de jaque, mate o ahogado cuando una pregunta lo afirma; las adivinanzas de jugadas (mate del loco, del pastor,
  Légal y el mate del pasillo) las verifica Stockfish. Las dos variantes de la trampa de Légal que cité en la
  explicación se comprobaron una por una con chess.js (la mía decía otra cosa sobre una de ellas).
- **Repertorio "para empezar"**: 8 líneas marcadas (4 por color: Italiana ×2, Escandinava y Moderna con blancas;
  Giuoco ×2, Colle y Londres con negras). Aparecen primero y el plan las sugiere antes que el resto.
- **Bug mío, atrapado por un test**: al hacer que el rating inicial dependa del nivel, `recordAttempt` pasó a leer la
  tabla de ajustes dentro de su transacción sin incluirla, y el primer puzzle de un usuario nuevo habría fallado.
  Quedó arreglado y con un test.
- **Otro defecto real, atrapado por la prueba sin conexión**: varias lecciones nuevas mostraban dos tableros iguales
  (el diagrama del paso y el del desafío). Ahora solo se ve el del desafío cuando comparten posición.
- **Ícono nuevo** (`scripts/gen-icons.mjs`, que dibuja el SVG y genera los PNG): un peón sonriente con mejillas rosas
  sobre un degradé violeta–rosa, con destellos y un toque de tablero. La variante "maskable" (para Android) y la de iOS
  van sin esquinas y con el personaje más chico para que el sistema las recorte sin cortarlo. El color de la barra del
  navegador y de la pantalla de carga pasó de negro a violeta (#7B5CFA) y lavanda (#F4EEFF).

## H7: ícono verde, Chess.com y aperturas
- **Ícono**: tablero verde y negro (8×8) con un rey blanco-crema al frente (`scripts/gen-icons.mjs`). La variante
  maskable y la de iOS van sin esquinas y con el dibujo más chico. Colores de la app: verde #1F8A3F de barra y negro
  #101311 de pantalla de carga. Los colores de la interfaz (acento violeta) no cambiaron.
- **Chess.com** (`src/data/chesscom.ts`): API pública (`api.chess.com`, CORS abierto), sin clave. Se pide la lista de
  meses y se baja de a un mes por vez (de atrás para adelante, hasta 4) para no pasarse del límite. Las partidas
  vienen en PGN: se limpian comentarios, relojes y numeración y se convierten a UCI como las de Lichess. Se ignoran
  variantes (`rules ≠ chess`), el bullet y las de menos de 4 jugadas. El id es `cc-<número de partida>` y los registros
  nuevos llevan `source` (las anteriores, sin `source`, son de Lichess). `https://api.chess.com` se agregó al CSP.
  Probado contra la API real (62 de 62 partidas de un mes se convirtieron) y con un fixture de partidas reales.
  Un navegador no puede poner `User-Agent`; la API lo pide solo en ráfagas, y la app no hace ráfagas.
- **Análisis en lote**: "Analizar pendientes" corre Stockfish sobre hasta 5 partidas sin analizar, con progreso y
  cancelación; cada error grave sigue convirtiéndose en ejercicio de repaso.
- **Aperturas** (`content/openings.ts`): 23 familias con idea, planes, errores típicos, trampa verificada (tests con
  chess.js, incluido el mate de Légal) y enlace a las líneas del repertorio. Las explicaciones no las verifica ningún
  programa. "Tus aperturas" agrupa tus partidas por familia (reconocida por el nombre en inglés que ponen Chess.com y
  Lichess) y bando, con ganadas/tablas/perdidas y errores graves en las primeras 10 jugadas de las analizadas. Lo que no
  cae en ninguna familia se agrupa por el nombre original.

## H8: análisis más exigente y explicaciones con voz
- **Análisis (cambio de reglas)**: el usuario vio un solo error y precisiones de 90 % o más. Se calibró contra la
  precisión que Chess.com informa por partida (6 lados de 3 partidas reales, Stockfish a profundidad 12): el promedio
  simple de la precisión por jugada daba en promedio +11 puntos de más (RMSE 13,5); la media armónica queda sin
  sesgo (+0,6; RMSE 7,8). Ahora la precisión es la media armónica, y los umbrales de error pasaron de 10/20/30 a
  **5/10/20** puntos de probabilidad de ganar (imprecisión / error / error grave), parecidos a las bandas de Chess.com.
  Limitación: son pocas partidas (Chess.com solo informa la precisión de las que se revisan), así que es un ajuste
  razonable, no una réplica de su fórmula. La app no iguala el número de Chess.com.
- **Recálculo**: las partidas ya analizadas se recalculan una vez al abrir la app con las evaluaciones guardadas
  (`refreshAnalyses`, setting `analysisRules`), sin volver a correr Stockfish; si aparecen errores tácticos nuevos,
  se agregan al repaso.
- **Comentarios de errores** (`engine/commentary.ts`): plantillas en español por tipo de error con tu jugada, la que
  prefería el motor y los puntos perdidos. No son un modelo de lenguaje: no inventan variantes.
- **Voz** (`lib/speech.ts`, `ui/Speak.tsx`): `speechSynthesis` del navegador, sin conexión ni dependencias. `engine/speak.ts`
  traduce la notación para que se lea bien ("Cf3" → "caballo f3", "O-O" → "enroque corto", emojis fuera). Botón
  "Escuchar" en comentarios de partidas, pasos de lecciones, explicaciones de desafíos y ejercicios, notas del
  repertorio, aperturas y resultado de táctica. En Ajustes: "Leer las explicaciones solo" (apagado por defecto) y
  prueba de voz. La calidad depende de las voces del teléfono; si no hay voz en español se avisa.

## H9: comentarios de entrenador y elección de voz
- **Comentarios** (`engine/commentary.ts`, `features/games/Coach.tsx`): cada error abre una conversación: arranca con
  "¿Qué pasó?" y podés preguntar "¿Por qué fue malo?", "¿Qué debí jugar?", "¿Qué quería el rival?" y "¿Cómo lo
  evito?", o pedir "Decímelo de otra forma" (cambia la redacción). **No es un modelo de lenguaje**: son plantillas con
  muchas variantes, completadas con hechos calculados con chess.js sobre la posición (qué pieza quedó atacada y sin
  defensa, si la mejor jugada captura, da jaque, enroca o pone a salvo algo, qué atacaba la última jugada del rival).
  Es determinístico (mismo error y semilla → mismo texto). Un LLM de verdad requeriría red y una clave de API, y rompería
  el "sin conexión"; por eso no se usa. Límite honesto: los hechos son simples (no ve clavadas, tenedores ni planes), y
  si el error no encaja en ninguno, usa una frase genérica del tipo de error.
- **Voces**: en Ajustes se elige la voz entre las del sistema (por defecto solo las de español; hay un check para ver
  todas), la velocidad (lenta a muy rápida) y la lectura automática. Se guardan en la tabla de ajustes
  (`voiceName`, `voiceRate`). Si la voz guardada desaparece, vuelve a "Automática". Las voces marcadas "necesita
  conexión" son de red: sin internet no suenan.

## H10: plan según tus errores
- **Patrones** (`engine/patterns.ts`): se agrupan por tipo los errores y errores graves (no las imprecisiones) de las
  últimas 10 partidas analizadas. Con menos de 3 partidas no se recomienda nada. El "punto débil" es el tipo más
  frecuente con al menos 0,3 por partida; lo posicional se muestra pero no se elige (no hay ejercicio que lo entrene).
- **Qué cambia en el plan**: aparece la tarea "Tu punto débil: …" (puzzles del tema que corresponde, o Aperturas para
  los errores de apertura) y se le descuentan 5 puzzles a la táctica común. Si hay una lección que lo trabaja y no está
  hecha, pasa a ser la lección sugerida ("Para tu punto débil"), salvo que sea de una banda más de una por encima del
  nivel de partida (por ejemplo, Oposición para quien arranca). En Plan hay una sección "Tus errores" con el reparto.
- **Correspondencia tipo de error → entrenamiento** (`FOCUS`): colgada → hangingPiece + Chequeo de seguridad; mate
  permitido → mateIn2 + Refugio del rey; mate no visto → mateIn2 + Mate en 2; táctica no vista → fork + Horquilla;
  apertura → principios + Aperturas; final → endgame + Oposición; posicional → Profilaxis. Un test comprueba que todas
  las lecciones y temas existen.
- **Límite**: la clasificación "Final" cuenta posiciones con poco material (≤ 26 de piezas no peón entre los dos), que
  incluye medios juegos simplificados; con pocas partidas, un tipo puede salir primero por azar.

## H11: aperturas a fondo
- **Alcance** (a pedido): las 10 aperturas principales (Italiana, Ruy López, Escocesa, Siciliana, Francesa, Caro-Kann,
  Escandinava, Gambito de Dama, Londres e India de Rey) con **3 líneas cada una**, 30 en total, y **una explicación
  por cada jugada** (también las del rival). El resto de la biblioteca queda como estaba (resumen, planes, errores,
  trampa). Las líneas son de 12 a 20 jugadas, hasta donde la teoría es estable para un nivel de 500–1200.
- **Estructura**: `content/deep/*.ts` (definiciones con notas por jugada y preguntas) → `content/openingLines.ts`. Cada
  línea es un `RepLine`, así que se estudia y se practica con la misma pantalla del repertorio y entra en el mismo
  **repaso espaciado**. Dentro de una apertura las líneas solo se separan por jugadas del rival (las del usuario no se
  contradicen); las tarjetas llevan el id de la apertura como prefijo para no chocar con las del repertorio. Un test
  comprueba legalidad, una nota por jugada, bando, ausencia de conflictos y que las tarjetas existan.
- **Verificación**: `DEEP=1 npx vitest run src/test/author5.test.ts` evalúa con Stockfish (profundidad 14) todas las
  líneas: ninguna jugada propia pierde ≥ 8 puntos de probabilidad de ganar ni ninguna del rival ≥ 15. Las 30 pasan.
  Antes de escribir las notas se probaron candidatas y se descartó una línea de la Escandinava (…Dd7 perdía 14).
  **Las explicaciones no las verifica ningún programa**; al releerlas encontré y corregí varias afirmaciones
  imprecisas (qué atacaba cada pieza, para qué servía c3 en la Italiana). Conviene que las lea alguien que sepa.
- **Ejercicios** por apertura (pestaña Ejercicios): "¿Qué jugás acá?" (10 posiciones al azar de tus líneas; lo que
  fallás vuelve al repaso si esa posición ya estaba), preguntas de concepto (opción múltiple, 1–2 por línea, con
  explicación) y ejercicios de trampa (Petroff, Légal, Noé y el Elefante: encontrá el golpe).
- **Pantalla**: la apertura se organiza en pestañas (Resumen, Líneas, Ejercicios) para que entre bien en el celular, y se
  reforzó el margen inferior (`env(safe-area-inset-bottom)`) por un corte que se vio en el teléfono. No pude reproducirlo
  en pantallas simuladas de 360 y 393 px, así que ese arreglo es preventivo.

## H12: app más simple y aperturas "vivas"
- **Menos pantallas** (a pedido: "menos pero más profundo"): la barra inferior pasó de 5 a **4 pestañas: Hoy, Aprender,
  Partidas y Ajustes**. *Hoy* es el plan (antes Plan + Inicio): arriba "Para hoy" con las tareas y plegado lo demás
  (esta semana, tus errores, tu banda, horas por semana). *Aprender* agrupa Lecciones y finales, Aperturas, Táctica y
  Tablero libre, con el camino 400 → 1800 plegado. Las rutas viejas siguen funcionando (`/plan` redirige a Hoy) y la
  pestaña correcta se marca activa en cada pantalla. Se eliminó la pantalla de módulos de Inicio.
- **Aperturas vivas** (`features/openings/`, `engine/sparring.ts`): cada apertura ofrece
  - **Entrenar · 5 min**: una partida contra el rival, 4 posiciones, 2 preguntas y una trampa, paso a paso;
  - **Jugar contra el rival**: las 3 líneas de la apertura forman un árbol; el rival sortea entre sus ramas (evita repetir
    la anterior en el mismo punto), a veces se desvía y se avisa ("El rival eligió otra variante: …"); en tu turno hay una sola
    jugada del libro (lo comprueba un test para las 10 aperturas). Al terminar, la línea queda practicada y sus
    posiciones entran en el repaso;
  - posiciones sueltas, preguntas y trampa, por separado.
  Límite: el rival solo se desvía entre las ramas escritas (3 por apertura); no improvisa jugadas nuevas, y si juegás algo
  fuera del libro se te dice que no es la jugada de la línea.
- **Menos texto, más tablero**: una nota corta aparece bajo el tablero con cada jugada (tuya y del rival), con voz si la
  activaste; la idea, los planes y los errores típicos quedan plegados.

## H13: aperturas a fondo, primera entrega (de varias)
- **Alcance acordado**: "las dos cosas, de a tandas": profundizar las 10 aperturas principales (más ramas, más largas) y
  después llevar las 13 restantes al mismo nivel. Contenido pedido: planes del medio juego, errores del rival y cómo
  castigarlos, y partidas de ejemplo. **Esta entrega** cubre las 10 principales; las otras 13 quedan para la siguiente.
- **Líneas**: de 30 a **39** (una más por apertura, salvo la Escocesa, cuyas candidatas no pasaron el control de
  Stockfish). Las nuevas se separan de las anteriores solo por jugadas del rival, para que el árbol de variantes siga
  teniendo una sola jugada tuya por posición (un test lo exige; ya atrapó una transposición en la Alapin).
- **Planes del medio juego** (`MoveItem` con `kind: 'plan'`): posiciones al final de las líneas donde elegís la jugada que
  sigue el plan; se aceptan alternativas que el motor también aprueba (`alt`). Verificado: respuesta con pérdida ≤ 2,5
  puntos de probabilidad de ganar y alternativas ≤ 3,5.
- **Errores del rival** (`kind: 'punish'`): 24 posiciones donde el rival cometió un error plausible de nivel 500–1200 y vos
  tenés que castigarlo. Las candidatas se buscaron probando con Stockfish **todas** las jugadas del rival en cada punto
  de las líneas (`src/test/explore2.test.ts`) y se descartaron los regalos de dama; después se fijó que el error del rival
  pierda al menos 4 puntos y que tu respuesta sea la mejor o casi.
- **Partidas de ejemplo**: 10, una por apertura, **armadas con Stockfish jugando contra sí mismo** (profundidad 12) a partir
  del final de una línea, y comentadas jugada a jugada en los momentos clave. **No son partidas reales** y la pantalla lo
  dice; así evito atribuir partidas a jugadores que no las jugaron. Los comentarios se limitan a lo que se ve en el tablero.
- **Dónde aparecen**: botones "Planes del medio juego", "Errores del rival" y "Partida de ejemplo" en cada apertura, y un
  plan y un error del rival dentro de la sesión de 5 minutos.
- **Herramientas de autoría nuevas** (se activan por variable de entorno): `explore.test.ts` (EXPLORE=1: evalúa posiciones y
  jugadas), `explore2.test.ts` (EXPLORE2=1: busca errores del rival), `linecheck.test.ts` (LINECHECK=1: valida líneas
  candidatas), `selfplay.test.ts` (SELFPLAY=1: continúa una línea con el motor) y `author6.test.ts` (EXTRAS=1: verifica los
  ejercicios y partidas ya escritos).
- **Pendiente**: las 13 aperturas restantes, más ramas en las 10 principales y partidas de ejemplo con más variedad.

## H14: aperturas a fondo, segunda entrega (las 11 que faltaban)
- **Alcance**: Evans, Cuatro Caballos, Apertura del Alfil, Vienesa, Gambito de Rey, Petroff, Philidor, Alekhine, Pirc/Moderna,
  Colle e Inglesa, al mismo nivel que las 10 anteriores. Quedan **sin líneas propias** las dos entradas genéricas ("Otras con
  1.e4" y "Otras con 1.d4"): no son aperturas sino un cajón para partidas que se salieron de la teoría.
- **Contenido**: 33 líneas nuevas (3 por apertura, **72 en total**), con una explicación por jugada, una pregunta cada una,
  22 ejercicios de plan, 14 de errores del rival y una partida de ejemplo por apertura (21 en total, todas armadas con el
  motor). Cada apertura ya tiene "Entrenar · 5 min", "Jugar contra el rival", posiciones, preguntas, planes, errores del
  rival y partida de ejemplo.
- **Cómo se eligieron las líneas**: se probaron 49 candidatas con Stockfish; las que tenían jugadas flojas se descartaron o
  se reemplazaron por continuaciones del propio motor. Un error mío que atrapó el test del árbol: dos líneas de la Cuatro
  Caballos, y dos de la Philidor, elegían jugadas *propias* distintas en la misma posición; se reemplazaron por ramas que
  se separan solo por jugadas del rival.
- **Planes**: salen de jugadas de las propias líneas (`planFrom`), así que la respuesta y su explicación ya estaban
  verificadas; el control de `EXTRAS=1` exige pérdida ≤ 2,5 puntos de probabilidad de ganar.
- **Errores del rival**: se buscaron con Stockfish probando todas las jugadas del rival en cada punto de las líneas
  (`ONLY=…` limita a ciertas aperturas) y se dejaron los más naturales (un peón que queda sin defensa, una pieza que
  abandona su función). Se descartaron dos con respuesta imprecisa (Inglesa …e4 y un plan del Evans).
- **Partidas de ejemplo**: siguen siendo del motor jugando contra sí mismo (no reales). En la del Gambito de Rey el control
  marca la propia jugada f4 (el motor la ve ~7 puntos peor que lo mejor); es coherente con la teoría del gambito, así que el
  umbral para jugadas propias en las partidas de ejemplo pasó de 6 a 8, igual que el de las líneas. La del Evans se recortó
  antes de una jugada floja.
- **Pendiente**: más ramas en cada apertura (hoy el rival se desvía entre 3 o 4 variantes) y partidas de ejemplo con más
  variedad. Las explicaciones siguen sin verificarlas ningún programa.

## H15: más ramas del rival
- **Qué**: 13 líneas nuevas (**85 en total**) en las 8 aperturas más comunes, para que al practicar contra el rival se
  desvíe más y no se repita tan seguido: Italiana (3…d6; Dos Caballos con …Ae7), Ruy López (5…Ac5; Cozio), Siciliana (3.Ab5+;
  Ataque Inglés), Caro-Kann (Panov; Dos Caballos), Londres (2…Cc6), Francesa (Tarrasch) y Gambito de Dama (3…a6; …Ag4;
  Cambridge Springs). Las ramas se separan de las anteriores **solo por jugadas del rival** (con negras, "del rival" son las de
  las blancas), así que el árbol sigue teniendo una sola jugada propia por posición; un test lo exige y atrapó dos
  intentos míos que no cumplían (la Siciliana con 2…Cc6 y la Francesa con 3…c5 elegían otra jugada propia).
- **Herencia de notas** (`content/deep/branches.ts`): cada rama solo escribe las notas de sus jugadas nuevas; las del
  comienzo compartido se heredan de otra línea de la misma apertura. Un error de cuenta lanza una excepción al cargar.
- **Verificación**: 18 candidatas probadas con Stockfish; pasaron 14 (la del Escandinava con …Dd6 y dos de Londres/Francesa
  se descartaron por jugadas flojas o ilegales). Las 85 líneas pasan el control `DEEP=1`.
- **Límite**: la Escandinava y las aperturas "de peón de rey/dama" genéricas no recibieron ramas nuevas. Las explicaciones
  siguen sin verificarlas ningún programa.

## H16: robustez (aviso de error en vez de pantalla en blanco)
- **Qué pasaba**: en React, si una pantalla lanza un error al dibujarse y nadie lo atrapa, se desmonta todo el árbol y queda la
  pantalla en blanco. Esa es la causa más probable de la pantalla en blanco vista una vez al analizar una partida, **pero no la
  pude reproducir ni confirmar**: lo que hice es cerrar los caminos que sí detecté.
- **`ui/ErrorBoundary.tsx`**: un límite de error por pantalla (se reinicia al cambiar de ruta, y la barra de pestañas queda
  fuera, así que siempre se puede salir) y otro alrededor de toda la app. Muestra qué falló, el texto del error y dos botones:
  Reintentar y Volver a Hoy. También `console.error` con la pila.
- **Motor** (`lib/stockfish.ts`): si el worker no carga o falla, antes el análisis se quedaba esperando para siempre ("Analizando
  0/N" sin salida). Ahora se rechaza con "No se pudo cargar el motor", se muestra en la partida y el reintento crea un worker
  nuevo. Es un camino real para una pantalla "muerta" en un celular (por ejemplo, un WASM que no se pudo descargar).
- **Detalle de partida**: una partida con jugadas ilegales ya no rompe la pantalla; avisa que no se puede reproducir. Mientras
  carga, muestra "Cargando…" en vez de nada (la app entera también, antes devolvía `null`).
- **Probado en el navegador** (Chromium, 360 px, sin service worker, datos sembrados en IndexedDB): partida con jugadas ilegales,
  registro sin jugadores (el límite de error lo atrapa, la barra sigue y cambiar de pestaña se recupera), motor bloqueado
  (aviso y reintento posible) y motor que vuelve (el reintento analiza). El e2e sin conexión completo pasa.
- **Sin cubrir**: no hay test automático del límite de error (el entorno de Vitest es Node, sin DOM; el script de prueba quedó
  fuera del repo). Tampoco se atacó la instalación en el Xiaomi ("No se pudo abrir la app") ni el corte inferior: no hay forma de
  probarlos acá.

## H17 (piloto): notas más vivas y presentación por jugada — solo la Italiana
- **Pedido**: releer las notas de las líneas buscando frases dudosas y hacerlas más estéticas, dinámicas y atrapantes, en texto y en
  pantalla. Acordado: **piloto con una apertura (Italiana, 6 líneas)** para ajustar el tono antes de seguir con las otras 20; un solo
  tono para los dos estilos (Juego y Serio), sin personajes ni emojis.
- **Guía de voz de las notas**: 1–2 frases cortas; tus jugadas dicen qué hacés y qué consigue (verbo + objetivo + consecuencia); las del
  rival dicen qué quiere o amenaza; solo afirmaciones que se ven en el tablero; nada de adjetivos vacíos ("natural", "sólido") sin motivo.
- **Presentación** (`ui/NoteCard.tsx`): tarjeta con barra de color (verde = tuya, ámbar = rival), número de jugada, etiqueta "Tu jugada" /
  "Rival", etiquetas leídas de la notación (Jaque, Mate, Captura, Enroque, Coronación; `engine/moveTags.ts`, con test), entrada animada
  (se apaga con "reducir movimiento"), flecha de la última jugada en el tablero y una barra de avance por la línea. Se usa en Estudiar,
  Practicar y Jugar contra el rival. No se tocaron las notas de partidas de ejemplo ni los ejercicios.
- **Errores encontrados al releer (Italiana)**: (1) …Ca5 / Ac2: decía "el alfil sigue activo" en c2, pero d3 le tapa la diagonal; ahora dice lo
  que sí pasa (esquiva el cambio y lo protege la dama). (2) …h6: decía que quitaba g5 al alfil y al caballo; con ♘bd2 jugado el alfil de c1 ya
  no ve g5, así que solo afecta al caballo (lo detectó la prueba con chess.js). (3) …a6 explicado como "preparar Aa7": no hace falta …a6 para
  eso; la idea es …b5. (4) 3…d6 decía que dejaba el alfil de c8 "algo encerrado": al revés, lo libera. (5) 5…Ae7 de la Húngara y varias notas
  de "más espacio" afirmaban más de lo que se ve.
- **Verificado con chess.js** (prueba descartable, no commiteada): defensores/atacantes de f7 y f2, la transposición it-c3/it-d3, Ac1 abierto
  tras d3, alfil de c8 libre tras …d6, protecciones de b3/c2/e6, torres conectadas, jugadas de Cd2. Las jugadas no cambiaron, así que los controles
  con Stockfish de las líneas siguen valiendo.
- **No verificado**: que 4.Cg5 sea "filosa y de mucha teoría" (conocimiento general, sin fuente consultada), que cada nota diga lo
  "mejor" posible (es redacción) y la presentación en un teléfono real (probada solo en Chromium a 360 px).

## H17 (2ª tanda): la Escandinava con la voz nueva
- **Alcance**: las 4 líneas de la Escandinava (con negras): notas, ideas y la explicación de una pregunta. Mismas jugadas: los controles con
  Stockfish no cambian. La presentación por jugada es la del piloto. Las ramas nuevas de la Escandinava (pendiente 3) siguen sin hacerse.
- **Errores encontrados al releer**: (1) 7…Cf6 decía "atacás el peón de e4" en una línea donde ese peón ya no existe (lo capturó …Dxd5);
  ahora dice que el caballo controla e4 y d5. (2) La dama en a5 "clava el caballo de c3" solo desde que el peón de d2 se mueve (d4): con d2
  ocupado solo presiona c3; las notas ahora lo dicen en el momento correcto. (3) La pregunta "¿por qué a5?" afirmaba que la dama queda fuera
  del alcance de las piezas menores y de los peones; b2-b4 la ataca, así que se reformuló. (4) La nota de 3.Cf3 llamaba "la ventaja" a los
  peones doblados; ahora "chica, pero real".
- **Verificado con chess.js** (prueba descartable): no hay peón en e4; Cc3 no está clavado con d2 ocupado y sí tras d4; la dama puede ir a c7;
  c6 cubre b5/d5; Ad2 rompe la clavada; …e6 tapa la diagonal del alfil de c4 sobre f7; Cf6 protege d5; Ag4 ataca f3; Cc6 y Ae3/Cf3 sobre d4;
  la dama de f3 ataca d5; peones doblados en f2/f3.
- **No verificado**: que la posición de la Escandinava sea "algo mejor para las blancas" en espacio (es una apreciación), ni nada de lo
  dicho sobre b4 (se dejó sin valorar). No corrí el e2e (solo cambió texto de contenido); sí tsc, eslint, vitest y build.

## H17 (3ª tanda): la Siciliana con la voz nueva
- **Alcance**: las 6 líneas de la Siciliana (con negras): notas e ideas. Mismas jugadas, así que los controles con Stockfish no cambian.
  Siguen pendientes 18 aperturas (entre ellas Francesa y Caro-Kann, que quedaron para la próxima tanda).
- **Errores encontrados al releer**: (1) en la línea Alapin con Ae3, tras …cxd4 cxd4 decía que las blancas "vuelven a tener dos peones en el
  centro"; queda un solo peón central, d4, aislado (sin peones en c ni e). Ahora lo dice, y la idea de la línea apunta a ese peón. (2) Ag2 en la
  Cerrada "apuntaba a tu flanco de dama": el peón de e4 le tapa la diagonal; ahora dice que queda detrás de e4. (3) …Cc6 en 3.Ab5+ "presionaba
  d4" cuando no hay peón en d4 (controla la casilla). (4) …e5 en la Najdorf "te quedás con el centro": omitía el hueco de d5, que ningún peón negro
  cuida. (5) …Ae6 en el Ataque Inglés no mencionaba que mira al caballo de b3.
- **Verificado con chess.js** (prueba descartable): e5 ataca a Cd4; d5 sin guardia de peón; a6 controla b5; las blancas sin peón de e tras exd5; Cf6
  protege d5; Cf3/c3 defienden d4; peón único y aislado en d4; Ag2 no ve c6; Ag7 ve c3; Cc6 controla d4 y b4; e6 controla d5; Ae6 ataca b3 y
  controla d5; f3 sostiene e4; c4 controla d5.
- **No verificado**: las valoraciones ("posición igualada", "juego para las negras"), los planes (…b5 o …d5, enroque largo blanco) y
  que 2.c3 y 3.Ab5+ "esquiven teoría" (conocimiento general, sin fuente consultada). No corrí el e2e (solo texto); sí tsc, eslint, vitest, build.

## H17 (4ª tanda): Francesa y Caro-Kann con la voz nueva
- **Alcance**: las 5 líneas de la Francesa y las 6 de la Caro-Kann (con negras): notas e ideas. Mismas jugadas, así que los controles con
  Stockfish de las líneas no cambian. Siguen pendientes 16 aperturas.
- **Errores encontrados al releer**: (1) …Db6 "atacaba d4 por segunda vez": la dama no ve d4 mientras el peón de c5 le tapa la diagonal; ahora
  dice que amenaza b2 y que mirará d4 cuando c5 capture. (2) …c4 "impedía b4": b4 sigue siendo legal, pero se puede tomar al paso. (3) Cbd2
  "sin bloquear al alfil de c1": lo bloquea (el alfil queda sin casillas). (4) 7…Cf6 del Panov "desarrollás atacando": no ataca nada; suma un
  defensor a d5. (5) …Ah7 "apuntaba a la gran diagonal": mira la b1–h7. (6) 17…Dxd4 en la Francesa con Ad3 decía "ganaste un peón, pero las blancas
  tienen algo de actividad": el motor (profundidad 16) da solo unos −0,44 para las blancas, o sea la ventaja negra es de menos de medio peón.
  (7) Dos notas llevaban asteriscos literales (`*antes*`, en la Caro-Kann y en el Londres): la app no interpreta Markdown y se veían
  los asteriscos; se sacaron (también en el plan de la Caro-Kann clásica).
- **Verificado con chess.js y Stockfish**: casillas atacadas y defendidas en d4, b3, b7, d5, f3, f7, h2; la clavada en f6 y f3; el alfil de c1 sin
  salida tras Cbd2; la captura al paso tras b4; el peón aislado de d4 en el Panov; la evaluación del final de la línea con Ad3.
- **No verificado**: las valoraciones ("igualada", "sólido"), los nombres de variantes (Tarrasch, Panov, Dos Caballos) y que Cd2 evite la
  clavada …Ab4 por "flexibilidad" (conocimiento general, sin fuente). No corrí el e2e (solo texto).

## H17 (5ª tanda): Gambito de Dama, India de Rey y Londres con la voz nueva
- **Alcance**: 7 líneas del Gambito de Dama, 4 de la India de Rey y 5 del Londres: notas, ideas, un plan y una pregunta. Mismas jugadas, así que
  los controles con Stockfish no cambian. Siguen pendientes 13 aperturas.
- **Errores encontrados al releer**: (1) GD rehusado: tras ♘f3 decía "ahora podés enrocar", pero el alfil de f1 sigue en casa. (2) India de Rey
  contra el Londres: …♘bd7 "sin bloquear tu alfil" (también en el plan): el caballo bloquea al alfil de c8. (3) Londres: la pregunta sobre ♘e5
  decía "sin que un peón enemigo pueda echarlo", pero …f6 sí puede; la nota y la explicación ahora lo dicen. (4) Cambridge Springs: ♘d2 "apoyaba
  el caballo de c3"; en realidad ocupa d2 para que …♗b4 no lo clave contra el rey. (5) Eslava: ♘f3 "atacaba d5 indirectamente" (no ataca nada). (6)
  GD aceptado con …a6: ♕e2 "se prepara para la ruptura": lo concreto es que protege al alfil de c4 y libera d1. (7) India de Rey clásica: el
  plan "…Cd7, …Ce8 y …f5" no sale de esta posición; ahora dice solo …f5 y ataque en el flanco de rey. (8) ♘ge2 del GD Cambio "dejaba libres al
  alfil de f4 y a la dama"; lo concreto es que permite recapturar en d4 con el caballo.
- **Verificado con chess.js** (prueba descartable): enroque ilegal con el alfil en f1; clavada absoluta del caballo de c3 con …♗b4 (Eslava) y no
  absoluta tras ♘d2 (Cambridge Springs); Ac4 protegido por ♕e2; alfil de c8 sin casillas con …♘bd7; ♗d3 apunta a h7; ♘e2 y d3; la torre de e8 ataca e2
  y el rey blanco sigue en e1; ♘e5 defendido por d4 y ♗g3 y atacado por ♗d6; el peón de f7 puede jugar …f6.
- **No verificado**: valoraciones ("igualada", "cómoda"), los nombres de variantes (Eslava, Cambridge Springs, Cambio) y los planes típicos de
  la India de Rey (…f5, …e5): son conocimiento general sin fuente. No corrí el e2e (solo texto).

## H17 (6ª tanda): Ruy López, Escocesa y Evans con la voz nueva
- **Alcance**: 6 líneas de la Ruy López, 3 de la Escocesa y 3 del Evans: notas, ideas y una pregunta. Mismas jugadas, así que los controles con
  Stockfish de las líneas no cambian. Las notas de las jugadas comunes (1.e4 e5 2.Cf3 Cc6 ...) se reescribieron en cada línea (las constantes
  `EVANS`/`EVANS_ACC` de `more2-e4e5.ts` ya no existen; las otras líneas de ese archivo siguen usando `C`). Siguen pendientes 10 aperturas.
- **Errores encontrados al releer**: (1) …Ae7 "defiende e5": un alfil en e7 no defiende un peón de su columna; prepara el enroque y protege f6.
  (2) 6.d4 en la Berlinesa "atacaba el caballo de e4": ataca e5 (el caballo no estaba atacado). (3) Ab3 "por la gran diagonal": es la
  a2–g8. (4) Escocesa 4…Ac5: c3 "cerraba la diagonal del alfil": el caballo de d4 ya la cerraba; c3 solo refuerza al caballo (también se corrigió la
  pregunta). (5) Escocesa 4…Cxd4: "las negras no tienen cómo atacar la dama" era falso (…c5 la ataca, a costa de debilitar d5). (6) Evans aceptado:
  tras cxd4 decía "recuperaste el material" y quedás un peón abajo; tras …Cxe4 son dos, y el motor (profundidad 16) ve la posición casi igual
  (+0,13): ahora la nota lo dice así. (7) Evans con …d6: …Dd7 "defiende b7" (no: lo tapa el peón de c7; b7 ya lo cuida el alfil de c8), …Ch6
  "evita Cg5" (no lo hace) y Cbd2 "ya no te queda nada por sacar" (falta el alfil de c1). (8) Evans rehusado: "un peón más" donde el material está parejo,
  y ♗xd5 "apunta a b7" cuando el caballo de c6 se lo tapa. (9) Evans: Aa5 "vigila la diagonal a5–e1" (c3 la tapa).
- **Verificado con chess.js y Stockfish** (prueba descartable): atacantes y defensores de e5, e4, f7, b7, c3, d4, c6, f6; el alfil de c1 sigue en casa;
  material tras cada captura; evaluaciones finales: Berlinesa +0,09, Evans aceptado +0,13, Evans con …d6 +0,39, Evans rehusado +0,24 (todas desde las blancas).
- **No verificado**: valoraciones ("pareja", "cómoda"), nombres de variantes, que la Berlinesa dé "una pequeña ventaja práctica" a las blancas
  (se redujo a lo que ve el motor) y la teoría de la Escocesa (f4 después del enroque, que se quitó). No corrí el e2e (solo texto).

## H17 (7ª tanda): Cuatro Caballos, Alfil, Vienesa, Gambito de Rey y Petroff con la voz nueva
- **Alcance**: 3 líneas de cada una (15 en total): notas, ideas, dos planes y dos preguntas. Mismas jugadas, así que los controles con Stockfish no
  cambian. Las constantes compartidas de `more2-e4e5.ts` y `more2-e4.ts` (`C`, `FOURK`, `BISHOP`, `VIENNA`, `KG`, `PET`…) se borraron: cada
  línea tiene ahora sus notas completas. Siguen pendientes 5 aperturas (Philidor, Alekhine, Pirc/Moderna, Colle, Inglesa).
- **Errores encontrados al releer**: (1) Cuatro Caballos: …Ab4 "clavaba el caballo de c3 contra el rey" y ♗b4 después de enrocar tampoco: con d2
  ocupado y luego con el rey en g1 no hay clavada (el caballo se puede mover); ahora dice "presiona". (2) …Cd8 "para salir de la clavada": va a e6 a
  atacar el alfil de g5. (3) Cuatro Caballos con …Ac5: "Cxe5… el caballo de c6 queda en problemas / ganás tiempo": la línea termina con material
  parejo y el motor ve +0,40 (casi igual); se reescribió la idea, el plan y la pregunta. (4) Línea Rubinstein: se quitó el nombre (sin fuente) y la
  "pareja de alfiles" (los dos bandos conservan los dos). (5) Alfil con …Ac5: c3 "daba una casilla de retirada" y …a6 "preparaba …Aa7"; es …b5.
  (6) Alfil con …Cc6: "Húngara" estaba mal aplicada (la Húngara es …Ae7 en la Italiana con 3…Ae7), y el alfil en c2 "sigue mirando al flanco de rey"
  cuando d3 le tapa la diagonal (también en la pregunta). (7) Vienés: Cf3 "atacando": no ataca nada (apuntala e5); y el caballo que sale a e7 es el de
  rey, no el de dama. (8) Gambito de Rey con …Ae7: el caballo de f6 es el de rey (decía "de dama"). (9) Petroff con 3.Cc3: "quedás con un peón
  de más": el material queda parejo (el motor ve una pequeña ventaja negra, −0,34). (10) Gambito de Rey con …d6: el motor ve la línea algo mejor
  para las negras (−0,41); se dice en la nota. (11) Vienesa con g3: Ag2 "en la gran diagonal" queda detrás de e4.
- **Verificado con chess.js y Stockfish**: ausencia de clavada, material tras cada captura (parejo en 4C-Ac5 y Petroff 3.Cc3), la captura al paso exf6/exd6,
  c2/d3, la trampa de la Petroff (De2 y Cc6+ es jaque), enroque posible en pet-d4, y evaluaciones finales: 4C-Ac5 +0,40, 4C-Cd4 +0,16, Petroff 3.Cc3
  −0,34 y Gambito de Rey …d6 −0,41 (desde las blancas).
- **No verificado**: valoraciones ("igualada", "sólida"), nombres de variantes (Cuatro Caballos «española», Vienés, Petroff clásica) y la teoría. No corrí el e2e.

## H17 (8ª tanda y cierre): Philidor, Alekhine, Pirc, Colle e Inglesa
- **Alcance**: 3 líneas de cada una (15). Con esto las **21 aperturas / 85 líneas** tienen la voz nueva y la tarjeta por jugada. Quedan sin líneas las dos
  entradas genéricas. Se borraron las constantes de notas compartidas que quedaron sin uso.
- **Errores encontrados al releer**: (1) Pirc clásica: …Ag4 "clavaba el caballo de f3 contra la dama", pero el alfil de e2 está en el medio (no hay
  clavada). (2) Alekhine moderna: …Ah5 "manteniendo la clavada": después de Ae2 tampoco. (3) Philidor con Ae2: …Te8 "presiona e4" con el alfil de e7 delante.
  (4) Alekhine, Cuatro Peones: …Cb6 "apoya …d6" (ataca c4) y Ae3 "defiende e5" (refuerza d4). (5) Colle: Cbd2 "sin bloquear al alfil de c1", y
  De2 "apoya e4": el peón de e3 le tapa la columna; la apoyará cuando e4 avance. (6) Inglesa: Ag2 "apunta a d5 y b7" con el caballo de f3 tapando; a3
  "libera el peón de b" (en realidad apoya la casilla b4). (7) Inglesa 1…Cf6: la idea decía "ganás material" y el material queda parejo.
- **Verificado con chess.js** (prueba descartable): quién ataca cada casilla (f3, e4, c4, d4, e5, b4, c6, d5), la pieza que queda detrás del caballo de f3, peones
  doblados tras …Cxc3 y material al final de la línea de la Inglesa.
- **No verificado**: valoraciones, nombres (Ataque de los 150, Ataque Austríaco, Sistema Colle, "Siciliana al revés") y los planes típicos. No corrí DEEP=1 (las
  jugadas no cambiaron: 0 líneas `moves:` modificadas en todo H17).
- **Cierre del hito**: `tsc`, `eslint`, `vitest` (436), build para Pages y el e2e sin conexión pasan. **No probado**: la tarjeta por jugada en un teléfono real
  (solo Chromium a 360 px) ni la voz con las notas nuevas. Versión 1.13.0.

## H18: nueva estética «Bosque y crema»
- **Pedido**: auditar y mejorar la estética. Se hicieron tres maquetas fuera del repo (Bosque y crema, Nogal y ámbar, Verde del ícono) y se eligió la
  **A, Bosque y crema**, con la tarjeta de la primera tarea de Hoy **discreta** (borde verde y una etiqueta «Empezá por acá», no una tarjeta de color).
  Libertad total sobre paleta y tablero.
- **Paleta** (tokens en `index.css`, claro y oscuro): fondo crema `#f5f0e4`, tarjetas `#fffcf5` con borde fino y sombra suave, texto `#23201a`, acento verde
  bosque `#245c37` (en oscuro, verde claro `#7bc08a` sobre marrón casi negro `#16130e`) y un color propio para el rival (`--color-rival`, ámbar). Los títulos
  (`h1`, `h2`) van en serif del sistema (`Georgia, Noto Serif, Times`): no se carga ninguna fuente (CSP y offline) y en Android cae en Noto Serif, que no se
  vio en este entorno. Radios más redondeados (`--radius-xl` 1 rem).
- **Tablero** (`Board.tsx`): casillas crema y verde por variables CSS (`--board-*`, con versión oscura), jugada resaltada en amarillo, selección amarilla y puntos de
  movimiento oscuros. **Las flechas verdes dejaron de verse sobre el tablero verde** (lo atrapó la verificación visual): las flechas de la última jugada son pizarra
  oscura (tuya) y naranja (rival) y la del análisis que sugiere el motor pasó de verde a azul (se actualizaron el texto de la pantalla y dos frases del entrenador).
- **Navegación y pantallas**: barra inferior con íconos propios (`ui/Icon.tsx`, sin dependencias) y estado activo en píldora; Hoy con íconos por tipo de tarea; Aprender
  con tarjetas de ícono y flecha; acordeones como filas con flecha que gira.
- **Toque**: los acordeones (`summary`) pasaron de 20–28 px a ≥ 56 px y los «← Volver» de 17 px a ≥ 48 px (reglas globales en `index.css`, clase `.back-link`).
  Medido de nuevo en 11 pantallas a 360 px: ya no queda ningún botón, enlace ni acordeón por debajo de 44 px, salvo un checkbox de Ajustes (20 px, dentro de una
  etiqueta táctil).
- **Datos**: al arrancar la app pide almacenamiento persistente (`navigator.storage.persist()`) para que el navegador no borre IndexedDB si falta espacio. Si lo
  niega no pasa nada; el backup manual sigue siendo la red de seguridad. No se probó qué responde Chrome en el Xiaomi.
- **Pantalla de carga**: `background_color` del manifest pasó de negro a crema. Color de la barra del navegador y ícono, sin cambios.
- **Probado**: Chromium a 360 y 390 px, claro y oscuro, 13 pantallas con capturas; tsc, eslint, vitest (436), build para Pages y e2e sin conexión. **No probado**: un teléfono
  real (Xiaomi), iOS, la serif en Android y el contraste con una herramienta (se evaluó a ojo). Pantallas que no se revisaron una por una: finales, repaso del repertorio,
  detalle de partida con análisis y las pantallas de táctica con resultados.

## H19: e2e en el CI y bundle partido
- **Bundle**: las pantallas (táctica, lecciones, finales, aperturas, repertorio, partidas, tablero libre y ajustes) se cargan con `React.lazy` y un `Suspense`
  ("Cargando…") dentro del límite de error por pantalla. El JS de arranque pasó de **1.031 KB (312 KB comprimidos) a 407 KB (132 KB)** y desapareció el aviso de
  chunks de más de 500 KB. Hoy y Aprender siguen en el bundle principal (Hoy arrastra el contenido de las lecciones, por eso no baja más). Todos los chunks entran en
  el precaché del service worker: **se probó sin conexión** con el e2e (20 rutas, motor, puzzle, lección, repertorio y backup). Si un chunk no cargara, el límite de error
  muestra el aviso con «Reintentar».
- **CI** (`.github/workflows/deploy.yml`): nuevo job `e2e` que instala Playwright (`npm install --no-save playwright@1.63.0`, no es dependencia del proyecto) y Chromium,
  compila como en Pages, sirve con `vite preview` y corre `scripts/e2e-offline.mjs`; si falla sube las capturas como artefacto. **El deploy ahora espera a `check` y a `e2e`**:
  un e2e roto frena la publicación (decisión a revisar si resulta inestable). Los pasos se reprodujeron localmente y el YAML se validó, pero **la primera corrida real en GitHub
  Actions es la prueba de verdad**.

## H20: ícono nuevo, rey con dos peones sobre verde pastel
- **Pedido**: tres opciones de ícono con la cruz del rey sobre cuatro tableros; ninguna convenció (la cruz sola parecía religiosa). Nuevo modelo: una imagen de referencia con un rey
  flanqueado por dos peones, trazo grueso y dorados, sobre **fondo verde pastel**.
- **Cómo**: `scripts/gen-icons.mjs` dibuja un rey y dos peones **propios** (trazo negro grueso, cuerpo dorado `#FFC21F`, luces `#EDB04E`, bases `#D58E26`) sobre un degradé verde pastel
  (`#E3F3E1` → `#BFDFC4`). **No se usó ni se calcó la imagen de referencia** (parece un ícono de banco de imágenes de licencia propia); solo se tomó la idea de composición y el estilo.
- **Variantes**: normal (esquinas redondeadas), «maskable» y de iOS (sin esquinas, dibujo al 86 %). Se regeneran con `node scripts/gen-icons.mjs`. Color de la barra del navegador
  (`#1F8A3F`) y pantalla de carga (crema) sin cambios.
- **Verificado**: PNG de 192, 512, maskable y iOS generados; se ve legible a 40 px, en máscara circular y sobre fondo oscuro. **No verificado**: cómo lo recorta el Xiaomi en la pantalla de
  inicio y la pantalla de carga con el ícono nuevo; hay que desinstalar y reinstalar la PWA (o esperar a que Chrome actualice el ícono) para verlo.

## H21: inicio inmersivo (puzzle del día y apertura del día)
- **Pedido**: una app más inmersiva y lúdica; el menú de inicio era aburrido y «cómo fue mi semana tipo» no es lo primero que querés ver. Se parte en hitos: este es el
  primero (inicio); después van menús lúdicos (camino con nodos, ilustraciones), comentarios más largos y más partidas de ejemplo.
- **Qué te recibe** («Hoy»): fecha, la mascota **Peón** (dibujo propio, `ui/Mascot.tsx`, con tres ánimos) que te saluda según la hora y el estado del puzzle, la racha,
  el **puzzle del día jugable ahí mismo** y la **apertura del día**. Debajo, «Para seguir hoy» con las tareas sugeridas (las de siempre, en filas compactas). La semana,
  los errores, tu banda y tu semana tipo pasaron a la pantalla **«Tu progreso»** (`/progreso`), a la que se entra con un ícono arriba a la derecha (no sumó pestaña; la
  pestaña «Hoy» queda marcada ahí).
- **Puzzle del día** (`engine/daily.ts`, `data/daily.ts`): depende de la fecha y del rating **redondeado a 100** (no cambia por resolver uno), prefiere puzzles que no
  hiciste y se **guarda** en la tabla de ajustes (`dailyPuzzle`) con el resultado: al volver a abrir la app el mismo día ves cómo te fue y la solución. Cuenta como un puzzle
  normal (rating, racha, repaso si falla). El tema se revela recién al terminar, con una **explicación del motivo táctico** (`content/themeBlurbs.ts`: definiciones
  generales de 25 temas, con test de que cada tema tiene la suya).
- **Apertura del día**: se recorren las 21 aperturas con líneas a fondo, una por día, en un orden fijo mezclado (en 21 días salen todas una vez; test). La tarjeta muestra la
  posición característica, la idea, la trampa si hay, y «Entrenar · 5 min» abre directo la sesión (`/aperturas/:id?modo=sesion`).
- **Detalles**: el tablero chico de la apertura sin coordenadas (`notation` en `Board`); «★ rating» del puzzle en una sola línea; el mensaje de «ya lo viste» solo aparece si
  el puzzle ya estaba terminado al abrir la app.
- **Probado**: Chromium (390 px, claro y oscuro, capturas): el puzzle carga, «Ver solución» muestra la explicación, el resultado sobrevive a una recarga y se registra un solo
  intento; **sin conexión, con el día sin puzzle guardado, el puzzle y la apertura del día aparecen**; «Tu progreso» y el acceso directo a la sesión de 5 min; tsc, eslint, vitest
  (446), build y e2e sin conexión. **No probado**: un teléfono real, un cambio de día con la app abierta (se recalcula al recargar), ni qué tan difícil resulta el puzzle del día
  elegido por rating (el rating de puzzles es provisional al principio y el primer puzzle mueve mucho: un puzzle fallado puede restar más de 100).
- **Límite honesto**: las explicaciones de los temas y los textos del saludo no los verifica ningún programa.

## H22: menús lúdicos (camino de nodos)
- **Pedido**: Aprender, Lecciones y Aperturas eran grillas aburridas; querías un camino con nodos, personajes e ilustraciones propias, en los dos estilos. Decidido con vos: **dos mapas + hub ilustrado**,
  nodos **todos abiertos** con el «siguiente» resaltado (nada de candados: con 2–5 h/semana y nivel de partida a elección frustran más de lo que motivan), **una pieza guía por banda** y dibujo moderado.
- **Lecciones** (`/lecciones`): un camino por banda de Elo (Peón 400–800, Caballo 800–1100, Alfil 1100–1400, Torre 1400–1600, Dama 1600–1800) y un tramo «Finales para jugar» guiado por el Rey.
  Cada nodo lleva un ícono según el tema (`content/pathIcons.ts`; las que no figuran usan el libro). Hecho = círculo verde con ✓ (y estrellas en Juego); empezada = aro verde; el siguiente, aro grande y la guía al lado.
  El «siguiente» es la primera lección sin hacer desde la lección de partida de tu nivel (`engine/learnPath.ts`, con test); **no tiene en cuenta el punto débil** que usa el plan de Hoy, así que pueden diferir.
- **Aperturas** (`/aperturas`, pestaña Biblioteca): un camino por grupo (Peón, Caballo, Dama, Alfil: elección mía, sin relación con las bandas). Progreso de cada apertura = sus líneas a fondo practicadas
  (tabla `replines`); hecha = todas practicadas. El ícono de rayo marca las que tienen trampa. «Tus aperturas» y el acceso al repertorio quedan igual.
- **Aprender**: tarjeta «Seguí por acá» (próxima lección, con la guía de su banda) y cuatro viñetas ilustradas (libro, tablero con flecha, diana con rayo, tablero libre) en vez de la lista.
- **Estilo Serio**: mismo camino con nodos e íconos, **sin guías, estrellas ni viñetas** (el hub vuelve a la lista de tarjetas con ícono). Las rachas siguen ocultas como antes.
- **Dibujos** (todos propios): `ui/Guides.tsx` (Caballo, Alfil, Torre, Dama y Rey en el mismo estilo del Peón: contorno grueso y dorados) sobre un **medallón verde pastel** (el del ícono de la app), porque el contorno casi negro
  no se veía sobre el fondo oscuro; las viñetas usan solo tokens del tema. Los colores de las guías son fijos (como los del ícono y la mascota), no tokens. Íconos nuevos en `ui/Icon.tsx`: corona, escudo, peón, torre, bandera, rayo.
- **Iteración visual**: la primera versión ponía las etiquetas debajo del círculo y el trazo del camino las atravesaba; pasaron al costado (del lado con más lugar). Lo atrapó la captura, no los tests.
- **Probado**: Chromium a 360 y 390 px, claro y oscuro, Juego y Serio, con progreso sembrado (3 lecciones hechas, una empezada, apertura completa y otra a medias); tsc, eslint, vitest (455 + 11 de Stockfish salteados),
  build para Pages y e2e sin conexión (sin desborde horizontal en 20 rutas). **No probado**: un teléfono real, el toque de los nodos con el pulgar, ni cómo se ve el hub con todo el currículo terminado
  (el «siguiente» desaparece y no hay un estado de «terminaste»).
- **Pendiente que apareció**: el JS de arranque volvió a pesar ~669 KB (H19 lo había bajado a 407 KB): ya eran 659 KB antes de H22, desde H21 (Home arrastra el contenido de las lecciones). Este hito sumó ~10 KB.
  El aviso de chunks de más de 500 KB reapareció. No lo toqué.
- **Límite honesto**: la asignación de guías y de íconos por lección es mía y ningún programa la verifica; el Caballo es el dibujo con más riesgo de verse raro (un solo ángulo mirado).

## H23: comentarios más largos («Explicame más»)
- **Pedido**: explicaciones más largas de puzzles, ejercicios y análisis, sin romper la guía H17 (1–2 frases mientras jugás). Decidido con vos: texto corto de siempre + botón **«Explicame más»** que despliega
  **3 a 5 frases** (qué pasa, por qué y qué mirar la próxima vez), en **ejercicios de lecciones, puzzles y análisis de partidas**. Las notas de jugada de las aperturas y los pasos de lección **no se tocaron**.
- **Temas de puzzles** (`THEME_MORE`, 27 textos, uno por tema): generales, sin hablar de ninguna posición. Aparecen tras resolver el puzzle del día (hasta 2 temas) y, **novedad**, en la pantalla de Táctica:
  hasta ahora ahí solo se veía la etiqueta del tema, sin explicación (no se muestran en las tarjetas que vienen de tus partidas, que tienen su propio tipo de error).
- **Ejercicios de lecciones**: 71 en total. Los 57 de Lichess heredan el texto largo de su tema (`mateIn3` usa el de `mateLong`; `advancedPawn` no tiene y no muestra botón). Los **14 escritos a mano** tienen texto propio
  (`content/exerciseMore.ts`) que habla de la posición concreta.
- **Verificación**: `exerciseMore.test.ts` comprueba con chess.js lo que los textos dicen de las posiciones (los mates son mates, quién ataca y defiende f7, que Dg6 es ahogado, el cuadrado de cada peón, las casillas que
  controla cada rey) y que todos tengan de 3 a 5 frases. Que el resultado (ganar o tablas) sea el dicho lo sigue verificando Stockfish en `lessons.test.ts`. **Lo que ningún programa verifica**: que las explicaciones sean
  buena pedagogía y que los consejos generales (los 27 temas) sean correctos; los releí uno por uno.
- **Errores míos que atrapó la relectura**: el `why` de `sq-3` decía que el rey se acerca «por la columna en la que corre» el peón (no es lo que pasa en la línea) y cuatro `why` de finales de peones decían «delante del
  peón» o «oposición» donde el rey queda al costado o en diagonal; se reescribieron (`op-1`, `op-2`, `hd-1`, `hd-2`, `hd-3`, `sq-3`). Y mi helper del test del cuadrado tenía la dirección al revés (falló el test, no pasó a producción).
- **Análisis de partidas**: el coach ya era la versión larga (5 preguntas y «Decímelo de otra forma» desde H9), así que **no alargué esas plantillas**. Lo que faltaba era el «qué hacer ahora»: al abrir «¿Cómo lo evito?» aparece
  **«Para practicarlo»** con el consejo, la lección y los puzzles del tema (o Aperturas), reusando la tabla `FOCUS` del plan semanal.
- **Probado**: Chromium a 360 px, claro y oscuro: botón y texto desplegado en dos lecciones (mate en 1 y oposición), puzzle de Táctica y puzzle del día tras «Ver solución», y el coach con una partida sembrada (error de
  mate permitido); tsc, eslint, vitest, build y e2e sin conexión. **No probado**: un teléfono real, la lectura en voz del texto largo, el estilo Serio con los textos largos (son los mismos en los dos estilos).
- **Costo**: el JS de arranque pasó de ~669 KB a ~681 KB (los textos largos entran en el bundle principal porque Hoy trae las lecciones). Sigue pendiente el recorte que H19 había logrado (407 KB).

## H24: partidas de ejemplo armadas con el motor (1ª entrega: aperturas 1.e4 e5)
- **Pedido**: 2–3 partidas de ejemplo por apertura (hoy hay una), armadas con Stockfish contra sí mismo y comentadas jugada a jugada; que la pantalla diga que **no son partidas reales**. Decidido con vos:
  **3 en total en las 8 aperturas más comunes y 2 en el resto**; notas en **todas tus jugadas y en las del rival que cambian algo**; **cada partida parte de una línea distinta** de la apertura; **dos entregas**
  (H24: grupo 1.e4 e5; H25: el resto). «Las 8 más comunes» las elegí por la cantidad de líneas a fondo: Italiana, Ruy López, Siciliana, Francesa, Caro-Kann, Gambito de Dama, Londres e India de Rey (**a confirmar antes de H25**).
- **Esta entrega**: 12 partidas nuevas (30–38 jugadas en total, o sea 15–19 por bando): Italiana ×2 (húngara y a6), Ruy López ×2 (abierta y Berlinesa), y una de Evans (rehusado), Cuatro Caballos (6.Cxe5), Escocesa,
  Apertura del Alfil, Vienesa, Gambito de Rey, Petroff y Philidor. Con las de siempre, esas aperturas quedan con 2 (3 las de Italiana y Ruy López).
- **Cómo se armaron** (`src/test/author7.test.ts`, `MODELS=1`): cada partida arranca con las primeras jugadas de una línea a fondo (`prefix`) y el motor (profundidad 14) sigue solo hasta ~30–38 jugadas, imprimiendo jugada por jugada
  la evaluación y hechos de chess.js (capturas, jaques, qué ataca la pieza movida, qué queda sin defensa). Con eso escribí las notas. Las notas de **tus** jugadas del tramo inicial se **heredan** de la línea a fondo (ya revisadas en H17);
  el resto son nuevas.
- **Pantalla**: si una apertura tiene más de una partida, el botón dice «Partidas de ejemplo (N)» y arriba aparece un selector «Partida 1/2/3». Las armadas con el motor muestran: «Partida de ejemplo: Stockfish jugó las dos partes desde
  una línea de la apertura. No es una partida real.» (`ModelGame.engine`).
- **Verificación**: (1) `content/__tests__/modelGames.test.ts` comprueba con chess.js que cada partida sea legal, parta de su línea, tenga nota en **todas tus jugadas** y que **cada afirmación de las notas sea cierta en el tablero**
  (quién ataca o protege qué, capturas, jaques, peones doblados, captura al paso, material parejo, etc.; 25 casos); (2) Stockfish (`MODELS_CHECK=1`): **ninguna jugada de las 12 pierde más de 8 puntos de probabilidad de ganar (12 las del rival)**;
  (3) tsc, eslint, vitest, build y e2e sin conexión. El JS de arranque no cambió (681 KB): las partidas están en la pantalla de Aperturas, que se carga aparte.
- **Descartes y errores míos que atrapó la revisión**: en el Gambito de Rey, el motor ve mejor a las negras tanto en el rehusado (…Ac5, −0,5) como en la línea …d6 (−1,2), así que no sirven de modelo para quien juega blancas: usé …d5 contra el centro (+0,5 a +0,8).
  Terminar una partida en medio de una táctica (el Gambito de Rey con un caballo «ganado» sin recapturar; la Vienesa con un peón regalado) daba un final engañoso: las alargué hasta una posición estable y comprobé el material. En las notas corregí:
  «el caballo de e4 protege d5» (es el peón de d5 el que lo protege), «pareja de alfiles» antes de tiempo (las negras también tenían los dos) y una nota que se contradecía con la siguiente («no se pueden salvar los dos» y el alfil se salvaba con …Ad6).
- **Lo que ningún programa verifica**: que las notas sean buena pedagogía y que los **planes** que atribuyo a cada partida («el plan es…», los resúmenes) sean los que de verdad ilustra una partida jugada por el motor. Ese motor no juega con un plan:
  elige la mejor jugada, y a veces no es la más didáctica. Por eso los resúmenes dicen lo que se ve (espacio, cambios, material) y la evaluación, no intenciones. En las partidas de las negras (Petroff, Philidor) el motor las ve con una desventaja chica
  y estable (+0,3 a +0,6 para las blancas): es lo esperable en esas aperturas, pero no son ejemplos de «ganar».
- **Probado en pantalla**: Chromium a 360 px, claro y oscuro, Italiana con 3 partidas (selector, aviso y nota). **No probado**: las otras aperturas en pantalla (el código es el mismo), un teléfono real ni la voz con las notas nuevas.

## H25: partidas de ejemplo armadas con el motor (2ª entrega: el resto de las aperturas)
- **Alcance** (acordado en H24): 3 partidas en total en las 8 aperturas más comunes y 2 en el resto. Esta entrega suma **17 partidas nuevas**: Siciliana ×2, Francesa ×2, Caro-Kann ×2, Gambito de Dama ×2,
  Londres ×2, India de Rey ×2 y una de Escandinava, Pirc, Alekhine, Colle e Inglesa. Con H24 son **29 partidas nuevas (957 jugadas)**; las 21 aperturas con partida quedan con 2 o 3 (3 las de Italiana, Ruy López, Siciliana, Francesa,
  Caro-Kann, Gambito de Dama, Londres e India de Rey). Mismo método y mismas herramientas que H24 (`author7`, `modelGames.ts`, `modelGames.test.ts`).
- **Descartes** (el motor las jugó, yo las miré, no sirven de ejemplo): se pidió que el lado de quien aprende no quedara claramente peor y que la partida no terminara a mitad de una táctica. Se descartaron: Escandinava `d4` (hasta +0,9 para las blancas),
  Pirc austríaco largo y Pirc 150 (hasta +1,0 y +1,75), Alekhine de los cuatro peones (+1,1), la India de Rey con Ag5 (39 jugadas de cambios), la Siciliana Alapin y el Caro-Kann del Avance (terminaban con una dama capturada o atacada sin resolver),
  la Francesa clásica (el motor ve mejor a las negras pero las blancas ganan un peón: confuso) y Londres `…Cf6` (puro vaivén de piezas, 0,00). Se ajustó la herramienta: **sigue jugando mientras la última jugada sea captura o jaque** (máx. 10 más).
  Y se evitó una duplicada: Londres–India de Rey con la misma línea sale idéntica vista desde ambos lados.
- **Notación**: las notas que escribí usaban letras inglesas (`Nxe5`, `Bb5`, `Qxd8+`) y las heredadas de las líneas a fondo usan español (`Cxd4`, `Ab5`). Se unificó todo a **español** (C, A, T, D, R; 110 reemplazos). En la pantalla,
  la lista de jugadas sigue en figuras y las notas en letras: no se cambió.
- **Verificación**: 59 casos de `modelGames.test.ts` (cada afirmación de cada nota comprobada en el tablero, jugada por jugada, de las 29 partidas; todas tus jugadas con nota) y **Stockfish sobre las 29 partidas completas**
  (`MODELS_CHECK=1`, 329 s): **ninguna de las 957 jugadas pierde más de 8 puntos de probabilidad de ganar (12 las del rival)**; vitest (524), tsc, eslint, build y e2e sin conexión. El JS de arranque no cambió (681 KB).
- **Lo que ningún programa verifica**: igual que en H24, la pedagogía de las notas y los resúmenes. Algunas partidas son pobres como ejemplo y se dice en el resumen: la de Londres con `…Cc6` reacomoda piezas sin plan en su segunda mitad; el Caro-Kann del Cambio es
  simétrico (el motor no busca un plan); y las de las negras con desventaja chica y estable (India de Rey fianchetto, Philidor, Petroff) no son «ejemplos de ganar».
- **Errores míos que atrapó el trabajo**: dos finales engañosos (Siciliana Alapin, Francesa clásica) y una línea que el motor evaluaba mal para quien aprende, descubiertas por la evaluación y no por los tests; un título («parejísima») que
  sonaba mal y que vi en la captura; y un helper de mi script que se rompió por una variable (`S`) de otro lenguaje.
- **Probado en pantalla**: Chromium a 360 px, claro y oscuro: Siciliana (partida 3, tablero desde el lado negro) y Londres (partida 3). **No probado**: las otras aperturas en pantalla (el código es el mismo), un teléfono real ni la voz con las notas nuevas.

## H26: ajustes del inicio, Escandinava y revisión del contenido viejo
- **Pedido** (decidido con vos): (1) el puzzle del día no tiene que ser tan difícil mientras el rating de puzzles es provisional; (2) el saludo de la mascota no adelanta el tema; (3) **3 ramas nuevas del rival en la Escandinava**;
  (4) **revisar con chess.js lo que nunca pasó por chess.js**: partidas de ejemplo antiguas, planes y errores del rival, comentarios de ejercicios. Todo en un solo hito.
- **Puzzle del día**: con rating provisional (`isProvisional`: RD > 110) se busca **100 a 300 puntos por debajo** del rating redondeado (en vez de −100/+200) y la ventana se amplía de a poco si no hay nada; con rating confiable, la de siempre. No toca la matemática del rating
  ni los puzzles de Táctica. El saludo ya no nombra el tema («Te dejé un puzzle para hoy»; el tema se explica al terminar). **No probado**: cuántos días tarda en dejar de ser provisional con tu uso real.
- **Escandinava** (88 líneas en total): `esca-c4` (3.c4, el motor ve mejor a las negras: de −0,4 a −0,1), `esca-b4` (4.b4 gambito: de −0,1 a +0,4) y `esca-be2` (3.Cf3 Ag4 4.Ae2: de +0,06 a +0,4). Se desvían por jugadas del **rival** (las líneas de una apertura no
  pueden contradecir una jugada propia). Se descartaron 4.Cf3 (+0,6 a +0,8 para las blancas: mala para quien aprende), 4.c4 después de 3.d4 y 3…Dd6 (contradice tu …Da5). Verificadas: `escandinavaBranches.test.ts` (cada afirmación de las notas en el tablero; en
  el camino atrapó un error mío: en 4.b4 la dama en d6 tapa la diagonal del alfil de f8) y Stockfish (`DEEP=1`: ninguna jugada propia pierde más de 8 puntos ni el rival más de 15).
- **Revisión**: se leyeron las notas de las 21 partidas antiguas (147), las 60 explicaciones de ejercicios de aperturas, las ideas/planes/errores de las 23 aperturas, las 4 trampas, los 69 desafíos de lecciones y las 18 explicaciones genéricas de los ejercicios de Lichess.
  Para cada nota se miró una hoja de hechos de chess.js (qué hay en cada casilla que menciona y quién la ataca). **37 textos corregidos**, de los que unos **20 afirmaban algo que el tablero contradice**: «torres conectadas» con el alfil o la dama en el medio (Escocesa, Gambito de Dama y
  la línea `esc-nxd4`), «el alfil de g5» cuando estaba en h4, «clavás contra la dama» con un alfil blanco en e2 (Pirc), «presionás e4» con el alfil de e7 delante (Philidor), «la dama sale del ataque» de un alfil que no la atacaba (Caro-Kann), «ya solo te falta enrocar» sin haber
  sacado el alfil (Caro-Kann, Escandinava), «una base segura» para un peón de f4 sin defensor (Vienesa), «apunta a d5» con un caballo tapando la diagonal (Inglesa), «apoya e4» con un peón en el medio (Colle), «g3 o f4» con un peón propio en g3 (Vienesa), y el resumen del Evans que decía
  «material parejo» estando las blancas dos peones abajo. El resto eran precisiones o inconsistencias de estilo (letras inglesas, tercera persona).
- **Verificado con Stockfish** (`evalfens`, nuevo): las líneas citadas en dos explicaciones (Ruy López `…d5?` → +2,6 y Italiana `…Ch5?` → +3,7), y la **posición final de las 21 partidas antiguas** para comparar con sus resúmenes: se agregó la evaluación en los de Evans (+2,2), Francesa (+0,7),
  Gambito de Rey (−0,5), Alekhine (+0,8) y Pirc (+0,6), que sonaban más tranquilos de lo que el motor ve.
- **Se quedó**: `noteLint.test.ts` revisa con patrones **2.117 notas** (antiguas, nuevas y las 88 líneas a fondo) y fija cada corrección; no encuentra nada más, pero **no reemplaza leer**: solo cubre las frases que tienen forma de «ataca el X de f3». Las correcciones que no cubre el detector
  tienen su comprobación propia en el mismo archivo (`Colle`, `Inglesa`, `Pirc`, `Philidor`, material del Evans, la Vienesa…).
- **Lo que NO se revisó con este método**: los **132 pasos de lectura** de las lecciones (texto y diagramas), las ideas/planes generales de las aperturas (son consejos, casi sin afirmaciones comprobables: las leí, no las verifiqué), la **pedagogía** de todo lo anterior y las
  explicaciones de temas de H23. Los 57 ejercicios de Lichess comparten una explicación por tema y no se pueden verificar posición por posición.
- **Costo**: el JS de arranque pasó de 681 KB a 685 KB (las 3 líneas nuevas). Sigue pendiente el recorte de H19 (407 KB).
- **Probado en pantalla**: Chromium a 360 px, claro y oscuro: el saludo del inicio (con un puzzle de rating 579 para un nivel de partida de 800) y la lista de 7 líneas de la Escandinava. **No probado**: un teléfono real.


## H27: revisión de los pasos de lectura de las lecciones
- **Pedido** (pendiente de H26): pasar por chess.js los **132 pasos** de las 34 lecciones (63 de lectura pura y 69 con desafío; 44 con diagrama), en los dos estilos. Era lo único del contenido que no había pasado por el método de H26.
- **Cómo**: herramienta nueva `src/test/steps.test.ts` (`STEPS=1`, `STEPS_OUT`): vuelca cada paso con el texto de Juego y de Serio, el tablero, si cada flecha es una jugada legal y, por cada casilla que el texto nombra o resalta,
  qué hay y quién la ataca. Leí los 132 contra esa hoja.
- **17 textos corregidos** (15 en Juego, 2 en Serio). Lo que el tablero contradecía:
  - `seguridad#4`: el ejemplo decía «si las blancas juegan ♕h5??», pero con el caballo blanco en f3 **esa jugada no existe**. Se cambió la posición a 1.e4 e5 2.♘c3 ♞f6 (ahí ♕h5 es legal y ♞xh5 la gana: −8,1 según Stockfish) y se agregó la flecha d1→h5.
  - `transicion#2` (Juego): «el resto de **tus** peones queda sin defensa»; son los **del rival** (la versión seria lo decía bien).
  - `apertura#3`, `carrera#2`, `refugio#1` (Juego y Serio): «el enroque conecta las torres». Enrocar solo no las conecta (en el diagrama de `apertura#3` quedan el alfil de c1 y la dama en el medio); ahora dice que saca la torre de la esquina. Un test impide que la frase vuelva.
  - `philidor#1` (Juego y Serio): «si el rey rival se acerca al peón, perdés», con el rey rival **ya pegado al peón** en el diagrama. Ahora: «si logra avanzar a la sexta fila, la defensa se vuelve muy difícil».
  - `oposicion#2`: «tiene que ir delante del peón» con una flecha a d6, que está en diagonal (el mismo error que H23 corrigió en los ejercicios). Ahora dice que se adelanta a su peón y que ♔d6 es la única que gana.
  - `oposicion#3`: la regla «rey en la sexta» estaba dicha sin condiciones; ahora: peón en quinta, rey en sexta por delante (columna del peón o vecina), gana con cualquier turno, salvo peón de torre.
- **Precisiones** (no eran falsas, pero confundían): `mate1#1` («¿el rey puede capturar, tapar…?»: el que tapa no es el rey), `horquilla#2` («ganás esa pieza sí o sí»: salvo que capturen el caballo), `clavada#2` («no puede huir ni capturar»: la clavada relativa sí puede),
  `defensor#2` (contar atacantes y defensores solo sirve si las piezas valen parecido), `cuadrado#3` («desde la tercera fila» → «como si ya hubiera avanzado una casilla»), `oposicion#1` (también hay oposición en una fila) y `apertura#5` (decía «En H4 de esta app»: un nombre interno).
- **Verificado con Stockfish** (`evalfens`, profundidad 16): en `oposicion#2` **solo ♔d6 gana** (+6,3; el resto 0,0); en `oposicion#4` **solo …♚f6 salva** (0,0; el resto +6); en `cuadrado#2` **solo ♔d1 y ♔d2 alcanzan** al peón; Lucena +4,6; Philidor 0,07;
  y la regla nueva de `oposicion#3` en 10 posiciones (peones e, g y b, con los dos turnos: todas +6 o más) y el peón de torre (0,0).
- **Se quedó** `content/__tests__/lessonSteps.test.ts` (13 casos, chess.js): cada flecha es una jugada posible, recién hecha o continuación de otra; **toda jugada con figura que nombra un texto existe en su diagrama** (es el test que habría atrapado el ♕h5; se probó que falla con la
  posición vieja); y las afirmaciones concretas (mates, ahogados, al paso, quién protege f7, la clavada de Légal, la horquilla, el cuadrado, el corte de Lucena, la muralla de Philidor).
- **Lo que NO verifica ningún programa**: los 88 pasos sin diagrama son consejos generales (los leí; no hay tablero contra el cual comprobarlos), la pedagogía, y que las reglas generales reescritas estén bien dichas más allá de las posiciones de muestra.
  El refrán de `atrapada#2` («Los caballos en el borde, la desgracia del dueño») no lo pude contrastar con una fuente y lo dejé.
- **Sin cambios**: los desafíos (revisados en H26), los ejercicios y sus respuestas. El JS de arranque sigue pendiente (685 KB).

## H28: puzzles que se quedaban trabados tras un error
- **Síntoma** (tuyo, en el teléfono): después de algunos errores el puzzle «se tilda», la pieza se ve más clara y no se puede jugar por un rato.
- **Lo que pude reproducir y arreglar** (Chromium con toques reales por CDP, 12 a 40 jugadas erróneas seguidas en Táctica y en el puzzle del día: no se tildó con jugadas legales):
  1. **Soltar una pieza en una casilla a la que no puede ir contaba como respuesta equivocada** (marcaba el puzzle como fallado, lo registraba y restaba rating; en las lecciones también). Ahora `Board` no informa esas jugadas: la pieza vuelve y no pasa nada.
  2. **En los ejercicios de tus partidas**, ese mismo soltado ilegal como primer intento dejaba la pantalla en **«Consultando al motor…» para siempre** (`checkAlternative` salía sin limpiar el estado y `onMove` ignora todo mientras dura): comprobado, las jugadas siguientes no hacían nada hasta tocar Pista o Ver solución.
  3. **Red de seguridad**: la consulta al motor (¿esta otra jugada también sirve?) tiene un **tope de 8 s** (`evaluateWithin`, con `AbortSignal`). Si el motor tarda o no responde (teléfono lento, motor ocupado analizando una partida), se toma como «no es esa» y se puede seguir. Probado demorando 25 s el archivo del motor: la pantalla se liberó a los 8 s.
- **Lo que NO pude reproducir**: la pieza más clara. En la librería (`react-chessboard`) la pieza que se arrastra deja su casilla de origen al 50 % de opacidad; si un arrastre no se cierra, quedaría así. No lo vi en 52 arrastres (legales, ilegales, fuera del tablero y con el siguiente arrastre apurado), pero **no puedo descartar un problema propio del toque en un Xiaomi real**. Si sigue pasando, hace falta saber en qué pantalla y si es arrastrando o tocando.
- **Verificación**: `scripts/e2e-offline.mjs` suma «soltar en una casilla ilegal no cuenta como error» (falla con «No es esa. Probá otra.» si se deshace el arreglo de `Board`; se probó). **No hay test unitario** de esto: el arreglo está en componentes y el proyecto no tiene entorno de tests de React.
- **Efecto secundario a tener en cuenta**: un soltado ilegal ya no penaliza. Antes un desliz del dedo costaba un fallo y rating.

## H29: arrastre colgado (la pieza queda clavada en su casilla y se come los toques)
- **Síntoma** (confirmado por vos en un puzzle): tras una serie de errores, la pieza que tocabas quedaba **más clara en su casilla de origen** y no se podía avanzar por un rato. Es lo que H28 había dejado sin explicar.
- **Causa probable**: el navegador pierde el evento de «soltar» y la librería (`react-chessboard` sobre dnd-kit) sigue creyendo que arrastrás. Mientras dura: la pieza de origen queda al 50 % de opacidad y hay un oyente en `document` que **frena todos los clics y toques** (lo leí en el código del sensor; se retira recién 50 ms después de cerrar el arrastre). Por eso «no se puede avanzar».
- **Lo que pude reproducir**: **solo provocando la pérdida del «soltar»** (bloqueando `pointerup`/`touchend`/`mouseup` antes de que lleguen a la librería). Así quedó la pieza atenuada 5 s+ y **el primer clic sobre un botón no hacía nada**, con el `Board` de main. **No sé qué hace perder ese evento en tu Xiaomi** (no lo vi ocurrir solo en 60+ arrastres simulados): el seguro cubre el síntoma, no esa causa.
- **Arreglo** (`ui/Board.tsx`): al levantar el dedo se espera 350 ms; si el arrastre sigue abierto se despacha un `resize` en `window` (la librería cancela su arrastre ante un `resize`: suelta los oyentes y limpia la pieza) y, si 150 ms después sigue abierto, se vuelve a montar el tablero. No actúa con otro dedo apoyado ni con un arrastre sostenido (probado: 2 s en medio y suelta bien). Primera versión (solo remontar): **no alcanzaba**, el oyente que se come los toques sobrevive al remontaje; lo mostró el e2e.
- **Verificación**: e2e sin conexión suma «arrastre colgado: el tablero se recupera solo» y, justo después, el paso de «Ver solución» (falla si el seguro no limpia los oyentes: se comprobó con el `Board` de main); prueba táctil por CDP 3 de 3 (toque en «Ver solución» tras el «soltar» perdido); 10 arrastres de error seguidos sin nada atenuado. **No probado en un teléfono real.**

## H30: paquete de arranque más liviano (686 KB → 425 KB)
- **Causa**: «Hoy» importaba las 88 líneas de aperturas (~208 KB de fuente) y todas las lecciones, solo para saber qué apertura sorteaba, cuántas líneas tiene y cuál es la próxima lección.
- **Cambios**: `planSnapshot` baja `content/lessons` y `styled` con `import()`; «Apertura del día» baja `openingLines` con `import()` (el contador de líneas aparece al cargar); la pantalla de errores de «Tu progreso» baja la lección sugerida igual; `Learn` pasó a ser una ruta perezosa. Chunks nuevos: `lessons` 81 KB, `openingLines` 143 KB, `Learn` 6 KB.
- **Supuesto fijado por test**: el sorteo de la apertura del día excluye `peon-rey` y `peon-dama` (únicas sin líneas a fondo) con una lista fija en `features/home/Home.tsx`; `content/__tests__/openings.test.ts` falla si esa lista deja de ser cierta (hay que actualizar ambos si se agregan líneas a otra apertura).
- **Costo**: la primera vez que se abre «Hoy» con la lección sugerida o «Aprender», hay un instante de «Cargando…». Todo queda en la caché del service worker (el e2e sin conexión pasa).
- **Verificación**: tsc, eslint, vitest (570 en verde) y e2e sin conexión OK. **No revisé capturas** de «Hoy» y «Aprender»: lo único comprobado de la apertura del día es que el e2e no tira errores de consola.

## H31: diagnóstico del tablero, recordatorio de backup y tendencia de tus partidas
- **Contador del arrastre colgado** (`data/diag.ts`, claves `diag.stuckDrag.*` en `settings`): cada vez que el seguro de H29 cancela un arrastre suma 1 («cancelados») y, si tiene que remontar el tablero, suma 1 a «remontados». Se ve en Ajustes → «Diagnóstico del tablero». **0 = el seguro nunca hizo falta.** Entra en el backup (viaja con `settings`). El e2e comprueba que los arrastres normales, legales e ilegales, NO suman y que el colgado sí.
- **Recordatorio de backup** (`engine/backupReminder.ts`, `features/home/BackupReminder.tsx`): aviso en «Hoy» si nunca hiciste backup y llevás ≥ 7 días de uso, o si el último tiene ≥ 30 días. «Más tarde» lo silencia 7 días. Sin datos no avisa. La fecha del último backup (`lastBackup`) se anota al exportar, desde Hoy o desde Ajustes (ahí también se muestra). **Límite**: al importar un backup se restauran también `lastBackup` y la fecha de silencio tal como estaban al exportar.
- **Tendencia** (`engine/trend.ts`, `features/plan/Trend.tsx`, en «Tu progreso»): precisión media por semana (lunes a domingo, hora local) de tus partidas analizadas de Lichess y Chess.com; solo se dibujan semanas con ≥ 2 partidas y las últimas 12. El veredicto compara la mitad más nueva con la más vieja de todas las partidas analizadas, **solo con ≥ 8 partidas**, y llama «igual» a una diferencia menor a 3 puntos (supuesto mío, no calibrado con datos reales: entre partidas sueltas la precisión oscila bastante). La fecha usada es `createdAt` de la partida. El eje vertical se ajusta a los datos, sin cero fijo: los números de los extremos están en el gráfico.
- **Peso**: el paquete de arranque pasó de 425 a 431 KB. El backup se baja con `import()` desde «Hoy» (arrastra zod; una primera versión estática lo había subido a 520 KB).

## H32: pestaña «Jugar» (partida contra la app con aviso tras cada jugada)
- **Decisiones de Facu**: quinta pestaña «Jugar»; el aviso llega **después de cada jugada tuya** (no antes ni a pedido); niveles ajustables; las partidas **se guardan** y entran al análisis y al repaso.
- **Rival** (`engine/opponent.ts`, `Engine.searchLines`): Stockfish no baja de ~1300 Elo con sus opciones, así que los 6 niveles buscan poco (profundidad 1 a 12), miran las N mejores jugadas (MultiPV) y eligen una al azar con peso `exp(-pérdida/temp)`, y con cierta probabilidad juegan una jugada cualquiera (regalan piezas). **Los niveles NO están calibrados a un Elo**: `src/test/levels.test.ts` (`LEVELS=1`) solo comprueba que cada nivel le gana al anterior. Con 20 partidas por par (mitad con cada color; las que no terminan en 160 jugadas se adjudican por evaluación): 2 vs 1 → 17 ganadas / 3 perdidas; 3 vs 2 → 15 / 5; 4 vs 3 → 15 / 3 (2 tablas); 5 vs 4 → 20 / 0; 6 vs 5 → 20 / 0. Los saltos grandes de 5 y 6 muestran que los niveles altos están muy por encima de los bajos (los pasos entre 1 y 4 son más parejos: 15–17 de 20). La recomendación «para ~500–600 de Chess.com probá el 2 o el 3» es una **suposición mía**, no medida.
- **Aviso** (`engine/playCoach.ts`): reusa `analyzeGame` con una partida de una jugada (mismos umbrales 5/10/20 y mismas explicaciones de `commentary.ts`), así que lo que dice acá coincide con el análisis posterior. Evaluaciones a profundidad 12 (el análisis de Partidas usa 14). Sin error: «¡La mejor jugada!» o «Bien» con la mejor del motor. Las explicaciones de errores son las plantillas de siempre: **no las verifica ningún programa**.
- **Guardado** (`data/play.ts`): al terminar (mate, tablas o rendición) se guarda como partida de origen `app` (`id` `app-<inicio>`, velocidad `practice`) y se guarda el análisis con las evaluaciones ya calculadas jugando (una por posición; las que falten se calculan al final), y los errores tácticos graves van a Repaso como cualquier partida. La partida **en curso** se guarda en `settings` (`play.current`) en cada jugada y se puede retomar. Rendirse cuenta como derrota.
- **Deshacer**: quita tu última jugada y todo lo posterior; no queda registrado en la partida guardada (solo se informa cuántas veces se usó). Por eso la precisión es la de la partida final.
- **Límites**: sin reloj, sin ofrecer tablas, sin enroques/promociones probadas a mano (las cubre el tablero existente), el rival juega aperturas raras en los niveles bajos, y el aviso depende del motor del teléfono (en un celular lento la evaluación de profundidad 12 puede tardar unos segundos). **No probado en un teléfono real.**
- **Verificación**: tests de `chooseMove`/`feedbackFor`; e2e sin conexión (jugar e4, aviso, respuesta del rival, deshacer, rendirse y guardar); recorrido en Chromium a 360 px (arranque, aviso, deshacer, pista, retomar tras recargar, rendirse, ver análisis).

## H33: nivel adaptativo en «Jugar»
- **Qué es** (`engine/adaptive.ts`, `data/play.ts`): un valor entre 1 y 6 con decimales; el rival juega con el nivel redondeado. Es la primera opción de «Jugar» y queda elegida por defecto. Arranca según el nivel de partida elegido al instalar (Recién empiezo → 1, Hasta 800 → 2, 800–1200 → 3, más de 1200 → 4) y se guarda en `settings` (`play.adaptive`).
- **Regla**, simple y fija (no es un Elo): ganar +0,4 (+0,2 si usaste 3 o más entre pistas y deshacer), perder −0,4 (rendirse cuenta como perder), tablas +0,05. Con 0,4 hacen falta **dos victorias seguidas para subir y dos derrotas seguidas para bajar**. Una primera versión con pasos de 0,5 subía de nivel con una sola victoria porque `Math.round(2.5)` da 3 (lo atrapó una prueba antes de mergear). Una partida con menos de 6 jugadas tuyas **no cuenta** (para que rendirse enseguida no te baje el nivel).
- **Supuestos míos, no medidos**: los pasos y los umbrales. Si en la práctica sube o baja demasiado rápido, se cambian las constantes de `engine/adaptive.ts`.
- **Se muestra**: al terminar, «Subís al nivel N», «Bajás al nivel N: para afianzarte» o «Seguís en el nivel N»; el título de la partida lleva «(adaptativo)». Las partidas con un nivel fijo no mueven el valor adaptativo.
- **Verificación**: tests de la regla y de `saveFinishedGame` con IndexedDB falsa (dos victorias suben, rendirse rápido no cuenta, sin adaptativo no cambia nada); e2e sin conexión; recorrido en Chromium a 360 px (opción marcada por defecto, título, resumen). **No jugué una serie de partidas reales** para ver cómo se siente la progresión.

## H34: dificultad fija o adaptativa, en pasos de 25 (reemplaza la lista de 6 niveles de H32/H33)
- **Pedido de Facu**: elegir entre dificultad fija o adaptativa, y subir/bajar «de a 25». Acordado: escala fina propia y un interruptor «Adaptativo» más la dificultad con −/+.
- **Escala propia 400–1800, múltiplos de 25** (`engine/opponent.ts`: `levelAt`, `clampPoints`). **No es un Elo** y la pantalla lo dice. Los 6 niveles de H32 quedan como anclas (400, 600, 800, 1000, 1400, 1800: elegí esos números yo, sin calibrar) y entre dos anclas se interpolan profundidad, jugadas candidatas, temperatura (geométrica) y probabilidad de regalar.
- **Dificultad guardada** (`play.points`) única para los dos modos: en fijo queda donde la pongas; en adaptativo es de donde arranca y después se mueve sola. Interruptor `play.adaptiveOn` (por defecto activado). Control: deslizador de 25 en 25, botones −100/−25/+25/+100 (≥ 48 px) y el número grande. Se migra lo guardado con el modelo viejo (`play.adaptive`, `play.level`, y la partida en curso con `level`): nivel N → ancla N, con decimales interpolados.
- **Regla adaptativa nueva** (`engine/adaptive.ts`): ganar +50, perder −50 (rendirse cuenta), +25 si ganaste con 3 o más entre pistas y deshacer, tablas 0; partidas con menos de 6 jugadas tuyas no cuentan. Ya no hay «dos victorias seguidas»: cada resultado mueve. Pasos y umbrales son **supuestos míos**. Inicio: Recién empiezo 400, Hasta 800 → 600, 800–1200 → 800, más de 1200 → 1000.
- **Lo que se midió** (`LEVELS=1 LEVEL_PAIRS="a:b,…"`, 20 partidas por par, mitad con cada color): 625 vs 600 → 10 ganadas / 9 perdidas (1 tabla); 700 vs 600 → 11 / 9; 900 vs 800 → 13 / 7; 1200 vs 1000 → 17 / 2 (1 tabla); 1600 vs 1400 → 18 / 0 (2 tablas). Lectura honesta: **un paso de 25 no se distingue de una moneda al aire**, y 100 puntos en la zona baja tampoco se nota con 20 partidas; la diferencia aparece con ~200 puntos o más. Los botones de 25 sirven para ajustar, pero no esperes sentir cada paso. En el adaptativo, la dificultad se acumula de a 50 por partida, así que a lo largo de varias partidas sí se nota.
- **Verificación**: tests de la escala (rango, redondeo, anclas exactas, monotonía de los parámetros cada 25 puntos, migración), de la regla adaptativa y de `data/play` (guardado, migración, adaptativo on/off); e2e sin conexión; recorrido en Chromium a 360 px (±25, ±100, mínimo con el botón deshabilitado, deslizador, modo fijo no cambia el valor tras una partida). **No probé una serie de partidas reales.**

## H35: scroll sobre el tablero y barra de avance fija
- **Síntoma** (captura de Facu en «Hoy», Xiaomi): al querer scrollear, la pantalla «se congelaba»: el tablero ocupaba casi todo el ancho y debajo había poco lugar.
- **Causa comprobada**: la librería del tablero marca **todas** las piezas con `touch-action: none` y `ui/Board.tsx` lo ponía también en todo el contenedor, así que **ningún** toque sobre el tablero podía scrollear la página. Con toques reales por CDP, en la versión anterior un deslizamiento vertical desde casilla vacía, pieza rival o pieza propia dejaba `scrollY = 0`.
- **Arreglo**: el contenedor (`.board-wrap`) deja pasar el scroll vertical y solo frenan el scroll las **piezas que se pueden arrastrar en ese momento** (las del bando que mueve, con el tablero activo; `data-drag` y reglas en `index.css`). Con el arreglo: desde casilla vacía y pieza rival la página scrollea (≈ 270–300 px en la prueba); desde una pieza propia arrastrable **no** scrollea, porque ahí empieza un arrastre (el arrastre táctil e2→e4 sigue andando). Es un compromiso: la librería solo ofrece activar el arrastre por distancia, no por mantener apretado, así que no se puede dejar scrollear también desde las piezas propias sin romper el arrastre. En tableros de solo mirar (líneas, partidas, aperturas) o con el puzzle terminado, todo el tablero scrollea.
- **«Hoy» más compacto** para que el tablero no tape todo: la racha pasó al encabezado (versión corta), la mascota y el saludo se achicaron, el puzzle del día perdió el subtítulo «Un desafío para hoy». El tablero empieza más arriba (≈ 217 px en una pantalla de 780) y los botones Pista/Ver solución y la tarjeta siguiente quedan a la vista.
- **Barra de avance pegada al tablero** (`ui/StepNav.tsx`, usada en estudiar líneas, aperturas, partidas de ejemplo y análisis de partidas): ◀ ▶ grandes (64 px de alto, casi todo el ancho; ⏮ ⏭ más chicos) **justo debajo del tablero**, antes de la barra de progreso, el texto de la jugada y la nota. Como el tablero siempre mide lo mismo, los botones quedan en el mismo lugar sin importar el largo de la nota, el mensaje o la lista de jugadas (antes iban después de la nota y se corrían). Una primera versión los fijaba abajo de la pantalla, sobre la barra de pestañas; Facu pidió «pegadas al tablero» y se cambió. Probado en una línea del repertorio: la barra queda a 8 px del tablero, entra completa sobre la barra de pestañas y no se mueve en 11 pasos. También avanzan con ← y → del teclado.
- **Verificación**: e2e sin conexión suma «scroll desde el tablero» (toques por CDP: casilla vacía y pieza rival); y se ignora el aviso inocuo de Chrome «Ignored attempt to cancel a touchend event» (aparece justo al scrollear desde el tablero). **No probado en el Xiaomi real.**
- **Si sigue molestando**: la alternativa es que en pantallas táctiles las piezas se muevan solo tocando (origen y destino) y el arrastre quede como opción. No lo hice sin consultarte porque cambia cómo jugás.

## H36 — Sin arrastre
- **Pedido**: «Quita el arrastre, yo juego con clicks». `allowDragging: false` en `ui/Board.tsx`; las jugadas son tocar la pieza y tocar el destino (con los puntos de casillas legales).
- **Consecuencias**: ya no hace falta `touch-action: none` en ninguna pieza (el dedo sobre cualquier casilla scrollea la página, también sobre piezas propias); se eliminaron el seguro del arrastre colgado (H29), `data/diag.ts` y el bloque «Diagnóstico del tablero» de Ajustes (H31). Las claves `diag.*` que ya estén guardadas quedan inertes en la base.
- **e2e**: los casos de arrastre se reemplazaron por «tocar una casilla ilegal no cuenta como error», «el tablero no se arrastra» y scroll desde pieza propia.

## H37 — Historial en «Jugar»
- **Por qué**: la escala 400–1800 y los pasos del adaptativo (±50) son números míos sin datos de Facu; la única forma honesta de calibrarlos es con sus partidas. Esta entrega junta esos datos y se los muestra; **no cambia ningún número del adaptativo** (sin partidas reales, cualquier ajuste sería inventado).
- **Datos**: las partidas contra la app guardan `play: {points, assists}` (campo opcional, sin migración de Dexie; el backup lo conserva porque el esquema es `loose`). Las anteriores a H37 salen del número del nombre del rival («ChessBro · 650 (Fácil)»), con ayudas = 0.
- **Lectura**: franjas de 200 puntos (la última, 1400–1800). Con menos de 3 partidas por franja no se concluye nada. «Te va bien hasta X» = la franja más alta con ≥ 60 % de puntaje; «te cuesta» = la primera franja por encima con < 40 %. No es un Elo: es resultado observado.
- **Pendiente real**: con ~10–20 partidas suyas revisar `STEP_WIN`/`STEP_LOSS` y las anclas de `opponent.ts`.

## H38 — Momentos clave al terminar una partida
- **Qué**: el resumen de «Jugar» lista los 3 errores que más probabilidad de ganar costaron (en el orden de la partida), cada uno con la explicación «qué pasó» del coach (`coachAnswer(..., 'what')`) y un enlace. Si un tipo de error se repite (≥ 2), se nombra y se da el consejo «cómo lo evito».
- **Enlace**: `/partidas/:id?ply=N` abre el detalle parado en ese error, con el coach abierto (`GameDetail` lee `?ply` una sola vez, ajustando estado durante el render porque la regla de lint prohíbe `setState` en efectos).
- **Sin cambios de análisis**: reusa los errores que ya se calculan (umbrales 5/10/20). Sin errores, el resumen dice que no hubo.

## H39 — Lección «Mates clásicos»
- **Qué**: lección `mates-clasicos` (banda 800–1100, después de «Mate en 2»): tres patrones que se repiten (Anastasia, árabe, Boden), cada uno con diagrama y dos ejercicios de mate en 1 (uno por lado del tablero). El estilo «serio» usa el mismo texto (como `mate1` y `mate2`, no tiene personajes).
- **Qué ya existía**: el pasillo, la escalera, la coz (mate ahogado) y el pastor están en «Mate en 1: cinco patrones»; por eso no se repiten acá.
- **Verificación**: cada ejercicio tiene un único mate en 1 (Stockfish, `verifyExercise`); los textos largos y los pasos se comprueban con chess.js (casillas que cubre cada pieza, quién protege a quién). Hubo dos errores propios atrapados antes de publicar: en el primer borrador de «árabe» la torre ya daba jaque (posición ilegal) y yo decía que la torre «cubría h8», cosa que chess.js no cuenta con el rey en medio; se reescribió como «da jaque por la columna».
- **Fuentes**: ninguna enlazada (no pude abrir páginas externas para confirmar un enlace; no inventé uno).

## H40 — «Sacrificios que ganan» y un error de H39
- **Error mío en H39 (ya en producción 1.31.0)**: la lección nueva no estaba en `ORDER` (`content/lessons.ts`), y `ORDER.indexOf` da −1 para lo que falta: «Mates clásicos» se ordenaba **primera de todas** (antes de «Cómo se mueven las piezas»). Los tests no lo vieron porque nadie comprobaba el orden. Arreglo: está en `ORDER` (tras «Mate en 2») y un test exige que toda lección esté en `ORDER`, sin repetidos.
- **Lección nueva** `sacrificios` (banda 800–1100, tras «Ensartada»): concepto (sacrificar ≠ regalar), las tres cuentas (qué entrego, qué consigo y si es forzado, qué puede contestar el rival), qué hacen por dentro (sacar un defensor, abrir líneas al rey, dejarlo sin casillas) y 6 puzzles.
- **Puzzles**: `scripts/add-lesson-puzzles.mjs` los saca de los subconjuntos de `public/puzzles/` (rating 850–1150, 1–2 jugadas del usuario, sin otros motivos tácticos mezclados; 4 con mate y 2 sin mate). Se revisaron con Stockfish (profundidad 14): en los seis, la jugada del puzzle es la mejor y la segunda pierde ≥ 47 puntos de probabilidad de ganar. No se verificó cada explicación de «por qué»: es la general del tema, a propósito.

## H41 — «¿Qué quiere hacer el rival?»
- **Pedido**: «hacé las otras opciones que me diste con lo de mates clásicos»: faltaba la del hábito (jaques, capturas, amenazas). Antes la había descartado por solaparse con «Chequeo de seguridad» y «Calcular con método»; el pedido es explícito, así que se hizo, pero **enfocada en lo que no cubren**: leer la amenaza del rival y responderla (ya existía el método de calcular y el chequeo de piezas colgadas, no un entrenamiento de *defender*).
- **Lección** `amenazas` (banda 800–1100, primera de la banda, antes de «Mate en 2»): la pregunta previa, cómo leer la amenaza, las cuatro formas de pararla (mover, defender, tapar, capturar al que amenaza) y 6 puzzles defensivos. Una adivinanza de concepto (opción múltiple).
- **Puzzles**: `defensiveMoveEasy` en `lessonPuzzles.json` (clave propia para no mezclarlos con `defensiveMove` de 1300+; hereda la explicación de ese tema por `THEME_KEY`). Salen de `public/puzzles/` con `scripts/add-lesson-puzzles.mjs`, ahora con una lista de temas (rating 700–1100, solo apertura y medio juego, sin otras etiquetas tácticas; solo había 10 candidatos y se tomaron 6). Con Stockfish (profundidad 14), la jugada del puzzle es la mejor en los seis y la segunda pierde ≥ 37 puntos de probabilidad de ganar.
- **No verificado**: el texto de la lección es general (no habla de ninguna posición concreta, así que no hay afirmaciones sobre casillas para comprobar con chess.js); la pedagogía de «las cuatro formas» es consejo de manual, no algo que un test compruebe.

## H42 — Misiones con guía
- **Pedido**: «una parte lúdica donde yo vaya jugando y me vayan explicando». «Jugar» ya explicaba tras cada jugada, pero en tono neutro y sin objetivo ni progreso; elegiste «Misiones con guía». Lo que se hizo: mini-partidas con un objetivo, un personaje (los seis guías) que habla al empezar y después de cada jugada tuya, y estrellas.
- **Objetivos** (`engine/missions.ts`, lógica pura con tests): `mate` (dar mate en N jugadas tuyas), `promote` (coronar) y `material` (quedar con +X puntos de material; se cuenta recién cuando el rival ya respondió, para que un cambio de piezas no cuente a mitad de camino). Pierdes si te dan mate, hay tablas (ahogado incluido) o se acaban las jugadas.
- **Estrellas**: 1 por cumplirla, 2 sin pistas, 3 sin pistas y con holgura (hasta el 70 % del límite). Se guarda la mejor marca en `settings` (`missions.progress`), así que entra en el backup sin migración.
- **Contenido**: 8 misiones: dos mates (dos torres; dama y rey), dos de coronar (posiciones de las lecciones de oposición) y cuatro de ganar material con puzzles de Lichess (horquilla, clavada, ensartada, pieza colgada). El rival es el de `opponent.ts` (400 en finales, 600 en tácticas).
- **Verificación**: `src/test/missions.test.ts` (`MISSIONS=1`) juega a un «jugador fuerte» (mejor jugada del motor, profundidad 10) contra el rival de cada misión: ganó las 8, las 5 veces cada una, dentro del límite (el límite se ajustó con eso: la escalera pasó de 12 a 24 jugadas y la de dama y rey de 14 a 20; el jugador fuerte usó hasta 15 y 13). Con un humano, el mismo límite es holgado pero no regalado.
- **No verificado**: que las explicaciones del guía (`feedbackFor`, las mismas de «Jugar») sirvan en cada posición de misión; las frases del guía son genéricas y están en `content/missions.ts` (`intro`, `tip`) sin afirmaciones sobre casillas. No se probó en el celu. Las tácticas se resuelven en 1–2 jugadas contra un jugador fuerte: para un humano son más duras.
- **Estilo serio**: las misiones tienen estrellas y personajes, así que el enlace desde «Jugar» solo aparece en el estilo Juego (la ruta existe igual).

## H43 — Más misiones
- 16 misiones en 3 grupos (finales, mates, tácticas); la lista y «siguiente» siguen ese orden. Los puzzles nuevos salen de `lessonPuzzles.json` (mate en 2/3, doble jaque, atracción, descubierta, atrapada, ensartada).
- Límites calibrados con la simulación (8 partidas por misión): «Rey y torre» pide 40 jugadas (el jugador fuerte llegó a 28); «Pieza sin salida» pide 3 puntos en 6 jugadas (con 5 en 5 una partida se perdía si el rival se desviaba).
- Las tácticas se resuelven en 2–3 jugadas para un jugador fuerte: son cortas a propósito.

## H44 — Más misiones (24)
- 8 misiones nuevas desde `lessonPuzzles.json` (pistas 600–1300 de Lichess); las de 800 puntos enfrentan al rival de 800. Simulación: 8 partidas por misión, todas ganadas en 2–3 jugadas.
- Los textos del guía son genéricos sobre el tema; solo el puzzle está verificado por el motor.

## H45 — Aventuras (32 misiones)
- Grupo nuevo «Aventuras»: 8 puzzles de `public/puzzles/` (smotheredMate, backRankMate, xRayAttack, clearance, interference, trappedPiece, promotion, intermezzo; 600–860) con intro en primera persona de la pieza-guía. Simulación: 8 partidas por misión, todas ganadas en 1–3 jugadas.
- Las introducciones son de tono, no afirman casillas; solo el puzzle está verificado por el motor.

## H46 — Retos relámpago (40 misiones)
- Grupo «Retos»: 8 puzzles de `public/puzzles/` (844–1072) contra el rival de 1000. Simulación: 8 partidas por misión, todas ganadas en 2–3 jugadas. Textos de tono; solo el puzzle está verificado.

## H47 — Objetivos nuevos: llegar y aguantar (48 misiones)
- `reach`: gana al terminar una jugada tuya de esa pieza en la casilla destino; pierde si se comen la pieza o se pasan las jugadas. `survive`: gana al completar N jugadas tuyas (con la respuesta del rival) sin ceder más de `maxLoss` puntos. Estrellas de «aguantar»: 3 si no cediste nada, 2 si cediste algo, 1 con pistas.
- «Rutas» usan peones trabados (d4/d5) para que rey y caballo contra rey no sea tablas al instante (chess.js lo da por terminado). El simulador usa distancia geométrica y esquiva casillas atacadas.
- «Defensa» (5 puzzles defensivos de Lichess de 729 a 1089): con maxLoss 0 el jugador fuerte perdía material en 3 de 5 (los puzzles no exigen no ceder nada), así que `maxLoss` es 1; con 12 partidas, todas aguantan. Los 2 fallos de «Rutas» en 12 partidas son tablas por repetición (el simulador oscila) y 1 de 12 en caballo-viaje por jugadas; por eso se subió a 14.
- Simulación (12 partidas): caballo-tesoro tuvo 1 tablas en 12 (ahogado o peones capturados); no es un fallo del juez. «Desviar al defensor» pasó de 5 a 3 puntos porque 1 de 12 se pasaba de jugadas.

## H49 — Revisión de los textos de las misiones
- Se compararon intro, pista y mensaje de victoria de las 48 misiones con su posición y la línea del puzzle. Errores corregidos: «Mate en dos» decía que el rival estaba solo (tenía dama); «Clavar y cobrar» y «La clavada que gana» describían mal la táctica real (clavada del peón f7; cambio dama por torre); «El entrometido» y «Reto: el entrometido» hacían entrometido al alfil/propia pieza cuando es el rey rival el que corta la defensa; «Coronar con trampa» hablaba de piezas que limpian el camino cuando es una carrera de peones; «Pasillo» ganaba «sin defensor»; el guía de «Rayos X» era un alfil sin alfiles en la posición; «La gran cacería» usaba al caballo cuando caza un peón; «Aguantá» (dama) decía «algo por caer» cuando es un jaque.
- Los tests `lo que afirman los textos` fijan con chess.js los hechos más fuertes (mates, doble jaque, clavada, jaque inicial, interferencia, coronación). El resto de las frases son consejos generales.

## H50 — Misión por punto débil y misiones de tus partidas
- Plan: si hay punto débil y el estilo es Juego, se agrega una tarea «Misión: …» (5 min) justo después de la del punto débil. `FOCUS_MISSIONS` mapea el tipo de error a misiones (colgadas, mate recibido, mate perdido, táctica perdida, finales; apertura y posicional no tienen). Elige la primera sin cumplir; si están todas, la de menos estrellas.
- Misiones de tus partidas: salen de errores graves (no imprecisiones) de las últimas 12 partidas analizadas, hasta 2 por partida y 8 en total. El objetivo sale de la línea principal que el motor calculó antes de tu jugada: mate perdido → mate en (mate + 2); táctica perdida → material que gana esa línea (tope 5; mínimo 2; si era mate forzado, misión de mate); material colgado o mate recibido → aguantar 3 jugadas perdiendo lo que pierde la línea (mínimo 1; si ni la mejor jugada evita el mate o pierde más de 2, no hay misión). El rival es de 800 (no el de la partida). No se guarda nada nuevo: se recalcula desde el análisis; las estrellas van en el mismo `missions.progress` con id `g:<partida>:<jugada>`.
- Verificación: con posiciones de puzzles tratadas como errores (43 misiones armadas), un jugador fuerte contra el rival de 800 ganó 166 de 172 partidas (96,5 %). «Desviar al defensor» (puzzle QlhHO) falla siempre por jugadas: el objetivo sale de la línea del motor y el simulador juega otra cosa; no se corrigió. Con tus partidas reales falta verlo.

## H51 — Maestría (56 misiones)
- Grupo «Maestría»: 8 puzzles de `public/puzzles/` (1009–1294) contra el rival de 1200. Simulación (10 partidas por misión): las 8 ganadas en 1–2 jugadas.
- Se descartó «Coz en tres tiempos» (YBQfz, mate en 3): el jugador fuerte perdía 9 de 10 (elegía otra línea ganadora más larga que el límite); se reemplazó por una coz en dos jugadas (R1x7m).
- Los tests fijan con chess.js los hechos que afirman los textos (rey rodeado de sus propias piezas, la torre que recaptura defendía a la dama, la torre no ve d8 antes del jaque, la dama sin jugadas, la columna h abierta).

## H52 — Siete lecciones tácticas con puzzles de Lichess
- Lecciones nuevas (`content/lessonsTacticas.ts`): «Pasillo y mate ahogado» (b1), «Coronar con táctica» (b1), «Rayos X», «La jugada intermedia», «Interferencia y despeje» y «Ataque al rey» (b2). Total: 44 lecciones.
- Ejercicios: 41 puzzles de Lichess del repo (`public/puzzles/`, rating 650–1300, RD ≤ 80, 1 o 2 jugadas tuyas, solo la etiqueta del tema más las de fase) agregados con `scripts/add-lesson-puzzles.mjs` (idempotente; no repite puzzles de otros temas). Como los demás de Lichess, no se re-verifican con Stockfish: ya vienen validados por Lichess.
- Los pasos son de concepto, sin diagramas ni afirmaciones sobre casillas (no hay nada que contrastar con chess.js); cada lección lleva su «Explicame más» por tema (`THEME_MORE`). No tienen versión seria aparte: el texto ya es técnico.

## H53 — Torre contra peón
- Lección `torre-peon` (b3) con 3 ejercicios escritos a mano: dos de tablas (el rey va a la casilla desde la que recaptura al coronar) y uno de victoria. Verificados con Stockfish (`verifyExercise`) y con chess.js (jaque del peón, casillas legales, recaptura y material insuficiente).
- Quedaron afuera «Torre en séptima» y «Alfiles de colores opuestos»: los candidatos que probé no tenían una jugada única clara (la mayoría ganaba con cualquier jugada) o, en el segundo caso, los alfiles resultaron del mismo color. Hace falta buscar mejores posiciones antes de enseñarlos.

## H54 — Duelos y Cumbre (86 misiones)
- 30 misiones armadas por un generador a partir de `public/puzzles/` (rating, RD ≤ 80, 1–3 jugadas tuyas, un solo motivo táctico más las etiquetas de fase; sin repetir puzzles de otras misiones ni lecciones; sin coronación). El objetivo sale de la línea del puzzle: si termina en mate, «mate en (jugadas tuyas + 2)»; si no, «ganar» el material neto de la línea (mínimo 3, tope 9) en (jugadas tuyas + 4).
- Los textos del guía son por tema y no afirman nada de casillas concretas (no hay nada que contrastar con chess.js salvo que el puzzle termina en mate o gana ese material, que garantiza el generador). Los títulos se repiten entre «Duelos» y «Cumbre» a propósito.
- Simulación (6 partidas por misión, un jugador fuerte con el rival del grupo): las 30 ganadas en todas. Se descartó «pieza atrapada» en Cumbre: en 2 puzzles distintos el rival rescataba la pieza en 1 de 5 partidas, no es un fallo del juez sino que la táctica depende de que el rival no la vea; en Duelos funciona.

## H55 — Finales con puzzles de Lichess
- Lecciones `finales-peones`, `finales-torre` (b3) y `zugzwang` (b4), con 6 puzzles cada una (`pawnEndgameB`, `rookEndgameB`, `zugzwang` en `lessonPuzzles.json`; rating 1228–1570, un solo motivo más etiquetas de fase). `add-lesson-puzzles.mjs` ahora también lee `p1400`.
- Pasos de concepto sin diagramas. Zugzwang tiene pocos puzzles limpios en 800–1600 (92 candidatos con el filtro).

## H56 — Misiones para el nivel actual (110)
- Hasta H54 las misiones de puzzle empezaban en rating 850: para alguien de ~500–600 eran un salto. Se agregan «Primeros pasos» (450–760, rival 600) y «En camino» (700–950, rival 800), 12 cada una, con el mismo generador que H54 (objetivo derivado de la línea; incluye «mate en una»). Van primero en la lista y en «Seguir».
- Simulación (6 partidas por misión): las 24 ganadas en todas. Textos por tema, sin afirmaciones sobre casillas.

## H57 — Cuatro lecciones más con puzzles de Lichess
- `tacticas-apertura` (b1, 8 puzzles de 930–1059), `tacticas-final` (b3, 8 de 1077–1291), `jugada-tranquila` (b3, 6 de 1239–1442) y `defensa-activa` (b3, 6 de 1241–1594). Total: 52 lecciones.
- `add-lesson-puzzles.mjs`: los temas nuevos usan `avoidMissions` (no repiten los puzzles de las misiones). A los temas anteriores no se les aplicó para no cambiar ejercicios que ya existen (el progreso se guarda por id de puzzle).
- Se agregaron los textos generales de `opening` y `endgame` en `themeBlurbs.ts` para el «Explicame más»; en los puzzles sueltos no se muestran porque son temas «genéricos» que `ThemeNotes` oculta.
- Quiet move tiene pocos candidatos limpios (28 en 900–1500): no da para otra tanda.

## H58 — Lecciones de práctica para el nivel inicial
- `practica-mate1` y `practica-colgadas` (b0, 10 puzzles cada una, rating 534–806), `practica-horquilla` y `practica-clavada` (b1, 8 cada una) y `practica-mate2` (b1, 8). Puzzles de 450–900, sin repetir los de las misiones ni los de otras lecciones. Total: 57 lecciones.
- Las lecciones originales de esos temas tienen 4 puzzles; estas son para repetir hasta ver el patrón de un vistazo.
- `lichess()` ahora acepta cualquier jugada que dé mate cuando el puzzle se resuelve con una sola jugada tuya (antes solo valía la del puzzle y un mate alternativo se marcaba mal).

## H59 — El plan usa las lecciones nuevas
- `FOCUS` (engine/patterns.ts) tiene ahora `more`: lecciones extra por tipo de error, en orden. `planSnapshot` propone la principal (`lessonId`) y, cuando ya está hecha, la primera de `more` sin hacer, siempre que no pase de una banda por encima del nivel de partida. Antes, con la principal hecha, el plan volvía a la siguiente lección del camino sin relación con el error.
- Revisión de textos de las lecciones de H52–H57: releídos sin encontrar afirmaciones sobre casillas o piezas concretas (son conceptuales). Lo único que afirman con números es «coronar en dama gana 8 puntos» (9 − 1).
- El camino de Aprender se ve bien en 390 px con 57 lecciones (≈7000 px de largo, separado por bandas con su contador); no se tocó.
- Calibración con partidas reales: no se hizo, porque los datos están en el navegador del celular y el proyecto no los ve. Necesita un usuario de Chess.com o Lichess (las partidas públicas se pueden bajar) o un backup.

- e2e: el chequeo «el avance se guarda (1/110)» falló sin causa clara 2 de las últimas 4 corridas del CI (pasa al reintentar y siempre en local). Ahora, antes de navegar, espera a que la estrella esté en IndexedDB y lo informa como un chequeo aparte: si vuelve a fallar se sabrá si no se guardó o si no se mostró. Mientras el e2e falle, el deploy se saltea: el H59 recién se publica con este cambio.

## H60 — Calibración con partidas reales (Chess.com `magmavolcanico`, 40 blitz recientes, Stockfish prof. 10)
- Herramienta opt-in: `src/test/calibrate.test.ts` (`CALIBRATE=1 CAL_IN CAL_USER CAL_N CAL_OUT`). Toma 1 de cada 3 partidas blitz de los JSON mensuales de Chess.com.
- Resultado: precisión media 61 %, pérdida media 5,7 pts de ganancia por jugada; por partida 3,6 imprecisiones, 2,7 errores y 2,4 errores graves. 17 ganadas / 22 perdidas. Rival medio 622 vs. tu 622.
- Tipos de error graves/errores: posicional 54, piezas colgadas 43, apertura 39, táctica perdida 30, final 29, mate recibido 6, mate perdido 1. En 27 de 40 partidas hay un error serio en las primeras 10 jugadas.
- Rating Chess.com blitz bajó de ~670 a ~566 en los últimos 4 meses (723 partidas, 340 G / 352 P / 31 T).
- Conclusión: la configuración vigente ya encaja (nivel «Hasta 800» → rival de «Jugar» en 600; el plan ya ignora «posicional» y prioriza piezas colgadas y apertura). No se cambiaron números. Su rating de tácticas en Chess.com (1315) no sirve de referencia: está inflado respecto de sus partidas.
- Supuesto: Chess.com = `magmavolcanico`; Lichess `ajedrezpordiversion` no se analizó.

## H61 — Torre en la séptima y alfiles de colores opuestos
- Lecciones `torre-septima` (b2) y `alfiles-opuestos` (b3), las dos que habían quedado afuera en H53. Total: 59 lecciones.
- Ejercicios a mano (9): ocho salieron de una búsqueda con Stockfish de posiciones con una sola jugada buena (una variante temporal de `oppositeBishops.test.ts`, con el rey cerca de los peones y con torres; no se guardó); `sp-3` es el mate clásico de las dos torres. Cada uno pasa `verifyExercise` y `validateFen` en los tests. Los de alfiles se confirmaron además a profundidad 20–22 (la segunda mejor jugada pierde, o deja escapar la victoria con evaluación ~0). En la séptima, `sp-1` y `sp-2` son ventajas de +2,5 a +3 donde la alternativa queda en +1,5: ahí la jugada es claramente la mejor, no la única que conserva ventaja.
- Se descartó un tercer candidato de séptima (torre a7 contra peón de b7): a profundidad 10 daba +2,9 y a 18 solo +1,8.
- Puzzles de Lichess (6) elegidos por id, porque Lichess no tiene etiqueta para estos temas (`FIXED` en `add-lesson-puzzles.mjs`). También se miraron con Stockfish: la jugada de la solución es la única buena.
- Las afirmaciones sobre casillas de los textos están en `exerciseMore.test.ts`. Los consejos generales no los verifica ningún programa (peones separados, «el jaque puede esperar»).
- `FOCUS.endgame.more` suma las dos lecciones: aparecen en el plan cuando el punto débil son los finales y la lección no pasa de una banda por encima del nivel de partida.

## H62 — Taller de aperturas y análisis de todas las partidas
- Datos: 3309 blitz y rápidas públicas de Chess.com (mayo de 2025 a noviembre de 2026), 3301 con jugadas suficientes. Primeras 10 jugadas de todas y 300 partidas recientes completas, Stockfish prof. 10 (`openingErrors.test.ts`).
- Las partidas de Lichess están solo en el navegador del celular: no se analizaron acá. El Taller las lee en la app («De las partidas que importaste»), una vez analizadas. La cuenta `ajedrezpordiversion` sigue sin confirmarse.
- Últimas 300 (9/10 a 8/11 de 2026): precisión media 63 %; 676 errores graves, de los que 116 fueron en las jugadas 1–10, 416 en las 11–30 y 144 después. Por tipo (errores y graves): posicional 358, piezas colgadas 300, apertura 291, táctica perdida 192, final 142, mate recibido 85, mate perdido 17. En 218 hubo en algún momento +3 o más según el motor, y 75 de esas se perdieron.
- Apertura (3301): con algún error grave en las primeras 10 jugadas, 43 % hasta abril de 2026 y 33 % desde agosto. Puntos obtenidos: 56 % sin errores graves al empezar, 43 % con alguno (es una asociación, no prueba que la apertura sea la causa).
- Lo más repetido: 1.e4 e5 2.♘f3 ♞c6 3.d4 con dama en d4 (28 de 30 veces c5 o ♞f6), 1.e4 d5 sin capturar (67 de 267; solo 3 de 49 desde agosto), 2…♝c5 sin tomar e5 (23 de 31), defensa de dos caballos con 5…♞xd5 (15 de 15).
- Ya corregido, no se incluyó: 3…f6 en la Italiana (23 de 130; 0 de 44 desde agosto). `cg5-dama`, `escandinava-caballo` y `dos-caballos-blancas` tampoco aparecieron desde agosto, pero esas posiciones salieron poco: quedan como repaso.
- Una posición queda aprendida con 3 aciertos a la primera en días distintos. Otra jugada distinta de las listadas la decide el motor (menos de 10 puntos de pérdida), salvo las habituales, que siempre se marcan.
- El plan manda al Taller cuando el punto débil es la apertura (antes, a la biblioteca).

## H63 — Partidas de Lichess en el análisis
- Facu confirmó que la cuenta de Lichess es suya y pasó el PGN exportado (1297 partidas, 1293 blitz, 25/4 a 23/12 de 2026). La API de partidas de Lichess da 404 desde el entorno de desarrollo con cualquier usuario. El PGN no se versiona.
- Chess.com no tiene partidas entre el 24/4 y el 16/8 ni después del 8/11: esos tramos los cubre Lichess.
- Los mismos errores aparecen en los dos sitios. Más repetidos: dama en d4 en la Escocesa (47 de 49), 5…♞xd5 en dos caballos (28 de 28), 2…♝c5 sin tomar e5 (32 de 44), caballo a d4 cuando atacan c6 con d5 (13 de 13 en tres posiciones).
- Error grave en las primeras 10 jugadas: 43 % de las partidas hasta el 24/4, 35 % hasta julio, 32 % desde agosto. Mezcla dos sitios con rivales distintos: es orientativo.
- 600 partidas enteras (300 recientes de cada sitio, prof. 10): precisión media 64 %; errores graves 224 / 830 / 261 en las jugadas 1–10 / 11–30 / 31 o más.
- Ventajas perdidas: 425 partidas llegaron a +3 o más y 138 se perdieron. En 129 se identificó la jugada que la soltó: 44 pieza colgada, 26 táctica perdida, 19 posicional, 15 mate recibido, 12 apertura, 7 mate perdido, 6 final; 87 de esas 129 entre las jugadas 11 y 30.
- Tiempo (Lichess, casi todo 3+0): 216 victorias y 64 derrotas por reloj.
- Descartadas: 2.♕h5 ♞c6 3.♘f3 g6 (pierde poco), 3.♕xd4 c5 (4 de 57, ninguna desde agosto) y la defensa después de 8.♗xd5 en dos caballos (la posición ya está perdida: se corrige antes, con 5…♞a5).

## H64 — Cerrar partidas ganadas
- Fuente: las 600 partidas completas del H63. Se buscaron las jugadas que bajaron de +3 o más a +1,2 o menos en partidas no ganadas (182); 179 se confirmaron a prof. 14. En 74 ya había 2 puntos de material o más; en 77 el material estaba igual o abajo (la ventaja era una táctica todavía no jugada). Por eso el texto aclara que «+3» es del motor.
- Se eligieron 26 a mano, casi todas con material de más y con varias jugadas buenas: el objetivo es no soltar la ventaja, no encontrar una jugada única. Agrupadas en cuatro preguntas.
- Cualquier otra jugada que el motor vea con menos de 10 puntos de pérdida se acepta; la que se jugó en la partida, nunca.
- Cada posición guarda la refutación (`refute`), que se muestra al resolver. Las posiciones no dicen rival ni partida (el repo es público).
- «De las partidas que importaste»: como mucho una por partida (la última ventaja perdida), 20 en total; no filtra por resultado, porque soltar +5 y ganar igual también enseña.
- El avance comparte la clave del Taller en `settings`, con prefijos `v:` y `vm:`.
- No incluye jugar la posición hasta el final contra la app: queda como posible paso siguiente.

## H65 — Rematar contra la app
- La partida arranca en la posición de antes del error, así que la primera jugada es la misma decisión de la partida real.
- Termina solo con mate, tablas o mate en contra; el rival no abandona, porque parte de las ventajas se perdieron al final (ahogados, jaques sin fin).
- «Soltar la ventaja» es pasar de más de +1,2 a +1,2 o menos (prof. 12). Se avisa y se puede volver a esa jugada; queda contado. Marca completa (2): sin soltarla y sin pistas; si no, 1. Se guarda la mejor.
- Tres rivales de la escala propia (600, 1000 y 1400; por defecto 1000). No son Elo.
- No se guarda como partida en «Partidas»: no empieza en la posición inicial y ensuciaría la precisión y las estadísticas.
- Comprobado con Stockfish: jugando la mejor jugada (prof. 12), las 26 terminan en mate contra el rival de 1400 (`finishLeads.test.ts`).

## H66 — La aventura de las aperturas
- Pedido: hacer más lúdica la parte de aperturas y que ayude con las dificultades reales. Los datos (H62–H64) dicen que lo que falla no es la teoría sino no cobrar lo que queda suelto y dejar piezas en el aire: por eso los juegos entrenan eso y no más líneas.
- Duelos: las 21 posiciones del Taller, jugadas desde la primera jugada para reconocer el momento como en una partida. 3 corazones; un fallo muestra la buena y la posición vuelve al final. La primera respuesta de cada posición también cuenta para el Taller. Si el motor no responde, la jugada no cuesta corazón.
- El marcador de cada villano suma `times`/`of` del Taller: son conteos de sus partidas ya revisadas, no se actualizan solos.
- Vista rápida: cerca de la mitad de las posiciones no tiene nada, para que no se aprenda a tocar siempre. «Gana material» = la captura deja ganancia contando las recapturas en esa casilla; no mira tácticas más largas y la pregunta lo dice así. En las que tienen respuesta es única y Stockfish la da como la mejor jugada (en «cuidar», pasándole el turno al rival).
- 96 posiciones son comienzos de la biblioteca con una última jugada del rival, a veces mala a propósito; 9 vienen de los errores del Taller.
- Sin reloj: el apuro ya lo pone el blitz. Los villanos no se bloquean entre sí.
- En estilo serio no se muestra la entrada: las mismas posiciones están en el Taller.

## H67 — «¿La jugás?», jefe final y próximo reto
- Motivo: en las 600 partidas revisadas enteras, 830 de 1315 errores graves fueron entre las jugadas 11 y 30, y la aventura cubría solo las primeras 10.
- «¿La jugás?» muestra una jugada con una flecha sobre la posición de antes, para obligar a imaginar cómo queda. La mitad son jugadas que hizo Facu y que dejaban una pieza en el aire; la otra mitad, la mejor jugada en otras posiciones suyas. No hay capturas, jaques ni coronaciones: el cambio enredaría la pregunta.
- Seguras: menos de 4 puntos de pérdida (prof. 14) y ninguna captura rival que gane material. Inseguras: una sola pieza en peligro, el rival gana 2 puntos o más y la mejor respuesta es esa captura. Se sacaron 2 de 64 por quedar en el límite. Las posiciones no dicen rival ni partida.
- Jefe final: 8 posiciones del Taller mezcladas, al menos una por villano, porque en los otros duelos el nombre ya anticipa el tema. Se muestra al vencer a los cinco.
- «Próximo reto»: uno de los que tienen menos estrellas; cambia con la fecha o al mejorar ese reto. Se carga aparte para no agrandar el arranque.

## H68 — Freno de mano, «¿La jugás?» con partidas nuevas y medidor de piezas colgadas
- Motivo: en un ejercicio ya se sabe que hay algo para mirar; en la partida no avisa nadie. El freno lleva la pregunta de «¿La jugás?» al momento de mover.
- Frena en serio con el mismo criterio del análisis: error «Pieza colgada» que no sea imprecisión (prof. 12). No frena mates permitidos ni otros errores: la pregunta es qué te comen.
- No dice qué pieza es hasta que se decide. Para que frenar no equivalga a «está mal», una de cada 8 jugadas seguras que se prestan a la duda también frena. En 49 partidas de Lichess de Facu habría frenado en serio 53 veces; con una de cada 12 daba 35 falsas alarmas, por eso se subió.
- La misma jugada no se frena dos veces. Si el motor tarda más de 6 s, la jugada se hace sin freno. Viene activado y se apaga en «Jugar».
- Cada freno corregido cuenta como ayuda para la dificultad adaptativa, igual que una pista.
- «¿La jugás?» suma hasta 2 jugadas inseguras y 2 seguras por partida analizada (últimas 30), con los criterios de las fijas y las evaluaciones guardadas. Salen primero las no vistas, y de esas, las propias. El rival y la jugada se muestran recién al contestar.
- Medidor: solo partidas de Lichess y Chess.com, porque contra la app hay ayudas. Compara las últimas partidas (10 a 50) con otras tantas anteriores y dice que cambió solo si la diferencia supera lo esperable por azar (95 %). La referencia de 0,95 por partida sale de las 600 del H63, a prof. 10; la app analiza a prof. 14, así que no es idéntica.

## H69 — «¿Te dan mate?» y «¿Hay algo gratis?» en el medio juego
- Motivo, sobre las 600 partidas del H63 (sin imprecisiones): de 346 tácticas perdidas, 224 eran una captura que ganaba material sola; de 164 mates permitidos, 82 eran mate en una.
- «¿Te dan mate?» propone una jugada y pregunta si después hay mate en una. Se toca la casilla de llegada de la pieza que da mate, que es única. Las seguras son la mejor jugada en otras posiciones propias donde el rival tiene algún jaque; al contestar se muestra el jaque que deja menos respuestas legales.
- «¿Hay algo gratis?» suma 61 posiciones propias desde la jugada 11. En las que tienen respuesta hay una sola pieza gratis, vale 2 puntos o más y capturarla es la mejor jugada. Se sacaron 3 de 64 porque otra jugada valía casi lo mismo.
- Las partidas analizadas suman hasta 2 y 2 posiciones por juego. La memoria de posiciones vistas ahora vale para los cuatro juegos (600 ids).
- El freno de mano sigue mirando solo material: avisar también del mate mezclaría dos preguntas.

## H70 — Lo que ya te estaban atacando
- Motivo, sobre las 600 partidas del H63, desde la jugada 11: de 457 piezas colgadas, en 208 (46 %) el rival ya amenazaba ganar 2 puntos o más antes de la jugada, y en 138 (30 %) la pieza que quedó suelta era la misma. En una posición cualquiera de 52 partidas de Lichess esa amenaza existe el 23 % de las veces (222 de 974).
- «Posicional» y «final» son etiquetas de descarte: de 1026 errores revisados a prof. 12, 502 no perdían material en las jugadas siguientes. No hay un patrón único para armar un ejercicio, así que no se tocó.
- «¿Te están por comer algo?» suma 63 posiciones propias (31 con algo en peligro). En esas, después de verla hay que salvarla: vale cualquier jugada que pierda menos de 10 puntos frente a la mejor (lista calculada a prof. 12), aunque sea un contraataque. El acierto exige los dos pasos.
- El texto dice cómo se resolvió (sacarla, comerse al atacante, cuidarla, cortar el ataque u otra cosa mejor) y sale del tablero; un test lo comprueba en cada jugada de la lista.
- Se sacaron 3 de 66 porque la captura no era claramente la mejor jugada del rival.
- En las de tus partidas analizadas no hay lista: decide el motor; si no responde, la jugada no resta.

## H71 — La rutina: posiciones sin pista
- Motivo: cada juego de vista rápida ya anuncia qué buscar. En la partida hay que elegir la pregunta solo, y eso no se practicaba.
- Tandas de 6 posiciones propias desde la jugada 11, al menos una de cada tipo (algo atacado, algo gratis, una jugada que cuelga algo, un mate en puerta), mezcladas y sin decir cuál es.
- Son 99 posiciones: las de H69 y H70 y las de «¿La jugás?» donde como mucho la mitad de las jugadas legales sirve (si sirve casi todo, no hay nada que ver). Vale cualquier jugada que pierda menos de 10 puntos frente a la mejor (prof. 12). Se quitó una jugada de una lista por quedar en el límite.
- Al fallar se nombra una de tres preguntas: ¿qué me ataca?, ¿hay algo gratis?, si muevo esto, ¿qué me comen o me dan mate? Sale del tablero, no del tipo de posición, así que depende de la jugada hecha. Si no se ve en una jugada, lo dice y no culpa a ninguna.
- Cuenta el primer intento. Se guardan los últimos 60 resultados y se nombra una pregunta débil solo si falló 3 veces o más y no hay empate.
- Está en Hoy, en los dos estilos. No suma estrellas ni rachas.
- `captures` ahora mira solo las piezas que atacan la casilla en vez de generar todas las jugadas.

## H72 — «¿Tenés un jaque bueno?»
- Motivo, sobre las 600 partidas del H63 (2658 errores sin contar imprecisiones): en 295 la mejor jugada era un jaque, y en 251 de esas no se dio ninguno. En otros 147 errores la jugada hecha fue un jaque (en 44, había otro jaque mejor). Hay que practicar las dos cosas.
- Se miró y se descartó: el reloj (66 derrotas por tiempo en 1297 partidas de Lichess, 10 con ventaja de 3 puntos o más) y los errores encadenados (tras un error, el siguiente llega el 26 % de las veces contra 14 % de base, pero la mitad es la misma oportunidad que seguía ahí y dos jugadas después sigue en 23 %: es la posición, no el ánimo).
- 70 posiciones propias desde la jugada 11: 29 con un jaque que gana y 41 donde se dio un jaque que era un error. En las primeras, toda jugada que no es jaque pierde 12 puntos o más; en las segundas, todos los jaques pierden 12 o más (prof. 12 a 14).
- Solo entran jaques cuyo premio se ve en tres jugadas o en un mate de hasta 3: captura con jaque, doblete o una captura después de la respuesta. Se sacaron los mates más largos y una posición en el límite.
- El jaque se juega en el tablero. Una jugada que no da jaque no resta: avisa y deja probar.
- La segunda pregunta de La rutina pasa a ser «¿Qué gano con un jaque o una captura?» y se suman las 29 posiciones. Los resultados guardados siguen valiendo.
- Las partidas analizadas suman hasta 2 jaques buenos cada una; de los malos no hay evaluación guardada.

## H73 — «Te comieron, ¿y ahora?»
- Motivo, sobre las 600 partidas del H63, en posiciones con evaluación entre −6 y +6 (16 % de las jugadas son error): en el medio juego, cuando se podía recapturar y se jugó otra cosa, falló el 34 % (51 de 148), la tasa más alta de las situaciones miradas. En general, de 257 errores con recaptura disponible, en 95 se recapturó y había algo mejor, en 44 se recapturó mal y en 35 faltó recapturar.
- Ojo: recapturar en sí no es una debilidad (8 a 12 % de error). El juego entrena la decisión, no la costumbre.
- Se miró y no se destaca: finales (14 %), cambios parejos (7 a 20 %), salir de jaque (9 a 14 %). Avanzar peones delante del propio rey falla 30 % contra 25 % de los otros peones: diferencia chica y difícil de explicar en el tablero.
- 82 posiciones propias: 28 en las que hay que recapturar (varias, de jugadas bien hechas, para equilibrar) y 54 en las que no. Cada recaptura vale o pierde 13 puntos o más; ninguna queda en el medio.
- Solo entran las que se explican mirando el tablero: la pieza que recaptura se pierde, había algo más valioso o se suelta otra cosa. Las que solo entiende el motor se sacaron.
- No se sumó a La rutina: con cinco tipos y seis posiciones, un sexto tipo la volvería previsible.
- Las partidas analizadas suman hasta 2 y 2.

## H74 — «Qué te cuesta más»
- Se buscó si el tiempo explica los errores (747 partidas con reloj, desde la jugada 7, posiciones entre −6 y +6). En la mitad de las derrotas a 3 minutos sobraba más de la mitad del reloj; a 10 minutos, el 83 % (mediana). Pero el rival termina parecido, y el 36 % de los errores se jugó en menos de 4 s con más de un tercio del reloj: el resto, no.
- Con más tiempo no se ve que falle menos: 19,5 % de error a 10 minutos (149 partidas, casi todas de mayo de 2025) contra 18,3 % a 3 minutos (150, meses después); los márgenes se pisan y las épocas son distintas. Cuando algo propio estaba atacado, falló cerca del 30 % pensando 1 s o 12 s. Pensar más se junta con posiciones difíciles, así que no prueba que no sirva; tampoco alcanza para armar un ejercicio de reloj. No se guardan los relojes.
- Tampoco cambian los errores según la hora, el color, la cantidad de partidas seguidas ni venir de perder.
- Por eso, en vez de otro juego, un medidor: siete situaciones por partida contra un punto de partida fijo. Es de 150 partidas (75 de cada sitio, anteriores al 24 de diciembre de 2026) analizadas a profundidad 14, igual que la app; las 600 a profundidad 10 dieron casi lo mismo.
- Se ordena por puntos de probabilidad de ganar perdidos por partida, no por cantidad. Un error puede contar en varias situaciones, así que no se suman.
- Compara desde 20 partidas nuevas (mira hasta 100) con un margen del 99 %, por ser siete comparaciones. Con 30 partidas, lo que tu jugada regala tendría que bajar de 0,69 a unas 0,25 por partida para notarse. En lo poco frecuente dice «Faltan partidas para saberlo».

## H75 — Cómo se regala material
- La situación más cara (H74) es la jugada que regala material: 410 casos en las 600 partidas. En 224 (55 %) la pieza movida termina donde la comen (77 de ellas, capturando). El resto pierde algo que quedó atrás: lo que cuidaba (14 %), una línea que se abrió (8 %) u otras causas, como una defensa clavada.
- Se amplió «¿La jugás?» en vez de sumar otro juego: 162 posiciones, mitad seguras. Ahora hay capturas, y repartidas entre las dos respuestas para que capturar no la delate (`gift.test.ts`).
- El tipo se calcula en el tablero (`engine/gift.ts`): si lo que se pierde ya estaba en peligro, gana esa explicación. Si no se puede asegurar una causa, no se dice nada.
- Al terminar la ronda se aconseja solo si hay 2 o más fallas del mismo tipo y ninguna otra empata.
- El freno de mano de «Jugar» usa la misma explicación. Las posiciones que el freno no reconoce como pieza colgada quedaron afuera, para que los dos digan lo mismo.
- Las posiciones de partidas analizadas siguen sin capturas: falta decidir con qué criterio elegirlas sin motor.

## H76 — «Tu foco»
- Motivo: hay más material del que entra en 2 a 5 horas por semana, y «Próximo reto» elegía por estrellas, no por lo que más cuesta. Se ordena lo que hay en vez de sumar otro juego.
- El foco sale de «Qué te cuesta más» (partidas nuevas si hay 20 o más; si no, el punto de partida), entre las situaciones con juego de vista rápida. Las aperturas quedan en el Taller.
- Son 10 días, seguidos o no: saltear uno no reinicia nada. Cuenta la primera ronda del día; las demás son práctica.
- Al final compara los primeros 5 días con los últimos 5 y habla de cambio solo desde 2 puntos sobre 10: con 50 posiciones por mitad, menos puede ser suerte. En los juegos con menos de 100 posiciones algunas se repiten, así que la mejora puede ser en parte memoria; por eso el texto remite a las partidas.
- «Próximo reto» aparece recién con la ronda del foco hecha. En estilo Serio no se muestra, igual que la aventura.

## H77 — «Tu última partida»
- Motivo: aprender de una partida propia pedía importar, analizar por tandas, abrirla y buscar los errores. Ahora es un toque desde Hoy.
- Pide a Lichess y Chess.com solo cuando entrás a la pantalla (no al abrir la app). Sin conexión, o a los 20 s, sigue con lo guardado y lo avisa.
- Ofrece la más nueva sin repasar entre las últimas 10 importadas. Las jugadas contra la app no entran: ya tienen su resumen.
- Hasta 3 momentos (errores serios, sin imprecisiones), en el orden de la partida. Se acepta cualquier jugada que pierda menos de 10 puntos frente a la mejor, como en el resto de la app.
- La explicación sale del tablero cuando se ve ahí (la misma cuenta que La rutina); si no, dice cuánto costó y cómo seguía la buena, sin consejos generales que pueden no venir al caso.
- Al final, una sola situación con su juego: la que más costó en esos momentos.
- Comentarios de errores: frases que empezaban en minúscula, la «flecha azul» nombrada en pantallas que no la tienen (Taller y Cerrar partidas ganadas) y «pone a salvo», que podía nombrar otra pieza.
- Mientras analiza se pide que la pantalla no se apague (Wake Lock); si el navegador no lo permite, se analiza igual.

## H78 — Archivo PGN y comentarios concretos
- Prueba real (27/12/2026) con cuentas públicas: el código de la app baja partidas de Chess.com. Lichess contesta 404 a la descarga de cualquier usuario desde el entorno de desarrollo, aunque `/api/user/…` funciona; no se sabe si pasa en el teléfono.
- Ante un 404 de Lichess la app consulta si el usuario existe y lo dice bien. La salida es cargar un PGN: no depende de la descarga ni de tener conexión.
- Del archivo se toman las 100 más nuevas (blitz o más lentas): analizar un historial entero en el teléfono llevaría horas. Los ids son los de la descarga, así no se duplican. Hace falta tener cargado el usuario, para saber de qué lado jugaste.
- Comentarios de errores: si el motivo se ve en el tablero, se dice ese y nada más. Si no se ve, no se inventa: consejo general que valga siempre y la línea buena del motor. Se quitaron frases que afirmaban cosas de la jugada sin comprobarlas («la elegida quedó menos útil», «un peón débil», «mover la misma pieza dos veces», «la jugada que ganaba era forzada»).
