const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function formatGameDate(date: string | null, endTime: number | null): string {
  if (endTime) {
    const value = new Date(endTime * 1000)
    return `${value.getUTCDate()} ${MONTHS[value.getUTCMonth()]} ${value.getUTCFullYear()}`
  }
  const match = date ? /^(\d{4})\.(\d{2})\.(\d{2})/.exec(date) : null
  if (!match) return 'Undated'
  const month = MONTHS[Number(match[2]) - 1]
  if (!month) return date ?? 'Undated'
  return `${Number(match[3])} ${month} ${match[1]}`
}

export function formatClockControl(timeControl: string | null, timeClass: string | null): string {
  const klass = timeClass ? timeClass.charAt(0).toUpperCase() + timeClass.slice(1) : null
  if (!timeControl || timeControl === '-' || timeControl === '?') return klass ?? 'Untimed'
  if (timeControl.includes('/')) return 'Daily'
  const match = /^(\d+)(?:\+(\d+))?$/.exec(timeControl)
  if (!match) return [klass, timeControl].filter(Boolean).join(' ')
  const seconds = Number(match[1])
  const base = seconds % 60 === 0 ? String(seconds / 60) : `${seconds}s`
  const clock = `${base}+${match[2] ?? '0'}`
  return klass ? `${klass} ${clock}` : clock
}

const PLAYER_RESULTS: Record<string, string> = {
  win: 'Win',
  checkmated: 'Checkmated',
  resigned: 'Resigned',
  timeout: 'Lost on time',
  abandoned: 'Abandoned',
  agreed: 'Draw agreed',
  repetition: 'Repetition',
  stalemate: 'Stalemate',
  insufficient: 'Insufficient material',
  timevsinsufficient: 'Draw',
  '50move': 'Fifty-move draw',
  lose: 'Loss',
}

export function resultLabel(playerResult: string | null, pgnResult: string, playerIsWhite: boolean): string {
  if (playerResult && PLAYER_RESULTS[playerResult]) return PLAYER_RESULTS[playerResult]
  if (pgnResult === '1/2-1/2') return 'Draw'
  if (pgnResult === '*') return 'Unfinished'
  if (playerIsWhite ? pgnResult === '1-0' : pgnResult === '0-1') return 'Win'
  if (playerIsWhite ? pgnResult === '0-1' : pgnResult === '1-0') return 'Loss'
  return pgnResult
}

const LOSS_RESULTS = new Set(['checkmated', 'resigned', 'timeout', 'abandoned', 'lose'])

export function isLossResult(playerResult: string | null, pgnResult: string, playerIsWhite: boolean): boolean {
  if (playerResult) return LOSS_RESULTS.has(playerResult)
  if (pgnResult === '1/2-1/2' || pgnResult === '*') return false
  return playerIsWhite ? pgnResult === '0-1' : pgnResult === '1-0'
}

export function howLost(playerResult: string | null): string {
  switch (playerResult) {
    case 'checkmated':
      return 'Checkmated'
    case 'resigned':
      return 'Resigned'
    case 'timeout':
      return 'Lost on time'
    case 'abandoned':
      return 'Abandoned'
    default:
      return 'Lost'
  }
}

export function resultTone(label: string): 'win' | 'loss' | 'draw' {
  if (label === 'Win') return 'win'
  if (label === 'Draw' || label === 'Draw agreed' || label === 'Repetition' || label === 'Stalemate' || label === 'Insufficient material' || label === 'Fifty-move draw' || label === 'Unfinished') {
    return 'draw'
  }
  return 'loss'
}

export function archiveMonthLabel(url: string): string {
  const match = /(\d{4})\/(\d{2})$/.exec(url)
  if (!match) return 'an archive'
  const month = MONTHS[Number(match[2]) - 1]
  return month ? `${month} ${match[1]}` : url
}
