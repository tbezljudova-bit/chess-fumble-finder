function storageKey(username: string): string {
  return `fumble-finder.fumble-piece.${username.trim().toLowerCase()}`
}

/** Piece letters already found for this player's games. An empty string means the game was read and had no fumble piece. */
export function loadFumblePieces(storage: Storage, username: string): Record<string, string> {
  try {
    const raw = storage.getItem(storageKey(username))
    if (!raw) return {}
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    const pieces: Record<string, string> = {}
    for (const [id, piece] of Object.entries(parsed)) {
      if (typeof piece === 'string' && piece.length <= 1) pieces[id] = piece
    }
    return pieces
  } catch {
    return {}
  }
}

export function rememberFumblePieces(
  storage: Storage,
  username: string,
  pieces: Record<string, string>,
): void {
  try {
    storage.setItem(storageKey(username), JSON.stringify(pieces))
  } catch {
    // Private browsing can block storage. The jokes still hold until refresh.
  }
}
