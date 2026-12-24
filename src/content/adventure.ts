import type { GuideName } from '../ui/Guides'
import type { ScanMode } from '../engine/scan'
import { HABITS, type Habit, type HabitGroup } from './openingHabits'

/** La aventura de las aperturas (H66): un villano por cada grupo de errores del Taller y dos juegos de vista rápida. */
export interface Villain {
  id: HabitGroup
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

export interface ScanGame {
  mode: ScanMode
  title: string
  guide: GuideName
  text: string
  question: string
  none: string
}

export const SCAN_GAMES: ScanGame[] = [
  { mode: 'cobrar', title: '¿Hay algo gratis?', guide: 'peon', text: 'Tocá lo que el rival dejó suelto, si es que dejó algo.', question: '¿Qué podés capturar ganando material?', none: 'Nada gratis' },
  { mode: 'cuidar', title: '¿Te están por comer algo?', guide: 'caballo', text: 'Tocá la pieza tuya que corre peligro, si es que hay una.', question: 'Si le tocara al rival, ¿qué te capturaría ganando material?', none: 'Está todo cuidado' },
]

export const villainById = (id: string | undefined) => VILLAINS.find((v) => v.id === id)
export const scanGameOf = (mode: string | undefined) => SCAN_GAMES.find((g) => g.mode === mode)
export const habitsOf = (id: HabitGroup): Habit[] => HABITS.filter((h) => h.group === id)

/** Marcador real: cuántas veces te ganó cada villano en las partidas revisadas. */
export function record(id: HabitGroup): { lost: number; of: number } {
  return habitsOf(id).reduce((a, h) => ({ lost: a.lost + h.times, of: a.of + h.of }), { lost: 0, of: 0 })
}

export const MAX_STARS = (VILLAINS.length + SCAN_GAMES.length) * 3
const RANKS: [number, string][] = [[0, 'Recién llegado'], [4, 'Explorador'], [9, 'Cazavillanos'], [15, 'Guardián del centro'], [MAX_STARS, 'Leyenda de las aperturas']]
export const rankOf = (stars: number) => RANKS.filter(([n]) => stars >= n).at(-1)![1]
