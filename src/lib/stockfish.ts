import { parseInfo, type PositionEval, type Score } from '../engine/analysis'

/**
 * Stockfish 19 lite single-thread (WASM) en un Web Worker. Los pedidos se serializan:
 * un solo análisis a la vez. Archivos en public/engine/ (GPL-3, ver COPYING.txt).
 */
export class Engine {
  private worker: Worker
  private listeners = new Set<(line: string) => void>()
  private queue: Promise<unknown> = Promise.resolve()
  private ready: Promise<void>
  /** Se rechaza si el worker no carga o falla (antes el análisis se quedaba esperando para siempre). */
  private dead: Promise<never>
  failed = false

  constructor(url = `${import.meta.env.BASE_URL}engine/stockfish-19-lite-single.js`) {
    this.worker = new Worker(url)
    this.dead = new Promise<never>((_, reject) => {
      this.worker.onerror = (e) => {
        this.failed = true
        reject(new Error(`No se pudo cargar el motor${e.message ? `: ${e.message}` : ''}`))
      }
    })
    this.dead.catch(() => undefined) // evita "unhandled rejection" si nadie lo está esperando
    this.worker.onmessage = (e: MessageEvent) => {
      if (typeof e.data !== 'string') return
      for (const l of this.listeners) l(e.data)
    }
    this.ready = Promise.race([
      (async () => {
        await this.sendAndWait('uci', (l) => l === 'uciok')
        this.post('setoption name Hash value 32')
        await this.sendAndWait('isready', (l) => l === 'readyok')
      })(),
      this.dead,
    ])
    this.ready.catch(() => undefined)
  }

  private post(cmd: string) {
    this.worker.postMessage(cmd)
  }

  private sendAndWait(cmd: string, done: (line: string) => boolean): Promise<void> {
    return new Promise((resolve) => {
      const l = (line: string) => {
        if (done(line)) {
          this.listeners.delete(l)
          resolve()
        }
      }
      this.listeners.add(l)
      this.post(cmd)
    })
  }

  /** Avisa que empieza una partida nueva (limpia la tabla de transposición). */
  newGame(): Promise<void> {
    return this.enqueue(async () => {
      await this.ready
      this.post('ucinewgame')
      await this.sendAndWait('isready', (l) => l === 'readyok')
    })
  }

  evaluate(fen: string, depth: number, signal?: AbortSignal): Promise<PositionEval> {
    return this.enqueue(async () => {
      await this.ready
      if (signal?.aborted) throw new DOMException('Cancelado', 'AbortError')
      return Promise.race([this.dead, new Promise<PositionEval>((resolve, reject) => {
        let last: { score: Score; pv: string[] } | null = null
        const onAbort = () => this.post('stop')
        signal?.addEventListener('abort', onAbort, { once: true })
        const l = (line: string) => {
          if (line.startsWith('info ') && !/\bmultipv [2-9]/.test(line)) {
            const info = parseInfo(line)
            if (info) last = { score: info.score, pv: info.pv }
            return
          }
          if (!line.startsWith('bestmove')) return
          this.listeners.delete(l)
          signal?.removeEventListener('abort', onAbort)
          if (signal?.aborted) {
            reject(new DOMException('Cancelado', 'AbortError'))
            return
          }
          const best = line.split(/\s+/)[1] ?? '(none)'
          resolve({
            score: last?.score ?? { cp: 0 },
            best: best === '(none)' ? null : best,
            pv: last?.pv.length ? last.pv : best === '(none)' ? [] : [best],
          })
        }
        this.listeners.add(l)
        this.post(`position fen ${fen}`)
        this.post(`go depth ${depth}`)
      })])
    })
  }

  /**
   * Las `multipv` mejores jugadas (de mejor a peor) a esa profundidad, con su evaluación desde el punto de vista
   * de quien mueve. Se usa para que el rival elija entre varias candidatas (ver `engine/opponent.ts`).
   */
  searchLines(fen: string, depth: number, multipv: number, signal?: AbortSignal): Promise<{ uci: string; score: Score }[]> {
    return this.enqueue(async () => {
      await this.ready
      if (signal?.aborted) throw new DOMException('Cancelado', 'AbortError')
      return Promise.race([this.dead, new Promise<{ uci: string; score: Score }[]>((resolve, reject) => {
        const byIdx = new Map<number, { uci: string; score: Score }>()
        const onAbort = () => this.post('stop')
        signal?.addEventListener('abort', onAbort, { once: true })
        const l = (line: string) => {
          if (line.startsWith('info ')) {
            const info = parseInfo(line)
            const idx = Number(/\bmultipv (\d+)/.exec(line)?.[1] ?? 1)
            if (info && info.pv[0]) byIdx.set(idx, { uci: info.pv[0], score: info.score })
            return
          }
          if (!line.startsWith('bestmove')) return
          this.listeners.delete(l)
          signal?.removeEventListener('abort', onAbort)
          this.post('setoption name MultiPV value 1')
          if (signal?.aborted) {
            reject(new DOMException('Cancelado', 'AbortError'))
            return
          }
          resolve([...byIdx.entries()].sort(([a], [b]) => a - b).map(([, v]) => v))
        }
        this.listeners.add(l)
        this.post(`setoption name MultiPV value ${multipv}`)
        this.post(`position fen ${fen}`)
        this.post(`go depth ${depth}`)
      })])
    })
  }

  private enqueue<T>(job: () => Promise<T>): Promise<T> {
    const run = this.queue.then(job, job)
    this.queue = run.catch(() => undefined)
    return run
  }

  terminate() {
    this.worker.terminate()
  }
}

let shared: Engine | null = null

/** Motor compartido, creado a demanda (el WASM pesa ~1,8 MB). */
export function getEngine(): Engine {
  if (shared?.failed) {
    shared.terminate()
    shared = null // si el worker murió, el próximo intento crea uno nuevo
  }
  shared ??= new Engine()
  return shared
}

/** Tope de espera al motor para decidir si una jugada distinta también sirve (en un teléfono lento o con el motor ocupado). */
export const ENGINE_CHECK_MS = 8000

/** Evalúa con el motor, pero nunca espera más de `ms`: si se pasa, libera al motor y rechaza. */
export async function evaluateWithin(fen: string, depth: number, ms: number) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), ms)
  try {
    return await Promise.race([
      getEngine().evaluate(fen, depth, ctrl.signal),
      new Promise<never>((_, reject) => ctrl.signal.addEventListener('abort', () => reject(new Error('El motor tardó demasiado')), { once: true })),
    ])
  } finally {
    clearTimeout(timer)
  }
}
