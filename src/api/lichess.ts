import type { TimeClassFilter } from '../lib/connection'
import { libraryFromPgn, type LibraryGame } from '../lib/library'
import { splitPgn } from '../lib/pgn'

const PERF: Partial<Record<TimeClassFilter, string>> = {
  rapid: 'rapid',
  blitz: 'blitz',
  bullet: 'bullet',
  daily: 'correspondence',
}

export async function fetchLichessGames(options: {
  username: string
  timeClass: TimeClassFilter
  limit: number
  signal?: AbortSignal
  onProgress?: (message: string) => void
}): Promise<{ username: string; games: LibraryGame[]; skipped: number }> {
  const username = options.username.trim().replace(/^@/, '')
  if (!username) throw new Error('Enter a Lichess username.')
  options.onProgress?.('Reading public Lichess games...')

  const params = new URLSearchParams({
    max: String(options.limit),
    moves: 'true',
    opening: 'true',
    clocks: 'true',
  })
  const perf = PERF[options.timeClass]
  if (perf) params.set('perfType', perf)

  let response: Response
  try {
    response = await fetch(`https://lichess.org/api/games/user/${encodeURIComponent(username)}?${params}`, {
      signal: options.signal,
      headers: { Accept: 'application/x-chess-pgn' },
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new Error('Lichess could not be reached from this browser. Paste a PGN, or try again in a minute.')
  }
  if (response.status === 404) throw new Error('No public Lichess player with that username.')
  if (response.status === 429) throw new Error('Lichess is rate limiting requests. Wait a minute, then try again.')
  if (!response.ok) throw new Error(`Lichess returned ${response.status}. Paste a PGN, or try again in a minute.`)

  const body = await response.text()
  if (body.trim().startsWith('<')) {
    throw new Error('Lichess returned a page instead of games. Paste a PGN, or try again in a minute.')
  }

  const games: LibraryGame[] = []
  let skipped = 0
  for (const pgn of splitPgn(body)) {
    const built = libraryFromPgn({
      pgn,
      source: 'lichess',
      playerName: username,
      timeClass: options.timeClass === 'all' ? null : options.timeClass,
    })
    if ('error' in built) {
      skipped += 1
      continue
    }
    games.push(built.game)
  }
  return { username, games: games.slice(0, options.limit), skipped }
}
