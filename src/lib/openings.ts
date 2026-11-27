/** Longest matching prefix wins. SAN, as chess.js prints it. */
const OPENING_PREFIXES: { moves: string[]; name: string }[] = [
  { moves: ['e4', 'c5', 'Nf3', 'd6', 'd4'], name: 'Sicilian Defense' },
  { moves: ['e4', 'c5', 'Nf3', 'Nc6'], name: 'Sicilian Defense' },
  { moves: ['e4', 'c5'], name: 'Sicilian Defense' },
  { moves: ['e4', 'e6'], name: 'French Defense' },
  { moves: ['e4', 'c6'], name: 'Caro-Kann Defense' },
  { moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'], name: 'Ruy Lopez' },
  { moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'], name: 'Italian Game' },
  { moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'], name: 'Italian Game' },
  { moves: ['e4', 'e5', 'Nf3', 'Nc6', 'd4'], name: 'Scotch Game' },
  { moves: ['e4', 'e5', 'Nf3', 'Nf6'], name: 'Petrov Defense' },
  { moves: ['e4', 'e5', 'Nf3', 'Nc6'], name: 'King\'s Knight Opening' },
  { moves: ['e4', 'e5'], name: 'Open Game' },
  { moves: ['d4', 'd5', 'c4'], name: "Queen's Gambit" },
  { moves: ['d4', 'Nf6', 'c4', 'g6'], name: "King's Indian Defense" },
  { moves: ['d4', 'Nf6', 'c4', 'e6'], name: 'Nimzo or Queen\'s Indian' },
  { moves: ['d4', 'Nf6', 'c4'], name: 'Indian Defense' },
  { moves: ['d4', 'Nf6'], name: 'Indian Defense' },
  { moves: ['d4', 'd5'], name: "Queen's Pawn Game" },
  { moves: ['d4', 'f5'], name: 'Dutch Defense' },
  { moves: ['c4', 'e5'], name: 'English Opening' },
  { moves: ['c4'], name: 'English Opening' },
  { moves: ['Nf3'], name: 'Réti Opening' },
  { moves: ['f4'], name: "Bird's Opening" },
]

export function isEcoCode(value: string): boolean {
  return /^[A-E]\d{2}$/i.test(value.trim())
}

/** Chess.com archive games often carry only an ECO code, plus a slug in ECOUrl. */
export function nameFromEcoUrl(url: string | null | undefined): string | null {
  if (!url) return null
  let slug = url.trim()
  try {
    slug = decodeURIComponent(slug)
  } catch {
    // Keep the raw slug when the URL is not encoded.
  }
  slug = slug.split('/').filter(Boolean).pop() ?? ''
  slug = slug.split(/-\d/)[0] ?? ''
  const words = slug.split('-').filter((word) => word.length > 0 && word !== '...')
  if (words.length < 2) return null
  return formatOpeningWords(words)
}

const FAMILY_END = new Set(['Defense', 'Opening', 'Game', 'Attack', 'Gambit', 'System'])

function formatOpeningWords(words: string[]): string {
  const pretty = words.map((word) =>
    word.replace(/^Kings$/, "King's").replace(/^Queens$/, "Queen's").replace(/^Bishops$/, "Bishop's"),
  )
  const splitAt = pretty.findIndex((word, index) => index < pretty.length - 1 && FAMILY_END.has(word))
  if (splitAt < 0) return pretty.join(' ')
  return `${pretty.slice(0, splitAt + 1).join(' ')}, ${pretty.slice(splitAt + 1).join(' ')}`
}

export function resolveOpening(
  sans: string[],
  openingHeader?: string | null,
  ecoUrl?: string | null,
  eco?: string | null,
): string {
  const header = openingHeader?.trim()
  if (header && header !== '?' && header.toLowerCase() !== 'unknown' && !isEcoCode(header)) return header
  const fromUrl = nameFromEcoUrl(ecoUrl)
  if (fromUrl) return fromUrl
  const guessed = guessOpening(sans, null)
  if (guessed !== 'Unknown opening') return guessed
  if (eco && isEcoCode(eco)) return eco.toUpperCase()
  return 'Unknown opening'
}

export function guessOpening(sans: string[], headerOpening?: string | null): string {
  const header = headerOpening?.trim()
  if (header && header !== '?' && header.toLowerCase() !== 'unknown' && !isEcoCode(header)) return header
  const ranked = OPENING_PREFIXES.slice().sort((a, b) => b.moves.length - a.moves.length)
  for (const opening of ranked) {
    if (opening.moves.every((move, index) => sans[index] === move)) return opening.name
  }
  return 'Unknown opening'
}
