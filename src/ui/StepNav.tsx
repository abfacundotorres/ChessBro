import { useEffect } from 'react'

/**
 * Barra de avance jugada por jugada, FIJA sobre la barra de pestañas: queda siempre en el mismo lugar, sin importar
 * cuánto mida la nota, el mensaje o la lista de jugadas, y los botones grandes (◀ ▶ ocupan casi todo el ancho).
 * También responde a las flechas ← → del teclado. `pos` va de 0 a `max`; `onGo` recibe la posición nueva.
 */
export function StepNav({ pos, max, onGo }: { pos: number; max: number; onGo: (n: number) => void }) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return
      if (e.key === 'ArrowLeft') onGo(Math.max(0, pos - 1))
      else if (e.key === 'ArrowRight') onGo(Math.min(max, pos + 1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [pos, max, onGo])

  const small = 'btn h-16 w-14 shrink-0 touch-manipulation text-xl'
  return (
    <>
      <div aria-hidden="true" className="h-20" />
      <div className="fixed inset-x-0 bottom-[calc(4.0625rem+env(safe-area-inset-bottom))] z-10 border-t border-border bg-bg/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-lg gap-2 px-4 py-2" role="group" aria-label="Avanzar jugadas">
          <button type="button" className={small} aria-label="Inicio" disabled={pos <= 0} onClick={() => onGo(0)}>
            ⏮
          </button>
          <button type="button" className="btn h-16 flex-1 touch-manipulation text-3xl" aria-label="Anterior" disabled={pos <= 0} onClick={() => onGo(pos - 1)}>
            ◀
          </button>
          <button type="button" className="btn-primary h-16 flex-1 touch-manipulation text-3xl" aria-label="Siguiente" disabled={pos >= max} onClick={() => onGo(pos + 1)}>
            ▶
          </button>
          <button type="button" className={small} aria-label="Final" disabled={pos >= max} onClick={() => onGo(max)}>
            ⏭
          </button>
        </div>
      </div>
    </>
  )
}
