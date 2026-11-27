import type { TimeClassFilter } from '../lib/connection'
import { archiveMonthLabel } from '../lib/format'
import { libraryFromPgn, type LibraryGame } from '../lib/library'

const API = 'https://api.chess.com/pub'
const MAX_MONTHS = 12

export type ChessComFetch = {
  username: string
  games: LibraryGame[]
  skipped: number
}

type Progress = (message: string) => void

export async function fetchChessComGames(options: {
  username: string
  timeClass: TimeClassFilter
  limit: number
  signal?: AbortSignal
  onProgress?: Progress
}): Promise<ChessComFetch> {
  const requested = cleanUsername(options.username)
  if (!requested) throw new Error('Enter a Chess.com username.')

  options.onProgress?.('Looking up the player...')
  const profile = await getJson(`${API}/player/${encodeURIComponent(requested)}`, options.signal)
  const username = displayName(profile, requested)

  options.onProgress?.('Finding public game archives...')
  const archiveBody = await getJson(
    `${API}/player/${encodeURIComponent(username)}/games/archives`,
    options.signal,
  )
  const archives = arrayOfStrings(archiveBody, 'archives').slice().reverse()
  if (archives.length === 0) {
    return { username, games: [], skipped: 0 }
  }

  const collected: LibraryGame[] = []
  let skipped = 0
  let months = 0
  for (const url of archives) {
    if (options.signal?.aborted) throw new DOMException('Cancelled.', 'AbortError')
    if (collected.length >= options.limit || months >= MAX_MONTHS) break
    options.onProgress?.(`Reading ${archiveMonthLabel(url)}...`)
    if (months > 0) await sleep(280, options.signal)
    const body = await getJson(url, options.signal)
    months += 1
    const games = Array.isArray(body.games) ? body.games : []
    for (const entry of games) {
      const game = asRecord(entry)
      if (!game || text(game, 'rules') !== 'chess') continue
      const timeClass = text(game, 'time_class')
      if (options.timeClass !== 'all' && timeClass !== options.timeClass) continue
      const pgn = text(game, 'pgn')
      if (!pgn) {
        skipped += 1
        continue
      }
      const white = asRecord(game.white)
      const black = asRecord(game.black)
      const whiteName = text(white, 'username') ?? 'White'
      const blackName = text(black, 'username') ?? 'Black'
      const playerIsWhite = whiteName.toLowerCase() === username.toLowerCase()
      const built = libraryFromPgn({
        pgn,
        id: text(game, 'url') ?? `${text(game, 'end_time') ?? ''}-${whiteName}-${blackName}`,
        source: 'chesscom',
        playerName: username,
        timeClass,
        endTime: numberOrNull(game.end_time),
        url: text(game, 'url'),
        playerResult: text(playerIsWhite ? white : black, 'result'),
        whiteRating: numberOrNull(white?.rating),
        blackRating: numberOrNull(black?.rating),
      })
      if ('error' in built) {
        skipped += 1
        continue
      }
      collected.push(built.game)
    }
  }

  collected.sort((a, b) => (b.endTime ?? 0) - (a.endTime ?? 0))
  return { username, games: collected.slice(0, options.limit), skipped }
}

async function getJson(url: string, signal?: AbortSignal): Promise<Record<string, unknown>> {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    let response: Response
    try {
      response = await fetch(url, { signal, headers: { Accept: 'application/json' } })
    } catch (error) {
      if (isAbort(error)) throw error
      throw new Error(
        'Chess.com could not be reached from this browser. That is usually a network block. Try again in a minute.',
      )
    }
    if (response.status === 429) {
      const retry = Number(response.headers.get('Retry-After') || '3')
      const wait = Math.min(Math.max(Number.isFinite(retry) ? retry : 3, 1), 20)
      await sleep(wait * 1000, signal)
      continue
    }
    if (response.status === 404) throw new Error('No public Chess.com player with that username.')
    if (!response.ok) {
      throw new Error(`Chess.com returned ${response.status}. Wait a moment and try again.`)
    }
    const textBody = await response.text()
    const trimmed = textBody.trim()
    if (trimmed.startsWith('<')) {
      throw new Error(
        'Chess.com returned a browser check instead of game data. Try again in a minute.',
      )
    }
    try {
      const parsed = JSON.parse(textBody) as unknown
      const record = asRecord(parsed)
      if (!record) throw new Error('empty')
      return record
    } catch {
      throw new Error('Chess.com sent something that was not game data. Try again in a minute.')
    }
  }
  throw new Error('Chess.com is rate limiting requests. Wait a minute, then try again.')
}

function displayName(profile: Record<string, unknown>, requested: string): string {
  const username = text(profile, 'username') ?? requested
  const fromUrl = text(profile, 'url')?.split('/').filter(Boolean).pop()
  if (fromUrl && fromUrl.toLowerCase() === username.toLowerCase()) return fromUrl
  return username
}

function cleanUsername(value: string): string {
  return value.trim().replace(/^@/, '')
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object') return null
  return value as Record<string, unknown>
}

function text(record: Record<string, unknown> | null, key: string): string | null {
  const value = record?.[key]
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

function numberOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function arrayOfStrings(record: Record<string, unknown>, key: string): string[] {
  const value = record[key]
  if (!Array.isArray(value)) return []
  return value.filter((entry): entry is string => typeof entry === 'string')
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms)
    const onAbort = () => {
      clearTimeout(timer)
      reject(new DOMException('Cancelled.', 'AbortError'))
    }
    if (signal?.aborted) {
      onAbort()
      return
    }
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}
