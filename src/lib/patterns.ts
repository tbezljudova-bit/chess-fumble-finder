import { mistakePlural } from './labels'
import type { MistakeType, Phase } from './types'

export type GameTurningRecord = {
  id: string
  title: string
  playerName: string
  opponent: string
  result: string
  opening: string
  phase: Phase
  mistakeType: MistakeType
  underlying: MistakeType | null
  piece: string | null
  afterCapture: boolean
  timeLeftSec: number | null
  ply: number
  moveNumber: number
  san: string
  fen: string
  wpBefore: number
  wpAfter: number
  pgn: string
}

export type PatternCluster = {
  id: string
  phase: Phase
  mistakeType: MistakeType
  afterCapture: boolean
  count: number
  records: GameTurningRecord[]
}

export type TypeCount = {
  type: MistakeType
  count: number
}

export type PhaseCount = {
  phase: Phase
  count: number
}

export type PatternSummary = {
  headline: string
  totalGames: number
  turningPointGames: number
  featured: PatternCluster | null
  clusters: PatternCluster[]
  byType: TypeCount[]
  byPhase: PhaseCount[]
}

const PHASE_ORDER: Phase[] = ['opening', 'middlegame', 'endgame']

/**
 * Group games by the phase, mistake type, and whether the turning move was
 * tied up with a capture. The headline names the largest group.
 * A group of one is not a pattern.
 */
export function summarizePatterns(records: GameTurningRecord[], totalGames: number): PatternSummary {
  const clusters = buildClusters(records)
  const byType = countTypes(records)
  const byPhase = countPhases(records)
  const base = {
    totalGames,
    turningPointGames: records.length,
    clusters,
    byType,
    byPhase,
  }

  if (totalGames <= 0) {
    return {
      ...base,
      featured: null,
      headline: 'Paste a few games, or fetch a username, to look for a repeated turning point.',
    }
  }
  if (records.length === 0) {
    return {
      ...base,
      featured: null,
      headline:
        'None of these games had a single turning point. The results came from small swings, or from positions that were already lost.',
    }
  }
  if (totalGames === 1) {
    return {
      ...base,
      featured: null,
      headline: 'One game is not enough to call a pattern. Review a few more and the repeated mistake will show up here.',
    }
  }

  const featured = clusters.find((cluster) => cluster.count >= 2) ?? null
  if (!featured) {
    return {
      ...base,
      featured: null,
      headline: 'No repeated pattern yet. These games turned for different reasons.',
    }
  }

  return {
    ...base,
    featured,
    headline: clusterSentence(featured, totalGames),
  }
}

export function clusterSentence(cluster: PatternCluster, totalGames: number): string {
  const usual = usualUnderlying(cluster.records)
  const kind = usual ? `${mistakePlural(cluster.mistakeType)}, usually ${usual}` : mistakePlural(cluster.mistakeType)
  const shaped = cluster.afterCapture ? `${kind} after captures` : kind
  return `Your games most often turn in the ${cluster.phase}, from ${shaped} (${cluster.count} of ${totalGames} games).`
}

function buildClusters(records: GameTurningRecord[]): PatternCluster[] {
  const groups = new Map<string, GameTurningRecord[]>()
  for (const record of records) {
    const key = `${record.phase}|${record.mistakeType}|${record.afterCapture ? '1' : '0'}`
    const list = groups.get(key)
    if (list) list.push(record)
    else groups.set(key, [record])
  }

  const clusters: PatternCluster[] = []
  for (const [key, list] of groups) {
    const [phase, mistakeType, capture] = key.split('|')
    clusters.push({
      id: key,
      phase: phase as Phase,
      mistakeType: mistakeType as MistakeType,
      afterCapture: capture === '1',
      count: list.length,
      records: list,
    })
  }

  clusters.sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count
    if (a.afterCapture !== b.afterCapture) return a.afterCapture ? -1 : 1
    const phaseDelta = PHASE_ORDER.indexOf(a.phase) - PHASE_ORDER.indexOf(b.phase)
    if (phaseDelta !== 0) return phaseDelta
    return a.mistakeType.localeCompare(b.mistakeType)
  })
  return clusters
}

function usualUnderlying(records: GameTurningRecord[]): string | null {
  if (records[0]?.mistakeType !== 'time_trouble') return null
  const counts = new Map<MistakeType, number>()
  for (const record of records) {
    const underlying = record.underlying
    if (!underlying || underlying === 'positional' || underlying === 'time_trouble') continue
    counts.set(underlying, (counts.get(underlying) ?? 0) + 1)
  }
  let best: MistakeType | null = null
  let bestCount = 0
  for (const [type, count] of counts) {
    if (count > bestCount) {
      best = type
      bestCount = count
    }
  }
  if (!best || bestCount * 2 < records.length) return null
  return mistakePlural(best)
}

function countTypes(records: GameTurningRecord[]): TypeCount[] {
  const counts = new Map<MistakeType, number>()
  for (const record of records) counts.set(record.mistakeType, (counts.get(record.mistakeType) ?? 0) + 1)
  return [...counts.entries()]
    .map(([type, count]) => ({ type, count }))
    .sort((a, b) => b.count - a.count || a.type.localeCompare(b.type))
}

function countPhases(records: GameTurningRecord[]): PhaseCount[] {
  return PHASE_ORDER.map((phase) => ({
    phase,
    count: records.filter((record) => record.phase === phase).length,
  })).filter((entry) => entry.count > 0)
}
