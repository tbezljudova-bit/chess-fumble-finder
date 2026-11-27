import { describe, expect, it } from 'vitest'
import type { EvalPoint, PlayerMoveInput } from './types'
import { findTurningPoint, playerWinPercent } from './turningPoint'
import { WIN_PERCENT_K, mateWhiteWinPercent, whiteWinPercent } from './winprob'

function point(ply: number, cpWhite: number | null, mateWhite: number | null = null): EvalPoint {
  return { ply, cpWhite, mateWhite, bestUci: 'e2e4' }
}

function move(ply: number, san = `m${ply}`): PlayerMoveInput {
  return {
    ply,
    moveNumber: Math.ceil(ply / 2),
    san,
    uci: 'a2a3',
    fenBefore: 'start',
    fenAfter: 'after',
  }
}

describe('win probability', () => {
  it('is 50 at an equal evaluation and symmetric around it', () => {
    expect(whiteWinPercent(0)).toBeCloseTo(50, 5)
    expect(whiteWinPercent(120) + whiteWinPercent(-120)).toBeCloseTo(100, 5)
    expect(whiteWinPercent(100)).toBeGreaterThan(58)
    expect(whiteWinPercent(100)).toBeLessThan(60)
  })

  it('treats mate as a decided position', () => {
    expect(mateWhiteWinPercent(1)).toBeGreaterThan(97)
    expect(mateWhiteWinPercent(-1)).toBeLessThan(3)
    expect(playerWinPercent(null, -2, 'w')).toBeLessThan(5)
    expect(playerWinPercent(null, -2, 'b')).toBeGreaterThan(95)
  })
})

describe('findTurningPoint', () => {
  it('finds no turning point in a flat game', () => {
    const evals = [0, 1, 2, 3, 4].map((ply) => point(ply, 10))
    const decision = findTurningPoint(evals, [move(1), move(3)], 'w')
    expect(decision.turningPoint).toBeNull()
    expect(decision.sharpestReason).toBe('too_small')
  })

  it('selects the drop that never comes back, not a larger drop that recovers', () => {
    const evals = [
      point(0, 30),
      point(1, -350),
      point(2, -300),
      point(3, 20),
      point(4, 10),
      point(5, -280),
      point(6, -260),
    ]
    const decision = findTurningPoint(evals, [move(1, 'Qh5'), move(3, 'Nf3'), move(5, 'Bxf7')], 'w')
    expect(decision.turningPoint?.ply).toBe(5)
    expect(decision.turningPoint?.san).toBe('Bxf7')
    expect(decision.scored.find((item) => item.ply === 1)?.recovered).toBe(true)
    expect(decision.turningPoint?.irreversible).toBeGreaterThan(8)
  })

  it('ignores the opponent and keeps Black perspective', () => {
    const evals = [
      point(0, 0),
      point(1, 20),
      point(2, 400),
      point(3, 380),
      point(4, 420),
    ]
    const decision = findTurningPoint(evals, [move(2, 'Qd5')], 'b')
    expect(decision.turningPoint?.ply).toBe(2)
    expect(decision.turningPoint?.drop).toBeGreaterThan(20)
    const whiteView = findTurningPoint(evals, [move(1, 'e4')], 'w')
    expect(whiteView.turningPoint).toBeNull()
  })

  it('breaks ties toward the earlier move when the irreversible loss is equal', () => {
    const cpFor = (wp: number) => -Math.log(100 / wp - 1) / WIN_PERCENT_K
    const evals = [
      point(0, cpFor(62)),
      point(1, cpFor(48)),
      point(2, cpFor(48)),
      point(3, cpFor(34)),
      point(4, cpFor(34)),
    ]
    const decision = findTurningPoint(evals, [move(1, 'a3'), move(3, 'h3')], 'w')
    expect(decision.scored[0]?.irreversible).toBeCloseTo(14, 1)
    expect(decision.scored[1]?.irreversible).toBeCloseTo(14, 1)
    expect(decision.turningPoint?.ply).toBe(1)
  })

  it('does not call an already lost position the turning point', () => {
    const evals = [point(0, -500), point(1, -900), point(2, -880)]
    const decision = findTurningPoint(evals, [move(1, 'Ke2')], 'w')
    expect(decision.turningPoint).toBeNull()
    expect(decision.sharpestReason).toBe('already_lost')
    expect(playerWinPercent(-500, null, 'w')).toBeLessThan(30)
  })

  it('prefers a competitive hinge over a bigger collapse once the game is lost', () => {
    const cpFor = (wp: number) => -Math.log(100 / wp - 1) / WIN_PERCENT_K
    const evals = [
      point(0, cpFor(55)),
      point(1, cpFor(42)),
      point(2, cpFor(22)),
      point(3, cpFor(8)),
      point(4, cpFor(8)),
    ]
    const decision = findTurningPoint(evals, [move(1, 'f4'), move(3, 'Qh5')], 'w')
    expect(decision.turningPoint?.ply).toBe(1)
    expect(decision.turningPoint && decision.turningPoint.wpBefore).toBeGreaterThanOrEqual(30)
    expect(decision.scored.find((item) => item.ply === 3)?.wpBefore).toBeLessThan(30)
  })

  it('treats a mate on the last move as unrecovered', () => {
    const evals = [point(0, 0), point(1, null, -1)]
    const decision = findTurningPoint(evals, [move(1, 'Qxf7')], 'w')
    expect(decision.turningPoint?.ply).toBe(1)
    expect(decision.turningPoint?.wpAfter).toBeLessThan(3)
  })
})
