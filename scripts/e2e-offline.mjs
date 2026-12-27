// Prueba de punta a punta SIN CONEXIÓN. Uso:
//   BASE=/ChessBro/ npm run build && npx vite preview --base /ChessBro/ --port 4173 &
//   node scripts/e2e-offline.mjs [http://localhost:4173/ChessBro/] [carpeta-para-capturas]
// Necesita Playwright con Chromium (no es dependencia del proyecto: `npx playwright install chromium`).
// Pasos: abre la app con red, espera al service worker, corta la red y recorre todas las pantallas a 360 px
// buscando desbordes horizontales; después prueba el motor (Stockfish WASM), el repertorio, una lección,
// un puzzle y el backup, todo desconectado. Termina con código 1 si algo falla.
import { createRequire } from 'node:module'
import { mkdirSync, readFileSync } from 'node:fs'
import { Chess } from 'chess.js'

const guardSpots = JSON.parse(readFileSync(new URL('../src/content/guardSpots.json', import.meta.url), 'utf8'))
const checkSpots = JSON.parse(readFileSync(new URL('../src/content/checkSpots.json', import.meta.url), 'utf8'))
const recaptureSpots = JSON.parse(readFileSync(new URL('../src/content/recaptureSpots.json', import.meta.url), 'utf8'))

const require = createRequire(import.meta.url)
let chromium
let devices
try {
  ;({ chromium, devices } = require('playwright'))
} catch {
  console.error('Falta Playwright: npm i -D playwright && npx playwright install chromium')
  process.exit(2)
}

const BASE = process.argv[2] ?? 'http://localhost:4173/ChessBro/'
const OUT = process.argv[3] ?? '.'
mkdirSync(OUT, { recursive: true })

// «Ignored attempt to cancel a touchend event with cancelable=false»: aviso inocuo de Chrome cuando la librería del tablero llama a
// preventDefault() al soltar mientras ya hay un scroll en curso (pasa justo al scrollear desde el tablero, que es lo que se prueba).
const failures = []
const check = (ok, what) => {
  console.log(`${ok ? '✓' : '✗'} ${what}`)
  if (!ok) failures.push(what)
}

const ROUTES = [
  '/', '/aprender', '/lecciones', '/lecciones/peones', '/lecciones/piezas-mov', '/lecciones/trampas', '/lecciones/lucena', '/lecciones/calculo', '/tactica', '/partidas', '/partidas/repaso', '/aperturas', '/aperturas/ruy', '/rutina', '/taller', '/aventura', '/aventura/duelo/dama', '/aventura/vista/cuidar', '/aventura/vista/jugar', '/aventura/vista/mate', '/progreso', '/aventura/vista/jaque', '/aventura/vista/recaptura', '/aventura/duelo/final', '/ganadas', '/ganadas/jugar/mate-g7-f6', '/ajustes',
  '/repertorio', '/repertorio/w-italiana-c3', '/repertorio/repaso', '/plan', '/finales/lucena', '/finales/philidor', '/tablero',
]

const browser = await chromium.launch()
const errors = []
const ctx = await browser.newContext({ ...devices['Pixel 7'], viewport: { width: 360, height: 740 } })
const page = await ctx.newPage()
page.on('console', (m) => {
  if (m.type() === 'error' && !/Failed to load resource|net::ERR|Ignored attempt to cancel a touchend event/.test(m.text())) errors.push(m.text())
})
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
const sq = (s) => page.locator(`[data-square="${s}"]`)
const go = (route) => page.goto(`${BASE}#${route}`)

// 1) Con red: elegir estilo y esperar a que el service worker lo deje todo en caché.
await page.goto(BASE)
await page.waitForSelector('text=¿Cómo preferís estudiar?')
await page.click('[role=radio]:has-text("Juego")')
await page.waitForSelector('text=¿Desde dónde empezamos?')
await page.screenshot({ path: `${OUT}/e2e-welcome-nivel.png` })
await page.click('[role=radio]:has-text("Hasta 800 de Elo")')
await page.waitForSelector('text=Para hoy')
await page.waitForFunction(async () => (await navigator.serviceWorker.getRegistration())?.active?.state === 'activated', null, { timeout: 30000 })
await page.waitForSelector('text=Lista para usar sin conexión', { timeout: 30000 })
check(true, 'service worker activo y app lista para usar sin conexión')
// Precargar los archivos de puzzles que el SW tiene en caché (se piden al abrir Táctica).
await go('/tactica')
await page.waitForSelector('text=encontrá la mejor jugada', { timeout: 20000 })

// 2) Sin red.
await ctx.setOffline(true)
await page.reload() // recarga estando en Táctica: la app y los puzzles salen del caché
await page.waitForSelector('text=encontrá la mejor jugada', { timeout: 20000 })
check(true, 'recarga sin conexión (en Táctica, con puzzles)')

for (const route of ROUTES) {
  await go(route)
  await page.waitForSelector('h1', { timeout: 15000 })
  await page.waitForTimeout(250)
  const { sw, iw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }))
  check(sw <= iw + 1, `sin desborde horizontal en ${route} (ancho ${sw} de ${iw})`)
}

// 3) Motor Stockfish sin conexión: jugar una jugada y esperar la respuesta.
await go('/finales/lucena')
await page.waitForSelector('text=Tu turno.')
await sq('e1').click()
await sq('e4').click()
await page.waitForSelector('text=El motor piensa…', { timeout: 5000 }).catch(() => {})
await page.waitForSelector('text=Tu turno.', { timeout: 30000 })
const list = (await page.locator('ol').innerText()).replace(/\s+/g, ' ')
check(/♖e4 \S+/.test(list), `el motor respondió sin conexión (${list})`)

// 4) Puzzle: ver la solución y que quede registrado.
await go('/tactica')
await page.waitForSelector('text=encontrá la mejor jugada', { timeout: 20000 })
await page.waitForTimeout(900)
// Tocar una pieza y después una casilla a la que no puede ir: no mueve nada y NO cuenta como error.
{
  const first = await page.evaluate(() => document.querySelector('[data-square]').getAttribute('data-square'))
  const king = first === 'a8' ? 'wK' : 'bK'
  const from = await page.evaluate((k) => document.querySelector(`[data-piece="${k}"]`)?.closest('[data-square]')?.getAttribute('data-square') ?? null, king)
  const col = 'abcdefgh'.indexOf(from[0])
  const to = `${'abcdefgh'[col < 4 ? col + 4 : col - 4]}${from[1]}`
  await sq(from).click()
  await sq(to).click()
  await page.waitForTimeout(500)
  const msg = await page.locator('p[aria-live=polite]').first().innerText()
  check(/encontrá la mejor jugada/.test(msg) && (await sq(from).locator(`[data-piece="${king}"]`).count()) === 1, `tocar una casilla ilegal (${from}→${to}) no cuenta como error (mensaje: «${msg}»)`)
  // Sin arrastre: apretar y mover el mouse sobre una pieza propia no la levanta.
  const a = await sq(from).boundingBox()
  const b = await sq(to).boundingBox()
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
  await page.mouse.down()
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 })
  await page.mouse.up()
  await page.waitForTimeout(300)
  check((await sq(from).locator(`[data-piece="${king}"]`).count()) === 1, 'el tablero no se arrastra')
}
await page.click('text=Ver solución')
await page.waitForSelector('text=Siguiente')
check(true, 'puzzle sin conexión: solución mostrada y registrada')

// Scroll sobre el tablero: un deslizamiento vertical que empieza en cualquier casilla (vacía, pieza rival o pieza propia) tiene que scrollear
// la página (antes el tablero entero frenaba el scroll y la pantalla «se congelaba»). Con toques reales por CDP.
{
  await go('/')
  await page.waitForSelector('[data-square]', { timeout: 30000 })
  await page.waitForTimeout(800)
  const cdp = await ctx.newCDPSession(page)
  const swipeFrom = async (t) => {
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.waitForTimeout(200)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: t.x, y: t.y }] })
    for (let k = 1; k <= 10; k++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: t.x, y: t.y - 15 * k }] })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await page.waitForTimeout(400)
    return page.evaluate(() => scrollY)
  }
  const pick = await page.evaluate(() => {
    const sq = [...document.querySelectorAll('[data-square]')].slice(0, 64)
    const solver = /Juegan negras/.test(document.body.innerText) ? 'b' : 'w'
    const c = (e) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } }
    return { empty: c(sq.find((e) => !e.querySelector('[data-piece]'))), enemy: c(sq.find((e) => e.querySelector('[data-piece]')?.getAttribute('data-piece')[0] !== solver && e.querySelector('[data-piece]'))), own: c(sq.find((e) => e.querySelector('[data-piece]')?.getAttribute('data-piece')[0] === solver)) }
  })
  const yEmpty = await swipeFrom(pick.empty)
  const yEnemy = await swipeFrom(pick.enemy)
  const yOwn = await swipeFrom(pick.own)
  check(yEmpty > 50 && yEnemy > 50 && yOwn > 50, `scroll desde el tablero: casilla vacía (${Math.round(yEmpty)} px), pieza rival (${Math.round(yEnemy)} px) y pieza propia (${Math.round(yOwn)} px) scrollean la página`)
}

// Jugar contra la app: partida sin conexión, aviso tras tu jugada y respuesta del rival.
await go('/jugar')
await page.waitForSelector('text=Dificultad del rival')
await page.locator('input[type=range]').fill('400')
await page.click('[role=radio]:has-text("Blancas")')
await page.click('text=Empezar partida')
await page.waitForSelector('text=Tu turno.')
await sq('e2').click()
await sq('e4').click()
await page.waitForSelector('.note-in', { timeout: 30000 })
await page.waitForFunction(() => (document.querySelectorAll('ol li span')[2]?.textContent ?? '').trim().length > 0, null, { timeout: 30000 })
check(true, 'jugar: aviso tras tu jugada y respuesta del rival sin conexión')
await page.waitForSelector('text=Tu turno.', { timeout: 30000 })
await page.click('button:has-text("Deshacer")')
page.once('dialog', (d) => d.accept())
await page.click('button:has-text("Rendirme")')
await page.waitForSelector('text=Partida guardada en Partidas', { timeout: 60000 })
check(true, 'jugar: la partida rendida se guarda y se analiza')
check((await page.locator('text=/El freno (te paró|no hizo falta)/').count()) === 1, 'jugar: el resumen cuenta los frenos')
await page.waitForSelector('text=/momentos? clave|Sin errores marcados/', { timeout: 20000 })
check(true, 'jugar: el resumen muestra los momentos clave (o que no hubo errores)')
await go('/jugar')
await page.reload() // el cambio de hash no desmonta la pantalla del resumen
await page.waitForSelector('text=Tu historial contra ChessBro', { timeout: 20000 })
check(true, 'jugar: el historial muestra la partida guardada')

// Freno de mano, sobre una partida guardada fija (1.e4 e5) para no depender de lo que juegue el rival: 2.♗a6 regala el alfil.
const setPlay = (value) =>
  page.evaluate(async (v) => {
    const name = (await indexedDB.databases()).map((d) => d.name).find((n) => /chessbro/i.test(n))
    const db = await new Promise((ok, no) => {
      const q = indexedDB.open(name)
      q.onsuccess = () => ok(q.result)
      q.onerror = () => no(q.error)
    })
    const tx = db.transaction('settings', 'readwrite')
    if (v) tx.objectStore('settings').put({ key: 'play.current', value: JSON.stringify(v) })
    else tx.objectStore('settings').delete('play.current')
    await new Promise((ok) => (tx.oncomplete = ok))
    db.close()
  }, value)
await setPlay({ startedAt: 1, points: 400, me: 'w', moves: ['e2e4', 'e7e5'] })
await page.reload()
await page.click('button:has-text("Seguir")')
await page.waitForSelector('text=Tu turno.', { timeout: 30000 })
await sq('f1').click()
await sq('a6').click()
await page.waitForSelector('text=¿qué te comen?', { timeout: 30000 })
await page.click('button:has-text("La cambio")')
await page.waitForSelector('text=¡Bien frenado!', { timeout: 5000 })
await sq('f1').locator('[data-piece]').waitFor({ timeout: 5000 })
check(true, 'jugar: el freno de mano para ♗a6 y, al cambiarla, el alfil vuelve a su casilla')
await go('/')
await setPlay(null)

// Taller de aperturas: la jugada de siempre se reconoce, la buena resuelve y el avance queda guardado.
await go('/taller?serie=gratis')
await page.waitForSelector('text=El alfil negro salió a c5', { timeout: 20000 })
await sq('b1').click()
await sq('c3').click()
await page.waitForSelector('text=Esa es la que venís jugando', { timeout: 10000 })
await sq('f3').click()
await sq('e5').click()
await page.waitForSelector('text=Venías jugando:', { timeout: 10000 })
check(true, 'taller: reconoce tu error de siempre y acepta la buena, sin conexión')

// Aventura de las aperturas: duelo completo sin perder corazones (las rondas salen en cualquier orden) y una tanda de vista rápida.
await go('/aventura/duelo/centro')
await page.click('text=¡A pelear!')
for (let r = 0; r < 3; r++) {
  await page.click('text=Saltar al momento clave')
  await page.waitForSelector('text=¡Tu turno!', { timeout: 10000 })
  await page.waitForTimeout(400)
  const at = async (q) => (await sq(q).locator('[data-piece]').count()) > 0
  const [a, b] = (await at('d5')) ? ['e4', 'd5'] : (await at('d6')) ? ['b1', 'c3'] : ['e4', 'e5']
  await sq(a).click()
  await sq(b).click()
  await page.waitForSelector('text=¡Golpe certero!', { timeout: 10000 })
  await page.click('button:has-text("Seguir")')
}
await page.waitForSelector('text=¡Venciste a El Caballo Rebelde!', { timeout: 10000 })
await go('/aventura')
await page.waitForSelector('a[href="#/aventura/duelo/centro"] [aria-label="3 de 3 estrellas"]', { timeout: 10000 })
check(true, 'aventura: duelo ganado sin perder corazones y estrellas guardadas, sin conexión')
await go('/aventura/duelo/dama')
await page.click('text=¡A pelear!')
await page.click('text=Saltar al momento clave')
await page.waitForSelector('text=¡Tu turno!', { timeout: 10000 })
await page.waitForTimeout(400)
await sq('c7').click()
await sq('c5').click()
await page.waitForSelector('text=es justo lo que espera', { timeout: 10000 })
check((await page.locator('[aria-label="Tus corazones: 2 de 3"]').count()) === 1, 'aventura: repetir el error de siempre cuesta un corazón al instante')
await go('/aventura/vista/cobrar')
for (let r = 0; r < 10; r++) {
  await page.click('button:has-text("Nada gratis")')
  await page.click(r < 9 ? 'button:has-text("Siguiente")' : 'button:has-text("Ver resultado")')
}
const scanText = await page.locator('[aria-label=Resultado]').innerText()
check(/[456] de 10/.test(scanText), 'aventura: decir siempre «nada» acierta solo las que no tienen nada')

await go('/aventura/vista/jugar')
await page.click('button:has-text("Es segura, la juego")')
await page.waitForSelector('text=/¡Bien visto!|No era/', { timeout: 10000 })
check(true, 'aventura: «¿La jugás?» corrige la jugada propuesta')
// Decir siempre «es segura» falla en todas las que regalan algo: cada una explica cómo.
let gifts = 0
let explained = 0
for (let k = 1; k <= 10; k++) {
  if (k > 1) {
    await page.click('button:has-text("Es segura, la juego")')
    await page.waitForSelector('text=/¡Bien visto!|No era/', { timeout: 10000 })
  }
  if (await page.locator('text=No era').count()) {
    gifts++
    if (/pieza que moviste|cuidaba|abriste el camino|ya estaba en peligro/.test(await page.locator('section.note-in').innerText())) explained++
  }
  await page.click(k === 10 ? 'button:has-text("Ver resultado")' : 'button:has-text("Siguiente")')
}
check(gifts >= 3 && explained === gifts, `aventura: «¿La jugás?» dice cómo se regalaba (${explained} de ${gifts})`)
const boardPieces = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-square]')].flatMap((q) => {
  const p = q.querySelector('[data-piece]')
  return p ? [[q.getAttribute('data-square'), p.getAttribute('data-piece')]] : []
})))
const sameBoard = (fen, seen) => {
  const pieces = new Chess(fen).board().flat().filter(Boolean)
  return pieces.length === Object.keys(seen).length && pieces.every((x) => seen[x.square] === x.color + x.type.toUpperCase())
}
// Segundo paso de «¿Te están por comer algo?»: salvar la pieza. Las rondas salen al azar: se busca una con ese paso.
await go('/aventura/vista/cuidar')
let saved = false
for (let r = 0; r < 40 && !saved; r++) {
  await page.click('button:has-text("Está todo cuidado")')
  await page.waitForSelector('text=/¡Bien visto!|No era/', { timeout: 10000 })
  if ((await page.locator('text=Ahora te toca').count()) > 0) {
    // Reconoce la posición exacta por las piezas del tablero.
    const seen = await boardPieces()
    const spot = guardSpots.find((g) => g.best && sameBoard(g.fen, seen))
    if (spot) {
      const m = new Chess(spot.fen).move(spot.best)
      await sq(m.from).click()
      await sq(m.to).click()
      await page.waitForSelector('text=¡Resuelto!', { timeout: 5000 })
      saved = true
      break
    }
    // Una posición de las partidas guardadas en esta prueba: se empieza otra ronda.
    await go('/aventura')
    await go('/aventura/vista/cuidar')
    continue
  }
  if ((await page.locator('button:has-text("Ver resultado")').count()) > 0) {
    await page.click('button:has-text("Ver resultado")')
    await page.click('button:has-text("Otra ronda")')
  } else await page.click('button:has-text("Siguiente")')
}
check(saved, 'aventura: después de ver la pieza atacada se la salva en el tablero')
// «¿Tenés un jaque bueno?»: jugar el jaque si lo hay, o decir que ninguno sirve.
await go('/aventura/vista/jaque')
let checksRight = 0
let checksKnown = 0
for (let k = 1; k <= 10; k++) {
  await page.waitForSelector(`text=${k} de 10 · jugás con`, { timeout: 10000 })
  const seen = await boardPieces()
  const spot = checkSpots.find((g) => sameBoard(g.fen, seen))
  if (spot) checksKnown++
  if (spot?.line[0]) {
    const m = new Chess(spot.fen).move(spot.line[0])
    await sq(m.from).click()
    await sq(m.to).click()
  } else await page.click('button:has-text("Ningún jaque sirve")')
  await page.waitForSelector('text=/¡Bien visto!|No era/', { timeout: 10000 })
  if (spot && (await page.locator('text=¡Bien visto!').count())) checksRight++
  await page.click(k === 10 ? 'button:has-text("Ver resultado")' : 'button:has-text("Siguiente")')
}
check(checksKnown >= 5 && checksRight === checksKnown, `aventura: «¿Tenés un jaque bueno?» acepta el jaque o que no hay (${checksRight} de ${checksKnown})`)
// «Te comieron, ¿y ahora?»: la primera, mal; el resto, bien.
await go('/aventura/vista/recaptura')
let recapRight = 0
let recapKnown = 0
let recapMiss = false
for (let k = 1; k <= 10; k++) {
  await page.waitForSelector(`text=${k} de 10 · jugás con`, { timeout: 10000 })
  const seen = await boardPieces()
  const spot = recaptureSpots.find((g) => sameBoard(g.fen, seen))
  const turn = (await page.locator('text=jugás con blancas').count()) ? 'w' : 'b'
  const c = new Chess()
  c.clear()
  for (const [q, p] of Object.entries(seen)) c.put({ type: p[1].toLowerCase(), color: p[0] }, q)
  const legal = new Chess(spot?.fen ?? c.fen().replace(/ [wb] /, ` ${turn} `)).moves({ verbose: true }).filter((m) => !m.promotion)
  const wrong = spot && !recapMiss ? legal.find((m) => !spot.ok.includes(m.san)) : null
  const m = wrong ?? (spot ? legal.find((x) => x.san === spot.best) : legal[0])
  await sq(m.from).click()
  await sq(m.to).click()
  await page.waitForSelector('text=/¡Bien visto!|No era/', { timeout: 15000 })
  const good = (await page.locator('text=¡Bien visto!').count()) === 1
  if (wrong) recapMiss = !good
  else if (spot) {
    recapKnown++
    if (good) recapRight++
  }
  await page.click(k === 10 ? 'button:has-text("Ver resultado")' : 'button:has-text("Siguiente")')
}
check(recapMiss && recapKnown >= 5 && recapRight === recapKnown, `aventura: «Te comieron, ¿y ahora?» corrige la mala y acepta la buena (${recapRight} de ${recapKnown})`)
// «La rutina»: una mal y después la buena; el resto, bien. Queda hecha en Hoy.
await go('/rutina')
let known = 0
let missSeen = false
const routineSpots = [...guardSpots.filter((g) => g.best), ...checkSpots.filter((g) => g.line[0]).map((g) => ({ ...g, best: g.line[0] })), ...JSON.parse(readFileSync(new URL('../src/content/routineSpots.json', import.meta.url)))]
for (let k = 1; k <= 6; k++) {
  await page.waitForSelector(`text=${k} de 6 · jugás con`, { timeout: 10000 })
  const seen = await boardPieces()
  const spot = routineSpots.find((g) => sameBoard(g.fen, seen))
  const turn = (await page.locator('text=jugás con blancas').count()) ? 'w' : 'b'
  const c = new Chess()
  c.clear()
  for (const [q, p] of Object.entries(seen)) c.put({ type: p[1].toLowerCase(), color: p[0] }, q)
  // Una posición de las partidas guardadas en esta prueba no está en la lista: cualquier jugada sirve para seguir.
  const chess = new Chess(spot?.fen ?? c.fen().replace(/ [wb] /, ` ${turn} `))
  const play = async (m) => {
    await sq(m.from).click()
    await sq(m.to).click()
  }
  const legal = chess.moves({ verbose: true }).filter((m) => !m.promotion)
  const wrong = spot && !missSeen ? legal.find((m) => !spot.ok.includes(m.san)) : null
  if (wrong) {
    await play(wrong)
    await page.click('button:has-text("Probar otra")', { timeout: 5000 })
    missSeen = true
  } else if (spot) known++
  await play(spot ? legal.find((m) => m.san === spot.best) : legal[0])
  await page.waitForSelector(spot ? 'text=¡Bien!' : 'button:has-text("Siguiente"), button:has-text("Ver resultado"), button:has-text("Ver la buena")', { timeout: 15000 })
  if (await page.locator('button:has-text("Ver la buena")').count()) await page.click('button:has-text("Ver la buena")')
  await page.click(k === 6 ? 'button:has-text("Ver resultado")' : 'button:has-text("Siguiente")')
}
const routineText = await page.locator('section[aria-label="Resultado"]').innerText()
check(missSeen && Number(routineText.match(/(\d) de 6/)?.[1]) >= known, `la rutina: seis posiciones sin conexión, y la que falló primero no cuenta (${known} bien)`)
await go('/')
await page.waitForSelector('text=La de hoy ya está', { timeout: 5000 })
check(true, 'hoy: la rutina queda marcada como hecha')

await go('/aventura/vista/mate')
await page.click('button:has-text("No hay mate")')
await page.waitForSelector('text=/te dan mate: tu rey|No hay mate en una:/', { timeout: 10000 })
check(true, 'aventura: «¿Te dan mate?» explica el mate o el jaque')
await go('/')
await page.waitForSelector('a:has-text("Próximo reto")', { timeout: 10000 })
check(true, 'hoy: con el foco del día hecho, muestra el próximo reto de la aventura')
// «Tu foco»: la ronda de «¿La jugás?» de antes contó como el primer día. Con diez días, muestra el resultado y pasa al siguiente.
await page.waitForSelector('a:has-text("Tu foco"):has-text("Día 1 de 10 ✓"):has-text("¿La jugás?")', { timeout: 5000 })
await page.evaluate(() => new Promise((res, rej) => {
  const r = indexedDB.open('chessbro')
  r.onsuccess = () => {
    const d = r.result
    const t = d.transaction('settings', 'readwrite')
    t.objectStore('settings').put({ key: 'focus', value: JSON.stringify({ theme: 'regalo', past: [], days: [4, 5, 5, 6, 5, 7, 8, 7, 8, 8].map((right, i) => ({ date: `2026-01-${10 + i}`, right, of: 10 })) }) })
    t.oncomplete = () => { d.close(); res(undefined) }
    t.onerror = () => rej(t.error)
  }
  r.onerror = () => rej(r.error)
}))
await page.reload()
await page.waitForSelector('text=Mejoraste: pasaste de 5,0 a 7,6', { timeout: 10000 })
await page.click('button:has-text("Empezar el siguiente foco")')
await page.waitForSelector('a:has-text("Tu foco"):has-text("Día 1 de 10")', { timeout: 10000 })
const nextTitle = await page.locator('a:has-text("Tu foco")').innerText()
check(!/La jugás/.test(nextTitle), 'hoy: el foco cuenta un día por ronda, muestra el resultado y propone otro')

// Partidas ganadas: el ahogado se reconoce y una jugada que mantiene la ventaja resuelve.
await go('/ganadas?serie=cierre')
await page.waitForSelector('text=Doce puntos arriba', { timeout: 20000 })
await sq('f7').click()
await sq('e7').click()
await page.waitForSelector('text=Esa es la que jugaste en la partida', { timeout: 10000 })
await sq('g8').click()
await sq('c8').click()
await page.waitForSelector('text=En la partida jugaste:', { timeout: 10000 })
check(true, 'partidas ganadas: reconoce la jugada que la soltó y acepta la buena, sin conexión')

// Rematar contra la app: el ahogado se avisa y se puede volver atrás; después el rival contesta.
await go('/ganadas/jugar/ahogado-dama')
await page.waitForSelector('text=Rematala hasta el mate', { timeout: 20000 })
await sq('e5').click()
await sq('f6').click()
await page.waitForSelector('text=el rey rival quedó ahogado', { timeout: 20000 })
await page.click('button:has-text("Volver a esa jugada")', { timeout: 30000 })
await sq('f5').click()
await sq('f7').click()
await page.waitForFunction(() => /Kg5|♔g5/.test(document.body.innerText) && /Tu turno/.test(document.body.innerText), null, { timeout: 30000 })
check(true, 'rematar: avisa el ahogado, deja volver a la jugada y el rival contesta, sin conexión')

// Misiones: partida corta con guía, sin conexión. «La pieza colgada»: ♕xh8 gana una torre.
await go('/misiones/peon-cuelga')
await page.waitForSelector('text=dice:', { timeout: 20000 })
await sq('d4').click()
await sq('h8').click()
await page.waitForSelector('[aria-label=Resultado]', { timeout: 40000 })
check(/Gratis/.test(await page.locator('[aria-label=Resultado]').innerText()), 'misiones: ganar la misión muestra el resultado y las estrellas')
// Esperar a que la estrella esté escrita en IndexedDB antes de navegar (así se separa «no se guardó» de «no se mostró»).
await page
  .waitForFunction(
    () =>
      new Promise((resolve) => {
        const open = indexedDB.open('chessbro')
        open.onerror = () => resolve(false)
        open.onsuccess = () => {
          const db = open.result
          try {
            const get = db.transaction('settings').objectStore('settings').get('missions.progress')
            get.onsuccess = () => {
              db.close()
              resolve(Boolean(get.result && String(get.result.value ?? get.result).includes('peon-cuelga')))
            }
            get.onerror = () => resolve(false)
          } catch {
            resolve(false)
          }
        }
      }),
    null,
    { timeout: 15000, polling: 500 },
  )
  .then(
    () => check(true, 'misiones: la estrella quedó escrita en IndexedDB'),
    () => check(false, 'misiones: la estrella quedó escrita en IndexedDB'),
  )
await go('/jugar')
await page.reload()
await page.waitForSelector('a[href="#/misiones"]:has-text("1/110")', { timeout: 20000 }).then(
  () => check(true, 'misiones: el avance se guarda (1/110)'),
  () => check(false, 'misiones: el avance se guarda (1/110)'),
)

// Misión armada con un error de tus partidas (H50): se siembra una partida analizada y se juega la jugada que se escapó.
await page.evaluate(async () => {
  const FEN = '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1'
  const ev = { score: { mate: 1 }, best: 'd1d8', pv: ['d1d8'] }
  const g = {
    id: 'e2e-g1', createdAt: Date.now(), speed: 'rapid', rated: true, status: 'resign', white: { name: 'yo', rating: 600 }, black: { name: 'Rival', rating: 650 },
    winner: null, me: 'w', startFen: FEN, moves: [], opening: null, importedAt: Date.now(),
    analysis: { depth: 12, evals: Array.from({ length: 40 }, () => ev), analyzedAt: Date.now(), summary: { errors: [{ ply: 10, san: 'h3', bestUci: 'd1d8', bestSan: 'Rd8#', severity: 'blunder', kind: 'missedMate', winLoss: 60, fenBefore: FEN, prevUci: null, fenBeforePrev: null }], avgWinLoss: 20, accuracy: 60, counts: { inaccuracy: 0, mistake: 0, blunder: 1 } } },
  }
  await new Promise((res, rej) => {
    const r = indexedDB.open('chessbro')
    r.onsuccess = () => {
      const d = r.result
      const t = d.transaction('games', 'readwrite')
      t.objectStore('games').put(g)
      t.oncomplete = () => { d.close(); res(undefined) }
      t.onerror = () => rej(t.error)
    }
    r.onerror = () => rej(r.error)
  })
})
await go('/misiones')
await page.reload()
await page.waitForSelector('text=De tus partidas', { timeout: 20000 })
await page.click('a:has-text("Tu jugada 6")')
await page.waitForSelector('text=Contra Rival', { timeout: 20000 })
await sq('d1').click()
await sq('d8').click()
await page.waitForSelector('[aria-label=Resultado]', { timeout: 40000 })
check(/Ahí estaba/.test(await page.locator('[aria-label=Resultado]').innerText()), 'misiones: la misión armada con un error de tus partidas se juega y se cumple')

// La misma partida sembrada, rematada desde «Cerrar partidas ganadas»: mate y marca guardada.
await go('/ganadas/partida/e2e-g1/10')
await page.waitForSelector('text=Rematala hasta el mate', { timeout: 20000 })
await sq('d1').click()
await sq('d8').click()
await page.waitForSelector('text=Sin soltar la ventaja y sin pistas', { timeout: 20000 })
check(true, 'rematar: una posición de tus partidas se gana y se reconoce sin ayudas')

// «Qué te cuesta más»: con una partida nueva muestra el punto de partida; con 20 o más, compara. Las copias se borran.
await go('/progreso')
await page.waitForSelector('text=/Punto de partida: \\d+ partidas tuyas/', { timeout: 20000 })
const themeRows = await page.locator('ol > li:has-text("por partida")').count()
const cloneGames = (n) => page.evaluate((n) => new Promise((res, rej) => {
  const r = indexedDB.open('chessbro')
  r.onsuccess = () => {
    const d = r.result
    const t = d.transaction('games', 'readwrite')
    const st = t.objectStore('games')
    const q = st.get('e2e-g1')
    q.onsuccess = () => {
      for (let i = 0; i < Math.abs(n); i++) if (n > 0) st.put({ ...q.result, id: `e2e-copia-${i}` })
      else st.delete(`e2e-copia-${i}`)
    }
    t.oncomplete = () => { d.close(); res(undefined) }
    t.onerror = () => rej(t.error)
  }
  r.onerror = () => rej(r.error)
}), n)
await cloneGames(20)
await page.reload()
await page.waitForSelector('text=/Tus últimas 2\\d partidas nuevas/', { timeout: 20000 })
const firstTheme = await page.locator('ol > li:has-text("por partida")').first().innerText()
check(themeRows === 7 && /Tenías un jaque que ganaba/.test(firstTheme) && /Empeoró/.test(firstTheme), 'progreso: «Qué te cuesta más» compara las partidas nuevas con el punto de partida')
await cloneGames(-20)

// «Tu última partida» sin conexión: avisa que no pudo traer, analiza la guardada con el motor y se rejuega el error (6.♗a6).
await page.evaluate(() => new Promise((res, rej) => {
  const moves = 'e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 d2d3 f8c5 c2c3 d7d6 c4a6 b7a6 e1g1 e8g8'.split(' ')
  const now = Date.now()
  const r = indexedDB.open('chessbro')
  r.onsuccess = () => {
    const d = r.result
    const t = d.transaction(['games', 'settings'], 'readwrite')
    t.objectStore('settings').put({ key: 'lichessUser', value: 'e2e-usuario' })
    t.objectStore('games').put({ id: 'e2e-ultima', source: 'lichess', createdAt: now + 60000, speed: 'rapid', rated: true, status: 'resign', white: { name: 'yo', rating: 600 }, black: { name: 'Rival', rating: 650 }, winner: 'black', me: 'w', startFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', moves, opening: null, importedAt: now })
    t.oncomplete = () => { d.close(); res(undefined) }
    t.onerror = () => rej(t.error)
  }
  r.onerror = () => rej(r.error)
}))
await go('/')
await page.reload()
await page.click('a:has-text("Rejugá lo que más te costó")')
await page.waitForSelector('text=Tu jugada 6', { timeout: 90000 })
check(await page.locator('text=/Sin conexión con Lichess/').isVisible(), 'última partida: sin conexión avisa y sigue con la guardada')
await sq('c4').click()
await sq('a6').click()
await page.waitForSelector('text=Esa es la que jugaste en la partida', { timeout: 10000 })
await sq('e1').click()
await sq('g1').click()
await page.waitForSelector('text=En la partida jugaste:', { timeout: 15000 })
await page.click('button:has-text("Terminar")')
const kept = await page.locator('[aria-label="Con qué quedarte"]').innerText()
check(/0 de 1 a la primera/.test(kept) && /Tu jugada regala material/.test(kept), 'última partida: se rejuega el error y dice con qué quedarse')
await go('/')
await page.waitForSelector('text=Hoy ya repasaste una', { timeout: 10000 })
// Cargar un PGN sin conexión: entra la partida del usuario y repetir el archivo no la duplica.
await go('/partidas')
await page.click('summary:has-text("Traer desde un archivo")')
const pgnFile = { name: 'partidas.pgn', mimeType: 'application/x-chess-pgn', buffer: Buffer.from('[Event "rated blitz game"]\n[Site "https://lichess.org/e2epgn01"]\n[White "e2e-usuario"]\n[Black "Rival PGN"]\n[Result "1-0"]\n[UTCDate "2026.01.02"]\n[UTCTime "10:00:00"]\n[TimeControl "180+0"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 1-0\n') }
await page.setInputFiles('input[type=file]', pgnFile)
await page.waitForSelector('text=1 partida nueva.', { timeout: 10000 })
await page.waitForSelector('text=vs Rival PGN', { timeout: 10000 })
await page.setInputFiles('input[type=file]', pgnFile)
await page.waitForSelector('text=No hay partidas nuevas en el archivo.', { timeout: 10000 })
check((await page.locator('text=vs Rival PGN').count()) === 1, 'partidas: carga un archivo PGN sin conexión y no repite')
check(true, 'hoy: la última partida queda marcada como repasada')

// 5) Lección con mini-juego.
await go('/lecciones/peones')
await page.click('text=Siguiente')
await sq('d4').click()
await sq('h7').click()
await page.click('text=Listo (2)')
await page.waitForSelector('text=¡Eso!')
check(true, 'lección: mini-juego de tocar el tablero sin conexión')

// 5b) Primeros pasos: el caballo (tocar sus 8 casillas) y la torre (cualquier casilla válida).
await go('/lecciones/piezas-mov')
await sq('e4').click() // coordenadas
await page.waitForSelector('text=¡Eso!')
await page.click('text=Siguiente')
await sq('d8').click() // torre
await page.waitForSelector('text=¡Eso!')
await page.click('text=Siguiente')
await sq('e5').click() // alfil
await page.waitForSelector('text=¡Eso!')
await page.click('text=Siguiente')
await sq('d5').click() // dama
await page.waitForSelector('text=¡Eso!')
await page.click('text=Siguiente')
for (const s of ['b3', 'b5', 'c2', 'c6', 'e2', 'e6', 'f3', 'f5']) await sq(s).click() // caballo: sus 8 casillas
await page.click('text=Listo (8)')
await page.waitForSelector('text=¡Eso!')
check(true, 'primeros pasos: el caballo y sus 8 casillas')

// 6) Repertorio: practicar las dos primeras jugadas.
await go('/repertorio/w-italiana-c3')
await page.click('[role=tab]:has-text("Practicar")')
await page.waitForSelector('text=Tu turno.')
await sq('e2').click()
await sq('e4').click()
await page.waitForSelector('text=Tu turno.', { timeout: 8000 })
await page.waitForTimeout(450)
await sq('g1').click()
await sq('f3').click()
check(true, 'repertorio: practicar una línea sin conexión')

// 7) Backup.
await go('/ajustes')
const [dl] = await Promise.all([page.waitForEvent('download'), page.click('text=Exportar')])
check(dl.suggestedFilename().startsWith('chessbro-'), `backup descargable sin conexión (${dl.suggestedFilename()})`)

// 8) Modo oscuro.
await ctx.close()
const dark = await browser.newContext({ ...devices['Pixel 7'], viewport: { width: 360, height: 740 }, colorScheme: 'dark' })
const dpage = await dark.newPage()
await dpage.goto(BASE)
await dpage.click('[role=radio]:has-text("Serio")')
await dpage.click('[role=radio]:has-text("Recién empiezo")')
await dpage.waitForSelector('text=Para hoy')
await dpage.screenshot({ path: `${OUT}/e2e-dark-home.png` })
await dpage.goto(`${BASE}#/lecciones/piezas-mov`)
await dpage.waitForSelector('h1')
await dpage.screenshot({ path: `${OUT}/e2e-dark-lesson.png` })
const bg = await dpage.evaluate(() => getComputedStyle(document.body).backgroundColor)
check(bg !== 'rgb(244, 245, 247)', `el modo oscuro cambia el fondo (${bg})`)

check(errors.length === 0, `sin errores de consola${errors.length ? `: ${errors.slice(0, 3).join(' | ')}` : ''}`)
await browser.close()
console.log(failures.length ? `\n${failures.length} fallo(s)` : '\nTodo en orden.')
process.exit(failures.length ? 1 : 0)
