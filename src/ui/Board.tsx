import { STUCK_CANCELLED, STUCK_REMOUNTED, bumpDiag } from '../data/diag'
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Chessboard, defaultPieces, type Arrow } from 'react-chessboard'
import {
  legalTargets,
  needsPromotion,
  pieceColorAt,
  type Color,
  type MoveInput,
  type PromoPiece,
} from '../engine/game'

interface BoardProps {
  fen: string
  orientation?: 'white' | 'black'
  lastMove?: { from: string; to: string } | null
  checkSquare?: string | null
  /** Bando que el usuario puede mover; null = ninguno (tablero de solo lectura). */
  movableColor?: Color | 'both' | null
  /** Devuelve true si la jugada fue aceptada. */
  onMove?: (move: MoveInput) => boolean
  /** Casillas a resaltar (pistas). */
  highlights?: readonly string[]
  /** Flechas fijas (análisis): jugada hecha, mejor jugada. */
  arrows?: Arrow[]
  /** Modo "tocar casillas" (mini-juegos): cada toque se informa y no se mueven piezas. */
  onSquareTap?: (square: string) => void
  /** Casillas marcadas: seleccionada, correcta o incorrecta. */
  marks?: Readonly<Record<string, 'sel' | 'ok' | 'bad'>>
  /** Mostrar letras y números de las casillas (se apagan en los tableros chicos). */
  notation?: boolean
}

const LIGHT = 'var(--board-light)'
const DARK = 'var(--board-dark)'
const LAST_MOVE: CSSProperties = { backgroundColor: 'var(--board-last)' }
const SELECTED: CSSProperties = { backgroundColor: 'rgba(255, 214, 70, 0.75)' }
const TARGET_EMPTY: CSSProperties = {
  background: 'radial-gradient(rgba(0, 0, 0, 0.25) 22%, transparent 24%)',
}
const TARGET_CAPTURE: CSSProperties = {
  background: 'radial-gradient(transparent 0%, transparent 78%, rgba(0, 0, 0, 0.28) 80%)',
}
const MARK_STYLES: Record<'sel' | 'ok' | 'bad', CSSProperties> = {
  sel: { boxShadow: 'inset 0 0 0 5px rgba(36, 120, 255, 0.9)' },
  ok: { backgroundColor: 'rgba(22, 163, 74, 0.55)' },
  bad: { backgroundColor: 'rgba(220, 38, 38, 0.5)' },
}
const HINT: CSSProperties = { boxShadow: 'inset 0 0 0 4px rgba(36, 120, 255, 0.85)' }
const CHECK: CSSProperties = {
  background: 'radial-gradient(rgba(255, 0, 0, 0.9) 0%, rgba(231, 0, 0, 0.5) 40%, transparent 72%)',
}

const PROMO_ORDER: PromoPiece[] = ['q', 'n', 'r', 'b']
const PROMO_NAMES: Record<PromoPiece, string> = { q: 'Dama', n: 'Caballo', r: 'Torre', b: 'Alfil' }

/** Cuánto esperar tras levantar el dedo antes de dar por colgado un arrastre que la librería no cerró. */
const STUCK_DRAG_MS = 350
/** Tras pedirle a la librería que cancele, cuánto esperar antes de volver a montar el tablero. */
const STUCK_FALLBACK_MS = 150
/** Eventos con los que termina (o se interrumpe) un toque o un clic. */
const RELEASE_EVENTS = ['pointerup', 'pointercancel', 'touchend', 'touchcancel', 'mouseup'] as const

function turnOf(fen: string): Color {
  return fen.split(' ')[1] === 'b' ? 'b' : 'w'
}

export function Board({ fen, orientation = 'white', lastMove, checkSquare, movableColor = 'both', onMove, highlights, arrows, onSquareTap, marks, notation = true }: BoardProps) {
  const [selected, setSelected] = useState<{ fen: string; square: string } | null>(null)
  const [promo, setPromo] = useState<{ fen: string; from: string; to: string } | null>(null)
  // Seguro contra arrastres colgados: a veces el navegador (sobre todo en teléfonos) pierde el «soltar». La librería
  // (dnd-kit) sigue creyendo que arrastrás: deja la pieza de origen al 50 % y, mientras dura, un oyente en `document`
  // se come todos los toques (por eso «no se puede avanzar»). Si pasado un instante de levantar el dedo el arrastre
  // sigue abierto, se le pide a la librería que lo cancele (ella cancela ante un `resize`) y, si no alcanzó, se vuelve
  // a montar el tablero (cambia `epoch`).
  const dragging = useRef(false)
  const [epoch, setEpoch] = useState(0)

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    let fallback: ReturnType<typeof setTimeout> | undefined
    const reset = () => {
      if (!dragging.current) return
      setSelected(null)
      window.dispatchEvent(new Event('resize'))
      void bumpDiag(STUCK_CANCELLED).catch(() => {})
      fallback = setTimeout(() => {
        if (!dragging.current) return
        dragging.current = false
        void bumpDiag(STUCK_REMOUNTED).catch(() => {})
        setEpoch((n) => n + 1)
      }, STUCK_FALLBACK_MS)
    }
    const onRelease = (e: Event) => {
      if (!dragging.current) return
      // Con otro dedo todavía apoyado, el arrastre puede seguir con él.
      if ('touches' in e && (e as TouchEvent).touches.length > 0) return
      clearTimeout(timer)
      timer = setTimeout(reset, STUCK_DRAG_MS)
    }
    for (const t of RELEASE_EVENTS) window.addEventListener(t, onRelease, true)
    return () => {
      clearTimeout(timer)
      clearTimeout(fallback)
      for (const t of RELEASE_EVENTS) window.removeEventListener(t, onRelease, true)
    }
  }, [])

  // La selección y la coronación pendiente se invalidan solas si cambia la posición.
  const sel = selected?.fen === fen ? selected.square : null
  const pendingPromo = promo?.fen === fen ? promo : null

  const turn = turnOf(fen)
  const canMove = onMove !== undefined && (movableColor === 'both' || movableColor === turn)
  const targets = useMemo(() => (sel ? legalTargets(fen, sel) : []), [fen, sel])

  function attempt(from: string, to: string): boolean {
    if (!onMove) return false
    // Soltar en una casilla a la que la pieza no puede ir: vuelve a su lugar y no se informa como jugada
    // (antes las pantallas lo tomaban por una respuesta equivocada: marcaba el puzzle como fallado).
    if (!legalTargets(fen, from).includes(to)) {
      setSelected(null)
      return false
    }
    if (needsPromotion(fen, from, to)) {
      setPromo({ fen, from, to })
      return false
    }
    const ok = onMove({ from, to })
    setSelected(null)
    return ok
  }

  function onSquareClick(square: string) {
    if (onSquareTap) {
      onSquareTap(square)
      return
    }
    if (!canMove || pendingPromo) return
    if (sel && targets.includes(square)) {
      attempt(sel, square)
      return
    }
    if (sel === square) {
      setSelected(null)
      return
    }
    setSelected(pieceColorAt(fen, square) === turn ? { fen, square } : null)
  }

  function choosePromotion(p: PromoPiece) {
    if (!pendingPromo || !onMove) return
    onMove({ from: pendingPromo.from, to: pendingPromo.to, promotion: p })
    setPromo(null)
    setSelected(null)
  }

  const squareStyles: Record<string, CSSProperties> = {}
  if (lastMove) {
    squareStyles[lastMove.from] = LAST_MOVE
    squareStyles[lastMove.to] = LAST_MOVE
  }
  if (checkSquare) squareStyles[checkSquare] = { ...squareStyles[checkSquare], ...CHECK }
  for (const h of highlights ?? []) squareStyles[h] = { ...squareStyles[h], ...HINT }
  for (const [q, m] of Object.entries(marks ?? {})) squareStyles[q] = { ...squareStyles[q], ...MARK_STYLES[m] }
  if (sel) squareStyles[sel] = SELECTED
  for (const t of targets) {
    const occupied = pieceColorAt(fen, t) !== null
    squareStyles[t] = { ...squareStyles[t], ...(occupied ? TARGET_CAPTURE : TARGET_EMPTY) }
  }

  return (
    <div className="board-wrap relative w-full select-none" data-drag={canMove && !pendingPromo ? turn : 'none'}>
      <Chessboard
        key={epoch}
        options={{
          position: fen,
          boardOrientation: orientation,
          lightSquareStyle: { backgroundColor: LIGHT },
          darkSquareStyle: { backgroundColor: DARK },
          squareStyles,
          showNotation: notation,
          ...(arrows ? { arrows, allowDrawingArrows: false } : {}),
          allowDragging: canMove && !pendingPromo,
          canDragPiece: ({ piece }) => canMove && piece.pieceType[0] === turn,
          animationDurationInMs: 150,
          onSquareClick: ({ square }) => onSquareClick(square),
          onPieceDrag: ({ square }) => {
            dragging.current = true
            if (square) setSelected({ fen, square })
          },
          onPieceDragCancel: () => {
            dragging.current = false
          },
          onPieceDrop: ({ sourceSquare, targetSquare }) => {
            dragging.current = false
            if (!targetSquare || sourceSquare === targetSquare) return false
            return attempt(sourceSquare, targetSquare)
          },
        }}
      />
      {pendingPromo && (
        <div
          className="absolute inset-0 z-10 flex items-center justify-center bg-black/50"
          onClick={() => setPromo(null)}
        >
          <div
            className="flex gap-2 rounded-2xl bg-surface p-3 shadow-xl"
            role="dialog"
            aria-label="Elegí la pieza para coronar"
            onClick={(e) => e.stopPropagation()}
          >
            {PROMO_ORDER.map((p) => {
              const render = defaultPieces[`${turn}${p.toUpperCase()}`]
              return (
                <button
                  key={p}
                  type="button"
                  aria-label={PROMO_NAMES[p]}
                  className="size-16 rounded-xl bg-surface-2 p-1 active:scale-95"
                  onClick={() => choosePromotion(p)}
                >
                  {render?.()}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
