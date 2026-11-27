import { Chess, SQUARES, type Color, type PieceSymbol, type Square } from 'chess.js'
import { pieceName, withArticle } from './labels'
import { bestCapture, PIECE_VALUE, seeMove } from './see'
import type { Mistake, MistakeType, Side } from './types'
import { parseUci } from './uci'

/** Opponent wins at least an exchange. A bare pawn does not count. */
export const HANGING_SEE = 180
/** A pawn is loose. */
export const PAWN_SEE = 90
/** Best move wins meaningful material. */
export const MISSED_CAPTURE_SEE = 150

export type ClassifyInput = {
  fenBefore: string
  playedUci: string
  bestUci: string | null
  player: Side
  clockSeconds: number | null
  baseSeconds: number | null
  afterCapture: boolean
}

/**
 * Time trouble when the clock was already low at the start of the move.
 * In rapid and classical games that means 20 seconds or less.
 * In blitz and bullet (base time of 3 minutes or less) it means 10% of the
 * base time, and never less than 5 seconds.
 */
export function isTimeTrouble(clockSeconds: number | null, baseSeconds: number | null): boolean {
  if (clockSeconds === null || clockSeconds < 0) return false
  if (baseSeconds !== null && baseSeconds > 0 && baseSeconds <= 180) {
    return clockSeconds <= Math.max(5, baseSeconds * 0.1)
  }
  return clockSeconds <= 20
}

export function classifyMistake(input: ClassifyInput): Mistake {
  const underlying = classifyUnderlying(input)
  if (isTimeTrouble(input.clockSeconds, input.baseSeconds) && underlying.type !== 'time_trouble') {
    return {
      type: 'time_trouble',
      underlying: underlying.type,
      piece: underlying.piece,
      afterCapture: input.afterCapture,
      detail: `Played with ${Math.round(input.clockSeconds ?? 0)} seconds left. ${underlying.detail}`,
    }
  }
  return { ...underlying, afterCapture: input.afterCapture }
}

function classifyUnderlying(input: ClassifyInput): Omit<Mistake, 'afterCapture'> {
  const before = new Chess(input.fenBefore)
  let after: Chess
  try {
    after = new Chess(input.fenBefore)
    const parsed = parseUci(input.playedUci)
    if (!parsed) throw new Error('bad uci')
    after.move(parsed)
  } catch {
    return positional('The move could not be classified beyond the eval drop.')
  }

  const opponentSee = bestCapture(after)
  const mate = hasMateInOne(after)
  const fork = input.bestUci ? forkOnMove(input.fenBefore, input.bestUci) : null
  const capture = input.bestUci ? captureOnMove(input.fenBefore, input.bestUci) : null
  const bestIsKing = input.bestUci ? isKingOrCastle(input.fenBefore, input.bestUci) : false
  const inCheck = before.isCheck()
  const pressureBefore = kingPressure(before, input.player)
  const pressureAfter = kingPressure(after, input.player)
  const pressureDelta = pressureAfter - pressureBefore
  const shield = isShieldPawnMove(before, input.playedUci, input.player)

  if (mate && !(opponentSee && opponentSee.see >= HANGING_SEE && opponentSee.victim !== 'p')) {
    return {
      type: 'king_safety',
      underlying: null,
      piece: 'king',
      detail: 'The move allows checkmate on the next turn.',
    }
  }

  if (opponentSee && opponentSee.see >= HANGING_SEE) {
    const name = pieceName(opponentSee.victim)
    return {
      type: 'hanging_piece',
      underlying: null,
      piece: name,
      detail: `${capitalize(withArticle(name))} is left where it can be taken for less than it is worth.`,
    }
  }

  if (fork) {
    return {
      type: 'missed_tactic',
      underlying: null,
      piece: fork,
      detail: `The better move is a fork with the ${fork}.`,
    }
  }

  if (capture && capture.see >= MISSED_CAPTURE_SEE) {
    const name = pieceName(capture.victim)
    return {
      type: 'missed_capture',
      underlying: null,
      piece: name,
      detail: `The better move captures ${withArticle(name)} and wins material.`,
    }
  }

  if (
    bestIsKing ||
    inCheck ||
    pressureDelta >= 2 ||
    (shield && pressureDelta >= 1)
  ) {
    return {
      type: 'king_safety',
      underlying: null,
      piece: 'king',
      detail: 'The king comes out of the move more exposed than before.',
    }
  }

  const pawnFault =
    (opponentSee && opponentSee.victim === 'p' && opponentSee.see >= PAWN_SEE) ||
    pawnStructureWorsened(before, after, input.player, input.playedUci)
  if (pawnFault) {
    return {
      type: 'pawn_weakness',
      underlying: null,
      piece: 'pawn',
      detail: 'A pawn is left loose, or the pawn structure gets worse, with no piece in return.',
    }
  }

  const moved = pieceName(before.get(parseUci(input.playedUci)?.from as Square)?.type)
  return {
    type: 'positional',
    underlying: null,
    piece: moved,
    detail: 'No hanging piece, fork, or loose pawn explains the drop.',
  }
}

function positional(detail: string): Omit<Mistake, 'afterCapture'> {
  return { type: 'positional' satisfies MistakeType, underlying: null, piece: null, detail }
}

function hasMateInOne(chess: Chess): boolean {
  if (chess.isGameOver()) return chess.isCheckmate()
  for (const move of chess.moves({ verbose: true })) {
    const clone = new Chess(chess.fen())
    try {
      clone.move(move)
    } catch {
      continue
    }
    if (clone.isCheckmate()) return true
  }
  return false
}

function forkOnMove(fen: string, uci: string): string | null {
  const chess = new Chess(fen)
  const parsed = parseUci(uci)
  if (!parsed) return null
  let played
  try {
    played = chess.move(parsed)
  } catch {
    return null
  }
  if (played.piece === 'k') return null
  const targets = attackedEnemies(chess, played.to, played.color)
  const heavy = targets.filter((target) => PIECE_VALUE[target.type] >= 300)
  const check = chess.isCheck()
  if (played.piece === 'q') {
    const loose = heavy.filter((target) => !chess.isAttacked(target.square, target.color))
    if ((check && loose.length >= 1) || loose.length >= 2) return 'queen'
    return null
  }
  if ((check && heavy.length >= 1) || heavy.length >= 2) return pieceName(played.piece)
  return null
}

function attackedEnemies(
  chess: Chess,
  from: Square,
  color: Color,
): { square: Square; type: PieceSymbol; color: Color }[] {
  const targets: { square: Square; type: PieceSymbol; color: Color }[] = []
  for (const square of SQUARES) {
    const piece = chess.get(square)
    if (!piece || piece.color === color || piece.type === 'k') continue
    if (chess.attackers(square, color).includes(from)) {
      targets.push({ square, type: piece.type, color: piece.color })
    }
  }
  return targets
}

function captureOnMove(fen: string, uci: string): { see: number; victim: PieceSymbol } | null {
  const chess = new Chess(fen)
  const parsed = parseUci(uci)
  if (!parsed) return null
  const victim = chess.get(parsed.to)
  if (!victim || victim.type === 'k') return null
  return { see: seeMove(chess, parsed.from, parsed.to), victim: victim.type }
}

function isKingOrCastle(fen: string, uci: string): boolean {
  const chess = new Chess(fen)
  const parsed = parseUci(uci)
  if (!parsed) return false
  const piece = chess.get(parsed.from)
  if (piece?.type === 'k') return true
  try {
    const move = chess.move(parsed)
    return move.isKingsideCastle() || move.isQueensideCastle()
  } catch {
    return false
  }
}

function kingPressure(chess: Chess, color: Color): number {
  const king = chess.findPiece({ type: 'k', color })[0]
  if (!king) return 0
  const opponent: Color = color === 'w' ? 'b' : 'w'
  let count = 0
  for (const square of [king, ...kingZone(king)]) {
    if (chess.isAttacked(square, opponent)) count += 1
  }
  return count
}

function kingZone(king: Square): Square[] {
  const file = king.charCodeAt(0)
  const rank = Number(king[1])
  const squares: Square[] = []
  for (let df = -1; df <= 1; df += 1) {
    for (let dr = -1; dr <= 1; dr += 1) {
      if (df === 0 && dr === 0) continue
      const nextFile = file + df
      const nextRank = rank + dr
      if (nextFile < 97 || nextFile > 104 || nextRank < 1 || nextRank > 8) continue
      squares.push(`${String.fromCharCode(nextFile)}${nextRank}` as Square)
    }
  }
  return squares
}

function isShieldPawnMove(chess: Chess, uci: string, player: Side): boolean {
  const parsed = parseUci(uci)
  if (!parsed) return false
  const piece = chess.get(parsed.from)
  if (!piece || piece.type !== 'p' || piece.color !== player) return false
  const king = chess.findPiece({ type: 'k', color: player })[0]
  if (!king) return false
  const homeRank = player === 'w' ? '1' : '8'
  if (king[1] !== homeRank) return false
  return Math.abs(king.charCodeAt(0) - parsed.from.charCodeAt(0)) <= 1
}

function pawnStructureWorsened(before: Chess, after: Chess, player: Side, uci: string): boolean {
  const parsed = parseUci(uci)
  if (!parsed) return false
  const piece = before.get(parsed.from)
  if (!piece || piece.type !== 'p' || piece.color !== player) return false
  return structureFaults(after, player) > structureFaults(before, player)
}

function structureFaults(chess: Chess, color: Color): number {
  const files = [0, 0, 0, 0, 0, 0, 0, 0]
  const pawnFiles: number[] = []
  for (const square of SQUARES) {
    const piece = chess.get(square)
    if (!piece || piece.type !== 'p' || piece.color !== color) continue
    const file = square.charCodeAt(0) - 97
    files[file] += 1
    pawnFiles.push(file)
  }
  let faults = 0
  for (const count of files) if (count >= 2) faults += count - 1
  for (const file of pawnFiles) {
    const left = file > 0 ? files[file - 1] : 0
    const right = file < 7 ? files[file + 1] : 0
    if (left === 0 && right === 0) faults += 1
  }
  return faults
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}
