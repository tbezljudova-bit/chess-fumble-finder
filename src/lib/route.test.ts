import { describe, expect, it } from 'vitest'
import { formatHash, gameSlug, openingRoute, parseHash, sameGame } from './route'

describe('hash routes', () => {
  it('round-trips the losses list and a game', () => {
    const list = parseHash('#/u/lunichessplay')
    expect(list).toEqual({ screen: 'losses', user: 'lunichessplay' })
    expect(formatHash(list)).toBe('#/u/lunichessplay')

    const game = parseHash('#/u/Lunichessplay/game/187948427078')
    expect(game).toEqual({ screen: 'fumble', user: 'Lunichessplay', gameSlug: '187948427078' })
    expect(formatHash(game)).toBe('#/u/Lunichessplay/game/187948427078')
  })

  it('sends a bare visit to the remembered player, and a hash to that screen', () => {
    expect(openingRoute('', 'Lunichessplay')).toEqual({ screen: 'losses', user: 'Lunichessplay' })
    expect(openingRoute('#/', 'Lunichessplay')).toEqual({ screen: 'losses', user: 'Lunichessplay' })
    expect(openingRoute('', null)).toEqual({ screen: 'landing' })
    expect(openingRoute('', '  ')).toEqual({ screen: 'landing' })
    expect(openingRoute('#/u/other/game/99', 'Lunichessplay')).toEqual({
      screen: 'fumble',
      user: 'other',
      gameSlug: '99',
    })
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
