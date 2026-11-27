import { mistakeLabel, phaseLabel } from '../lib/labels'
import type { LibraryGame } from '../lib/library'
import { formatGameDate } from '../lib/format'
import { toRecord, type GameReview } from '../lib/review'
import { summarizePatterns, type PatternSummary } from '../lib/patterns'
import { Button } from '@/components/ui/button'

export type ReviewedGame = {
  game: LibraryGame
  review: GameReview | null
}

export function PatternPanel({
  games,
  depth,
  busy,
  onRun,
  onOpen,
}: {
  games: ReviewedGame[]
  depth: number
  busy: boolean
  onRun: () => void
  onOpen: (id: string) => void
}) {
  const analyzed = games.filter((entry) => entry.review && entry.review.depth === depth)
  const complete = games.length > 0 && analyzed.length === games.length
  const records = analyzed.flatMap((entry) => {
    if (!entry.review) return []
    const record = toRecord(entry.review)
    return record ? [record] : []
  })
  const summary: PatternSummary | null = complete ? summarizePatterns(records, games.length) : null
  const maxType = Math.max(...(summary?.byType.map((entry) => entry.count) ?? [1]), 1)
  const rows = games.map(({ game, review }) => {
    const record = review && review.depth === depth ? toRecord(review) : null
    const opponent =
      game.parsed.white.toLowerCase() === game.playerName.toLowerCase() ? game.parsed.black : game.parsed.white
    const featured = summary?.featured?.records.some((entry) => entry.id === game.parsed.id) ?? false
    const when = `${formatGameDate(game.parsed.date, game.endTime)} · ${game.parsed.opening}`
    const detail = record
      ? `${when} · move ${record.moveNumber}, ${record.san} · ${mistakeLabel(record.mistakeType)} · ${phaseLabel(record.phase)}`
      : review && review.depth === depth
        ? `${when} · no single turning point`
        : `${when} · not read yet`
    return { game, opponent, record, featured, detail }
  })
  const quiet = summary?.featured ? rows.filter((row) => !row.record) : []

  return (
    <div className="space-y-5">
      <header className="space-y-3">
        <p className="text-xs uppercase tracking-[0.16em] text-copper-dark">Across games</p>
        {summary ? (
          <h2 className="font-serif text-3xl leading-tight text-ink" data-testid="pattern-headline">
            {summary.headline}
          </h2>
        ) : (
          <h2 className="font-serif text-3xl leading-tight text-ink">
            {games.length === 0
              ? 'Connect a username to see the pattern in real games.'
              : `These ${games.length} games are ready to read.`}
          </h2>
        )}
        <p className="max-w-2xl text-sm leading-6 text-ink-soft">
          Each game is searched for the one move that dropped the win probability and never gave it back. The headline
          names the group that shows up most often. Depth {depth}.
        </p>
        {summary ? <p className="max-w-2xl text-sm leading-6 text-ink-soft">{patternNote(summary)}</p> : null}
        <Button className="h-11 px-4" onClick={onRun} disabled={busy || games.length === 0}>
          {busy ? 'Reading games...' : complete ? `Run again at depth ${depth}` : 'Find the pattern'}
        </Button>
      </header>

      {summary ? (
        <div className="grid gap-4 md:grid-cols-2">
          <section className="rounded-2xl border border-line bg-card p-4">
            <h3 className="text-sm font-medium text-ink">Mistake type</h3>
            <ul className="mt-3 space-y-2">
              {summary.byType.length === 0 ? (
                <li className="text-sm text-ink-soft">No turning points in this set.</li>
              ) : (
                summary.byType.map((entry) => (
                    <li key={entry.type} className="grid grid-cols-[9.5rem_1fr_auto] items-center gap-2 text-sm">
                    <span className="text-ink-soft">{mistakeLabel(entry.type)}</span>
                    <span className="h-2 overflow-hidden rounded-full bg-secondary">
                      <span
                        className="block h-full rounded-full bg-copper"
                        style={{ width: `${(entry.count / maxType) * 100}%` }}
                      />
                    </span>
                    <span className="tabular-nums text-ink">{entry.count}</span>
                  </li>
                ))
              )}
            </ul>
          </section>
          <section className="rounded-2xl border border-line bg-card p-4">
            <h3 className="text-sm font-medium text-ink">Phase</h3>
            <ul className="mt-3 space-y-2">
              {summary.byPhase.length === 0 ? (
                <li className="text-sm text-ink-soft">No turning points in this set.</li>
              ) : (
                summary.byPhase.map((entry) => (
                  <li key={entry.phase} className="flex items-center justify-between text-sm">
                    <span className="text-ink-soft">{phaseLabel(entry.phase)}</span>
                    <span className="tabular-nums text-ink">{entry.count}</span>
                  </li>
                ))
              )}
            </ul>
            <p className="mt-4 text-xs leading-5 text-ink-soft">
              {summary.turningPointGames} of {summary.totalGames} games had a turning point. The rest never dropped 8
              points and stayed down, or were already decided.
            </p>
          </section>
        </div>
      ) : null}

      <section className="space-y-2">
        <h3 className="text-sm font-medium text-ink">
          {summary?.featured ? 'Matching positions' : 'Games in this set'}
        </h3>
        <ul className="space-y-2">
          {rows
            .filter((row) => (summary?.featured ? row.featured : true))
            .map((row) => (
              <li key={row.game.id}>
                <button
                  type="button"
                  onClick={() => onOpen(row.game.id)}
                  className="w-full rounded-2xl border border-line bg-card px-4 py-3 text-left hover:border-copper/60"
                >
                  <span className="block text-sm font-medium text-ink">
                    {row.game.playerName} vs {row.opponent}
                  </span>
                  <span className="mt-1 block text-xs leading-5 text-ink-soft">{row.detail}</span>
                </button>
              </li>
            ))}
        </ul>
        {summary && summary.clusters.length > 1 ? (
          <div className="pt-2">
            <h3 className="text-sm font-medium text-ink">Other turning points</h3>
            <ul className="mt-2 space-y-2">
              {rows
                .filter((row) => row.record && !row.featured)
                .map((row) => (
                  <li key={row.game.id}>
                    <button
                      type="button"
                      onClick={() => onOpen(row.game.id)}
                      className="w-full rounded-2xl border border-line bg-card/70 px-4 py-3 text-left hover:border-copper/60"
                    >
                      <span className="block text-sm text-ink">{row.detail}</span>
                    </button>
                  </li>
                ))}
            </ul>
          </div>
        ) : null}
        {quiet.length > 0 ? (
          <div className="pt-2">
            <h3 className="text-sm font-medium text-ink">No single turning point</h3>
            <ul className="mt-2 space-y-2">
              {quiet.map((row) => (
                <li key={row.game.id}>
                  <button
                    type="button"
                    onClick={() => onOpen(row.game.id)}
                    className="w-full rounded-2xl border border-line bg-card/70 px-4 py-3 text-left text-xs text-ink-soft hover:border-copper/60"
                  >
                    {row.game.playerName} vs {row.opponent}. {row.detail}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>
    </div>
  )
}

function patternNote(summary: PatternSummary): string {
  const top = summary.byType[0]
  const phase = [...summary.byPhase].sort((a, b) => b.count - a.count)[0]
  if (!top) return 'None of these games had a turning point.'
  const phaseText = phase ? ` The most common phase is the ${phaseLabel(phase.phase).toLowerCase()} (${phase.count}).` : ''
  if (summary.featured && top.type !== summary.featured.mistakeType) {
    return `${mistakeLabel(top.type)} is the most common label on its own (${top.count} of ${summary.totalGames}). Those games do not share one phase, so the headline uses the largest group that does.${phaseText}`
  }
  return `${mistakeLabel(top.type)} is the most common label (${top.count} of ${summary.totalGames}).${phaseText}`
}
