import type { GuideName } from '../ui/Guides'
import { hashString } from '../engine/daily'
import type { ScanMode } from '../engine/scan'
import { HABITS, type Habit, type HabitGroup } from './openingHabits'

/** La aventura de las aperturas (H66): un villano por cada grupo de errores del Taller, un jefe final y tres juegos de vista rápida. */
export interface Villain {
  id: HabitGroup | 'final'
  name: string
  piece: GuideName
  /** Qué hace, en una línea. */
  trick: string
  /** Lo que hay que recordar para ganarle. */
  key: string
  intro: string
  hit: string[]
  miss: string[]
  beaten: string
}

export const VILLAINS: Villain[] = [
  {
    id: 'gratis',
    name: 'Don Descuido',
    piece: 'peon',
    trick: 'Deja peones sueltos y apuesta a que no los cobrás.',
    key: 'Antes de desarrollar, mirá si algo quedó sin defensa.',
    intro: '¿Ese peón? Dejalo ahí, no pasa nada. Seguí sacando piezas tranquilo…',
    hit: ['¡Ey, ese peón era mío!', '¿Cómo lo viste?', 'Me estás fundiendo.'],
    miss: ['Otro que se salva. Ni lo miraste.', 'Gracias, sigo con todo en su lugar.'],
    beaten: 'Me quedé sin peones. La próxima los cuido.',
  },
  {
    id: 'centro',
    name: 'El Caballo Rebelde',
    piece: 'caballo',
    trick: 'Te discute el centro desde la primera jugada.',
    key: 'Si atacan tu peón de e4, primero resolvé eso.',
    intro: '¿Vos con e4? Yo con lo que se me ocurra. A ver qué hacés.',
    hit: ['Uf, esa la sabías.', '¿Quién te contó?', 'Me sacaste del centro.'],
    miss: ['¡Yija! El centro es mío.', 'Otra vez me dejaste pasar.'],
    beaten: 'Está bien, el centro es tuyo. Por hoy.',
  },
  {
    id: 'dama',
    name: 'La Dama Apurada',
    piece: 'dama',
    trick: 'Se planta en d4 y espera que te debilites para echarla.',
    key: 'Con la dama en d4, fijate primero qué amenaza el avance e5.',
    intro: 'De acá no me saca nadie. ¿Vas a empujar un peón? Me encanta.',
    hit: ['¿Cómo te atrevés?', 'Mi vista era tan linda desde acá…', 'Esto no quedará así.'],
    miss: ['Divino. Ese peón te va a doler.', 'Sigo en el medio, querido tablero.'],
    beaten: 'Me retiro con elegancia. No fue una derrota.',
  },
  {
    id: 'aire',
    name: 'El Alfil Cazador',
    piece: 'alfil',
    trick: 'Busca piezas atacadas y sin defensa.',
    key: 'Antes de soltar una pieza, mirá quién ve esa casilla.',
    intro: 'Huelo una pieza sin defensa… Movete tranquilo, yo espero.',
    hit: ['¡Se me escapó!', 'Estaba tan cerca…', 'Hoy no ceno.'],
    miss: ['¡Ñam! Pieza en el aire.', 'Gracias por la cena.'],
    beaten: 'Me voy con hambre. Cuidás demasiado bien tus piezas.',
  },
  {
    id: 'golpe',
    name: 'Torre Tormenta',
    piece: 'torre',
    trick: 'Convierte la apertura en una pelea, muchas veces en f7.',
    key: 'Mirá primero los jaques y las capturas, los tuyos y los del rival.',
    intro: '¿Una apertura tranquila? Conmigo no. ¡Truenos sobre f7!',
    hit: ['¡Rayos! La viste.', 'Me tembló la muralla.', '¿Vos también sabés pegar?'],
    miss: ['¡Bum! No la viste venir.', 'Otra tormenta para mí.'],
    beaten: 'Pasó la tormenta. Ganaste.',
  },
]

/** Jefe final: mezcla las posiciones de los cinco, sin avisar de cuál es cada una. Aparece al vencerlos. */
export const BOSS: Villain = {
  id: 'final',
  name: 'El Rey Sombrío',
  piece: 'rey',
  trick: 'Mezcla las trampas de los cinco, sin avisarte cuál viene.',
  key: 'En cada posición: ¿qué amenaza el rival y qué dejó suelto?',
  intro: 'Venciste a mis cinco soldados. Ahora los mando a todos juntos.',
  hit: ['¿También esa la sabés?', 'Mi reino tiembla.', 'Imposible…', 'Eso no estaba en mis planes.'],
  miss: ['Esa ya la habías visto…', 'La oscuridad avanza.'],
  beaten: 'El tablero es tuyo. Volveré, con otras cartas.',
}
const BOSS_ROUNDS = 8

export interface ScanGame {
  mode: ScanMode
  title: string
  guide: GuideName
  text: string
  question: string
  none: string
  hint: string
}

const TAP_PIECE = 'Tocá esa pieza en el tablero o, si no hay ninguna, el botón.'

export const SCAN_GAMES: ScanGame[] = [
  { mode: 'cobrar', title: '¿Hay algo gratis?', guide: 'peon', text: 'Tocá lo que el rival dejó suelto, si es que dejó algo. Hay posiciones de tus partidas.', question: '¿Qué podés capturar ganando material?', none: 'Nada gratis', hint: TAP_PIECE },
  { mode: 'cuidar', title: '¿Te están por comer algo?', guide: 'caballo', text: 'Tocá la pieza tuya que corre peligro, si es que hay una. En las de tus partidas, después salvala.', question: 'Si le tocara al rival, ¿qué te capturaría ganando material?', none: 'Está todo cuidado', hint: TAP_PIECE },
  { mode: 'jugar', title: '¿La jugás?', guide: 'torre', text: 'Posiciones de tus partidas, y se suman las que vas analizando: mirá la flecha antes de mover.', question: 'Si hacés la jugada de la flecha, ¿qué te comen ganando material?', none: 'Es segura, la juego', hint: TAP_PIECE },
  { mode: 'mate', title: '¿Te dan mate?', guide: 'rey', text: 'Antes de mover, mirá los jaques: ¿alguno es mate en una?', question: 'Si hacés la jugada de la flecha, ¿el rival te da mate en una?', none: 'No hay mate', hint: 'Tocá la casilla adonde va la pieza que da mate o, si no hay, el botón.' },
  { mode: 'jaque', title: '¿Tenés un jaque bueno?', guide: 'dama', text: 'En tus partidas dejaste pasar jaques que ganaban y diste otros que no servían. ¿Cuál es este?', question: '¿Tenés un jaque que gane algo?', none: 'Ningún jaque sirve', hint: 'Jugá el jaque en el tablero o, si ninguno gana nada, tocá el botón.' },
  { mode: 'recaptura', title: 'Te comieron, ¿y ahora?', guide: 'alfil', text: 'Recapturar, con qué pieza, o hacer algo mejor. Cuando no recapturás es cuando más fallás.', question: '¿Cómo seguís?', none: '', hint: 'Jugá tu respuesta en el tablero. No siempre es recapturar.' },
]

export const villainById = (id: string | undefined) => [...VILLAINS, BOSS].find((v) => v.id === id)
export const scanGameOf = (mode: string | undefined) => SCAN_GAMES.find((g) => g.mode === mode)
export const habitsOf = (id: Villain['id']): Habit[] => HABITS.filter((h) => h.group === id)

/** Marcador real: cuántas veces te ganó cada villano en las partidas revisadas. */
export function record(id: Villain['id']): { lost: number; of: number } {
  return habitsOf(id).reduce((a, h) => ({ lost: a.lost + h.times, of: a.of + h.of }), { lost: 0, of: 0 })
}

/** Posiciones de un duelo, en orden al azar. El jefe final trae al menos una de cada villano. */
export function duelIds(id: Villain['id'], rng: () => number = Math.random): string[] {
  const mix = <T,>(l: readonly T[]) => l.map((x) => ({ x, r: rng() })).sort((a, b) => a.r - b.r).map((o) => o.x)
  if (id !== 'final') return mix(habitsOf(id).map((h) => h.id))
  const one = VILLAINS.map((v) => mix(habitsOf(v.id))[0]!.id)
  const rest = mix(HABITS.map((h) => h.id).filter((x) => !one.includes(x)))
  return mix([...one, ...rest.slice(0, BOSS_ROUNDS - one.length)])
}

export const bossOpen = (stars: Readonly<Record<string, number>>) => VILLAINS.every((v) => (stars[`d:${v.id}`] ?? 0) > 0)

export interface Challenge {
  key: string
  to: string
  villain?: Villain
  game?: ScanGame
}

/** Próximo reto: de los que tienen menos estrellas, uno que cambia con la fecha. */
export function nextChallenge(stars: Readonly<Record<string, number>>, date: string): Challenge {
  const all: Challenge[] = [
    ...[...VILLAINS, ...(bossOpen(stars) ? [BOSS] : [])].map((v) => ({ key: `d:${v.id}`, to: `/aventura/duelo/${v.id}`, villain: v })),
    ...SCAN_GAMES.map((g) => ({ key: `s:${g.mode}`, to: `/aventura/vista/${g.mode}`, game: g })),
  ]
  const least = Math.min(...all.map((c) => stars[c.key] ?? 0))
  const pool = all.filter((c) => (stars[c.key] ?? 0) === least)
  return pool[hashString(date) % pool.length]!
}

export const MAX_STARS = (VILLAINS.length + 1 + SCAN_GAMES.length) * 3
const RANKS: [number, string][] = [[0, 'Recién llegado'], [4, 'Explorador'], [10, 'Cazavillanos'], [18, 'Guardián del centro'], [MAX_STARS, 'Leyenda de las aperturas']]
export const rankOf = (stars: number) => RANKS.filter(([n]) => stars >= n).at(-1)![1]
