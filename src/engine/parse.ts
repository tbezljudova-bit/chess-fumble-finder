export type InfoScore = {
  depth: number
  cp: number | null
  mate: number | null
  pv: string[]
}

/** Parse a Stockfish `info` line. Ignores bound-only scores. */
export function parseInfo(line: string): InfoScore | null {
  if (!line.startsWith('info ') || !line.includes(' score ')) return null
  if (line.includes(' score lowerbound') || line.includes(' score upperbound')) return null
  const depthMatch = / depth (\d+)/.exec(line)
  if (!depthMatch) return null
  const cpMatch = / score cp (-?\d+)/.exec(line)
  const mateMatch = / score mate (-?\d+)/.exec(line)
  const pvMatch = / pv (.+)$/.exec(line)
  return {
    depth: Number(depthMatch[1]),
    cp: cpMatch ? Number(cpMatch[1]) : null,
    mate: mateMatch ? Number(mateMatch[1]) : null,
    pv: pvMatch ? pvMatch[1].trim().split(/\s+/) : [],
  }
}

/** Stockfish scores are from the side to move. Flip them onto White. */
export function toWhite(
  fen: string,
  cp: number | null,
  mate: number | null,
): { cpWhite: number | null; mateWhite: number | null } {
  const side = fen.split(' ')[1] === 'b' ? -1 : 1
  return {
    cpWhite: cp === null ? null : cp * side,
    mateWhite: mate === null ? null : mate * side,
  }
}
