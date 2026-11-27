export type GameQuery =
  | { kind: 'empty' }
  | { kind: 'invalid' }
  | { kind: 'id'; id: string }
  | { kind: 'pgn'; pgn: string }

/** A Chess.com game link, a bare game id, or a pasted PGN. */
export function readGameQuery(raw: string): GameQuery {
  const input = raw.trim()
  if (!input) return { kind: 'empty' }
  if (/\[[A-Za-z][A-Za-z0-9]*\s+"/.test(input) || /(?:^|\n)\s*1\.\s*\S+/.test(input)) {
    return { kind: 'pgn', pgn: input }
  }
  if (/chess\.com\//i.test(input) || /^https?:\/\//i.test(input)) {
    const id = /\/(\d{3,})(?:\D|$)/.exec(input)?.[1]
    if (id) return { kind: 'id', id }
    return { kind: 'invalid' }
  }
  if (/^\d{5,}$/.test(input)) return { kind: 'id', id: input }
  return { kind: 'invalid' }
}

/** Numeric id from a Chess.com Link or Site header, when the PGN has one. */
export function chessComIdFromPgn(pgn: string): string | null {
  const link = /\[(?:Link|Site)\s+"([^"]+)"\]/i.exec(pgn)?.[1] ?? ''
  return /\/(\d{5,})\b/.exec(link)?.[1] ?? null
}
