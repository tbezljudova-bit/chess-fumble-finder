import { describe, expect, it } from 'vitest'
import { BETTER_LINE_PLIES, buildBetterLine, continuationMoves } from './line'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

describe('better line', () => {
  it('puts the engine best move first when the variation starts elsewhere', () => {
    expect(continuationMoves('e2e4', ['d2d4', 'd7d5'])).toEqual(['e2e4', 'd2d4', 'd7d5'])
    expect(continuationMoves('e2e4', ['e2e4', 'e7e5'])).toEqual(['e2e4', 'e7e5'])
    expect(continuationMoves(null, [])).toEqual([])
  })

  it('plays the better move and the continuation, and stops at the ply cap', () => {
    const pv = ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'a7a6', 'b5a4', 'g8f6', 'e1g1']
    const line = buildBetterLine(START, pv, 56)
    expect(line).not.toBeNull()
    expect(line?.sans).toEqual(['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4'])
    expect(line?.sans).toHaveLength(BETTER_LINE_PLIES)
    expect(line?.fens).toHaveLength(BETTER_LINE_PLIES + 1)
    expect(line?.fens[0]).toBe(START)
    expect(line?.fens[1]).toContain('4P3')
    expect(line?.keepPercent).toBe(56)
  })

  it('returns null when nothing in the variation is legal', () => {
    expect(buildBetterLine(START, ['e2e5'], 50)).toBeNull()
  })
})
