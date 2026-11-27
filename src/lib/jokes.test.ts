import { describe, expect, it } from 'vitest'
import { JOKES, jokeIndexFor, jokesForGames, nextJoke, openingJoke, withPieceJoke } from './jokes'

const PAWN = 'This pawn moved like it had a train to catch and no idea where the station was.'
const BISHOP = 'Your bishop took the scenic route and missed the whole party.'
const KING = 'Your king just watched that move and quietly asked for a transfer.'

describe('jokes', () => {
  it('is exactly the nineteen lines Tamara kept', () => {
    expect(JOKES).toHaveLength(19)
    expect(JOKES[0]).toContain('Magnus')
    expect(JOKES[8]).toContain('Western Union')
    expect(JOKES[12]).toBe(PAWN)
    expect(JOKES[15]).toBe(BISHOP)
    expect(JOKES[18]).toBe(KING)
    expect(JOKES.join('\n')).not.toMatch(/Kasparov|Federer|Red Sox|Leicester|Sharapova|Rockets|Cubs|Angelina|Jordan/)
  })

  it('walks the shared lines once, and leaves the pawn and bishop lines out of that walk', () => {
    const seen = new Set<string>([openingJoke()])
    for (let index = 0; index < 16; index += 1) seen.add(nextJoke())
    expect(seen.size).toBe(17)
    expect(seen.has(PAWN)).toBe(false)
    expect(seen.has(BISHOP)).toBe(false)
    expect(openingJoke()).toBe(JOKES[0])
  })

  it('gives a game the same joke every time, and steps past a consecutive repeat', () => {
    expect(jokeIndexFor('game-a')).toBe(jokeIndexFor('game-a'))
    const once = jokesForGames(['alpha', 'beta', 'gamma'])
    expect(jokesForGames(['alpha', 'beta', 'gamma'])).toEqual(once)
    let collision: [string, string] | null = null
    for (let left = 0; left < 80 && !collision; left += 1) {
      for (let right = left + 1; right < 80; right += 1) {
        if (jokeIndexFor(`g${left}`) === jokeIndexFor(`g${right}`)) {
          collision = [`g${left}`, `g${right}`]
          break
        }
      }
    }
    expect(collision).not.toBeNull()
    const [first, second] = collision ?? ['', '']
    const paired = jokesForGames([first, second])
    expect(paired[0]).not.toBe(paired[1])
    expect(jokesForGames([first])[0]).toBe(paired[0])
  })

  it('keeps the pawn and bishop lines for those pieces, and lets every other line play for anyone', () => {
    expect(withPieceJoke('p', PAWN)).toBe(PAWN)
    expect(withPieceJoke('b', BISHOP)).toBe(BISHOP)
    expect(withPieceJoke('p', JOKES[0])).toBe(JOKES[0])
    expect(withPieceJoke('n', KING)).toBe(KING)
    expect(withPieceJoke('k', KING)).toBe(KING)
    expect(withPieceJoke('n', PAWN)).not.toBe(PAWN)
    expect(withPieceJoke('n', BISHOP)).not.toBe(BISHOP)
    expect(withPieceJoke('p', BISHOP)).not.toBe(BISHOP)
    expect(withPieceJoke('b', PAWN)).not.toBe(PAWN)
    expect(withPieceJoke('r', PAWN)).not.toBe(PAWN)
    expect(withPieceJoke('q', BISHOP)).not.toBe(BISHOP)
  })
})
