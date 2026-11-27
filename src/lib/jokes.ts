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
  'Kasparov lost to Deep Blue and then got even better at teaching the game. A tough loss can be the start of something.',
  'Federer lost a Wimbledon final in five sets in 2008. He came back and won it again. This game can work like that too.',
  'The 2004 Red Sox were down three games to none and still won the series. A collapse only sticks if you stop playing.',
  "Western Union passed on the telephone. You passed on the better move. You'll get the next call.",
  'Michael Jordan was cut from his high school varsity team. He enjoyed bringing that up later, usually with a trophy in his hands.',
  'Google once offered itself to Excite for about a million dollars. Excite said no. You can fix your version this week.',
  'In 2016, Leicester City were 5000-to-1 and still won the league. A messy afternoon does not get to write the whole season.',
  'Maria Sharapova once served two double faults in a final and still lifted the trophy. A fumble can sit right next to a comeback.',
  'Steve Jobs was fired from Apple and later came back and made the iPhone. A bad chapter is allowed to have a better sequel.',
  'The Chicago Cubs went 108 years between World Series wins. They still showed up for the 109th. So can you, tomorrow.',
  'The best penalty takers still miss sometimes. Then they walk up and take the next one.',
  "In 1994, the Houston Rockets lost game one, then won the title anyway. You'll have another Rapid game tomorrow.",
] as const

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
    order = shuffle(JOKES.slice(1))
    cursor = 0
  }
  return JOKES[0]
}

export function nextJoke(): string {
  if (!opened) openingJoke()
  if (cursor >= order.length) {
    order = shuffle(JOKES)
    cursor = 0
  }
  const joke = order[cursor] ?? JOKES[0]
  cursor += 1
  last = joke
  return joke
}

/** Stable joke slot for a game id. The same id always lands on the same line. */
export function jokeIndexFor(id: string): number {
  let hash = 2166136261
  for (let index = 0; index < id.length; index += 1) {
    hash ^= id.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0) % JOKES.length
}

/**
 * One joke per game, in list order. A line that would repeat the previous game
 * steps to the next joke, so consecutive games differ when the list has room.
 */
export function jokesForGames(ids: readonly string[]): string[] {
  let previous = -1
  return ids.map((id) => {
    let index = jokeIndexFor(id)
    if (index === previous) index = (index + 1) % JOKES.length
    previous = index
    return JOKES[index] ?? JOKES[0]
  })
}
