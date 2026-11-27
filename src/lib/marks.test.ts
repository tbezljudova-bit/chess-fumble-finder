import { describe, expect, it } from 'vitest'
import { squareTints } from './marks'

describe('squareTints', () => {
  it('tints the played move red and the better move green', () => {
    const marks = squareTints([
      { from: 'c2', to: 'c3', color: '#E0564C' },
      { from: 'f3', to: 'f7', color: '#9AD94F' },
    ])
    expect(marks.get('c2')).toBe('played')
    expect(marks.get('c3')).toBe('played')
    expect(marks.get('f3')).toBe('best')
    expect(marks.get('f7')).toBe('best')
  })

  it('splits a square that belongs to both moves', () => {
    const marks = squareTints([
      { from: 'a1', to: 'b2', color: '#E0564C' },
      { from: 'b2', to: 'c3', color: '#9AD94F' },
    ])
    expect(marks.get('a1')).toBe('played')
    expect(marks.get('b2')).toBe('both')
    expect(marks.get('c3')).toBe('best')
  })

  it('returns nothing when there are no arrows', () => {
    expect(squareTints([]).size).toBe(0)
  })
})
