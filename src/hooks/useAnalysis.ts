import { useCallback, useRef, useState } from 'react'
import { getEngine } from '../engine/client'
import { evaluateGame } from '../engine/evaluate'
import type { ParsedGame } from '../lib/pgn'
import type { EvalPoint } from '../lib/types'

export type AnalysisJob = {
  gameId: string
  gameIndex: number
  gameCount: number
  done: number
  total: number
}

export function useAnalysis() {
  const cache = useRef(new Map<string, EvalPoint[]>())
  const abortRef = useRef<AbortController | null>(null)
  const [version, setVersion] = useState(0)
  const [job, setJob] = useState<AnalysisJob | null>(null)
  const [error, setError] = useState<string | null>(null)

  const getEvals = useCallback(
    (gameId: string, depth: number) => cache.current.get(`${gameId}@${depth}`) ?? null,
    [version],
  )

  const cancel = useCallback(() => {
    abortRef.current?.abort()
  }, [])

  const run = useCallback(async (games: ParsedGame[], depth: number) => {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setError(null)
    if (games.length === 0) {
      setJob(null)
      return
    }
    try {
      for (let index = 0; index < games.length; index += 1) {
        const game = games[index]
        if (!game) continue
        const key = `${game.id}@${depth}`
        if (!cache.current.has(key)) {
          const evals = await evaluateGame(
            game,
            depth,
            getEngine(),
            (done, total) => {
              setJob({ gameId: game.id, gameIndex: index, gameCount: games.length, done, total })
            },
            controller.signal,
          )
          cache.current.set(key, evals)
          setVersion((value) => value + 1)
        } else {
          setJob({ gameId: game.id, gameIndex: index, gameCount: games.length, done: 1, total: 1 })
        }
      }
      if (!controller.signal.aborted) setJob(null)
    } catch (caught) {
      if (abortRef.current !== controller) return
      setJob(null)
      if (caught instanceof DOMException && caught.name === 'AbortError') return
      setError(caught instanceof Error ? caught.message : 'Analysis stopped.')
    }
  }, [])

  return { getEvals, run, cancel, job, error, version }
}
