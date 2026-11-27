import { describe, expect, it } from 'vitest'
import { gameMatchesId, selectRecentLosses } from './chesscom'

describe('selectRecentLosses', () => {
  it('walks newest months first and keeps the newest losses inside a month', () => {
    const months = [
      [
        { endTime: 10, loss: false, value: 'win-10' },
        { endTime: 12, loss: true, value: 'loss-12' },
        { endTime: 11, loss: true, value: 'loss-11' },
      ],
      [
        { endTime: 8, loss: true, value: 'loss-8' },
        { endTime: 9, loss: true, value: 'loss-9' },
        { endTime: 7, loss: false, value: 'draw-7' },
      ],
    ]
    expect(selectRecentLosses(months, 3)).toEqual(['loss-12', 'loss-11', 'loss-9'])
  })

  it('returns every loss when the archives run out before the limit', () => {
    const months = [[{ endTime: 4, loss: true, value: 'only' }]]
    expect(selectRecentLosses(months, 15)).toEqual(['only'])
  })
})

describe('gameMatchesId', () => {
  it('matches the live and daily link tails', () => {
    expect(gameMatchesId('https://www.chess.com/game/live/187948427078', '187948427078')).toBe(true)
    expect(gameMatchesId('https://www.chess.com/game/daily/42?foo=1', '42')).toBe(true)
    expect(gameMatchesId('https://www.chess.com/game/live/99', '187948427078')).toBe(false)
  })
})
