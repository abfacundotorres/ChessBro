/** Pide que la pantalla no se apague (el análisis tarda minutos y se corta si el teléfono se bloquea). Devuelve cómo soltarlo. */
export async function keepAwake(): Promise<() => void> {
  try {
    const lock = await navigator.wakeLock.request('screen')
    return () => void lock.release().catch(() => undefined)
  } catch {
    return () => undefined // sin soporte o denegado: se analiza igual
  }
}
