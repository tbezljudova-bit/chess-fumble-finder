import { Chess } from 'chess.js'
import { parseUci } from './uci'

/** The better move, then about six plies of the engine's continuation. */
export const BETTER_LINE_PLIES = 7

export type BetterLine = {
  ucis: string[]
  sans: string[]
  fens: string[]
  keepPercent: number
}

/** Prefer the engine's best move, then the rest of its principal variation. */
export function continuationMoves(bestUci: string | null, pv: string[]): string[] {
  const rest = pv.filter((move) => move && move !== '(none)')
  if (bestUci && rest[0] !== bestUci) return [bestUci, ...rest.filter((move) => move !== bestUci)]
  if (rest.length > 0) return rest
  return bestUci ? [bestUci] : []
}

/**
 * Play `pv` from `fen` for up to `plies` half-moves.
 * `fens[0]` is the position before the better move. Each later fen follows one ply.
 * Returns null when the engine has no legal move to play.
 */
export function buildBetterLine(
  fen: string,
  pv: string[],
  keepPercent: number,
  plies = BETTER_LINE_PLIES,
): BetterLine | null {
  const chess = new Chess(fen)
  const ucis: string[] = []
  const sans: string[] = []
  const fens = [chess.fen()]
  for (const uci of pv) {
    if (ucis.length >= plies) break
    const parsed = parseUci(uci)
    if (!parsed) break
    try {
      const moved = chess.move(parsed)
      ucis.push(uci)
      sans.push(moved.san)
      fens.push(chess.fen())
    } catch {
      break
    }
  }
  if (ucis.length === 0) return null
  return { ucis, sans, fens, keepPercent }
}
