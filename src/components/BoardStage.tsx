import { useState, type CSSProperties } from 'react'
import { flushSync } from 'react-dom'
import { Chess, type Square } from 'chess.js'
import { Chessboard, type PieceDropHandlerArgs, type SquareHandlerArgs } from 'react-chessboard'
import { getEngine } from '../engine/client'
import { toWhite } from '../engine/parse'
import { phaseLabel, mistakeLabel } from '../lib/labels'
import type { GameReview } from '../lib/review'
import { playerWinPercent } from '../lib/turningPoint'
import { parseUci } from '../lib/uci'
import { Button } from '@/components/ui/button'

type Verdict = 'best' | 'good' | 'miss' | null

export function BoardStage({
  review,
  positionIndex,
  onPosition,
}: {
  review: GameReview
  positionIndex: number
  onPosition: (index: number) => void
}) {
  const [retrying, setRetrying] = useState(false)
  const [attemptFen, setAttemptFen] = useState<string | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [checking, setChecking] = useState(false)
  const [verdict, setVerdict] = useState<Verdict>(null)
  const turning = review.decision.turningPoint
  const last = review.game.moves.length
  const index = Math.min(Math.max(positionIndex, 0), last)
  const atTurning = Boolean(turning && index === turning.ply - 1)
  const baseFen = index === 0 ? review.game.startFen : (review.game.moves[index - 1]?.fenAfter ?? review.game.startFen)
  const fen = retrying ? (attemptFen ?? (turning ? turning.fenBefore : baseFen)) : baseFen
  const played = turning ? review.game.moves[turning.ply - 1] : null
  const best = turning ? parseUci(turning.bestUci) : null
  const showArrows = atTurning && !retrying && played
  const arrows = showArrows
    ? [
        { startSquare: played.from, endSquare: played.to, color: 'rgba(163, 59, 50, 0.9)' },
        ...(best ? [{ startSquare: best.from, endSquare: best.to, color: 'rgba(44, 110, 90, 0.95)' }] : []),
      ]
    : []
  const squareStyles: Record<string, CSSProperties> = {}
  if (selected) squareStyles[selected] = { backgroundColor: 'rgba(196, 92, 38, 0.45)' }

  function leaveRetry(nextIndex?: number) {
    setRetrying(false)
    setAttemptFen(null)
    setSelected(null)
    setVerdict(null)
    setChecking(false)
    if (nextIndex !== undefined) onPosition(nextIndex)
  }

  function startRetry() {
    if (!turning) return
    onPosition(turning.ply - 1)
    setRetrying(true)
    setAttemptFen(null)
    setSelected(null)
    setVerdict(null)
  }

  function legalMove(from: string, to: string): { fen: string; lan: string } | null {
    if (!turning || checking) return null
    if (!isSquare(from) || !isSquare(to)) return null
    const chess = new Chess(fen)
    const moving = chess.get(from)
    if (!moving || moving.color !== review.player) return null
    const promotion = moving.type === 'p' && (to[1] === '8' || to[1] === '1') ? 'q' : undefined
    try {
      const move = chess.move({ from, to, promotion })
      return { fen: chess.fen(), lan: move.lan }
    } catch {
      return null
    }
  }

  async function grade(lan: string, nextFen: string) {
    if (!turning) return
    setChecking(true)
    setVerdict(null)
    try {
      if (lan === turning.bestUci) {
        setVerdict('best')
        return
      }
      const raw = await getEngine().analyze(nextFen, review.depth)
      const white = toWhite(nextFen, raw.cp, raw.mate)
      const wp = playerWinPercent(white.cpWhite, white.mateWhite, review.player)
      setVerdict(wp !== null && wp >= turning.wpBefore - 3 ? 'good' : 'miss')
    } catch {
      setVerdict('miss')
    } finally {
      setChecking(false)
    }
  }

  function onPieceDrop({ sourceSquare, targetSquare }: PieceDropHandlerArgs) {
    if (!retrying || !targetSquare) return false
    const played = legalMove(sourceSquare, targetSquare)
    if (!played) return false
    flushSync(() => {
      setAttemptFen(played.fen)
      setSelected(null)
    })
    void grade(played.lan, played.fen)
    return true
  }

  function onSquareClick({ square }: SquareHandlerArgs) {
    if (!retrying || checking) return
    if (selected) {
      const played = legalMove(selected, square)
      if (!played) {
        const chess = new Chess(fen)
        const piece = isSquare(square) ? chess.get(square) : null
        setSelected(piece && piece.color === review.player ? square : null)
        return
      }
      flushSync(() => {
        setAttemptFen(played.fen)
        setSelected(null)
      })
      void grade(played.lan, played.fen)
      return
    }
    const chess = new Chess(fen)
    const piece = isSquare(square) ? chess.get(square) : null
    setSelected(piece && piece.color === review.player ? square : null)
  }

  const caption = captionFor(review, index, retrying)

  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-2xl border border-line bg-card p-3 shadow-sm">
        <Chessboard
          options={{
            id: 'turning-board',
            position: fen,
            boardOrientation: review.player === 'b' ? 'black' : 'white',
            allowDragging: retrying && !checking,
            canDragPiece: ({ piece }) => retrying && piece.pieceType.startsWith(review.player),
            onPieceDrop,
            onSquareClick,
            arrows,
            squareStyles,
            lightSquareStyle: { backgroundColor: '#f3e6d0' },
            darkSquareStyle: { backgroundColor: '#b57a4a' },
            darkSquareNotationStyle: { color: '#f3e6d0' },
            lightSquareNotationStyle: { color: '#8d3d12' },
            animationDurationInMs: 180,
            boardStyle: { width: '100%', height: '100%' },
          }}
        />
      </div>
      <p className="min-h-10 text-sm leading-5 text-ink-soft">{caption}</p>
      {showArrows ? (
        <p className="text-xs text-ink-soft">Red arrow: the move played. Green arrow: the move Stockfish prefers.</p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" className="h-11 px-3" onClick={() => leaveRetry(0)} aria-label="Start of game">
          Start
        </Button>
        <Button
          variant="outline"
          className="h-11 px-3"
          onClick={() => leaveRetry(Math.max(0, index - 1))}
          aria-label="Previous move"
        >
          Back
        </Button>
        <Button
          variant="outline"
          className="h-11 px-3"
          onClick={() => leaveRetry(Math.min(last, index + 1))}
          aria-label="Next move"
        >
          Forward
        </Button>
        <Button variant="outline" className="h-11 px-3" onClick={() => leaveRetry(last)} aria-label="End of game">
          End
        </Button>
        {turning ? (
          <Button variant="secondary" className="h-11 px-3" onClick={() => leaveRetry(turning.ply - 1)}>
            Turning point
          </Button>
        ) : null}
      </div>
      {turning ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button className="h-11 px-4" onClick={startRetry} disabled={checking}>
            Retry this position
          </Button>
          {retrying ? (
            <Button variant="ghost" className="h-11 px-3" onClick={() => leaveRetry()}>
              Back to the game
            </Button>
          ) : null}
        </div>
      ) : null}
      {checking ? <p className="text-sm text-ink-soft">Checking that move...</p> : null}
      {verdict === 'best' ? <p className="text-sm font-medium text-sage">That is the move.</p> : null}
      {verdict === 'good' ? (
        <p className="text-sm font-medium text-sage">That holds the position too. The engine's first choice was {review.bestSan}.</p>
      ) : null}
      {verdict === 'miss' ? (
        <p className="text-sm font-medium text-loss">
          That still gives the position away. The engine wanted {review.bestSan ?? 'a different move'}.
        </p>
      ) : null}
      {verdict ? (
        <Button
          variant="outline"
          className="h-11 px-3"
          onClick={() => {
            setAttemptFen(null)
            setVerdict(null)
            setSelected(null)
          }}
        >
          Try again
        </Button>
      ) : null}
      {review.mistake && review.phase ? (
        <p className="text-xs uppercase tracking-wide text-ink-soft">
          {mistakeLabel(review.mistake.type)} · {phaseLabel(review.phase)}
        </p>
      ) : null}
    </div>
  )
}

function captionFor(review: GameReview, index: number, retrying: boolean): string {
  const turning = review.decision.turningPoint
  if (retrying && turning) {
    return `Find a better move than ${turning.san}. You are ${review.playerName}, to move.`
  }
  if (turning && index === turning.ply - 1) {
    return `Before move ${turning.moveNumber}. ${turning.san} is the move the game did not recover from.`
  }
  if (index === 0) return 'Starting position.'
  const move = review.game.moves[index - 1]
  if (!move) return 'Starting position.'
  const side = move.color === 'w' ? review.game.white : review.game.black
  return `After ${move.moveNumber}${move.color === 'b' ? '...' : '.'} ${move.san}, played by ${side}.`
}

function isSquare(value: string): value is Square {
  return /^[a-h][1-8]$/.test(value)
}
