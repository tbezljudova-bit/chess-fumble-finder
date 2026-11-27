export type Side = 'w' | 'b'

export type Phase = 'opening' | 'middlegame' | 'endgame'

export type MistakeType =
  | 'hanging_piece'
  | 'missed_tactic'
  | 'missed_capture'
  | 'king_safety'
  | 'pawn_weakness'
  | 'time_trouble'
  | 'positional'

/** Engine evaluation of one position, from White's point of view. */
export type EvalPoint = {
  ply: number
  cpWhite: number | null
  mateWhite: number | null
  bestUci: string | null
  /** Principal variation from this position, best move first. */
  pv?: string[]
}

export type PlayerMoveInput = {
  ply: number
  moveNumber: number
  san: string
  uci: string
  fenBefore: string
  fenAfter: string
}

export type ScoredMove = PlayerMoveInput & {
  bestUci: string | null
  wpBefore: number
  wpAfter: number
  drop: number
  laterMax: number
  irreversible: number
  decisive: boolean
  recovered: boolean
}

export type SharpestReason = 'too_small' | 'recovered' | 'already_lost'

export type TurningDecision = {
  turningPoint: ScoredMove | null
  sharpest: ScoredMove | null
  sharpestReason: SharpestReason | null
  scored: ScoredMove[]
}

export type Mistake = {
  type: MistakeType
  underlying: MistakeType | null
  piece: string | null
  afterCapture: boolean
  detail: string
}

export type Explanation = {
  wentWell: string
  happened: string
  better: string
  footnote: string
}
