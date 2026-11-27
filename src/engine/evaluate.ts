import { Chess } from 'chess.js'
import type { ParsedGame } from '../lib/pgn'
import type { EvalPoint } from '../lib/types'
import type { EngineClient } from './client'
import { toWhite } from './parse'

export async function evaluateGame(
  game: ParsedGame,
  depth: number,
  engine: EngineClient,
  onPosition: (done: number, total: number) => void,
  signal: AbortSignal,
): Promise<EvalPoint[]> {
  await engine.newGame(signal)
  const fens = [game.startFen, ...game.moves.map((move) => move.fenAfter)]
  const points: EvalPoint[] = []
  for (let ply = 0; ply < fens.length; ply += 1) {
    if (signal.aborted) throw new DOMException('Analysis cancelled.', 'AbortError')
    const fen = fens[ply]
    if (!fen) continue
    const searched = await evaluatePosition(fen, depth, engine, signal)
    points.push({ ply, ...searched })
    onPosition(ply + 1, fens.length)
  }
  return points
}

async function evaluatePosition(
  fen: string,
  depth: number,
  engine: EngineClient,
  signal: AbortSignal,
): Promise<Pick<EvalPoint, 'cpWhite' | 'mateWhite' | 'bestUci' | 'pv'>> {
  const chess = new Chess(fen)
  if (chess.isCheckmate()) {
    return { cpWhite: null, mateWhite: chess.turn() === 'w' ? -1 : 1, bestUci: null, pv: [] }
  }
  if (chess.isDraw()) {
    return { cpWhite: 0, mateWhite: null, bestUci: null, pv: [] }
  }
  const raw = await engine.analyze(fen, depth, signal)
  const white = toWhite(fen, raw.cp, raw.mate)
  return { ...white, bestUci: raw.bestMove, pv: raw.pv.slice(0, 16) }
}
