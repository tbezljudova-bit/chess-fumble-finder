import type { ChartPoint } from '../lib/review'

export function EvalChart({
  points,
  onPick,
}: {
  points: ChartPoint[]
  onPick: (ply: number) => void
}) {
  const width = 640
  const height = 220
  const padL = 36
  const padR = 12
  const padT = 16
  const padB = 28
  const innerW = width - padL - padR
  const innerH = height - padT - padB
  const maxX = Math.max(...points.map((point) => point.x), 1)
  const xFor = (move: number) => padL + (move / maxX) * innerW
  const yFor = (wp: number) => padT + ((100 - wp) / 100) * innerH
  const line = points.map((point) => `${xFor(point.x).toFixed(1)},${yFor(point.wp).toFixed(1)}`).join(' ')
  const turning = points.find((point) => point.marker === 'turning')
  const label = turning
    ? `Win probability by move. The turning point is move ${turning.x}, at ${Math.round(turning.wp)} percent.`
    : 'Win probability by move.'

  return (
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} className="h-auto w-full">
      {[0, 50, 100].map((tick) => (
        <g key={tick}>
          <line
            x1={padL}
            x2={width - padR}
            y1={yFor(tick)}
            y2={yFor(tick)}
            stroke={tick === 50 ? '#c45c26' : '#e3d5c0'}
            strokeDasharray={tick === 50 ? '4 4' : undefined}
            strokeWidth="1"
          />
          <text x={0} y={yFor(tick) + 4} fill="#445066" fontSize="16">
            {tick}
          </text>
        </g>
      ))}
      <polyline fill="none" stroke="#1b2430" strokeWidth="2.5" strokeLinejoin="round" points={line} />
      {points.map((point) => (
        <circle
          key={point.ply}
          cx={xFor(point.x)}
          cy={yFor(point.wp)}
          r={point.marker === 'turning' ? 7 : point.marker === 'recovered' ? 5 : 3}
          fill={point.marker === 'turning' ? '#c45c26' : point.marker === 'recovered' ? '#fffdf8' : '#1b2430'}
          stroke={point.marker === 'recovered' ? '#2c6e5a' : point.marker === 'turning' ? '#8d3d12' : 'none'}
          strokeWidth={point.marker === 'none' ? 0 : 2}
          className="cursor-pointer"
          onClick={() => onPick(point.ply)}
        >
          <title>{`Move ${point.x}: ${Math.round(point.wp)}%`}</title>
        </circle>
      ))}
      <text x={padL} y={height - 6} fill="#445066" fontSize="16">
        move
      </text>
      <text x={width - padR} y={height - 6} textAnchor="end" fill="#445066" fontSize="16">
        {Math.round(maxX)}
      </text>
    </svg>
  )
}
