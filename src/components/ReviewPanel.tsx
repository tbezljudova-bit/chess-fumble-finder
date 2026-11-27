import { Badge } from '@/components/ui/badge'
import { formatClockControl, formatGameDate, resultLabel } from '../lib/format'
import { phaseLabel, mistakeLabel } from '../lib/labels'
import { sideForPlayer } from '../lib/pgn'
import type { GameReview } from '../lib/review'
import type { LibraryGame } from '../lib/library'
import { BoardStage } from './BoardStage'
import { EvalChart } from './EvalChart'
import { Button } from '@/components/ui/button'

export function ReviewPanel({
  game,
  review,
  positionIndex,
  onPosition,
  onSwitchSide,
}: {
  game: LibraryGame
  review: GameReview
  positionIndex: number
  onPosition: (index: number) => void
  onSwitchSide: () => void
}) {
  const turning = review.decision.turningPoint
  const side = sideForPlayer(game.parsed, game.playerName)
  const outcome = resultLabel(game.playerResult, game.parsed.result, side === 'w')
  const other = review.player === 'w' ? game.parsed.black : game.parsed.white

  return (
    <article className="space-y-5">
      <header className="space-y-2">
        <p className="text-xs uppercase tracking-[0.16em] text-copper-dark">One game</p>
        <h2 className="font-serif text-3xl leading-tight text-ink">
          {review.playerName} vs {review.opponentName}
        </h2>
        <p className="text-sm text-ink-soft">
          {formatGameDate(game.parsed.date, game.endTime)}
          {' · '}
          {game.parsed.opening}
          {' · '}
          {formatClockControl(game.parsed.timeControl, game.timeClass)}
          {' · '}
          {outcome}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {review.mistake && review.phase ? (
            <>
              <Badge>{mistakeLabel(review.mistake.type)}</Badge>
              <Badge variant="secondary">{phaseLabel(review.phase)}</Badge>
              {turning ? (
                <Badge variant="outline" data-testid="turning-move">
                  Move {turning.moveNumber}, {turning.san}
                </Badge>
              ) : null}
            </>
          ) : (
            <Badge variant="secondary">No turning point</Badge>
          )}
          <Button variant="ghost" className="h-8 px-2 text-ink-soft" onClick={onSwitchSide}>
            Review {other} instead
          </Button>
        </div>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(260px,440px)]">
        <div className="order-2 space-y-4 lg:order-1">
          {review.explanation ? (
            <div className="space-y-3">
              <Story title="What went well" body={review.explanation.wentWell} />
              <Story title="What happened" body={review.explanation.happened} />
              <Story title="The better move" body={review.explanation.better} />
            </div>
          ) : (
            <div className="rounded-2xl border border-line bg-card p-5 text-sm leading-6 text-ink">
              {review.noTurnText}
            </div>
          )}
          {review.explanation ? <p className="text-xs leading-5 text-ink-soft">{review.explanation.footnote}</p> : null}
          {game.url ? (
            <p className="text-xs">
              <a className="text-copper-dark underline-offset-2 hover:underline" href={game.url} target="_blank" rel="noreferrer">
                Open the public game
              </a>
            </p>
          ) : null}
        </div>
        <div className="order-1 lg:order-2">
          <BoardStage review={review} positionIndex={positionIndex} onPosition={onPosition} />
        </div>
      </div>
      <div className="rounded-2xl border border-line bg-card p-4">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-3">
          <h3 className="font-medium text-ink">Win probability</h3>
          <p className="text-xs text-ink-soft">Copper dot is the turning point. A green ring came back.</p>
        </div>
        <EvalChart points={review.points} onPick={(ply) => onPosition(ply)} />
      </div>
    </article>
  )
}

function Story({ title, body }: { title: string; body: string }) {
  return (
    <section className="rounded-2xl border border-line bg-card p-4">
      <h3 className="text-xs uppercase tracking-[0.14em] text-copper-dark">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-ink">{body}</p>
    </section>
  )
}
