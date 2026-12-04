// Prueba de punta a punta SIN CONEXIÓN. Uso:
//   BASE=/ChessBro/ npm run build && npx vite preview --base /ChessBro/ --port 4173 &
//   node scripts/e2e-offline.mjs [http://localhost:4173/ChessBro/] [carpeta-para-capturas]
// Necesita Playwright con Chromium (no es dependencia del proyecto: `npx playwright install chromium`).
// Pasos: abre la app con red, espera al service worker, corta la red y recorre todas las pantallas a 360 px
// buscando desbordes horizontales; después prueba el motor (Stockfish WASM), el repertorio, una lección,
// un puzzle y el backup, todo desconectado. Termina con código 1 si algo falla.
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'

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
  '/', '/aprender', '/lecciones', '/lecciones/peones', '/lecciones/piezas-mov', '/lecciones/trampas', '/lecciones/lucena', '/lecciones/calculo', '/tactica', '/partidas', '/aperturas', '/aperturas/ruy', '/ajustes',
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
const diagCount = (key) =>
  page.evaluate(
    (k) =>
      new Promise((res, rej) => {
        const r = indexedDB.open('chessbro')
        r.onerror = () => rej(r.error)
        r.onsuccess = () => {
          const q = r.result.transaction('settings').objectStore('settings').get(k)
          q.onsuccess = () => res(Number(q.result?.value ?? 0))
          q.onerror = () => rej(q.error)
        }
      }),
    key,
  )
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
// Soltar una pieza en una casilla ilegal (el rey, cuatro columnas más allá): vuelve a su lugar y NO cuenta como error.
{
  const first = await page.evaluate(() => document.querySelector('[data-square]').getAttribute('data-square'))
  const king = first === 'a8' ? 'wK' : 'bK'
  const from = await page.evaluate((k) => document.querySelector(`[data-piece="${k}"]`)?.closest('[data-square]')?.getAttribute('data-square') ?? null, king)
  const col = 'abcdefgh'.indexOf(from[0])
  const to = `${'abcdefgh'[col < 4 ? col + 4 : col - 4]}${from[1]}`
  const a = await sq(from).boundingBox()
  const b = await sq(to).boundingBox()
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
  await page.mouse.down()
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 })
  await page.mouse.up()
  await page.waitForTimeout(500)
  const msg = await page.locator('p[aria-live=polite]').first().innerText()
  check(/encontrá la mejor jugada/.test(msg) && (await sq(from).locator(`[data-piece="${king}"]`).count()) === 1, `soltar en una casilla ilegal (${from}→${to}) no cuenta como error (mensaje: «${msg}»)`)
}
check((await diagCount('diag.stuckDrag.cancelled')) === 0, 'diagnóstico: los arrastres normales (legales e ilegales) no cuentan como colgados')
// Arrastre colgado: si el navegador pierde el «soltar», la pieza de origen no puede quedar atenuada para siempre.
{
  const first = await page.evaluate(() => document.querySelector('[data-square]').getAttribute('data-square'))
  const king = first === 'a8' ? 'wK' : 'bK'
  const from = await page.evaluate((k) => document.querySelector(`[data-piece="${k}"]`)?.closest('[data-square]')?.getAttribute('data-square') ?? null, king)
  const col = 'abcdefgh'.indexOf(from[0])
  const to = `${'abcdefgh'[col < 4 ? col + 1 : col - 1]}${from[1] === '1' ? '2' : '7'}`
  await page.evaluate(() => {
    window.__block = true
    for (const t of ['pointerup', 'pointercancel', 'mouseup', 'touchend', 'touchcancel']) window.addEventListener(t, (e) => window.__block && e.stopImmediatePropagation(), true)
  })
  const a = await sq(from).boundingBox()
  const b = await sq(to).boundingBox()
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
  await page.mouse.down()
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 })
  await page.mouse.up() // el evento de soltar no le llega a la librería
  await page.evaluate(() => { window.__block = false })
  await page.waitForTimeout(1200)
  const dimmed = await page.evaluate(() => [...document.querySelectorAll('[data-square], [data-square] *')].filter((el) => getComputedStyle(el).opacity !== '1').length)
  check(dimmed === 0, `arrastre colgado (se pierde el «soltar»): el tablero se recupera solo (${dimmed} elementos atenuados)`)
  check((await diagCount('diag.stuckDrag.cancelled')) >= 1, 'diagnóstico: el arrastre colgado quedó contado')
}
await page.click('text=Ver solución')
await page.waitForSelector('text=Siguiente')
check(true, 'puzzle sin conexión: solución mostrada y registrada')

// Scroll sobre el tablero: un deslizamiento vertical que empieza en una casilla vacía o en una pieza que NO se puede mover tiene que scrollear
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
    return { empty: c(sq.find((e) => !e.querySelector('[data-piece]'))), enemy: c(sq.find((e) => e.querySelector('[data-piece]')?.getAttribute('data-piece')[0] !== solver && e.querySelector('[data-piece]'))) }
  })
  const yEmpty = await swipeFrom(pick.empty)
  const yEnemy = await swipeFrom(pick.enemy)
  check(yEmpty > 50 && yEnemy > 50, `scroll desde el tablero: casilla vacía (${Math.round(yEmpty)} px) y pieza rival (${Math.round(yEnemy)} px) scrollean la página`)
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
await page.click('button:has-text("Deshacer")')
page.once('dialog', (d) => d.accept())
await page.click('button:has-text("Rendirme")')
await page.waitForSelector('text=Partida guardada en Partidas', { timeout: 60000 })
check(true, 'jugar: la partida rendida se guarda y se analiza')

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
