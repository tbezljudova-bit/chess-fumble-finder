import { describe, expect, it } from 'vitest'
import { nameFromEcoUrl, resolveOpening } from './openings'

describe('opening names', () => {
  it('reads a Chess.com ECO slug instead of the bare code', () => {
    expect(
      nameFromEcoUrl('https://www.chess.com/openings/Dutch-Defense-Raphael-Variation-2...Nf6'),
    ).toBe('Dutch Defense, Raphael Variation')
    expect(
      resolveOpening(['d4', 'f5'], null, 'https://www.chess.com/openings/Dutch-Defense-Raphael-Variation-2...Nf6', 'A80'),
    ).toBe('Dutch Defense, Raphael Variation')
    expect(
      nameFromEcoUrl('https://www.chess.com/openings/Queens-Pawn-Opening-Horwitz-Defense-2...Nf6'),
    ).toBe("Queen's Pawn Opening, Horwitz Defense")
  })

  it('keeps a real Opening header and falls back to the move list', () => {
    expect(resolveOpening(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'], 'Italian Game', null, 'C50')).toBe(
      'Italian Game',
    )
    expect(resolveOpening(['e4', 'c5', 'Nf3', 'd6'], null, null, 'B50')).toBe('Sicilian Defense')
  })
})
