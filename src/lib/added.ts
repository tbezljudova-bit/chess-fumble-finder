import type { LibraryGame } from './library'
import { gameSlug, sameGame } from './route'

export type ListedGame = LibraryGame & { added: boolean }

function storageKey(username: string): string {
  return `fumble-finder.added.${username.trim().toLowerCase()}`
}

function isStoredGame(value: unknown): value is LibraryGame {
  if (!value || typeof value !== 'object') return false
  const game = value as LibraryGame
  return typeof game.id === 'string' && Array.isArray(game.parsed?.moves) && game.parsed.moves.length > 0
}

export function loadAddedGames(storage: Storage, username: string): LibraryGame[] {
  try {
    const raw = storage.getItem(storageKey(username))
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter(isStoredGame)
  } catch {
    return []
  }
}

/** Puts the game at the top of this player's added list. A repeat replaces the older copy. */
export function saveAddedGame(storage: Storage, username: string, game: LibraryGame): LibraryGame[] {
  const slug = gameSlug(game.id)
  const next = [game, ...loadAddedGames(storage, username).filter((entry) => !sameGame(entry.id, slug) && entry.id !== game.id)]
  try {
    storage.setItem(storageKey(username), JSON.stringify(next))
  } catch {
    // Private browsing can block storage. The game still shows until refresh.
  }
  return next
}

export function removeAddedGame(storage: Storage, username: string, id: string): LibraryGame[] {
  const slug = gameSlug(id)
  const next = loadAddedGames(storage, username).filter((entry) => entry.id !== id && !sameGame(entry.id, slug))
  try {
    storage.setItem(storageKey(username), JSON.stringify(next))
  } catch {
    // Ignore storage failures. The list in memory still updates.
  }
  return next
}

/** Added games sit above the recent feed. A game already in the feed is listed once, unmarked. */
export function mergeAdded(feed: readonly LibraryGame[], added: readonly LibraryGame[]): ListedGame[] {
  const extras = added.filter((game) => !feed.some((item) => item.id === game.id || sameGame(item.id, gameSlug(game.id))))
  return [
    ...extras.map((game) => ({ ...game, added: true as const })),
    ...feed.map((game) => ({ ...game, added: false as const })),
  ]
}
