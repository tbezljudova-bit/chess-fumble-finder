import { describe, expect, it } from 'vitest'
import { formatHash, gameSlug, parseHash, sameGame } from './route'

describe('hash routes', () => {
  it('round-trips the losses list and a game', () => {
    const list = parseHash('#/u/lunichessplay')
    expect(list).toEqual({ screen: 'losses', user: 'lunichessplay' })
    expect(formatHash(list)).toBe('#/u/lunichessplay')

    const game = parseHash('#/u/Lunichessplay/game/187948427078')
    expect(game).toEqual({ screen: 'fumble', user: 'Lunichessplay', gameSlug: '187948427078' })
    expect(formatHash(game)).toBe('#/u/Lunichessplay/game/187948427078')
  })

  it('treats an empty hash as the landing screen', () => {
    expect(parseHash('')).toEqual({ screen: 'landing' })
    expect(parseHash('#/')).toEqual({ screen: 'landing' })
    expect(formatHash({ screen: 'landing' })).toBe('')
  })

  it('matches a Chess.com url to the id used in the hash', () => {
    const id = 'https://www.chess.com/game/live/187948427078'
    expect(gameSlug(id)).toBe('187948427078')
    expect(sameGame(id, '187948427078')).toBe(true)
  })
})
