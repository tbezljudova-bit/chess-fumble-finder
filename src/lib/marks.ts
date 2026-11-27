export type SquareTint = 'played' | 'best' | 'both'

const PLAYED = '#e0564c'

/** Tint the from and to squares of each arrow. The color is painted on the square itself, so it stays visible when an SVG overlay does not. */
export function squareTints(arrows: { from: string; to: string; color: string }[]): Map<string, SquareTint> {
  const marks = new Map<string, SquareTint>()
  for (const arrow of arrows) {
    const kind: SquareTint = arrow.color.toLowerCase() === PLAYED ? 'played' : 'best'
    for (const square of [arrow.from, arrow.to]) {
      const current = marks.get(square)
      if (!current) marks.set(square, kind)
      else if (current !== kind) marks.set(square, 'both')
    }
  }
  return marks
}
