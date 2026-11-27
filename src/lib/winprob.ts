/**
 * Win probability for White, 0 to 100, from a White-relative centipawn eval.
 *
 * This is the public Lichess conversion:
 * https://github.com/lichess-org/lila/blob/master/modules/analyse/src/main/WinPercent.scala
 *
 *   win% = 100 / (1 + e^(-0.00368208 * cp))
 *
 * 0cp is 50%. About +100cp is 59%. About -100cp is 41%.
 * A drop of 8 points near equality is roughly a pawn or more.
 */
export const WIN_PERCENT_K = 0.00368208

export function whiteWinPercent(cpWhite: number): number {
  const wp = 100 / (1 + Math.exp(-WIN_PERCENT_K * cpWhite))
  return clamp(wp, 0, 100)
}

/**
 * Mate scores sit at the edge of the curve so a forced mate reads as decided,
 * while mate-in-1 and a long mate are not identical.
 * Positive mateWhite means White forces mate.
 */
export function mateWhiteWinPercent(mateWhite: number): number {
  if (mateWhite > 0) return clamp(100 - mateWhite * 0.15, 97, 99.7)
  if (mateWhite < 0) return clamp(Math.abs(mateWhite) * 0.15, 0.3, 3)
  return 50
}

export function evalToWhiteWinPercent(
  cpWhite: number | null,
  mateWhite: number | null,
): number | null {
  if (mateWhite !== null && mateWhite !== 0) return mateWhiteWinPercent(mateWhite)
  if (cpWhite === null) return null
  return whiteWinPercent(cpWhite)
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}
