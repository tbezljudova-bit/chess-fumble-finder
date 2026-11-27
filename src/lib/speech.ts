export type SpeechSpot = {
  /** Bubble box, fractions of the board. Width and height are fixed by the layout. */
  left: number
  top: number
  /** Where the tail leaves the bubble, and where it points, just short of the piece. */
  fromX: number
  fromY: number
  tipX: number
  tipY: number
  /** Off the board on a narrow screen, toward the nearer edge. */
  dock: 'above' | 'below'
}

const WIDTH = 0.44
const HEIGHT = 0.3

/** Square of the piece that played the fumble, in the position on screen. */
export function fumblePieceSquare(
  moves: { from: string; to: string }[],
  fumblePly: number,
  positionIndex: number,
): string | null {
  const played = moves[fumblePly - 1]
  if (!played) return null
  if (positionIndex < fumblePly) return played.from
  let square: string | null = played.to
  for (let ply = fumblePly; ply < positionIndex; ply += 1) {
    const later = moves[ply]
    if (!later || !square) return square
    if (later.from === square) square = later.to
    else if (later.to === square) return null
  }
  return square
}

export function squaresInFen(fen: string): string[] {
  const squares: string[] = []
  const rows = fen.split(' ')[0]?.split('/') ?? []
  rows.forEach((row, rankIndex) => {
    let file = 0
    for (const char of row) {
      if (char >= '1' && char <= '8') {
        file += Number(char)
        continue
      }
      const name = `${String.fromCharCode(97 + file)}${8 - rankIndex}`
      squares.push(name)
      file += 1
    }
  })
  return squares
}

/** Board coordinates, origin at the top left, in 0 to 1. */
export function squarePoint(square: string, orientation: 'w' | 'b'): { x: number; y: number } {
  const file = square.charCodeAt(0) - 97
  const rank = Number(square[1]) - 1
  return {
    x: (orientation === 'w' ? file + 0.5 : 7.5 - file) / 8,
    y: (orientation === 'w' ? 7.5 - rank : rank + 0.5) / 8,
  }
}

type Point = { x: number; y: number }
type Rect = { left: number; top: number; right: number; bottom: number }
type Segment = { a: Point; b: Point }

/**
 * Park the bubble on the board where it misses the other pieces and the
 * arrows, with a tail aimed at the fumbling piece.
 */
export function placeSpeech(
  square: string,
  orientation: 'w' | 'b',
  arrows: { from: string; to: string }[],
  occupied: string[],
): SpeechSpot {
  const piece = squarePoint(square, orientation)
  const blockers = occupied.filter((name) => name !== square).map((name) => squarePoint(name, orientation))
  const segments = arrows.map((arrow) => ({
    a: squarePoint(arrow.from, orientation),
    b: squarePoint(arrow.to, orientation),
  }))
  let best: { left: number; top: number; penalty: number } | null = null
  for (let top = 0.02; top <= 0.68; top += 0.04) {
    for (let left = 0.02; left <= 0.54; left += 0.04) {
      const rect = { left, top, right: left + WIDTH, bottom: top + HEIGHT }
      if (rect.right > 0.98 || rect.bottom > 0.98) continue
      const penalty = scoreBubble(rect, piece, blockers, segments)
      if (!best || penalty < best.penalty) best = { left, top, penalty }
    }
  }
  const left = best?.left ?? 0.04
  const top = best?.top ?? 0.04
  const rect = { left, top, right: left + WIDTH, bottom: top + HEIGHT }
  const from = closestOnRect(rect, piece)
  const tip = tipShortOfPiece(piece, from)
  return {
    left,
    top,
    fromX: from.x,
    fromY: from.y,
    tipX: tip.x,
    tipY: tip.y,
    dock: piece.y < 0.5 ? 'above' : 'below',
  }
}

function scoreBubble(rect: Rect, piece: Point, blockers: Point[], arrows: Segment[]): number {
  let penalty = 0
  if (contains(rect, piece, 0.02)) penalty += 40
  for (const blocker of blockers) {
    if (contains(rect, blocker, 0.04)) penalty += 30
  }
  for (const arrow of arrows) penalty += samplesNear(arrow, rect, piece) * 5
  const from = closestOnRect(rect, piece)
  const tip = tipShortOfPiece(piece, from)
  penalty += Math.hypot(from.x - tip.x, from.y - tip.y) * 2
  if (segmentHits(from, tip, blockers, 0.05)) penalty += 18
  if (segmentHits(from, tip, arrows.flatMap((arrow) => samples(arrow).filter((point) => Math.hypot(point.x - piece.x, point.y - piece.y) > 0.12)), 0.03)) {
    penalty += 12
  }
  return penalty
}

function contains(rect: Rect, point: Point, pad: number): boolean {
  return point.x >= rect.left - pad && point.x <= rect.right + pad && point.y >= rect.top - pad && point.y <= rect.bottom + pad
}

function closestOnRect(rect: Rect, point: Point): Point {
  return {
    x: Math.min(rect.right, Math.max(rect.left, point.x)),
    y: Math.min(rect.bottom, Math.max(rect.top, point.y)),
  }
}

function tipShortOfPiece(piece: Point, from: Point): Point {
  const dx = from.x - piece.x
  const dy = from.y - piece.y
  const length = Math.hypot(dx, dy) || 1
  return { x: piece.x + (dx / length) * 0.08, y: piece.y + (dy / length) * 0.08 }
}

function samples(arrow: Segment): Point[] {
  const points: Point[] = []
  for (let step = 0; step <= 8; step += 1) {
    const t = step / 8
    points.push({ x: arrow.a.x + (arrow.b.x - arrow.a.x) * t, y: arrow.a.y + (arrow.b.y - arrow.a.y) * t })
  }
  return points
}

function samplesNear(arrow: Segment, rect: Rect, piece: Point): number {
  let hits = 0
  for (const point of samples(arrow)) {
    if (Math.hypot(point.x - piece.x, point.y - piece.y) < 0.1) continue
    if (contains(rect, point, 0.02)) hits += 1
  }
  return hits
}

function segmentHits(from: Point, tip: Point, points: Point[], pad: number): boolean {
  for (const point of points) {
    if (distanceToSegment(point, from, tip) < pad) return true
  }
  return false
}

function distanceToSegment(point: Point, from: Point, to: Point): number {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const length = dx * dx + dy * dy
  if (length === 0) return Math.hypot(point.x - from.x, point.y - from.y)
  const t = Math.min(1, Math.max(0, ((point.x - from.x) * dx + (point.y - from.y) * dy) / length))
  return Math.hypot(point.x - (from.x + t * dx), point.y - (from.y + t * dy))
}
