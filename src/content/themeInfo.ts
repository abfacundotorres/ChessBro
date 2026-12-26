import type { ScanMode } from '../engine/scan'
import type { ThemeId, ThemeStats } from '../engine/themes'
import ref from './themeRef.json'

/** Punto de partida (H74): partidas propias de antes de los juegos de vista rápida, con el mismo análisis que hace la app. */
export const THEME_REF: { games: number; until: number; themes: ThemeStats } = ref

export interface ThemeInfo {
  label: string
  /** Qué mirar durante la partida. */
  tip: string
  /** Juego que lo entrena; sin él, el Taller de aperturas. */
  mode: ScanMode | null
  train: string
}

export const THEMES: Record<ThemeId, ThemeInfo> = {
  regalo: { label: 'Tu jugada regala material', tip: 'Antes de soltar la pieza: ¿qué me puede comer ahí?', mode: 'jugar', train: '¿La jugás?' },
  apertura: { label: 'Errores en las primeras 10 jugadas', tip: 'Desarrollá, pero mirá primero qué atacó la última jugada del rival.', mode: null, train: 'Taller de aperturas' },
  gratis: { label: 'Había algo gratis y no lo comiste', tip: 'En cada turno, repasá todas tus capturas.', mode: 'cobrar', train: '¿Hay algo gratis?' },
  recaptura: { label: 'Te comieron y respondiste mal', tip: 'Si recapturo, ¿me vuelven a comer? ¿Hay algo que valga más?', mode: 'recaptura', train: 'Te comieron, ¿y ahora?' },
  atacada: { label: 'Te atacaban algo y no lo salvaste', tip: '¿Qué ataca la última jugada del rival?', mode: 'cuidar', train: '¿Te están por comer algo?' },
  mate: { label: 'Permitiste mate en una', tip: 'Antes de mover, mirá los jaques del rival.', mode: 'mate', train: '¿Te dan mate?' },
  jaque: { label: 'Tenías un jaque que ganaba', tip: 'Mirá tus jaques, uno por uno, hasta la respuesta.', mode: 'jaque', train: '¿Tenés un jaque bueno?' },
}
