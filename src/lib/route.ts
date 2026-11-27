export type AppRoute =
  | { screen: 'landing' }
  | { screen: 'losses'; user: string }
  | { screen: 'fumble'; user: string; gameSlug: string }

export function parseHash(hash: string): AppRoute {
  const parts = hash.replace(/^#/, '').replace(/\/+$/, '').split('/').filter(Boolean)
  if (parts[0] !== 'u' || !parts[1]) return { screen: 'landing' }
  const user = safeDecode(parts[1])
  if (!user) return { screen: 'landing' }
  if (parts[2] === 'game' && parts[3]) {
    const gameSlug = safeDecode(parts.slice(3).join('/'))
    if (gameSlug) return { screen: 'fumble', user, gameSlug }
  }
  return { screen: 'losses', user }
}

/** Bare address with a remembered player opens that player's list. A hash wins. */
export function openingRoute(hash: string, savedUsername: string | null | undefined): AppRoute {
  const route = parseHash(hash)
  if (route.screen !== 'landing') return route
  const name = savedUsername?.trim().replace(/^@/, '')
  if (!name) return { screen: 'landing' }
  return { screen: 'losses', user: name }
}

export function formatHash(route: AppRoute): string {
  if (route.screen === 'landing') return ''
  const user = encodeURIComponent(route.user)
  if (route.screen === 'losses') return `#/u/${user}`
  return `#/u/${user}/game/${encodeURIComponent(route.gameSlug)}`
}

/** Last path segment of a Chess.com game URL, or the id itself. */
export function gameSlug(id: string): string {
  const tail = id.split(/[?#]/)[0]?.split('/').filter(Boolean).pop()
  return tail && tail.length > 0 ? tail : id
}

export function sameGame(id: string, slug: string): boolean {
  if (!slug) return false
  return id === slug || gameSlug(id) === slug
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}
