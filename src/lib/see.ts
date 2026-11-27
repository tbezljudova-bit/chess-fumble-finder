import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js'

export const PIECE_VALUE: Record<PieceSymbol, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
}

export type CaptureSee = {
  see: number
  victim: PieceSymbol
  square: Square
  attacker: PieceSymbol
}

/** Material the mover gains by playing this capture, in centipawns of piece value. */
export function seeMove(chess: Chess, from: Square, to: Square): number {
  const victim = chess.get(to)
  if (!victim || victim.type === 'k') return 0
  const clone = new Chess(chess.fen())
  try {
    clone.move({ from, to, promotion: 'q' })
  } catch {
    return 0
  }
  return PIECE_VALUE[victim.type] - seeOnSquare(clone, to, victim.color)
}

/** Best immediate capture available for the side to move. */
export function bestCapture(chess: Chess): CaptureSee | null {
  if (chess.isGameOver()) return null
  let best: CaptureSee | null = null
  for (const move of chess.moves({ verbose: true })) {
    if (!move.isCapture() || !move.captured || move.captured === 'k') continue
    const see = seeMove(chess, move.from, move.to)
    if (!best || see > best.see) {
      best = { see, victim: move.captured, square: move.to, attacker: move.piece }
    }
  }
  return best
}

function seeOnSquare(chess: Chess, square: Square, color: Color): number {
  const attacker = leastValuableAttacker(chess, square, color)
  if (!attacker) return 0
  const victim = chess.get(square)
  if (!victim || victim.type === 'k') return 0
  const clone = new Chess(chess.fen())
  try {
    clone.move({ from: attacker.from, to: square, promotion: 'q' })
  } catch {
    return 0
  }
  const gain = PIECE_VALUE[victim.type] - seeOnSquare(clone, square, victim.color)
  return Math.max(0, gain)
}

function leastValuableAttacker(
  chess: Chess,
  square: Square,
  color: Color,
): { from: Square; piece: PieceSymbol; value: number } | null {
  let best: { from: Square; piece: PieceSymbol; value: number } | null = null
  for (const from of chess.attackers(square, color)) {
    const piece = chess.get(from)
    if (!piece || piece.type === 'k') continue
    const value = PIECE_VALUE[piece.type]
    if (!best || value < best.value) best = { from, piece: piece.type, value }
  }
  if (best) return best
  for (const from of chess.attackers(square, color)) {
    const piece = chess.get(from)
    if (piece?.type === 'k') return { from, piece: 'k', value: PIECE_VALUE.k }
  }
  return null
}
