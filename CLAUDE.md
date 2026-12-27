# ChessBro — PWA offline para aprender ajedrez de 0 a 1800 (arranca desde 400)

App personal (un usuario, Facu, hoy ~500–600 en Chess.com, 2–5 h/semana) con currículo por
bandas de Elo, táctica con repaso espaciado y análisis de partidas propias.
100% offline salvo la importación opcional desde Lichess. Sin backend.
Diseño aprobado: `docs/DISEÑO.md`. Decisiones y supuestos: `docs/DECISIONES.md`.

## Stack
Vite 8 + React 19 + TypeScript (strict) + Tailwind 4 + vite-plugin-pwa (Workbox)
+ react-router (HashRouter) + Vitest + chess.js (reglas) + react-chessboard (tablero).
Dexie + dexie-react-hooks + zod (datos). Stockfish 19 lite single-thread WASM en Web Worker
(`public/engine/`, versionado; `src/lib/stockfish.ts`).
Licencia GPL-3.0-or-later (obligatoria por Stockfish). Deploy en GitHub Pages por Actions.

## Comandos
- `npm run dev` — desarrollo (sin CSP, sin SW)
- `npm test` — Vitest
- `npm run lint` — ESLint (incluye la regla del motor sin dependencias)
- `npm run build` — typecheck + build + service worker
- `BASE=/ChessBro/ npm run build && npx vite preview --base /ChessBro/` — probar como en Pages
- `node scripts/gen-icons.mjs` — regenerar el ícono (el dibujo está en el propio script; escribe el SVG y los PNG)
- `node scripts/build-lesson-puzzles.mjs` — regenerar `src/content/lessonPuzzles.json` (ejercicios tácticos de las lecciones)
- `node scripts/e2e-offline.mjs [url] [carpeta]` — prueba de punta a punta sin conexión (corre en el CI; necesita Playwright y la app
  servida con `vite preview`; ver la cabecera del script)
- `node scripts/add-lesson-puzzles.mjs` — agrega temas (sacrificios, defensa, rayos X, finales, zugzwang…) a `lessonPuzzles.json` desde los subconjuntos de `public/puzzles/` (no necesita el CSV)
- `node scripts/build-puzzles.mjs` — regenerar `public/puzzles/` desde `data-raw/lichess_db_puzzle.csv`
  (ver cabecera del script para la descarga y descompresión)

## Estructura
- `src/engine/` — lógica pura de TS. Solo puede importar relativos y `chess.js`
  (regla ESLint). Tests en `src/engine/__tests__/`.
- `src/data/` — Dexie (`db.ts`; migraciones: agregar `version(n)`, nunca editar las viejas),
  táctica (`tactics.ts`), carga de puzzles (`puzzles.ts`), backup (`backup.ts`).
- `src/content/` — contenido estático (currículo, temas, lecciones). Toda posición/solución
  se valida en tests con chess.js (y con Stockfish desde H2).
- `src/features/<pantalla>/` — pantallas. `src/ui/` — componentes reutilizables (Board, MoveList).
- `src/lib/` — integración con el navegador (PWA, motor). `src/ui/ErrorBoundary.tsx` — límite de error por pantalla (evita la pantalla en blanco). `src/ui/Icon.tsx` — íconos propios (barra y tarjetas). Colores: solo tokens de `index.css` (nada de colores sueltos; el tablero usa `--board-*`). `src/ui/StepNav.tsx` — barra de avance ◀ ▶ grande, pegada debajo del tablero (no se mueve con la nota). `src/ui/NoteCard.tsx` — tarjeta de la nota de cada jugada (flecha, etiquetas de `engine/moveTags.ts`, barra de avance).
- `src/features/games/` — importación de Lichess, análisis y detalle de partida.
- `src/features/lessons/`, `src/features/endgames/` — lecciones con ejercicios y finales contra el motor.
- `src/test/` — utilidades de tests (Stockfish en Node, `verifyExercise`, `verifyMoveChallenge`) y herramientas
  de autoría que imprimen lo que dice el motor de posiciones candidatas: `author.test.ts` (ejercicios),
  `author2.test.ts` (adivinanzas de jugadas, `CHALLENGES=…`) y `author3.test.ts` (mini-juegos de tocar, `TAPS=…`) y `author4.test.ts` (líneas de repertorio, `REP_LINES=…`) y `author5.test.ts` (líneas de la biblioteca de aperturas, `DEEP=1`), `author6.test.ts` (ejercicios y partidas de ejemplo, `EXTRAS=1`), más `explore`/`explore2`/`linecheck`/`selfplay` (búsqueda de candidatas).
- `src/content/lessonKit.ts` — helpers para escribir lecciones; `lessonsPrincipiantes.ts` — banda 400–800 y aperturas;
  `lessonsNuevas.ts` — lecciones lúdicas;
  `lessonsSerias.ts` — sus versiones serias; `styled.ts` aplica el estilo elegido.
- `src/content/repertoire.ts` — las 31 líneas del repertorio (1.e4; 1…e5 / 1…d5); `src/engine/repertoire.ts`
  deriva las tarjetas de repaso. `src/engine/plan.ts` — metas y tareas del plan semanal.
- `src/features/home/` ("Hoy": puzzle y apertura del día), `src/features/plan/` (tareas de hoy y «Tu progreso»), `src/features/repertoire/`, `src/features/learn/` ("Aprender") — repertorio (estudiar, practicar, repasar), plan y hub.
- `src/data/chesscom.ts` — importación de Chess.com (API pública). `src/content/openings.ts` + `src/features/openings/` — biblioteca
  de aperturas y "Tus aperturas"; `src/engine/openingStats.ts` — estadísticas por apertura; `src/engine/sparring.ts` — árbol de variantes para practicar contra el rival.
  `src/content/deep/` + `openingLines.ts` — 88 líneas con una nota por jugada (`deep/branches.ts` hereda notas) (se reusan en la pantalla del repertorio); `openingExtras.ts` — planes, errores del rival y partidas de ejemplo.
- `src/ui/PathMap.tsx` (camino de nodos), `src/ui/Guides.tsx` (Peón, Caballo, Alfil, Torre, Dama y Rey como guías), `src/ui/Scenes.tsx` (viñetas del hub), `src/engine/learnPath.ts`
  (geometría del camino y «siguiente») y `src/content/pathIcons.ts` (guía por banda, ícono por lección).
- `src/ui/More.tsx` («Explicame más»), `src/ui/ThemeNotes.tsx` (explicación de los temas de un puzzle), `src/content/exerciseMore.ts` (versión larga de los ejercicios a mano; los de
  Lichess usan `THEME_MORE` de `themeBlurbs.ts`). Las afirmaciones sobre casillas de esos textos las comprueba `content/__tests__/exerciseMore.test.ts`.
- `src/content/modelGames.ts` — partidas de ejemplo adicionales (`MORE_MODELS`, `modelsOf` en `openingExtras.ts`): parten de una línea a fondo, las sigue Stockfish contra sí mismo y llevan nota en todas
  tus jugadas. Herramienta: `src/test/author7.test.ts` (`MODELS=1`, `MODELS_IN`/`MODELS_OUT`; con `MODELS_CHECK=1` verifica las jugadas con el motor). Las afirmaciones de las notas las comprueba
  `content/__tests__/modelGames.test.ts` con chess.js (hay que agregar ahí las de cada partida nueva).
- `src/test/noteLint.ts` + `content/__tests__/noteLint.test.ts` — detector de afirmaciones falsas en las notas de jugadas (patrones: «ataca el X de f3», «protege», «recapturás con», «jaque», «torres
  conectadas») sobre partidas de ejemplo y líneas a fondo, más las correcciones del H26 fijadas con chess.js. `src/test/evalfens.test.ts` (`EVALFENS=1`, `FENS_IN`/`FENS_OUT`) evalúa posiciones con Stockfish para revisar textos.
- `src/test/steps.test.ts` (`STEPS=1`, `STEPS_OUT`) vuelca los pasos de lectura de las lecciones con su hoja de hechos de chess.js; `content/__tests__/lessonSteps.test.ts` fija lo que esos pasos afirman de sus diagramas
  (toda jugada con figura que nombra un texto tiene que existir en el diagrama).
- `src/engine/trend.ts` + `features/plan/Trend.tsx` (tendencia semanal de precisión), `engine/backupReminder.ts` + `features/home/BackupReminder.tsx` (aviso de backup; `data/backupFile.ts` baja el archivo).
- `src/engine/opponent.ts` (niveles del rival y elección de jugada con errores a propósito), `engine/playCoach.ts` (aviso tras tu jugada), `engine/adaptive.ts` (dificultad adaptativa; la escala 400–1800 en pasos de 25 vive en `opponent.ts`), `engine/playStats.ts` + `features/play/PlayStats.tsx` (historial por franja de dificultad), `engine/keyMoments.ts` (3 errores más caros al terminar una partida; enlazan a `/partidas/:id?ply=N`), `features/play/` (pestaña Jugar), `data/play.ts` (partida en curso y guardado); `Engine.searchLines` (MultiPV) en `lib/stockfish.ts`. Herramienta: `src/test/levels.test.ts` (`LEVELS=1`, `LEVEL_GAMES`, `LEVELS_OUT`: cada nivel contra el anterior).
- `src/engine/missionFromError.ts` + `data/gameMissions.ts` (misiones armadas con errores de tus partidas: mate perdido, táctica perdida, material colgado; el objetivo sale de la línea del motor; se calculan al vuelo desde el análisis guardado; ruta `/misiones/g/:gameId/:ply`; `content/missions.ts` trae `FOCUS_MISSIONS`/`missionForError`: el plan sugiere una misión según tu punto débil). Herramienta: `src/test/gameMissions.test.ts` (`GAMEMISSIONS=1`).
- `src/engine/missions.ts` (juez de misiones: mate, coronar, ganar material, llegar a una casilla o aguantar N jugadas; estrellas) + `content/missions.ts` (110 misiones con guía) + `data/missions.ts` (estrellas guardadas) + `features/missions/` (lista y partida con el guía que explica antes y después de cada jugada; solo estilo Juego, enlace desde «Jugar»). Herramienta: `src/test/missions.test.ts` (`MISSIONS=1`, `MISSION_RUNS`, `MISSIONS_OUT`: un jugador fuerte las cumple contra el rival de cada una).
- `src/data/pgn.ts` — partidas desde un archivo PGN (100 más nuevas, mismos ids que la descarga). `src/engine/seen.ts` — motivo de un error cuando se ve en el tablero; lo usan los comentarios, «Jugar» y «Tu última partida».
- `src/engine/commentary.ts` (explicación de errores), `src/engine/speak.ts` (texto → voz), `src/lib/speech.ts` y `src/ui/Speak.tsx` (voz del navegador).
- `src/test/oppositeBishops.test.ts` (`OB=<cantidad>`, `OBOUT=<archivo>`) — busca con Stockfish finales de alfiles de colores opuestos con pocas jugadas buenas.
- `src/features/workshop/` (Taller de aperturas: `Workshop.tsx` lista, `Trainer.tsx` ejercicio) + `content/openingHabits.ts` (posiciones con tus errores repetidos; las verifica `content/__tests__/openingHabits.test.ts`) + `engine/openingWorkshop.ts` (agrupa por posición los errores de las primeras 10 jugadas) + `data/workshop.ts` (avance en `settings`). Herramienta: `src/test/openingErrors.test.ts` (`OE_IN`, `OE_USER`, `OE_OUT`: pasa por Stockfish partidas de Chess.com ya bajadas).
- `src/features/workshop/Winning.tsx` (`/ganadas`, «Cerrar partidas ganadas»; comparte `Session.tsx` y `Trainer.tsx` con el Taller) + `content/leads.ts` (26 posiciones propias con ventaja; las verifica `content/__tests__/leads.test.ts`) + `engine/lostLeads.ts` (jugadas que bajaron de +3 a +1,2 o menos en las partidas analizadas). `Finish.tsx` (`/ganadas/jugar/:id` y `/ganadas/partida/:gameId/:ply`) sigue la posición hasta el mate contra la app; `engine/finishLead.ts` (estado de la ventaja), `data/finishes.ts` (marcas en `settings`). Herramienta: `src/test/finishLeads.test.ts` (`FINISH=1`, `FINISH_RIVAL`, `FINISH_RUNS`, `FINISH_SHARD`: un jugador fuerte las gana todas).
- `src/features/adventure/` (`/aventura`, La aventura de las aperturas; la entrada se muestra solo en estilo Juego) + `content/adventure.ts` (5 villanos, uno por grupo de errores del Taller) + `engine/duel.ts` (corazones y estrellas) + `data/adventure.ts` (estrellas en `settings`; los duelos también suman al avance del Taller).
  Juegos de vista rápida: `engine/scan.ts` (qué captura gana material y su explicación, calculadas desde la posición) + `content/scans.json`/`scans.ts` (105 posiciones de apertura) y `content/safeMoves.json` («¿La jugás?»: 162 de partidas propias, jugadas 11 a 30, con capturas en las dos respuestas; `engine/gift.ts` dice cómo se regaló: casilla de llegada, lo que cuidaba, línea abierta o ya atacada; `cashSpots.json`, lo que quedó gratis, `mateMoves.json`, «¿Te dan mate?», y `guardSpots.json`, lo que ya te atacaban con las jugadas que lo salvan, también propias; herramienta `src/test/safeMoves.test.ts` con `SAFE_KIND`, `SAFE_IN`, `SAFE_OUT`, `SAFE_SHARD`, `SAFE_N`). `BOSS` (jefe final, posiciones mezcladas) y `nextChallenge` («Próximo reto» en Hoy, `features/home/NextChallenge.tsx`) en `content/adventure.ts`. Herramienta de las de apertura: `src/test/scans.test.ts` (`SCANS=<archivo>`, `SCAN_MODE`, `SCAN_YES`, `SCAN_N`). `Villain` en `ui/Guides.tsx`, `ui/Stars.tsx`.
- `src/engine/brake.ts` (freno de mano de «Jugar»: cuándo frena, falsas alarmas y conteo; se guarda en `play.brake` de la partida), `engine/hanging.ts` + `features/plan/Hanging.tsx` (medidor de piezas colgadas) y
  `engine/ownScans.ts` + `data/ownScans.ts` (posiciones de los juegos de vista rápida sacadas de tus partidas analizadas, sin motor; `scans.seen` en `settings` evita repetirlas).
- `src/engine/checkMove.ts` (qué gana un jaque según su línea y por qué otro no sirve) + `content/checkSpots.json` (70 posiciones propias de «¿Tenés un jaque bueno?», modo `jaque` de `ScanGame`; las verifica `content/__tests__/checkSpots.test.ts`). Herramienta: `src/test/checkSpots.test.ts` (`CHECK_IN`, `CHECK_OUT`, `CHECK_SHARD`, `CHECK_N`).
- `src/engine/recapture.ts` (recapturar, con qué, o algo mejor: motivos calculados desde el tablero) + `content/recaptureSpots.json` (82 posiciones propias de «Te comieron, ¿y ahora?», modo `recaptura` de `ScanGame`; las verifica `content/__tests__/recaptureSpots.test.ts`). Herramienta: `src/test/recapture.test.ts` (`RECAP_IN`, `RECAP_GOOD`, `RECAP_OUT`, `RECAP_SHARD`).
- `src/engine/themes.ts` (en qué situación pasó cada error y comparación con el punto de partida) + `content/themeInfo.ts` y `themeRef.json` (punto de partida) + `data/themes.ts` (partidas nuevas) + `features/plan/Themes.tsx` («Qué te cuesta más», en «Tu progreso»). Herramienta: `src/test/themeRef.test.ts` (`REF_IN`, `REF_OUT`; toma las salidas de `openingErrors.test.ts` con `OE_PLIES=0 OE_DEPTH=14`).
- `src/engine/focus.ts` («Tu foco»: 10 días con un juego, resultado por mitades y elección del siguiente) + `data/focus.ts` (en `settings`; lo anota `ScanGame` al terminar una ronda) + `features/home/FocusCard.tsx` (Hoy, solo estilo Juego; con la ronda del día hecha muestra «Próximo reto»).
- `src/engine/lastGame.ts` (momentos para rejugar, su explicación y con qué quedarse) + `data/lastGame.ts` (cuáles ya repasaste, en `settings`) + `data/importGames.ts` (importación de los dos sitios) + `features/games/LastGame.tsx` (`/partidas/repaso`, «Tu última partida»; usa `Trainer`) + `features/home/LastGameCard.tsx`. `lib/wakeLock.ts`: la pantalla no se apaga mientras analiza.
- `src/features/routine/` (`/rutina`, tarjeta en Hoy: `features/home/RoutineCard.tsx`) + `content/routine.ts` y `routineSpots.json` (con las de `guardSpots` y `checkSpots`, 128 posiciones propias sin pista) + `engine/routine.ts` (qué pregunta faltó, calculado desde el tablero) + `data/routine.ts` (resultados en `settings`). Herramienta: `src/test/routine.test.ts` (`ROUTINE_OUT`, `ROUTINE_SHARD`).

## Convenciones
- Español rioplatense (es-AR). Notación figurativa (♘f3) en UI; SAN inglés internamente.
- Tono: corto, neutro/positivo, honesto sobre el progreso. Sin sermones.
- Mobile first, una mano: botones ≥ 48 px, sin scroll horizontal.
- Cero requests en runtime salvo `lichess.org` y `api.chess.com` (importación de partidas).
  CSP inyectada en build (`vite.config.ts`).
- Pocas dependencias: sin librería de UI, de gráficos ni state manager.
- Un commit por hito, tests en verde. Supuestos nuevos → `docs/DECISIONES.md`.
- Todo ejercicio escrito a mano se verifica con Stockfish en los tests (`verifyExercise`); toda posición
  pasa `validateFen` (rechaza posiciones ilegales). Las respuestas de los mini-juegos de tocar salen de
  `engine/structure.ts` (con tests); las adivinanzas de jugadas, de Stockfish. Lo que no se puede verificar
  por código va como opción múltiple de concepto, con fuentes que coincidan.
- Notas de las líneas (H17): 1–2 frases, verbo + objetivo + consecuencia, solo lo que se ve en el tablero (guía en `docs/DECISIONES.md`). Antes de escribir una afirmación sobre qué ataca/defiende/clava una pieza, comprobala con chess.js (`attackers`); un alfil detrás de un caballo o un peón no cuenta.
- El repertorio no puede contradecirse (una jugada por posición) y Stockfish verifica cada línea; las
  explicaciones no las verifica nadie: revisarlas.
- Lecciones lúdicas: tono cálido, personajes, frases cortas; cada desafío explica el porqué al resolver.
- Cada lección nueva se verifica antes de afirmarla: posiciones y respuestas con Stockfish o funciones con tests; las
  explicaciones de cada jugada se comparan con la línea real (un error mío salió así).
- Dos estilos (`data/style.ts`): "juego" y "serio". Toda lección lúdica nueva lleva su versión seria en
  `content/lessonsSerias.ts` (mismos ejercicios y respuestas; sin personajes, estrellas ni rachas).

## Hitos
- [x] H0 Esqueleto PWA, tablero interactivo, CI y deploy
- [x] H1 Táctica: subset de puzzles Lichess, Glicko-2, repaso espaciado (Dexie)
- [x] H2 Importar partidas de Lichess + análisis Stockfish + tarjetas de error + diagnóstico
- [x] H3 Currículo 800–1400: lecciones y finales jugables
- [x] H4 Repertorio con repaso espaciado + plan semanal
- [x] H5 Currículo 1400–1800, pulido, e2e offline
- [x] Primeros pasos (banda 400–800 y nivel de partida a elección), aperturas desde cero, ícono nuevo
- [x] H7 Ícono verde/negro con rey, importación de Chess.com, biblioteca de aperturas y estadísticas por apertura
- [x] H8 Análisis más exigente (umbrales 5/10/20, precisión armónica) y explicaciones con voz
- [x] H9 Comentarios de entrenador por error (preguntas y variantes) y elección de voz/velocidad
- [x] H10 Plan semanal según tus errores (punto débil, lección y puzzles del tema)
- [x] H11 Aperturas a fondo: 30 líneas con una explicación por jugada, ejercicios y repaso
- [x] H12 Cuatro pestañas (Hoy, Aprender, Partidas, Ajustes) y aperturas vivas: sesión de 5 min y práctica contra el rival que se desvía
- [x] H13 Aperturas a fondo (1ª entrega): 39 líneas, planes del medio juego, errores del rival y partidas de ejemplo
- [x] H14 Aperturas a fondo (2ª entrega): las 11 aperturas restantes (72 líneas en total), con planes, errores del rival y partidas de ejemplo
- [x] H15 Más ramas del rival: 13 líneas nuevas (85 en total) en las aperturas más comunes
- [x] H16 Robustez: avisos de error en vez de pantalla en blanco (límite de error, motor caído, partidas inválidas)
- [x] H17 Notas más vivas y tarjeta por jugada (flecha, etiquetas, avance) en las 85 líneas de las 21 aperturas; ~100 afirmaciones dudosas corregidas
- [x] H18 Estética «Bosque y crema»: paleta clara y oscura, tablero verde y crema, íconos en la barra, tarjetas y acordeones táctiles, persistencia de datos
- [x] H19 e2e sin conexión en el CI (el deploy lo espera) y bundle partido por pantallas (1 MB → 407 KB)
- [x] H20 Ícono nuevo: rey con dos peones, trazo grueso y dorados sobre verde pastel (dibujo propio)
- [x] H21 Inicio inmersivo: puzzle del día jugable, apertura del día, mascota y «Tu progreso» aparte
- [x] H22 Menús lúdicos: camino de nodos en Lecciones y Aperturas, hub de Aprender ilustrado y seis piezas-guía (solo estilo Juego)
- [x] H23 Comentarios más largos: «Explicame más» en temas de puzzles y ejercicios de lecciones, y accesos para practicar en el coach de partidas
- [x] H24 Partidas de ejemplo armadas con Stockfish contra sí mismo (1ª entrega: aperturas 1.e4 e5, 12 partidas nuevas)
- [x] H25 Partidas de ejemplo (2ª entrega: el resto de las aperturas, 17 partidas nuevas; 29 en total, 21 aperturas con 2 a 3 partidas cada una)
- [x] H26 Ajustes del inicio (puzzle del día más fácil con rating provisional, saludo sin spoiler), 3 ramas nuevas del rival en la Escandinava y revisión con chess.js/Stockfish del contenido viejo (37 textos corregidos)
- [x] H27 Revisión con chess.js/Stockfish de los 132 pasos de lectura de las lecciones (17 textos corregidos, entre ellos un ejemplo con una jugada imposible)
- [x] H28 Puzzles que se trababan tras un error: soltar en casilla ilegal ya no cuenta como fallo y la consulta al motor en ejercicios de partidas tiene tope de 8 s
- [x] H29 Arrastre colgado: si el navegador pierde el «soltar», el tablero cancela solo el arrastre (la pieza ya no queda atenuada ni se comen los toques)
- [x] H30 Paquete de arranque de 686 a 425 KB (lecciones y líneas de aperturas se bajan aparte; `Learn` perezoso)
- [x] H31 Diagnóstico del arrastre colgado (contador en Ajustes), recordatorio de backup en Hoy y tendencia semanal de precisión en «Tu progreso»
- [x] H32 Pestaña «Jugar»: partida contra la app con 6 niveles y un aviso tras cada jugada tuya (reusa el análisis y los comentarios de errores); se guarda en Partidas y sus errores van a Repaso
- [x] H33 Nivel adaptativo en «Jugar»: sube con dos victorias seguidas y baja con dos derrotas seguidas; arranca según el nivel elegido al instalar
- [x] H34 «Jugar»: dificultad fija o adaptativa en una escala propia de 400 a 1800 con pasos de 25 (deslizador y botones −/+)
- [x] H35 Scroll sobre el tablero (ya no se congela la pantalla), «Hoy» más compacto y barra de avance ◀ ▶ grande pegada al tablero en líneas, aperturas y partidas
- [x] H36 Sin arrastre: el tablero se juega solo tocando origen y destino (el dedo sobre cualquier casilla scrollea la página); se quitan el seguro del arrastre colgado y su contador en Ajustes
- [x] H37 «Jugar»: historial por franja de dificultad (ganadas-tablas-perdidas, precisión) y una lectura honesta de dónde te va bien y dónde te cuesta
- [x] H38 Resumen al terminar una partida de «Jugar»: los 3 momentos clave (el error más caro de cada tramo), el tipo de error que se repite y enlace a cada uno en el tablero
- [x] H39 Lección «Mates clásicos» (Anastasia, árabe y Boden): 3 diagramas y 6 ejercicios de mate en 1, comprobados con chess.js y Stockfish
- [x] H40 Lección «Sacrificios que ganan» (6 puzzles de Lichess verificados con Stockfish) y arreglo del orden de lecciones: «Mates clásicos» (H39) quedaba primera de todas por faltar en `ORDER`; ahora un test lo impide
- [x] H41 Lección «¿Qué quiere hacer el rival?» (leer la amenaza y las cuatro formas de pararla) con 6 puzzles defensivos de Lichess verificados con Stockfish
- [x] H42 Misiones con guía: 8 mini-partidas con objetivo (mate, coronar, ganar material) contra la app, con un guía que habla antes y comenta cada jugada, estrellas y avance guardado
- [x] H43 Misiones: de 8 a 16 (torre y rey, 4 mates en 2–3, ataque descubierto, pieza atrapada, ensartada con torre), lista por grupos y botón «Seguir»
- [x] H44 Misiones: de 16 a 24 (horquilla con jaque, mates con sacrificio, clavada, descubierta, desviación y coronación táctica; rivales de 600 y 800)
- [x] H45 Misiones: de 24 a 32 con el grupo «Aventuras» (cada pieza con su historia: mate de la coz, pasillo, rayos X, vía libre, interferencia, cacería, coronación, jugada intermedia) y el guía festejando al ganar
- [x] H46 Misiones: de 32 a 40 con «Retos relámpago» (8 puzzles de 850–1070 contra el rival de 1000)
- [x] H47 Misiones con objetivos nuevos: «Rutas» (llevar el caballo o el rey a una casilla) y «Defensa» (aguantar 3 jugadas sin perder más de 1 punto); de 40 a 48
- [x] H49 Revisión de los textos del guía de las 48 misiones contra sus posiciones (14 textos corregidos) y tests con chess.js de lo que afirman
- [x] H50 Plan semanal con una misión para tu punto débil, y misiones armadas con tus propios errores (sección «De tus partidas» en Misiones)
- [x] H51 Misiones: de 48 a 56 con «Maestría» (8 puzzles de 1000–1300 contra el rival de 1200: coces, sacrificios de dama, rayos X, descubierta, dama atrapada)
- [x] H52 Siete lecciones tácticas con puzzles de Lichess (pasillo y mate asfixiado, coronar, rayos X, jugada intermedia, interferencia y despeje, ataque al rey; en `content/lessonsTacticas.ts`)
- [x] H53 Lección «Torre contra peón» (3 ejercicios a mano verificados con Stockfish: dos de tablas y uno de victoria)
- [x] H54 Misiones: de 56 a 86 con «Duelos» (15 puzzles de 850–1150 contra el rival de 1000) y «Cumbre» (15 de 1150–1500 contra el de 1400)
- [x] H55 Tres lecciones de finales con 18 puzzles de Lichess (finales de peones, finales de torre en práctica, zugzwang)
- [x] H56 Misiones: de 86 a 110 con «Primeros pasos» (12 puzzles de 450–760 contra el rival de 600) y «En camino» (12 de 700–950 contra el de 800), que van primero en la lista
- [x] H57 Cuatro lecciones con 28 puzzles de Lichess (tácticas en la apertura, tácticas en el final, la jugada tranquila, defensa precisa)
- [x] H58 Cinco lecciones de práctica para el nivel inicial con 44 puzzles de Lichess (mate en una, piezas colgadas, horquillas, clavadas, mate en dos); en el mate en una vale cualquier jugada que dé mate
- [x] H59 El plan semanal usa las lecciones nuevas: cuando la lección principal de tu punto débil ya está hecha, propone las siguientes que lo trabajan (práctica, temas relacionados)
- [x] H61 Lecciones «La torre en la séptima fila» (3 ejercicios a mano + 4 puzzles de Lichess) y «Alfiles de colores opuestos» (6 + 2), verificadas con Stockfish y chess.js; el plan las propone para los errores de finales
- [x] H62 «Taller de aperturas» (`/taller`): 16 posiciones donde más se repite el mismo error en 3301 partidas reales de Chess.com, verificadas con Stockfish, más los errores de apertura de las partidas importadas (Chess.com y Lichess)
- [x] H63 Taller de aperturas con las partidas de Lichess: conteos sobre 4595 partidas de los dos sitios y 5 posiciones nuevas (21 en total); la herramienta de errores lee PGN de Lichess
- [x] H64 «Cerrar partidas ganadas» (`/ganadas`): 26 posiciones propias en las que iba ganando, en cuatro preguntas (amenaza de mate, defensor de lo que captura, pieza atacada, cierre sin riesgos), más las ventajas perdidas de las partidas importadas
- [x] H65 Rematar contra la app: las 26 posiciones ganadas y las de tus partidas se juegan hasta el mate, con aviso al soltar la ventaja, vuelta a esa jugada y tres rivales
- [x] H66 «La aventura de las aperturas» (`/aventura`): duelos contra cinco villanos (los errores del Taller, jugados desde la primera jugada, con corazones, vida y estrellas) y dos juegos de vista rápida con 105 posiciones («¿Hay algo gratis?», «¿Te están por comer algo?»)
- [x] H67 Aventura: juego «¿La jugás?» (62 posiciones propias de las jugadas 11 a 30: ver qué te comen antes de mover), jefe final que mezcla a los cinco villanos y «Próximo reto» en Hoy (solo estilo Juego)
- [x] H68 «Freno de mano» en «Jugar» (te para antes de dejar material en el aire, con falsas alarmas), «¿La jugás?» con posiciones de tus partidas analizadas y medidor de piezas colgadas en «Tu progreso»
- [x] H69 Vista rápida con lo que más se escapa: juego «¿Te dan mate?» (64 jugadas propias) y 61 posiciones propias de «¿Hay algo gratis?» desde la jugada 11; las partidas analizadas suman a los dos
- [x] H70 «¿Te están por comer algo?» en el medio juego: 63 posiciones propias y un segundo paso, salvar la pieza en el tablero, con la explicación de qué logró tu jugada; las partidas analizadas también suman
- [x] H71 «La rutina» en Hoy: 6 posiciones propias mezcladas y sin pista (99 en total, más las de tus partidas analizadas); al fallar dice cuál de las tres preguntas lo habría evitado
- [x] H72 «¿Tenés un jaque bueno?»: 70 posiciones propias (29 con un jaque que ganaba y no se dio, 41 con un jaque que no servía), también en La rutina y con las partidas analizadas
- [x] H73 «Te comieron, ¿y ahora?»: 82 posiciones propias para decidir si recapturar, con qué pieza, o hacer algo mejor; las partidas analizadas también suman
- [x] H74 «Qué te cuesta más» en «Tu progreso»: siete situaciones ordenadas por lo que cuestan, con un juego para cada una, y comparación de las partidas nuevas con un punto de partida propio
- [x] H75 «¿La jugás?» de 62 a 162 posiciones propias, con capturas, y explicación de cómo se regala (dónde cae la pieza o qué deja atrás), también en el freno de mano
- [x] H76 «Tu foco» en Hoy: un juego por vez, el de lo que más te cuesta, una ronda por día durante 10 días, con resultado al final y el siguiente foco
- [x] H77 «Tu última partida» (`/partidas/repaso`): un toque la trae, la analiza y te hace rejugar hasta 3 momentos, con una sola cosa con qué quedarte; comentarios de errores corregidos
- [x] H78 Partidas desde un archivo PGN, avisos honestos cuando Lichess no deja bajar partidas, y comentarios de errores que dicen lo que se ve en el tablero en vez de consejos generales
