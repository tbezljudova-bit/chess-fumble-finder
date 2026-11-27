import { formatClockControl, formatGameDate, resultLabel, resultTone } from '../lib/format'
import type { LibraryGame } from '../lib/library'
import { sideForPlayer } from '../lib/pgn'

export function GameList({
  games,
  selectedId,
  notes,
  onSelect,
}: {
  games: LibraryGame[]
  selectedId: string | null
  notes: Record<string, string>
  onSelect: (game: LibraryGame) => void
}) {
  if (games.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-line bg-card/70 p-5 text-sm leading-6 text-ink-soft">
        No games in this list yet. Connect a username, paste a PGN, or open a sample.
      </div>
    )
  }

  return (
    <ul className="space-y-2">
      {games.map((game) => {
        const side = sideForPlayer(game.parsed, game.playerName)
        const label = resultLabel(game.playerResult, game.parsed.result, side === 'w')
        const tone = resultTone(label)
        const opponent = side === 'w' ? game.parsed.black : game.parsed.white
        const rating = side === 'w' ? game.blackRating : game.whiteRating
        const selected = game.id === selectedId
        return (
          <li key={game.id}>
            <button
              type="button"
              onClick={() => onSelect(game)}
              className={`w-full rounded-2xl border px-4 py-3 text-left transition-colors ${
                selected ? 'border-copper bg-card shadow-sm' : 'border-line bg-card/80 hover:border-copper/50'
              }`}
            >
              <span className="flex items-baseline justify-between gap-3">
                <span className="text-xs text-ink-soft">
                  {formatGameDate(game.parsed.date, game.endTime)}
                </span>
                <span
                  className={`text-xs font-medium ${
                    tone === 'win' ? 'text-sage' : tone === 'draw' ? 'text-ink-soft' : 'text-loss'
                  }`}
                >
                  {label}
                </span>
              </span>
              <span className="mt-1 block font-medium text-ink">
                vs {opponent}
                {rating ? <span className="font-normal text-ink-soft"> {rating}</span> : null}
              </span>
              <span className="mt-1 block text-xs leading-5 text-ink-soft">
                {game.parsed.opening}
                {' · '}
                {formatClockControl(game.parsed.timeControl, game.timeClass)}
              </span>
              {notes[game.id] ? <span className="mt-2 block text-xs text-copper-dark">{notes[game.id]}</span> : null}
            </button>
          </li>
        )
      })}
    </ul>
  )
}
