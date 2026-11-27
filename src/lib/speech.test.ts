import { describe, expect, it } from 'vitest'
import { fumblePieceSquare, placeSpeech, squarePoint } from './speech'

const WIDTH = 0.44
const HEIGHT = 0.3

describe('fumble piece', () => {
  const moves = [
    { from: 'c2', to: 'c3' },
    { from: 'd7', to: 'd6' },
    { from: 'c3', to: 'c4' },
  ]

  it('points at the piece before it moves, then follows it', () => {
    expect(fumblePieceSquare(moves, 1, 0)).toBe('c2')
    expect(fumblePieceSquare(moves, 1, 1)).toBe('c3')
    expect(fumblePieceSquare(moves, 1, 2)).toBe('c3')
    expect(fumblePieceSquare(moves, 1, 3)).toBe('c4')
  })

  it('stops when the piece is captured', () => {
    expect(fumblePieceSquare([{ from: 'e2', to: 'e4' }, { from: 'd8', to: 'e4' }], 1, 2)).toBeNull()
  })
})

describe('speech bubble', () => {
  it('misses the rook beside the c2 pawn and both arrows', () => {
    const occupied = ['c2', 'b2', 'd2', 'b3', 'a4', 'f3', 'a7', 'b8']
    const spot = placeSpeech('c2', 'w', [
      { from: 'c2', to: 'c3' },
      { from: 'f3', to: 'f7' },
    ], occupied)
    const rect = { left: spot.left, top: spot.top, right: spot.left + WIDTH, bottom: spot.top + HEIGHT }
    for (const square of ['d2', 'b3', 'f3', 'b2', 'a4']) {
      const point = squarePoint(square, 'w')
      expect(inside(rect, point), square).toBe(false)
    }
    expect(arrowHits(rect, 'c2', 'c3')).toBe(0)
    expect(arrowHits(rect, 'f3', 'f7')).toBe(0)
    expect(spot.dock).toBe('below')
    const rook = squarePoint('d2', 'w')
    expect(distanceToSegment(rook, { x: spot.fromX, y: spot.fromY }, { x: spot.tipX, y: spot.tipY })).toBeGreaterThan(0.05)
  })
})

function inside(rect: { left: number; top: number; right: number; bottom: number }, point: { x: number; y: number }) {
  return point.x >= rect.left - 0.03 && point.x <= rect.right + 0.03 && point.y >= rect.top - 0.03 && point.y <= rect.bottom + 0.03
}

function arrowHits(rect: { left: number; top: number; right: number; bottom: number }, from: string, to: string) {
  const a = squarePoint(from, 'w')
  const b = squarePoint(to, 'w')
  const speaker = squarePoint('c2', 'w')
  let hits = 0
  for (let step = 0; step <= 8; step += 1) {
    const t = step / 8
    const point = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
    if (Math.hypot(point.x - speaker.x, point.y - speaker.y) < 0.1) continue
    if (inside(rect, point)) hits += 1
  }
  return hits
}

function distanceToSegment(
  point: { x: number; y: number },
  from: { x: number; y: number },
  to: { x: number; y: number },
) {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const length = dx * dx + dy * dy
  const t = length === 0 ? 0 : Math.min(1, Math.max(0, ((point.x - from.x) * dx + (point.y - from.y) * dy) / length))
  return Math.hypot(point.x - (from.x + t * dx), point.y - (from.y + t * dy))
}
