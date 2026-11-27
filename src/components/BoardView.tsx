import { squareTints } from '../lib/marks'
import { parseUci } from '../lib/uci'
import type { GameReview } from '../lib/review'

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']

export type BoardArrow = { from: string; to: string; color: string }

export function BoardView({
  fen,
  orientation,
  review,
  positionIndex,
  arrows,
}: {
  fen: string
  orientation: 'w' | 'b'
  review: GameReview | null
  positionIndex: number
  /** When set, these arrows replace the fumble arrows. */
  arrows?: BoardArrow[] | null
}) {
  const pieces = piecesFromFen(fen)
  const ranks = orientation === 'w' ? [8, 7, 6, 5, 4, 3, 2, 1] : [1, 2, 3, 4, 5, 6, 7, 8]
  const files = orientation === 'w' ? FILES : [...FILES].reverse()
  const drawn = arrows ?? fumbleArrows(review, positionIndex)
  const tints = squareTints(drawn)

  return (
    <div className="board-wrap">
      <div className="board">
        {ranks.map((rank, row) =>
          files.map((file, column) => {
            const square = `${file}${rank}`
            const piece = pieces.get(square)
            const light = (file.charCodeAt(0) - 97 + rank) % 2 === 0
            const showRank = column === 0
            const showFile = row === ranks.length - 1
            const tint = tints.get(square)
            return (
              <div key={square} className={`sq ${light ? 'light' : 'dark'}${tint ? ` hl-${tint}` : ''}`}>
                {showRank ? <span className="coord rank">{rank}</span> : null}
                {showFile ? <span className="coord file">{file}</span> : null}
                {piece ? <img src={`${import.meta.env.BASE_URL}pieces/${piece}.svg`} alt="" /> : null}
              </div>
            )
          }),
        )}
      </div>
      {drawn.length > 0 ? (
        <svg className="arrows" viewBox="0 0 8 8" width="100%" height="100%" preserveAspectRatio="none" aria-hidden="true">
          {/* No SVG filter. iOS Safari drops filtered arrows when the board is scaled. */}
          {drawn.map((arrow) => (
            <Arrow key={`${arrow.color}-${arrow.from}${arrow.to}`} from={arrow.from} to={arrow.to} orientation={orientation} color={arrow.color} />
          ))}
        </svg>
      ) : null}
    </div>
  )
}

function fumbleArrows(review: GameReview | null, positionIndex: number): BoardArrow[] {
  const turning = review?.decision.turningPoint ?? null
  if (!turning || positionIndex !== turning.ply - 1) return []
  const played = review?.game.moves[turning.ply - 1]
  const best = parseUci(turning.bestUci)
  const arrows: BoardArrow[] = []
  if (played) arrows.push({ from: played.from, to: played.to, color: '#E0564C' })
  if (best) arrows.push({ from: best.from, to: best.to, color: '#9AD94F' })
  return arrows
}

function Arrow({
  from,
  to,
  orientation,
  color,
}: {
  from: string
  to: string
  orientation: 'w' | 'b'
  color: string
}) {
  const start = center(from, orientation)
  const end = center(to, orientation)
  const dx = end.x - start.x
  const dy = end.y - start.y
  const length = Math.hypot(dx, dy) || 1
  const ux = dx / length
  const uy = dy / length
  const tail = { x: start.x + ux * 0.32, y: start.y + uy * 0.32 }
  const tip = { x: end.x - ux * 0.08, y: end.y - uy * 0.08 }
  const base = { x: tip.x - ux * 0.42, y: tip.y - uy * 0.42 }
  const px = -uy * 0.22
  const py = ux * 0.22
  const shaft = `M ${tail.x.toFixed(3)} ${tail.y.toFixed(3)} L ${base.x.toFixed(3)} ${base.y.toFixed(3)}`
  const head = `M ${tip.x.toFixed(3)} ${tip.y.toFixed(3)} L ${(base.x + px).toFixed(3)} ${(base.y + py).toFixed(3)} L ${(base.x - px).toFixed(3)} ${(base.y - py).toFixed(3)} Z`
  return (
    <g>
      <path d={shaft} fill="none" stroke="#1c1916" strokeWidth="0.28" strokeLinecap="butt" />
      <path d={shaft} fill="none" stroke={color} strokeWidth="0.2" strokeLinecap="butt" />
      <path d={head} fill={color} stroke="#1c1916" strokeWidth="0.04" strokeLinejoin="round" />
    </g>
  )
}

function center(square: string, orientation: 'w' | 'b') {
  const file = square.charCodeAt(0) - 97
  const rank = Number(square[1]) - 1
  const x = orientation === 'w' ? file + 0.5 : 7 - file + 0.5
  const y = orientation === 'w' ? 7 - rank + 0.5 : rank + 0.5
  return { x, y }
}

function piecesFromFen(fen: string): Map<string, string> {
  const map = new Map<string, string>()
  const rows = fen.split(' ')[0]?.split('/') ?? []
  rows.forEach((row, rankIndex) => {
    let file = 0
    for (const char of row) {
      if (char >= '1' && char <= '8') {
        file += Number(char)
        continue
      }
      const color = char === char.toUpperCase() ? 'w' : 'b'
      const square = `${FILES[file] ?? 'a'}${8 - rankIndex}`
      map.set(square, `${color}${char.toUpperCase()}`)
      file += 1
    }
  })
  return map
}
