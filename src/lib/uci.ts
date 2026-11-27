import { Chess, type Square } from 'chess.js'

const PROMOTIONS = new Set(['q', 'r', 'b', 'n'])

export function parseUci(uci: string | null | undefined): {
  from: Square
  to: Square
  promotion?: 'q' | 'r' | 'b' | 'n'
} | null {
  if (!uci || uci === '(none)' || uci.length < 4) return null
  const from = uci.slice(0, 2)
  const to = uci.slice(2, 4)
  if (!isSquare(from) || !isSquare(to)) return null
  const promo = uci[4]?.toLowerCase()
  const promotion = promo && PROMOTIONS.has(promo) ? (promo as 'q' | 'r' | 'b' | 'n') : undefined
  return { from, to, promotion }
}

export function uciToSan(fen: string, uci: string | null): string | null {
  const parsed = parseUci(uci)
  if (!parsed) return null
  const chess = new Chess(fen)
  try {
    return chess.move(parsed).san
  } catch {
    return null
  }
}

function isSquare(value: string): value is Square {
  return /^[a-h][1-8]$/.test(value)
}
