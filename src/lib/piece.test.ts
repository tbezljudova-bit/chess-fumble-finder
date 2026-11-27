import { describe, expect, it } from 'vitest'
import { pieceFile, pieceName, squareIsLight } from './piece'

describe('piece tile', () => {
  it('names the piece and matches the board square colour', () => {
    expect(pieceName('p')).toBe('pawn')
    expect(pieceFile('w', 'p')).toBe('wP')
    expect(squareIsLight('a1')).toBe(false)
    expect(squareIsLight('c2')).toBe(true)
  })
})
