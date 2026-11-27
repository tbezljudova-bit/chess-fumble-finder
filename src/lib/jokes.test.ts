import { describe, expect, it } from 'vitest'
import { JOKES, nextJoke, openingJoke } from './jokes'

describe('jokes', () => {
  it('walks all 20 lines before any line repeats', () => {
    const seen = new Set<string>([openingJoke()])
    for (let index = 0; index < JOKES.length - 1; index += 1) seen.add(nextJoke())
    expect(seen.size).toBe(JOKES.length)
    expect(openingJoke()).toBe(JOKES[0])
  })
})
