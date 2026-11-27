import { Chess, type Square } from 'chess.js'
import { baseSecondsFromTimeControl, parseClk } from './clock'
import { resolveOpening } from './openings'
import { moveNumberFromFen } from './phase'
import type { Side } from './types'

export type ParsedMove = {
  ply: number
  moveNumber: number
  san: string
  uci: string
  from: Square
  to: Square
  fenBefore: string
  fenAfter: string
  color: Side
  piece: string
  captured: boolean
  /** Time remaining when the player started thinking, when the PGN has clocks. */
  clockBefore: number | null
  clockAfter: number | null
}

export type ParsedGame = {
  id: string
  pgn: string
  white: string
  black: string
  result: string
  date: string | null
  event: string | null
  opening: string
  timeControl: string | null
  baseSeconds: number | null
  startFen: string
  moves: ParsedMove[]
  headers: Record<string, string>
}

export function splitPgn(text: string): string[] {
  const normalized = text.replace(/\r\n/g, '\n').trim()
  if (!normalized) return []
  if (!/\[Event\b/.test(normalized)) return [normalized]
  const parts = normalized
    .split(/\n(?=\[Event\b)/)
    .map((part) => part.trim())
    .filter((part) => part.includes('['))
  return parts.length > 0 ? parts : [normalized]
}

export function parseGame(pgn: string, id?: string): { game: ParsedGame } | { error: string } {
  const chess = new Chess()
  try {
    chess.loadPgn(pgn, { strict: false })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'This PGN could not be read.'
    return { error: message }
  }

  const verbose = chess.history({ verbose: true })
  if (verbose.length === 0) return { error: 'This PGN has no moves.' }

  const comments = new Map<string, string>()
  for (const entry of chess.getComments()) {
    comments.set(entry.fen, entry.comment)
    comments.set(fenKey(entry.fen), entry.comment)
  }

  const lastClock: Record<Side, number | null> = { w: null, b: null }
  const moves: ParsedMove[] = verbose.map((move, index) => {
    const comment = comments.get(move.after) ?? comments.get(fenKey(move.after)) ?? null
    const clockAfter = parseClk(comment)
    const clockBefore = lastClock[move.color]
    if (clockAfter !== null) lastClock[move.color] = clockAfter
    return {
      ply: index + 1,
      moveNumber: moveNumberFromFen(move.before),
      san: move.san,
      uci: move.lan,
      from: move.from,
      to: move.to,
      fenBefore: move.before,
      fenAfter: move.after,
      color: move.color,
      piece: move.piece,
      captured: move.isCapture(),
      clockBefore: clockBefore ?? clockAfter,
      clockAfter,
    }
  })

  const headers = chess.getHeaders()
  const timeControl = cleanHeader(headers.TimeControl)
  const sans = moves.map((move) => move.san)

  return {
    game: {
      id: id ?? hashId(pgn),
      pgn: pgn.trim(),
      white: cleanHeader(headers.White) ?? 'White',
      black: cleanHeader(headers.Black) ?? 'Black',
      result: cleanHeader(headers.Result) ?? '*',
      date: dateHeader(headers.Date),
      event: cleanHeader(headers.Event),
      opening: resolveOpening(
        sans,
        cleanHeader(headers.Opening),
        cleanHeader(headers.ECOUrl),
        cleanHeader(headers.ECO),
      ),
      timeControl,
      baseSeconds: baseSecondsFromTimeControl(timeControl),
      startFen: moves[0]?.fenBefore ?? chess.fen(),
      moves,
      headers,
    },
  }
}

export function sideForPlayer(game: ParsedGame, name?: string | null): Side {
  const needle = name?.trim().toLowerCase()
  if (needle) {
    if (game.white.toLowerCase() === needle) return 'w'
    if (game.black.toLowerCase() === needle) return 'b'
  }
  if (game.result === '1-0') return 'b'
  if (game.result === '0-1') return 'w'
  return 'w'
}

export function nameForSide(game: ParsedGame, side: Side): string {
  return side === 'w' ? game.white : game.black
}

export function opponentForSide(game: ParsedGame, side: Side): string {
  return side === 'w' ? game.black : game.white
}

function fenKey(fen: string): string {
  return fen.split(' ').slice(0, 4).join(' ')
}

function cleanHeader(value: string | undefined): string | null {
  if (!value) return null
  const trimmed = value.trim()
  if (!trimmed || trimmed === '?' || trimmed === '??') return null
  return trimmed
}

function dateHeader(value: string | undefined): string | null {
  if (!value || !/\d/.test(value) || value.includes('????')) return null
  return value
}

function hashId(pgn: string): string {
  let hash = 0
  for (let i = 0; i < pgn.length; i += 1) hash = (hash * 33 + pgn.charCodeAt(i)) >>> 0
  return `pgn-${hash.toString(16)}`
}
