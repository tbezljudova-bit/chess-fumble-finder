import { describe, expect, it } from 'vitest'
import { clusterSentence, summarizePatterns, type GameTurningRecord } from './patterns'
import type { MistakeType, Phase } from './types'

function record(partial: Partial<GameTurningRecord> & Pick<GameTurningRecord, 'id' | 'mistakeType' | 'phase'>): GameTurningRecord {
  return {
    title: partial.id,
    playerName: 'Jordan Hale',
    opponent: 'Opponent',
    result: '0-1',
    opening: 'Italian Game',
    underlying: null,
    piece: 'queen',
    afterCapture: false,
    timeLeftSec: 180,
    ply: 24,
    moveNumber: 12,
    san: 'Qd5',
    fen: '8/8/8/8/8/8/8/8 w - - 0 12',
    wpBefore: 52,
    wpAfter: 28,
    pgn: '1. e4 e5',
    ...partial,
  }
}

describe('summarizePatterns', () => {
  it('names the middlegame hanging-piece cluster in the headline', () => {
    const hanging = Array.from({ length: 6 }, (_, index) =>
      record({
        id: `h${index}`,
        mistakeType: 'hanging_piece',
        phase: 'middlegame',
        afterCapture: true,
      }),
    )
    const tactics = Array.from({ length: 3 }, (_, index) =>
      record({ id: `t${index}`, mistakeType: 'missed_tactic', phase: 'middlegame', piece: 'knight' }),
    )
    const king = Array.from({ length: 2 }, (_, index) =>
      record({ id: `k${index}`, mistakeType: 'king_safety', phase: 'opening', piece: 'king' }),
    )
    const summary = summarizePatterns([...hanging, ...tactics, ...king], 15)
    expect(summary.headline).toBe(
      'Your games most often turn in the middlegame, from hanging pieces after captures (6 of 15 games).',
    )
    expect(summary.featured?.records).toHaveLength(6)
    expect(summary.turningPointGames).toBe(11)
    expect(summary.byType[0]).toEqual({ type: 'hanging_piece', count: 6 })
    expect(summary.byPhase.find((entry) => entry.phase === 'middlegame')?.count).toBe(9)
  })

  it('says when games turned for different reasons', () => {
    const summary = summarizePatterns(
      [
        record({ id: 'a', mistakeType: 'hanging_piece', phase: 'middlegame' }),
        record({ id: 'b', mistakeType: 'missed_capture', phase: 'endgame' }),
        record({ id: 'c', mistakeType: 'king_safety', phase: 'opening' }),
      ],
      4,
    )
    expect(summary.featured).toBeNull()
    expect(summary.headline).toBe('No repeated pattern yet. These games turned for different reasons.')
  })

  it('refuses to call one game a pattern', () => {
    const summary = summarizePatterns(
      [record({ id: 'only', mistakeType: 'pawn_weakness', phase: 'endgame', afterCapture: true })],
      1,
    )
    expect(summary.headline).toMatch(/One game is not enough/)
    expect(summary.featured).toBeNull()
  })

  it('covers a set with no turning points', () => {
    const summary = summarizePatterns([], 5)
    expect(summary.headline).toMatch(/None of these games had a single turning point/)
    expect(summary.totalGames).toBe(5)
  })

  it('breaks equal clusters toward captures, then the earlier phase', () => {
    const summary = summarizePatterns(
      [
        record({ id: 'a', mistakeType: 'missed_capture', phase: 'endgame' }),
        record({ id: 'b', mistakeType: 'missed_capture', phase: 'endgame' }),
        record({ id: 'c', mistakeType: 'king_safety', phase: 'opening', afterCapture: true }),
        record({ id: 'd', mistakeType: 'king_safety', phase: 'opening', afterCapture: true }),
      ],
      4,
    )
    expect(summary.featured?.mistakeType).toBe('king_safety')
    expect(summary.featured?.afterCapture).toBe(true)
  })

  it('mentions the mistake under time trouble when it dominates that cluster', () => {
    const records = Array.from({ length: 4 }, (_, index) =>
      record({
        id: `c${index}`,
        mistakeType: 'time_trouble',
        underlying: 'hanging_piece',
        phase: 'middlegame',
        afterCapture: false,
      }),
    )
    const summary = summarizePatterns(records, 8)
    expect(summary.headline).toBe(
      'Your games most often turn in the middlegame, from time trouble, usually hanging pieces (4 of 8 games).',
    )
    expect(clusterSentence(summary.featured!, 8)).toBe(summary.headline)
  })
})

describe('phase words stay in the clusters', () => {
  it('keeps opening, middlegame, and endgame as separate groups', () => {
    const phases: Phase[] = ['opening', 'middlegame', 'endgame']
    const types: MistakeType[] = ['hanging_piece', 'hanging_piece', 'pawn_weakness']
    const summary = summarizePatterns(
      phases.map((phase, index) =>
        record({
          id: phase,
          phase,
          mistakeType: types[index] ?? 'positional',
          afterCapture: phase === 'middlegame',
        }),
      ),
      3,
    )
    expect(summary.clusters.map((cluster) => cluster.phase).sort()).toEqual(['endgame', 'middlegame', 'opening'])
  })
})
