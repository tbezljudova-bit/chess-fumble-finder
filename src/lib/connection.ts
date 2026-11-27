export type TimeClassFilter = 'all' | 'rapid' | 'blitz' | 'bullet' | 'daily'

export type ConnectionSource = 'chesscom' | 'lichess'

export type SavedConnection = {
  source: ConnectionSource
  username: string
  timeClass: TimeClassFilter
  limit: number
}

export const GAME_LIMITS = [8, 12, 20] as const

export const TIME_CLASSES: { value: TimeClassFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'rapid', label: 'Rapid' },
  { value: 'blitz', label: 'Blitz' },
  { value: 'bullet', label: 'Bullet' },
  { value: 'daily', label: 'Daily' },
]

const STORAGE_KEY = 'turning-point.connection'

export function loadConnection(): SavedConnection | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<SavedConnection>
    if (!parsed.username || (parsed.source !== 'chesscom' && parsed.source !== 'lichess')) return null
    const timeClass = TIME_CLASSES.some((entry) => entry.value === parsed.timeClass)
      ? parsed.timeClass
      : 'all'
    const limit = GAME_LIMITS.includes(parsed.limit as (typeof GAME_LIMITS)[number]) ? parsed.limit! : 12
    return {
      source: parsed.source,
      username: parsed.username,
      timeClass: timeClass ?? 'all',
      limit,
    }
  } catch {
    return null
  }
}

export function saveConnection(connection: SavedConnection) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(connection))
  } catch {
    // Private browsing can block storage. The session still works.
  }
}

export function clearConnection() {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Ignore storage failures.
  }
}
