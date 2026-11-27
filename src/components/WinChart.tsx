import type { MouseEvent } from 'react'
import type { ChartPoint } from '../lib/review'

export function WinChart({
  points,
  turningPly,
  before,
  after,
  moveNumber,
  onPick,
}: {
  points: ChartPoint[]
  turningPly: number | null
  before: number | null
  after: number | null
  moveNumber: number | null
  onPick: (ply: number) => void
}) {
  if (points.length === 0) return null
  const width = 520
  const height = 100
  const padL = 28
  const padR = 8
  const padT = 14
  const padB = 18
  const innerW = width - padL - padR
  const innerH = height - padT - padB
  const maxX = Math.max(...points.map((point) => point.x), 1)
  const xFor = (move: number) => padL + (move / maxX) * innerW
  const yFor = (wp: number) => padT + ((100 - wp) / 100) * innerH
  const split = turningPly === null ? -1 : points.findIndex((point) => point.ply === turningPly)
  const green = split > 0 ? points.slice(0, split) : points
  const red = split > 0 ? points.slice(split - 1) : []
  const line = (series: ChartPoint[]) => series.map((point) => `${xFor(point.x).toFixed(2)},${yFor(point.wp).toFixed(2)}`).join(' ')
  const area =
    green.length > 0
      ? `M ${line(green).replace(/ /g, ' L ')} L ${xFor(green[green.length - 1]?.x ?? 0).toFixed(2)},${(height - padB).toFixed(2)} L ${xFor(green[0]?.x ?? 0).toFixed(2)},${(height - padB).toFixed(2)} Z`
      : ''
  const gold = split > 0 ? points[split - 1] : null
  const dropped = split > 0 ? points[split] : null

  function diamond(x: number, y: number, radius: number) {
    return `${x},${y - radius} ${x + radius},${y} ${x},${y + radius} ${x - radius},${y}`
  }

function pick(event: MouseEvent<SVGSVGElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    const x = ((event.clientX - rect.left) / rect.width) * width
    let best = points[0]
    let bestDistance = Number.POSITIVE_INFINITY
    for (const point of points) {
      const distance = Math.abs(xFor(point.x) - x)
      if (distance < bestDistance) {
        best = point
        bestDistance = distance
      }
    }
    if (best) onPick(best.ply)
  }

  return (
    <div className="chart-card">
      <div className="chart-head">
        <div className="label">Win chance</div>
        {before !== null && after !== null && moveNumber !== null ? (
          <div className="drop">
            {before}% to {after}% on move {moveNumber}
          </div>
        ) : (
          <div className="drop quiet">No single drop</div>
        )}
      </div>
      <div className="chart-plot">
        <div className="y50">50%</div>
        <svg className="chart-svg" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" onClick={pick} role="img" aria-label="Win chance across the game. Click a point to jump to that move.">
          <line x1={padL} y1={yFor(50)} x2={width - padR} y2={yFor(50)} stroke="#5A5752" strokeWidth="1" strokeDasharray="3 5" />
          {area ? <path d={area} fill="#81B64C" fillOpacity="0.22" /> : null}
          {green.length > 1 ? (
            <polyline fill="none" stroke="#81B64C" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" points={line(green)} />
          ) : null}
          {red.length > 1 ? (
            <polyline fill="none" stroke="#E0564C" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" points={line(red)} />
          ) : null}
          {gold && dropped ? (
            <line x1={xFor(gold.x)} y1={padT} x2={xFor(gold.x)} y2={height - padB} stroke="#E0564C" strokeOpacity="0.35" strokeWidth="1.2" />
          ) : null}
          {gold ? <circle cx={xFor(gold.x)} cy={yFor(gold.wp)} r="4.2" fill="#E8C36A" stroke="#262421" strokeWidth="1.6" /> : null}
          {gold ? <polygon points={diamond(xFor(gold.x), yFor(gold.wp) - 10, 3.6)} fill="#E8C36A" stroke="#262421" strokeWidth="0.8" /> : null}
          {dropped ? <circle cx={xFor(dropped.x)} cy={yFor(dropped.wp)} r="4.2" fill="#E0564C" stroke="#262421" strokeWidth="1.6" /> : null}
        </svg>
          {gold ? (
            <span className="chart-dot gold" style={{ left: `${(xFor(gold.x) / width) * 100}%`, top: `${(yFor(gold.wp) / height) * 100}%` }} />
          ) : null}
          {dropped ? (
            <span className="chart-dot red" style={{ left: `${(xFor(dropped.x) / width) * 100}%`, top: `${(yFor(dropped.wp) / height) * 100}%` }} />
          ) : null}
          {gold && moveNumber !== null ? (
            <div className="fumble-mark" style={{ left: `${(xFor(gold.x) / width) * 100}%` }}>
              {moveNumber}
            </div>
          ) : null}
      </div>
    </div>
  )
}
