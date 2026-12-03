import { daysBetween } from './dates'

/** Claves de `settings`: fecha del último backup y hasta cuándo se silenció el aviso. */
export const LAST_BACKUP = 'lastBackup'
export const BACKUP_SNOOZE = 'backupSnoozeUntil'

/** Días sin backup a partir de los cuales se avisa. */
export const BACKUP_EVERY_DAYS = 30
/** Sin ningún backup hecho, se avisa cuando ya hay esta cantidad de días de uso. */
export const FIRST_BACKUP_AFTER_DAYS = 7
/** «Más tarde» silencia el aviso esta cantidad de días. */
export const SNOOZE_DAYS = 7

export interface BackupState {
  /** Fecha ('YYYY-MM-DD') del último backup exportado, o null si nunca. */
  lastBackup: string | null
  /** Fecha del primer día con actividad, o null si todavía no hay datos. */
  firstActivity: string | null
  /** Fecha hasta la que se silenció el aviso (inclusive), o null. */
  snoozedUntil: string | null
  today: string
}

/** ¿Hay que recordar el backup hoy? Sin datos no hay nada que perder, así que no avisa. */
export function backupDue({ lastBackup, firstActivity, snoozedUntil, today }: BackupState): boolean {
  if (!firstActivity) return false
  if (snoozedUntil && today <= snoozedUntil) return false
  if (lastBackup) return daysBetween(lastBackup, today) >= BACKUP_EVERY_DAYS
  return daysBetween(firstActivity, today) >= FIRST_BACKUP_AFTER_DAYS
}
