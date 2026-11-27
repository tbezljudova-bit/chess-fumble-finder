import { describe, expect, it } from 'vitest'
import { JOKES, jokesForList, nextJoke, openingJoke } from './jokes'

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

  it('gives each game a different joke, in list order, until every shared line is used', () => {
    const jokes = jokesForList(Array.from({ length: 15 }, () => 'n'))
    expect(new Set(jokes).size).toBe(15)
    expect(jokes[0]).toContain('Magnus')
    expect(jokes).not.toContain(PAWN)
    expect(jokes).not.toContain(BISHOP)
    expect(jokesForList(Array.from({ length: 15 }, () => 'n'))).toEqual(jokes)
  })

  it('offers the pawn and bishop lines once, and only to those pieces', () => {
    const jokes = jokesForList(['n', 'p', 'b', 'p', 'q', 'b'])
    expect(jokes[0]).toContain('Magnus')
    expect(jokes[1]).toBe(PAWN)
    expect(jokes[2]).toBe(BISHOP)
    expect(jokes[3]).not.toBe(PAWN)
    expect(jokes[3]).not.toBe(BISHOP)
    expect(jokes[5]).not.toBe(BISHOP)
    expect(new Set(jokes).size).toBe(jokes.length)
    expect(jokesForList(['r', 'k', null])).not.toContain(PAWN)
    expect(jokesForList(['r', 'k', null])).not.toContain(BISHOP)
  })

  it('reuses a shared line only after every line this list can use has been used', () => {
    const pieces = ['p', 'b', ...Array.from({ length: 17 }, () => 'n'), 'n']
    const jokes = jokesForList(pieces)
    expect(new Set(jokes.slice(0, 19)).size).toBe(19)
    expect(jokes[19]).toContain('Magnus')
    expect(jokes.filter((joke) => joke === PAWN)).toHaveLength(1)
    expect(jokes.filter((joke) => joke === BISHOP)).toHaveLength(1)
  })
})
