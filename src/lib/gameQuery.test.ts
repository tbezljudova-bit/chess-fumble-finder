import { describe, expect, it } from 'vitest'
import { chessComIdFromPgn, readGameQuery } from './gameQuery'

describe('readGameQuery', () => {
  it('reads a live game link and a bare id', () => {
    expect(readGameQuery('https://www.chess.com/game/live/187948427078')).toEqual({
      kind: 'id',
      id: '187948427078',
    })
    expect(readGameQuery('  187948427078  ')).toEqual({ kind: 'id', id: '187948427078' })
  })

  it('reads a pasted PGN, including one that mentions a Chess.com link', () => {
    const pgn = '[Event "Live"]\n[Link "https://www.chess.com/game/live/187948427078"]\n\n1. e4 e5'
    expect(readGameQuery(pgn)).toEqual({ kind: 'pgn', pgn })
    expect(chessComIdFromPgn(pgn)).toBe('187948427078')
  })

  it('rejects an empty box and a sentence', () => {
    expect(readGameQuery('   ')).toEqual({ kind: 'empty' })
    expect(readGameQuery('not a game')).toEqual({ kind: 'invalid' })
  })
})
