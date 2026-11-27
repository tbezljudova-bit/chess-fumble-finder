import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { GAME_LIMITS, TIME_CLASSES, type TimeClassFilter } from '../lib/connection'
import { SAMPLES } from '../lib/samples'
import { Segmented } from './Segmented'

export function ConnectPanel({
  username,
  onUsername,
  timeClass,
  onTimeClass,
  limit,
  onLimit,
  connectedName,
  sourceLabel,
  loading,
  status,
  error,
  onConnect,
  onEdit,
  onPaste,
  onSample,
  onLichess,
}: {
  username: string
  onUsername: (value: string) => void
  timeClass: TimeClassFilter
  onTimeClass: (value: TimeClassFilter) => void
  limit: number
  onLimit: (value: number) => void
  connectedName: string | null
  sourceLabel: string | null
  loading: boolean
  status: string | null
  error: string | null
  onConnect: () => void
  onEdit: () => void
  onPaste: (pgn: string) => void
  onSample: (id: string | 'all') => void
  onLichess: (username: string) => void
}) {
  const [paste, setPaste] = useState('')
  const [lichessName, setLichessName] = useState('')
  const [secondary, setSecondary] = useState(false)

  return (
    <section className="rounded-3xl border border-line bg-card/90 p-5 shadow-sm sm:p-7">
      <p className="text-xs uppercase tracking-[0.18em] text-copper-dark">Chess.com</p>
      <h2 className="mt-2 max-w-xl font-serif text-3xl leading-tight text-ink sm:text-4xl">
        Connect your Chess.com account
      </h2>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-ink-soft sm:text-base">
        A username is enough. There is no login. Turning Point reads your public games and reviews them in this
        browser. The username is remembered on this device.
      </p>

      {connectedName ? (
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <p className="text-sm text-ink">
            Connected as <span className="font-semibold">{connectedName}</span>
            {sourceLabel ? <span className="text-ink-soft"> · {sourceLabel}</span> : null}
          </p>
          <Button variant="outline" className="h-10 px-3" onClick={onEdit}>
            Change
          </Button>
        </div>
      ) : (
        <form
          className="mt-5 flex flex-col gap-3 sm:flex-row"
          data-testid="connect-form"
          onSubmit={(event) => {
            event.preventDefault()
            onConnect()
          }}
        >
          <label className="sr-only" htmlFor="chess-username">
            Chess.com username
          </label>
          <Input
            id="chess-username"
            value={username}
            onChange={(event) => onUsername(event.target.value)}
            placeholder="Chess.com username"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            className="h-11 bg-card px-3 sm:max-w-sm"
          />
          <Button type="submit" className="h-11 px-5" disabled={loading}>
            {loading ? 'Connecting...' : 'Connect'}
          </Button>
        </form>
      )}

      <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center">
        <Segmented label="Time control" value={timeClass} options={TIME_CLASSES} onChange={onTimeClass} />
        <Segmented
          label="How many games"
          value={limit}
          options={GAME_LIMITS.map((value) => ({ value, label: String(value) }))}
          onChange={onLimit}
        />
      </div>

      {status ? <p className="mt-4 text-sm text-ink-soft">{status}</p> : null}
      {error ? (
        <p className="mt-3 rounded-xl border border-loss/30 bg-loss/5 px-3 py-2 text-sm leading-6 text-loss" role="alert">
          {error}
        </p>
      ) : null}

      <div className="mt-6 border-t border-line pt-4">
        <button
          type="button"
          className="text-sm font-medium text-copper-dark"
          onClick={() => setSecondary((open) => !open)}
          aria-expanded={secondary}
        >
          {secondary ? 'Hide paste and samples' : 'Paste a PGN, or try a sample'}
        </button>
        {secondary ? (
          <div className="mt-4 space-y-5">
            <div>
              <label htmlFor="pgn-paste" className="text-sm font-medium text-ink">
                Paste one game, or several
              </label>
              <Textarea
                id="pgn-paste"
                value={paste}
                onChange={(event) => setPaste(event.target.value)}
                placeholder="[Event &quot;...&quot;]"
                className="mt-2 min-h-28 bg-card font-mono text-xs"
              />
              <Button
                className="mt-3 h-11 px-4"
                variant="secondary"
                onClick={() => onPaste(paste)}
                disabled={paste.trim().length === 0}
              >
                Review pasted games
              </Button>
            </div>
            <div>
              <p className="text-sm font-medium text-ink">Offline samples</p>
              <p className="mt-1 text-sm text-ink-soft">
                Fictional games for Jordan Hale. They stay in the app so a demo works with no network.
              </p>
              <div className="mt-3 grid gap-2 sm:grid-cols-3">
                {SAMPLES.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => onSample(sample.id)}
                    className="rounded-2xl border border-line bg-paper/60 px-3 py-3 text-left hover:border-copper/50"
                  >
                    <span className="block text-sm font-medium text-ink">{sample.title}</span>
                    <span className="mt-1 block text-xs leading-5 text-ink-soft">{sample.blurb}</span>
                  </button>
                ))}
              </div>
              <Button variant="outline" className="mt-3 h-11 px-4" onClick={() => onSample('all')}>
                Review all three samples
              </Button>
            </div>
            <form
              className="flex flex-col gap-2 sm:flex-row"
              onSubmit={(event) => {
                event.preventDefault()
                onLichess(lichessName)
              }}
            >
              <label className="sr-only" htmlFor="lichess-username">
                Lichess username
              </label>
              <Input
                id="lichess-username"
                value={lichessName}
                onChange={(event) => setLichessName(event.target.value)}
                placeholder="Lichess username"
                className="h-11 bg-card px-3 sm:max-w-xs"
              />
              <Button type="submit" variant="outline" className="h-11 px-4" disabled={loading}>
                Use Lichess instead
              </Button>
            </form>
          </div>
        ) : null}
      </div>
    </section>
  )
}
