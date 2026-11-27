const NAMES: Record<string, string> = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king',
}

export function pieceName(piece: string): string {
  return NAMES[piece.toLowerCase()] ?? 'piece'
}

/** Same light-square rule as the board: a1 is dark. */
export function squareIsLight(square: string): boolean {
  const file = square.charCodeAt(0) - 97
  const rank = Number(square[1])
  if (!Number.isFinite(file) || !Number.isFinite(rank)) return false
  return (file + rank) % 2 === 0
}

export function pieceFile(color: string, piece: string): string {
  return `${color.toLowerCase()}${piece.toUpperCase()}`
}
