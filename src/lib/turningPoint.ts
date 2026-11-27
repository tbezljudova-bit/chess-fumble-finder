import type { EvalPoint, PlayerMoveInput, ScoredMove, SharpestReason, Side, TurningDecision } from './types'
import { evalToWhiteWinPercent } from './winprob'

/**
 * The turning point is the analyzed player's move that gave away the most
 * win probability without getting it back.
 *
 * Rule, from that player's point of view:
 * 1. Convert every position to a win probability (0 to 100).
 * 2. For each of the player's moves, measure:
 *      drop = wp(before) - wp(after)
 *      laterMax = the highest win probability on any later ply
 *      irreversible = the part of that drop that never returns
 *        min(drop, max(0, wp(before) - laterMax))
 *    Later moves can make the position worse still. They do not increase
 *    this move's score past its own drop.
 * 3. A drop is decisive at 8 points or more. Near an equal position that is
 *    about a pawn, so ordinary inaccuracies stay off the chart.
 * 4. The position was still a game if wp(before) is at least 30. A further
 *    collapse from an already lost position is not where the game turned.
 * 5. The turning point is the decisive, irreversible move with the largest
 *    irreversible loss. Ties go to the larger raw drop, then to the earlier move.
 * 6. If nothing qualifies, there is no turning point. The sharpest swing is
 *    still reported, with the reason it was rejected.
 */
export const DECISIVE_DROP = 8
export const MIN_IRREVERSIBLE = 8
export const COMPETITIVE_BEFORE = 30

export function playerWinPercent(
  cpWhite: number | null,
  mateWhite: number | null,
  player: Side,
): number | null {
  const white = evalToWhiteWinPercent(cpWhite, mateWhite)
  if (white === null) return null
  return player === 'w' ? white : 100 - white
}

export function findTurningPoint(
  evals: EvalPoint[],
  moves: PlayerMoveInput[],
  player: Side,
): TurningDecision {
  const byPly = new Map(evals.map((point) => [point.ply, point]))
  const scored: ScoredMove[] = []

  for (const move of moves) {
    const before = byPly.get(move.ply - 1)
    const after = byPly.get(move.ply)
    if (!before || !after) continue
    const wpBefore = playerWinPercent(before.cpWhite, before.mateWhite, player)
    const wpAfter = playerWinPercent(after.cpWhite, after.mateWhite, player)
    if (wpBefore === null || wpAfter === null) continue

    const laterWps: number[] = []
    for (const point of evals) {
      if (point.ply <= move.ply) continue
      const wp = playerWinPercent(point.cpWhite, point.mateWhite, player)
      if (wp !== null) laterWps.push(wp)
    }
    const laterMax = laterWps.length > 0 ? Math.max(...laterWps) : wpAfter
    const drop = wpBefore - wpAfter
    const irreversible = drop > 0 ? Math.min(drop, Math.max(0, wpBefore - laterMax)) : 0
    scored.push({
      ...move,
      bestUci: before.bestUci,
      wpBefore,
      wpAfter,
      drop,
      laterMax,
      irreversible,
      decisive: drop >= DECISIVE_DROP,
      recovered: drop >= DECISIVE_DROP && irreversible < MIN_IRREVERSIBLE,
    })
  }

  const candidates = scored.filter(
    (move) =>
      move.drop >= DECISIVE_DROP &&
      move.irreversible >= MIN_IRREVERSIBLE &&
      move.wpBefore >= COMPETITIVE_BEFORE,
  )
  const turningPoint = candidates.slice().sort(compareSwings)[0] ?? null
  const sharpest = scored.slice().sort(compareSwings)[0] ?? null

  return {
    turningPoint,
    sharpest,
    sharpestReason: turningPoint ? null : reasonFor(sharpest),
    scored,
  }
}

function compareSwings(a: ScoredMove, b: ScoredMove): number {
  if (b.irreversible !== a.irreversible) return b.irreversible - a.irreversible
  if (b.drop !== a.drop) return b.drop - a.drop
  return a.ply - b.ply
}

function reasonFor(sharpest: ScoredMove | null): SharpestReason | null {
  if (!sharpest) return null
  if (sharpest.drop < DECISIVE_DROP) return 'too_small'
  if (sharpest.irreversible < MIN_IRREVERSIBLE) return 'recovered'
  if (sharpest.wpBefore < COMPETITIVE_BEFORE) return 'already_lost'
  return null
}
