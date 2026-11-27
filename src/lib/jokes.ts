/** Warm lines from jokes.txt. A session walks the list once before any line repeats. */
export const JOKES = [
  'Even Magnus blunders. Rarely, but he does. Then he sits down for the next game.',
  'Brad let Jennifer go. You let a winning position go. Both of you found your way again.',
  "Napoleon fumbled Waterloo. You fumbled this move. You're in excellent company.",
  'Kodak invented the digital camera and then left it in a drawer. You know that feeling. Next game, take the shot.',
  "Blockbuster could have bought Netflix for $50 million and walked away. You walked away from a better move. Their story ended there. Yours doesn't have to.",
  'Decca Records told the Beatles that guitar groups were finished. This move will not be the last word on you either.',
  "The Titanic got ice warnings and still went full steam. You had a better move and still played this one. Next time you'll slow down.",
  'New Coke lasted 79 days, then the old one came back. One fumble, a quick recovery, and people still smile about it.',
  "Western Union passed on the telephone. You passed on the better move. You'll get the next call.",
  'Google once offered itself to Excite for about a million dollars. Excite said no. You can fix your version this week.',
  'Steve Jobs was fired from Apple and later came back and made the iPhone. A bad chapter is allowed to have a better sequel.',
  'The best penalty takers still miss sometimes. Then they walk up and take the next one.',
  'This pawn moved like it had a train to catch and no idea where the station was.',
  'That move had main character energy, but it was the wrong movie.',
  'This is the chess version of replying all.',
  'Your bishop took the scenic route and missed the whole party.',
  'The engine called this move "creative", which is a polite word for chaos.',
  'Even Beyoncé falls on stage sometimes. She just gets back up before the next move.',
  'Your king just watched that move and quietly asked for a transfer.',
] as const

/** These two lines are eligible only for the piece they name. Every other line works for any piece. */
const PIECE_ONLY: Record<string, string> = {
  p: 'This pawn moved like it had a train to catch and no idea where the station was.',
  b: 'Your bishop took the scenic route and missed the whole party.',
}

const JOKE_PIECE = new Map<string, string>(Object.entries(PIECE_ONLY).map(([piece, line]) => [line, piece]))
const ROTATION = JOKES.filter((line) => !JOKE_PIECE.has(line))

const PIECE_LETTERS: Record<string, string> = {
  p: 'p',
  n: 'n',
  b: 'b',
  r: 'r',
  q: 'q',
  k: 'k',
  pawn: 'p',
  knight: 'n',
  bishop: 'b',
  rook: 'r',
  queen: 'q',
  king: 'k',
}

function pieceLetter(piece: string | null | undefined): string | null {
  if (!piece) return null
  return PIECE_LETTERS[piece.toLowerCase()] ?? null
}

function pickJoke(letter: string | null, counts: Map<string, number>): string {
  const special = letter ? PIECE_ONLY[letter] : undefined
  if (special && (counts.get(special) ?? 0) === 0) return special
  let best = ROTATION[0] ?? JOKES[0]
  let bestCount = Number.POSITIVE_INFINITY
  for (const line of ROTATION) {
    const count = counts.get(line) ?? 0
    if (count < bestCount) {
      best = line
      bestCount = count
    }
  }
  return best
}

/**
 * One line per game, in list order. A line is not used again until every line
 * that this list can use has been used. The pawn and bishop lines are offered
 * only to those pieces, and only once, while a shared line is still unused.
 */
export function jokesForList(pieces: readonly (string | null | undefined)[]): string[] {
  const counts = new Map<string, number>()
  return pieces.map((piece) => {
    const joke = pickJoke(pieceLetter(piece), counts)
    counts.set(joke, (counts.get(joke) ?? 0) + 1)
    return joke
  })
}

let order: string[] = []
let cursor = 0
let last = ''
let opened = false

function shuffle(lines: readonly string[]): string[] {
  const next = [...lines]
  for (let index = next.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1))
    const current = next[index]
    next[index] = next[swap] ?? current
    next[swap] = current
  }
  if (next[0] === last && next.length > 1) {
    const second = next[1]
    next[1] = next[0] ?? second
    next[0] = second
  }
  return next
}

/** The landing line. The first visit always starts with the Magnus line, then the rest follow once each. */
export function openingJoke(): string {
  if (!opened) {
    opened = true
    last = JOKES[0]
    order = shuffle(ROTATION.slice(1))
    cursor = 0
  }
  return JOKES[0]
}

export function nextJoke(): string {
  if (!opened) openingJoke()
  if (cursor >= order.length) {
    order = shuffle(ROTATION)
    cursor = 0
  }
  const joke = order[cursor] ?? JOKES[0]
  cursor += 1
  last = joke
  return joke
}

