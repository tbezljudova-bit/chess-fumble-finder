import { describe, expect, it } from 'vitest'
import { JOKES, jokeIndexFor, jokesForGames, nextJoke, openingJoke, withPieceJoke } from './jokes'

describe('jokes', () => {
  it('keeps the original lines and the eight new ones', () => {
    expect(JOKES).toHaveLength(28)
    expect(JOKES[0]).toContain('Magnus')
    expect(JOKES).toContain('Brad left Jen. You left your position hanging. Only one of you got a sequel with Angelina.')
    expect(JOKES).toContain('Your king just watched that move and quietly asked for a transfer.')
  })

  it('walks every line before any line repeats', () => {
    const seen = new Set<string>([openingJoke()])
    for (let index = 0; index < JOKES.length - 1; index += 1) seen.add(nextJoke())
    expect(seen.size).toBe(JOKES.length)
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

  it('shows the piece joke when that piece fumbled', () => {
    expect(withPieceJoke('p', JOKES[0])).toBe('This pawn moved like it had a train to catch and no idea where the station was.')
    expect(withPieceJoke('b', JOKES[0])).toBe('Your bishop took the scenic route and missed the whole party.')
    expect(withPieceJoke('k', JOKES[0])).toBe('Your king just watched that move and quietly asked for a transfer.')
  })

  it('keeps a knight off a joke that names another piece', () => {
    const pawnLine = 'This pawn moved like it had a train to catch and no idea where the station was.'
    const spoken = withPieceJoke('n', pawnLine)
    expect(spoken).not.toMatch(/pawn|bishop|king/i)
    expect(JOKES).toContain(spoken)
  })
})
