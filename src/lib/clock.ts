/** Time remaining, in seconds, from a PGN `[%clk h:mm:ss]` or `[%clk m:ss]` comment. */
export function parseClk(comment: string | null | undefined): number | null {
  if (!comment) return null
  const hms = /\[%clk\s+(\d+):(\d+):(\d+(?:\.\d+)?)\]/.exec(comment)
  if (hms) return Number(hms[1]) * 3600 + Number(hms[2]) * 60 + Number(hms[3])
  const ms = /\[%clk\s+(\d+):(\d+(?:\.\d+)?)\]/.exec(comment)
  if (ms) return Number(ms[1]) * 60 + Number(ms[2])
  return null
}

/** Base seconds from a PGN TimeControl such as `600`, `180+2`, or `600+5`. Daily clocks are ignored. */
export function baseSecondsFromTimeControl(timeControl: string | null | undefined): number | null {
  if (!timeControl || timeControl.includes('/') || timeControl === '-' || timeControl === '?') return null
  const match = /^(\d+)/.exec(timeControl.trim())
  if (!match) return null
  const value = Number(match[1])
  return Number.isFinite(value) ? value : null
}

export function formatClock(seconds: number): string {
  const total = Math.max(0, Math.round(seconds))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const secs = total % 60
  if (hours > 0) return `${hours}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
  return `${minutes}:${String(secs).padStart(2, '0')}`
}

export function formatClockWords(seconds: number): string {
  const total = Math.max(0, Math.round(seconds))
  if (total < 60) return total === 1 ? '1 second' : `${total} seconds`
  return formatClock(total)
}
