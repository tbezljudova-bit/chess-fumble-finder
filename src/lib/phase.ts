import { Chess, type PieceSymbol } from 'chess.js'
import { PIECE_VALUE } from './see'
import type { Phase } from './types'

/**
 * Opening: the first 10 moves, with most of the material still on the board.
 * Endgame: the queens are gone and what remains is worth about a rook and a piece or less.
 * Everything else is the middlegame.
 */
export function phaseAt(fen: string): Phase {
  const chess = new Chess(fen)
  let queens = 0
  let material = 0
  for (const row of chess.board()) {
    for (const piece of row) {
      if (!piece || piece.type === 'k') continue
      if (piece.type === 'q') queens += 1
      material += PIECE_VALUE[piece.type as PieceSymbol]
    }
  }
  const ply = absolutePly(fen)
  if (queens === 0 && material <= 3000) return 'endgame'
  if (ply <= 20 && material >= 7000) return 'opening'
  return 'middlegame'
}

/** Half-move index of a position. 0 is the starting position. */
export function absolutePly(fen: string): number {
  const parts = fen.split(' ')
  const fullmove = Number(parts[5] ?? 1)
  const turn = parts[1] === 'b' ? 'b' : 'w'
  const safeMove = Number.isFinite(fullmove) && fullmove > 0 ? fullmove : 1
  return turn === 'w' ? (safeMove - 1) * 2 : (safeMove - 1) * 2 + 1
}

export function moveNumberFromFen(fen: string): number {
  const fullmove = Number(fen.split(' ')[5] ?? 1)
  return Number.isFinite(fullmove) && fullmove > 0 ? fullmove : 1
}
