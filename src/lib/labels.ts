import type { MistakeType, Phase } from './types'

const PIECE_NAMES: Record<string, string> = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king',
}

export function pieceName(type: string | null | undefined): string | null {
  if (!type) return null
  return PIECE_NAMES[type] ?? null
}

export function withArticle(noun: string | null, fallback = 'a piece'): string {
  const word = noun ?? fallback
  if (word === 'king' || word.startsWith('the ')) return word === 'king' ? 'the king' : word
  const article = /^[aeiou]/.test(word) ? 'an' : 'a'
  return `${article} ${word}`
}

const SINGULAR: Record<MistakeType, string> = {
  hanging_piece: 'Hanging piece',
  missed_tactic: 'Missed tactic',
  missed_capture: 'Missed capture',
  king_safety: 'King safety',
  pawn_weakness: 'Unforced pawn weakness',
  time_trouble: 'Time trouble',
  positional: 'Positional slip',
}

const PLURAL: Record<MistakeType, string> = {
  hanging_piece: 'hanging pieces',
  missed_tactic: 'missed tactics',
  missed_capture: 'missed captures',
  king_safety: 'king safety slips',
  pawn_weakness: 'unforced pawn weaknesses',
  time_trouble: 'time trouble',
  positional: 'positional slips',
}

const UNDERLYING_PHRASE: Record<MistakeType, string> = {
  hanging_piece: 'a hanging piece',
  missed_tactic: 'a missed tactic',
  missed_capture: 'a missed capture',
  king_safety: 'a king-safety slip',
  pawn_weakness: 'an unforced pawn weakness',
  time_trouble: 'time trouble',
  positional: 'a positional slip',
}

export function mistakeLabel(type: MistakeType): string {
  return SINGULAR[type]
}

export function mistakePlural(type: MistakeType): string {
  return PLURAL[type]
}

export function underlyingPhrase(type: MistakeType): string {
  return UNDERLYING_PHRASE[type]
}

export function phaseLabel(phase: Phase): string {
  if (phase === 'opening') return 'Opening'
  if (phase === 'endgame') return 'Endgame'
  return 'Middlegame'
}
