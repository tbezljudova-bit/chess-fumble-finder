import { formatClockWords } from './clock'
import { underlyingPhrase, withArticle } from './labels'
import type { Explanation, Mistake, Phase } from './types'

export function explainTurningPoint(input: {
  moveNumber: number
  san: string
  bestSan: string | null
  wpBefore: number
  wpAfter: number
  priorPeak: number
  priorMin: number
  priorCount: number
  mistake: Mistake
  phase: Phase
  clockSeconds: number | null
  depth: number
}): Explanation {
  return {
    wentWell: wentWell(input),
    happened: happened(input),
    better: better(input),
    footnote: `Stockfish 19 Lite searched each position at depth ${input.depth}. Win probability uses the public Lichess conversion from centipawns. Mistake types are rules of thumb: a tactic they do not recognize is called a positional slip or a missed capture. Phase here: ${input.phase}.`,
  }
}

function wentWell(input: {
  moveNumber: number
  san: string
  wpBefore: number
  priorPeak: number
  priorMin: number
  priorCount: number
}): string {
  const before = Math.round(input.wpBefore)
  const peak = Math.round(input.priorPeak)
  const floor = Math.round(Math.min(input.priorMin, input.wpBefore))
  if (input.priorCount === 0) {
    return `This was early. Before ${input.san}, your win probability was ${before}%.`
  }
  if (before >= 55) {
    return `Before move ${input.moveNumber} you were better, at about ${before}%. The game up to here had gone your way, peaking at ${peak}%.`
  }
  if (floor >= 40) {
    return `Through move ${input.moveNumber - 1}, the game stayed within reach. Your win probability held between ${floor}% and ${peak}%, and it was ${before}% when this move came up.`
  }
  return `You reached move ${input.moveNumber} with about a ${before}% chance. It was still a game.`
}

function happened(input: {
  moveNumber: number
  san: string
  wpBefore: number
  wpAfter: number
  mistake: Mistake
  clockSeconds: number | null
}): string {
  const before = Math.round(input.wpBefore)
  const after = Math.round(input.wpAfter)
  const swing = `Your win probability went from ${before}% to ${after}% and did not come back.`
  const capture = input.mistake.afterCapture
    ? ' It came out of a capture, which is when a loose piece is easy to miss.'
    : ''

  switch (input.mistake.type) {
    case 'hanging_piece':
      return `Move ${input.moveNumber}, ${input.san}, left ${withArticle(input.mistake.piece)} hanging. ${swing}${capture}`
    case 'missed_tactic':
      return `Move ${input.moveNumber}, ${input.san}, missed a tactic${input.mistake.piece ? ` with the ${input.mistake.piece}` : ''}. ${swing}${capture}`
    case 'missed_capture':
      return `Move ${input.moveNumber}, ${input.san}, left a winning capture on the board. ${swing}${capture}`
    case 'king_safety':
      return `Move ${input.moveNumber}, ${input.san}, was a king-safety slip. ${swing}${capture}`
    case 'pawn_weakness':
      return `Move ${input.moveNumber}, ${input.san}, was an unforced pawn weakness. ${swing}${capture}`
    case 'time_trouble': {
      const clock =
        input.clockSeconds !== null ? formatClockWords(input.clockSeconds) : 'very little time'
      const under = input.mistake.underlying
        ? ` Under the clock, it looks like ${underlyingPhrase(input.mistake.underlying)}.`
        : ''
      return `Move ${input.moveNumber}, ${input.san}, was played with ${clock} left. ${swing}${under}`
    }
    default:
      return `Move ${input.moveNumber}, ${input.san}, gave the position away without hanging a piece or missing a simple capture. ${swing}`
  }
}

function better(input: { bestSan: string | null; wpBefore: number; wpAfter: number }): string {
  const before = Math.round(input.wpBefore)
  const after = Math.round(input.wpAfter)
  if (!input.bestSan) return 'The engine did not name a better move for this position.'
  return `The better move was ${input.bestSan}. That keeps the position near ${before}% instead of letting it fall to ${after}%.`
}
