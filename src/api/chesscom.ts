import type { TimeClassFilter } from '../lib/connection'
import { archiveMonthLabel, isLossResult } from '../lib/format'
import { libraryFromPgn, type LibraryGame } from '../lib/library'
import { sideForPlayer } from '../lib/pgn'

const API = 'https://api.chess.com/pub'

export type ChessComFetch = {
  username: string
  games: LibraryGame[]
  skipped: number
  /** True when the loss limit filled up, so older losses may still exist. */
  reachedLimit: boolean
}

export type DatedLoss<T> = {
  endTime: number | null
  loss: boolean
  value: T
}

type Progress = (message: string) => void

/**
 * Newest losses first. Months are already ordered newest to oldest.
 * Within a month, losses are ordered by end time. Stops at `limit`.
 */
export function selectRecentLosses<T>(monthsNewestFirst: readonly (readonly DatedLoss<T>[])[], limit: number): T[] {
  const collected: T[] = []
  for (const month of monthsNewestFirst) {
    const losses = month
      .filter((game) => game.loss)
      .slice()
      .sort((a, b) => (b.endTime ?? 0) - (a.endTime ?? 0))
    for (const game of losses) {
      collected.push(game.value)
      if (collected.length >= limit) return collected
    }
  }
  return collected
}

export function isLibraryLoss(game: LibraryGame): boolean {
  const white = sideForPlayer(game.parsed, game.playerName) === 'w'
  return isLossResult(game.playerResult, game.parsed.result, white)
}

export function gameMatchesId(url: string | null, gameId: string): boolean {
  const needle = gameId.trim()
  if (!url || !needle) return false
  if (url === needle) return true
  const tail = url.split(/[?#]/)[0]?.split('/').filter(Boolean).pop()
  return tail === needle
}

/** Walk monthly archives until `limit` losses are found, or the archives run out. */
export async function fetchRecentLosses(options: {
  username: string
  limit: number
  signal?: AbortSignal
  onProgress?: Progress
}): Promise<ChessComFetch> {
  const { username, archives } = await loadArchives(options.username, options.signal, options.onProgress)
  const collected: LibraryGame[] = []
  let skipped = 0
  for (let index = 0; index < archives.length; index += 1) {
    if (options.signal?.aborted) throw new DOMException('Cancelled.', 'AbortError')
    if (collected.length >= options.limit) break
    const url = archives[index]
    if (!url) continue
    options.onProgress?.(`Reading ${archiveMonthLabel(url)}...`)
    if (index > 0) await sleep(280, options.signal)
    const month = await readMonth(url, username, 'all', options.signal)
    skipped += month.skipped
    const more = selectRecentLosses(
      [month.games.map((game) => ({ endTime: game.endTime, loss: isLibraryLoss(game), value: game }))],
      options.limit - collected.length,
    )
    collected.push(...more)
  }
  return {
    username,
    games: collected,
    skipped,
    reachedLimit: collected.length >= options.limit,
  }
}

/** Find one game in the player's archives by the numeric id from a Chess.com link. */
export async function fetchChessComGame(options: {
  username: string
  gameId: string
  signal?: AbortSignal
  onProgress?: Progress
}): Promise<{ username: string; game: LibraryGame | null }> {
  const { username, archives } = await loadArchives(options.username, options.signal, options.onProgress)
  for (let index = 0; index < archives.length; index += 1) {
    if (options.signal?.aborted) throw new DOMException('Cancelled.', 'AbortError')
    const url = archives[index]
    if (!url) continue
    options.onProgress?.(`Looking through ${archiveMonthLabel(url)}...`)
    if (index > 0) await sleep(280, options.signal)
    const month = await readMonth(url, username, 'all', options.signal)
    const found = month.games.find(
      (game) => gameMatchesId(game.url, options.gameId) || gameMatchesId(game.id, options.gameId),
    )
    if (found) return { username, game: found }
  }
  return { username, game: null }
}

async function loadArchives(requestedName: string, signal?: AbortSignal, onProgress?: Progress) {
  const requested = cleanUsername(requestedName)
  if (!requested) throw new Error('Enter a Chess.com username.')
  onProgress?.('Looking up the player...')
  const profile = await getJson(`${API}/player/${encodeURIComponent(requested)}`, signal)
  const username = displayName(profile, requested)
  onProgress?.('Finding public game archives...')
  const archiveBody = await getJson(
    `${API}/player/${encodeURIComponent(username)}/games/archives`,
    signal,
  )
  const archives = arrayOfStrings(archiveBody, 'archives').slice().reverse()
  return { username, archives }
}

async function readMonth(url: string, username: string, timeClass: TimeClassFilter, signal?: AbortSignal) {
  const body = await getJson(url, signal)
  const entries = Array.isArray(body.games) ? body.games : []
  const games: LibraryGame[] = []
  let skipped = 0
  for (const entry of entries) {
    const built = gameFromApi(asRecord(entry), username, timeClass)
    if (built === 'skip') continue
    if (built === 'bad') {
      skipped += 1
      continue
    }
    games.push(built)
  }
  return { games, skipped }
}

function gameFromApi(
  game: Record<string, unknown> | null,
  username: string,
  timeClass: TimeClassFilter,
): LibraryGame | 'skip' | 'bad' {
  if (!game || text(game, 'rules') !== 'chess') return 'skip'
  const klass = text(game, 'time_class')
  if (timeClass !== 'all' && klass !== timeClass) return 'skip'
  const pgn = text(game, 'pgn')
  if (!pgn) return 'bad'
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
    timeClass: klass,
    endTime: numberOrNull(game.end_time),
    url: text(game, 'url'),
    playerResult: text(playerIsWhite ? white : black, 'result'),
    whiteRating: numberOrNull(white?.rating),
    blackRating: numberOrNull(black?.rating),
  })
  if ('error' in built) return 'bad'
  return built.game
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
