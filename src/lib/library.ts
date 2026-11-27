import type { ConnectionSource } from './connection'
import { parseGame, sideForPlayer, type ParsedGame } from './pgn'

export type LibrarySource = ConnectionSource | 'paste' | 'sample'

export type LibraryGame = {
  id: string
  source: LibrarySource
  parsed: ParsedGame
  playerName: string
  timeClass: string | null
  endTime: number | null
  url: string | null
  playerResult: string | null
  whiteRating: number | null
  blackRating: number | null
}

export function libraryFromPgn(input: {
  pgn: string
  id?: string
  source: LibrarySource
  playerName: string | null
  timeClass?: string | null
  endTime?: number | null
  url?: string | null
  playerResult?: string | null
  whiteRating?: number | null
  blackRating?: number | null
}): { game: LibraryGame } | { error: string } {
  const parsed = parseGame(input.pgn, input.id)
  if ('error' in parsed) return parsed
  const game = parsed.game
  return {
    game: {
      id: game.id,
      source: input.source,
      parsed: game,
      playerName: displayName(game, input.playerName),
      timeClass: input.timeClass ?? null,
      endTime: input.endTime ?? null,
      url: input.url ?? null,
      playerResult: input.playerResult ?? null,
      whiteRating: input.whiteRating ?? null,
      blackRating: input.blackRating ?? null,
    },
  }
}

function displayName(game: ParsedGame, requested: string | null): string {
  const needle = requested?.trim().toLowerCase()
  if (needle && game.white.toLowerCase() === needle) return game.white
  if (needle && game.black.toLowerCase() === needle) return game.black
  return game.white.toLowerCase() === sideName(game, requested).toLowerCase()
    ? game.white
    : sideName(game, requested)
}

function sideName(game: ParsedGame, requested: string | null): string {
  const side = sideForPlayer(game, requested)
  return side === 'w' ? game.white : game.black
}
