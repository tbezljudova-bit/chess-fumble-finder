import { explainTurningPoint } from './explain'
import { classifyMistake } from './mistakes'
import { nameForSide, opponentForSide, type ParsedGame } from './pgn'
import { absolutePly, phaseAt } from './phase'
import { findTurningPoint, playerWinPercent } from './turningPoint'
import type { EvalPoint, Explanation, Mistake, ScoredMove, Side, TurningDecision } from './types'
import { continuationMoves } from './line'
import { uciToSan } from './uci'

export type ChartPoint = {
  ply: number
  x: number
  wp: number
  marker: 'none' | 'turning' | 'recovered'
}

export type GameReview = {
  game: ParsedGame
  player: Side
  playerName: string
  opponentName: string
  depth: number
  points: ChartPoint[]
  scored: ScoredMove[]
  decision: TurningDecision
  mistake: Mistake | null
  bestSan: string | null
  /** Engine continuation from the position before the fumble, best move first. */
  betterPv: string[]
  phase: ReturnType<typeof phaseAt> | null
  clockSeconds: number | null
  explanation: Explanation | null
  noTurnText: string | null
}

export function reviewGame(
  game: ParsedGame,
  player: Side,
  evals: EvalPoint[],
  depth: number,
): GameReview {
  const playerMoves = game.moves
    .filter((move) => move.color === player)
    .map((move) => ({
      ply: move.ply,
      moveNumber: move.moveNumber,
      san: move.san,
      uci: move.uci,
      fenBefore: move.fenBefore,
      fenAfter: move.fenAfter,
    }))

  const decision = findTurningPoint(evals, playerMoves, player)
  const turning = decision.turningPoint
  const spotlight =
    turning ?? (decision.sharpest && decision.sharpest.drop > 0 ? decision.sharpest : null)
  const played = spotlight ? game.moves[spotlight.ply - 1] : null
  const previous = played && played.ply > 1 ? game.moves[played.ply - 2] : null

  let mistake: Mistake | null = null
  let bestSan: string | null = null
  let betterPv: string[] = []
  let phase: GameReview['phase'] = null
  let clockSeconds: number | null = null
  let explanation: Explanation | null = null

  if (spotlight && played) {
    bestSan = uciToSan(played.fenBefore, spotlight.bestUci)
    const before = evals.find((point) => point.ply === spotlight.ply - 1)
    betterPv = continuationMoves(spotlight.bestUci, before?.pv ?? [])
    if (turning) {
      const afterCapture = played.captured || Boolean(previous?.captured)
      clockSeconds = played.clockBefore
      mistake = classifyMistake({
        fenBefore: played.fenBefore,
        playedUci: played.uci,
        bestUci: turning.bestUci,
        player,
        clockSeconds,
        baseSeconds: game.baseSeconds,
        afterCapture,
      })
      phase = phaseAt(played.fenBefore)
      const prior = evals.filter((point) => point.ply < turning.ply)
      const priorWps = prior
        .map((point) => playerWinPercent(point.cpWhite, point.mateWhite, player))
        .filter((value): value is number => value !== null)
      explanation = explainTurningPoint({
        moveNumber: turning.moveNumber,
        san: turning.san,
        bestSan,
        wpBefore: turning.wpBefore,
        wpAfter: turning.wpAfter,
        priorPeak: priorWps.length > 0 ? Math.max(...priorWps) : turning.wpBefore,
        priorMin: priorWps.length > 0 ? Math.min(...priorWps) : turning.wpBefore,
        priorCount: priorWps.length,
        mistake,
        phase,
        clockSeconds,
        depth,
      })
    }
  }

  const recoveredPlies = new Set(decision.scored.filter((move) => move.recovered).map((move) => move.ply))
  const points: ChartPoint[] = []
  for (const point of evals) {
    const wp = playerWinPercent(point.cpWhite, point.mateWhite, player)
    if (wp === null) continue
    const fen = point.ply === 0 ? game.startFen : game.moves[point.ply - 1]?.fenAfter
    if (!fen) continue
    points.push({
      ply: point.ply,
      x: absolutePly(fen) / 2,
      wp,
      marker:
        turning?.ply === point.ply ? 'turning' : recoveredPlies.has(point.ply) ? 'recovered' : 'none',
    })
  }

  return {
    game,
    player,
    playerName: nameForSide(game, player),
    opponentName: opponentForSide(game, player),
    depth,
    points,
    scored: decision.scored,
    decision,
    mistake,
    bestSan,
    betterPv,
    phase,
    clockSeconds,
    explanation,
    noTurnText: turning ? null : describeMiss(decision, nameForSide(game, player)),
  }
}

function describeMiss(decision: TurningDecision, playerName: string): string {
  const sharp = decision.sharpest
  if (!sharp || decision.sharpestReason === 'too_small' || decision.sharpestReason === null) {
    return `${playerName}'s game did not hinge on one move. Nothing dropped by 8 or more win-probability points and stayed down.`
  }
  const drop = Math.round(sharp.drop)
  if (decision.sharpestReason === 'recovered') {
    return `The sharpest swing was move ${sharp.moveNumber}, ${sharp.san}, a drop of ${drop} points. It is not the turning point, because the position came back.`
  }
  return `The sharpest swing was move ${sharp.moveNumber}, ${sharp.san}. It is not the turning point, because the position was already below a 30% chance before that move.`
}

export function toRecord(review: GameReview) {
  const turning = review.decision.turningPoint
  if (!turning || !review.mistake || !review.phase) return null
  const played = review.game.moves[turning.ply - 1]
  return {
    id: review.game.id,
    title: `${review.playerName} vs ${review.opponentName}`,
    playerName: review.playerName,
    opponent: review.opponentName,
    result: review.game.result,
    opening: review.game.opening,
    phase: review.phase,
    mistakeType: review.mistake.type,
    underlying: review.mistake.underlying,
    piece: review.mistake.piece,
    afterCapture: review.mistake.afterCapture,
    timeLeftSec: review.clockSeconds,
    ply: turning.ply,
    moveNumber: turning.moveNumber,
    san: turning.san,
    fen: played?.fenBefore ?? turning.fenBefore,
    wpBefore: turning.wpBefore,
    wpAfter: turning.wpAfter,
    pgn: review.game.pgn,
  }
}
