import { useEffect, useRef, useState } from 'react'
import type { SpeechSpot } from '../lib/speech'

export function SpeechBubble({
  joke,
  spot,
  pieceX,
  pieceY,
  docked,
  onAnother,
}: {
  joke: string
  spot: SpeechSpot | null
  pieceX: number
  pieceY: number
  /** Sit above the board instead of on a square. Used when the piece is off the board. */
  docked: boolean
  onAnother: () => void
}) {
  const bubbleRef = useRef<HTMLDivElement>(null)
  const [tail, setTail] = useState<string | null>(spot && !docked ? tailPoints(spot) : null)

  useEffect(() => {
    if (docked || !spot) return
    const bubble = bubbleRef.current
    const stage = bubble?.closest('.board-stage')
    if (!bubble || !stage) return
    const measure = () => {
      const stageBox = stage.getBoundingClientRect()
      const box = bubble.getBoundingClientRect()
      if (stageBox.width === 0 || stageBox.height === 0) return
      const rect = {
        left: (box.left - stageBox.left) / stageBox.width,
        top: (box.top - stageBox.top) / stageBox.height,
        right: (box.right - stageBox.left) / stageBox.width,
        bottom: (box.bottom - stageBox.top) / stageBox.height,
      }
      const piece = { x: pieceX, y: pieceY }
      const dx0 = rect.left + (rect.right - rect.left) / 2 - piece.x
      const aside = dx0 >= 0 ? 0.05 : -0.05
      const from = {
        x: Math.min(rect.right, Math.max(rect.left, piece.x + aside)),
        y: Math.min(rect.bottom, Math.max(rect.top, piece.y)),
      }
      const dx = from.x - piece.x
      const dy = from.y - piece.y
      const length = Math.hypot(dx, dy) || 1
      const tip = {
        x: piece.x + (dx / length) * 0.08,
        y: piece.y + (dy / length) * 0.08,
      }
      setTail(pointer(from, tip))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(bubble)
    return () => observer.disconnect()
  }, [docked, joke, pieceX, pieceY, spot])

  return (
    <>
      {tail && !docked ? (
        <svg className="speech-tail" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <filter id="speech-tail-shadow" x="-30%" y="-30%" width="160%" height="160%">
              <feDropShadow dx="0" dy="0.3" stdDeviation="0.45" floodColor="#1A1612" floodOpacity="0.45" />
            </filter>
          </defs>
          <polygon points={tail} fill="#F7F1E6" stroke="#CDB892" strokeWidth="0.7" strokeLinejoin="round" filter="url(#speech-tail-shadow)" />
        </svg>
      ) : null}
      <div
        ref={bubbleRef}
        className={`speech${docked ? ' docked' : ''}`}
        data-dock={spot?.dock ?? 'above'}
        style={{
          ['--left' as string]: String(spot?.left ?? 0.04),
          ['--top' as string]: String(spot?.top ?? 0.04),
          ['--piece-x' as string]: `${pieceX * 100}%`,
          ['--piece-y' as string]: `${pieceY * 100}%`,
        }}
      >
        <p>{joke}</p>
        <button type="button" className="speech-refresh" aria-label="Another joke" title="Another joke" onClick={onAnother}>
          <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M13.2 8a5.2 5.2 0 1 1-1.5-3.6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M13.5 2.4V5.6H10.3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
    </>
  )
}

function tailPoints(spot: SpeechSpot): string {
  return pointer({ x: spot.fromX, y: spot.fromY }, { x: spot.tipX, y: spot.tipY })
}

function pointer(from: { x: number; y: number }, tip: { x: number; y: number }): string {
  const dx = tip.x - from.x
  const dy = tip.y - from.y
  const length = Math.hypot(dx, dy) || 1
  const px = (-dy / length) * 0.028
  const py = (dx / length) * 0.028
  const baseA = `${((from.x + px) * 100).toFixed(2)},${((from.y + py) * 100).toFixed(2)}`
  const baseB = `${((from.x - px) * 100).toFixed(2)},${((from.y - py) * 100).toFixed(2)}`
  const end = `${(tip.x * 100).toFixed(2)},${(tip.y * 100).toFixed(2)}`
  return `${baseA} ${baseB} ${end}`
}
