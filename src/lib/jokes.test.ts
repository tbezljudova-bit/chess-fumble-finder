import { describe, expect, it } from 'vitest'
import { JOKES, jokeIndexFor, jokesForGames, nextJoke, openingJoke } from './jokes'

describe('jokes', () => {
  it('walks all 20 lines before any line repeats', () => {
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
})
