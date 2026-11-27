import { parseInfo, type InfoScore } from './parse'

export type RawSearch = {
  bestMove: string | null
  cp: number | null
  mate: number | null
  pv: string[]
}

const ENGINE_URL = `${import.meta.env.BASE_URL}engine/stockfish-19-lite-single.js`

export class EngineClient {
  private worker: Worker
  private listeners = new Set<(line: string) => void>()
  private chain: Promise<void> = Promise.resolve()
  private failed: Error | null = null
  readonly ready: Promise<void>

  constructor() {
    this.worker = new Worker(ENGINE_URL)
    this.worker.onmessage = (event: MessageEvent<unknown>) => {
      const line = typeof event.data === 'string' ? event.data : String(event.data ?? '')
      for (const listener of [...this.listeners]) listener(line)
    }
    this.worker.onerror = () => {
      this.failed = new Error('Stockfish failed to load. Refresh the page and try again.')
      for (const listener of [...this.listeners]) listener('error')
    }
    this.ready = this.boot()
  }

  analyze(fen: string, depth: number, signal?: AbortSignal): Promise<RawSearch> {
    return this.enqueue(() => this.search(fen, depth, signal))
  }

  /** Drop the transposition table so each game is scored on its own. */
  newGame(signal?: AbortSignal): Promise<void> {
    return this.enqueue(() => this.reset(signal))
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = this.chain.then(task, task)
    this.chain = run.then(
      () => undefined,
      () => undefined,
    )
    return run
  }

  private async boot(): Promise<void> {
    const uciok = this.waitFor((line) => line === 'uciok', 30000)
    this.send('uci')
    await uciok
    this.send('setoption name Hash value 32')
    const ready = this.waitFor((line) => line === 'readyok', 30000)
    this.send('isready')
    await ready
  }

  private async reset(signal?: AbortSignal): Promise<void> {
    if (this.failed) throw this.failed
    await this.ready
    if (signal?.aborted) throw new DOMException('Analysis cancelled.', 'AbortError')
    const ready = this.waitFor((line) => line === 'readyok', 30000)
    this.send('ucinewgame')
    this.send('isready')
    await ready
    if (signal?.aborted) throw new DOMException('Analysis cancelled.', 'AbortError')
  }

  private async search(fen: string, depth: number, signal?: AbortSignal): Promise<RawSearch> {
    if (this.failed) throw this.failed
    await this.ready
    if (signal?.aborted) throw new DOMException('Analysis cancelled.', 'AbortError')

    const score: { current: InfoScore | null } = { current: null }
    const onLine = (line: string) => {
      const info = parseInfo(line)
      if (!info) return
      if (!score.current || info.depth >= score.current.depth) score.current = info
    }
    this.listeners.add(onLine)

    const onAbort = () => this.send('stop')
    signal?.addEventListener('abort', onAbort, { once: true })

    try {
      const bestPromise = this.waitFor((line) => line.startsWith('bestmove'), 30000)
      this.send(`position fen ${fen}`)
      this.send(`go depth ${depth}`)
      const bestLine = await bestPromise
      if (signal?.aborted) throw new DOMException('Analysis cancelled.', 'AbortError')
      const best = /^bestmove\s+(\S+)/.exec(bestLine)?.[1] ?? null
      return {
        bestMove: best && best !== '(none)' ? best : null,
        cp: score.current?.cp ?? null,
        mate: score.current?.mate ?? null,
        pv: score.current?.pv ?? [],
      }
    } finally {
      this.listeners.delete(onLine)
      signal?.removeEventListener('abort', onAbort)
    }
  }

  private waitFor(predicate: (line: string) => boolean, timeoutMs: number): Promise<string> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.listeners.delete(listener)
        reject(new Error('The engine took too long on one position.'))
      }, timeoutMs)
      const listener = (line: string) => {
        if (line === 'error') {
          clearTimeout(timer)
          this.listeners.delete(listener)
          reject(this.failed ?? new Error('Stockfish failed to load.'))
          return
        }
        if (!predicate(line)) return
        clearTimeout(timer)
        this.listeners.delete(listener)
        resolve(line)
      }
      this.listeners.add(listener)
    })
  }

  private send(command: string) {
    this.worker.postMessage(command)
  }
}

let singleton: EngineClient | null = null

export function getEngine(): EngineClient {
  if (!singleton) singleton = new EngineClient()
  return singleton
}
