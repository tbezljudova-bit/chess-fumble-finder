import { useEffect, useRef, useState, type FormEvent } from 'react'
import { fetchChessComGames } from './api/chesscom'
import { BoardView, type BoardArrow } from './components/BoardView'
import { Brand, BrandMark } from './components/Brand'
import { SpeechBubble } from './components/SpeechBubble'
import { WinChart } from './components/WinChart'
import { useAnalysis } from './hooks/useAnalysis'
import { loadConnection, saveConnection } from './lib/connection'
import { formatClockControl, formatGameDate, howLost, isLossResult } from './lib/format'
import { openingJoke, nextJoke } from './lib/jokes'
import type { LibraryGame } from './lib/library'
import { buildBetterLine, type BetterLine } from './lib/line'
import { sideForPlayer } from './lib/pgn'
import { reviewGame, type GameReview } from './lib/review'
import { fumblePieceSquare, placeSpeech, squarePoint, squaresInFen } from './lib/speech'
import type { ScoredMove } from './lib/types'
import { parseUci } from './lib/uci'

const DEPTH = 12
const RECENT_GAMES = 20

type Screen = 'landing' | 'losses' | 'fumble'

export default function App() {
  const saved = loadConnection()
  const [screen, setScreen] = useState<Screen>('landing')
  const [username, setUsername] = useState(saved?.source === 'chesscom' ? saved.username : '')
  const [displayName, setDisplayName] = useState('')
  const [losses, setLosses] = useState<LibraryGame[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [landingJoke, setLandingJoke] = useState(openingJoke)
  const [fumbleJoke, setFumbleJoke] = useState('')
  const analysis = useAnalysis()

  useEffect(() => {
    if (screen !== 'landing') return
    const timer = window.setInterval(() => setLandingJoke(nextJoke()), 9000)
    return () => window.clearInterval(timer)
  }, [screen])

  useEffect(() => {
    if (losses.length === 0) return
    void analysis.run(
      losses.map((game) => game.parsed),
      DEPTH,
    )
    return () => analysis.cancel()
  }, [losses, analysis.run, analysis.cancel])

  async function findFumbles(event: FormEvent) {
    event.preventDefault()
    const requested = username.trim().replace(/^@/, '')
    if (!requested) {
      setError('Enter a Chess.com username.')
      return
    }
    setBusy(true)
    setError(null)
    setStatus('Looking up the player...')
    try {
      const result = await fetchChessComGames({
        username: requested,
        timeClass: 'all',
        limit: RECENT_GAMES,
        onProgress: setStatus,
      })
      const lost = result.games.filter((game) => {
        const white = sideForPlayer(game.parsed, game.playerName) === 'w'
        return isLossResult(game.playerResult, game.parsed.result, white)
      })
      saveConnection({ source: 'chesscom', username: result.username, timeClass: 'all', limit: RECENT_GAMES })
      setUsername(result.username)
      setDisplayName(result.username)
      setLosses(lost)
      setSelectedId(null)
      setScreen('losses')
      setStatus(null)
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === 'AbortError') return
      setError(caught instanceof Error ? caught.message : 'Something went wrong looking up that player.')
      setStatus(null)
    } finally {
      setBusy(false)
    }
  }

  function openLoss(game: LibraryGame, options?: { freshJoke?: boolean }) {
    setSelectedId(game.id)
    if (options?.freshJoke !== false) setFumbleJoke(nextJoke())
    setScreen('fumble')
    const evals = analysis.getEvals(game.parsed.id, DEPTH)
    if (evals || analysis.job?.gameId === game.id) return
    const rest = losses.filter((entry) => entry.id !== game.id)
    void analysis.run([game.parsed, ...rest.map((entry) => entry.parsed)], DEPTH)
  }

  function shiftLoss(delta: number) {
    const index = losses.findIndex((game) => game.id === selectedId)
    const next = losses[index + delta]
    if (!next) return
    openLoss(next, { freshJoke: false })
  }

  function goHome() {
    setScreen('landing')
    setError(null)
    setStatus(null)
  }

  const selected = losses.find((game) => game.id === selectedId) ?? null

  return (
    <>
      <header className="nav">
        <Brand onHome={goHome} />
        {screen === 'landing' ? <div /> : null}
        {screen !== 'landing' && displayName ? (
          <div className="nav-right">
            {screen === 'fumble' ? (
              <button type="button" className="back-link" onClick={() => setScreen('losses')}>
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path d="M10 3.2L5 8l5 4.8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                All losses
              </button>
            ) : null}
            <div className="user-pill">
              <span className="user-dot" />
              <span>{displayName}</span>
            </div>
          </div>
        ) : null}
      </header>
      {screen === 'landing' ? (
        <Landing
          username={username}
          busy={busy}
          status={status}
          error={error}
          joke={landingJoke}
          onUsername={setUsername}
          onSubmit={findFumbles}
        />
      ) : null}
      {screen === 'losses' ? (
        <LossList
          games={losses}
          displayName={displayName}
          selectedId={selectedId}
          job={analysis.job}
          analysisError={analysis.error}
          reviewFor={(game) => {
            const evals = analysis.getEvals(game.parsed.id, DEPTH)
            if (!evals) return null
            return reviewGame(game.parsed, sideForPlayer(game.parsed, game.playerName), evals, DEPTH)
          }}
          onOpen={openLoss}
        />
      ) : null}
      {screen === 'fumble' && selected ? (
        <FumbleScreen
          key={selected.id}
          game={selected}
          review={(() => {
            const evals = analysis.getEvals(selected.parsed.id, DEPTH)
            if (!evals) return null
            return reviewGame(selected.parsed, sideForPlayer(selected.parsed, selected.playerName), evals, DEPTH)
          })()}
          job={analysis.job?.gameId === selected.id ? analysis.job : null}
          joke={fumbleJoke}
          onNextJoke={() => setFumbleJoke(nextJoke())}
          lossIndex={losses.findIndex((game) => game.id === selected.id)}
          lossCount={losses.length}
          onPreviousLoss={() => shiftLoss(-1)}
          onNextLoss={() => shiftLoss(1)}
        />
      ) : null}
    </>
  )
}

function Landing({
  username,
  busy,
  status,
  error,
  joke,
  onUsername,
  onSubmit,
}: {
  username: string
  busy: boolean
  status: string | null
  error: string | null
  joke: string
  onUsername: (value: string) => void
  onSubmit: (event: FormEvent) => void
}) {
  return (
    <main className="landing">
      <BrandMark large />
      <div className="hero">
        <h1>
          Fumble <span>Finder</span>
        </h1>
        <p className="tagline">
          Enter a Chess.com username and we'll find
          <br />
          the move that fumbled the game.
        </p>
        <form className="search" onSubmit={onSubmit}>
          <input
            type="text"
            placeholder="Chess.com username"
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            aria-label="Chess.com username"
            value={username}
            onChange={(event) => onUsername(event.target.value)}
          />
          <button className="cta" type="submit" disabled={busy}>
            {busy ? 'Finding your games...' : 'Find my fumbles'}
          </button>
        </form>
        {error ? (
          <p className="form-note error" role="alert">
            {error}
          </p>
        ) : status ? (
          <p className="form-note" role="status">
            {status}
          </p>
        ) : null}
        <div className="joke-line">
          <div className="joke-kicker">A famous fumble</div>
          <p className="joke-text">{joke}</p>
        </div>
      </div>
      <p className="fine">Works with public Chess.com games. No login needed.</p>
    </main>
  )
}

function LossList({
  games,
  displayName,
  selectedId,
  job,
  analysisError,
  reviewFor,
  onOpen,
}: {
  games: LibraryGame[]
  displayName: string
  selectedId: string | null
  job: { gameId: string; done: number; total: number } | null
  analysisError: string | null
  reviewFor: (game: LibraryGame) => GameReview | null
  onOpen: (game: LibraryGame) => void
}) {
  const count =
    games.length === 1 ? '1 loss from recent public games' : `${games.length} losses from recent public games`
  return (
    <main className="page">
      <div className="page-head">
        <div>
          <h1>Your recent losses</h1>
          <p>Pick a game to see the move that slipped, and the one that would have kept you in it.</p>
        </div>
        {games.length > 0 ? <div className="count">{count}</div> : null}
      </div>
      {analysisError ? (
        <p className="form-note error" role="alert">
          {analysisError}
        </p>
      ) : null}
      {games.length === 0 ? (
        <div className="empty">
          <h2>No recent losses</h2>
          <p>
            The newest public games for {displayName} were wins and draws. Fumble Finder looks at losses, so there is
            nothing to open yet.
          </p>
        </div>
      ) : (
        <div className="games">
          {games.map((game) => {
            const review = reviewFor(game)
            const side = sideForPlayer(game.parsed, game.playerName)
            const rating = side === 'w' ? game.blackRating : game.whiteRating
            const opponent = side === 'w' ? game.parsed.black : game.parsed.white
            const active = job?.gameId === game.parsed.id
            return (
              <button
                key={game.id}
                type="button"
                className={`game${selectedId === game.id ? ' selected' : ''}`}
                onClick={() => onOpen(game)}
              >
                <div className="game-date">
                  <div className="when">{formatGameDate(game.parsed.date, game.endTime)}</div>
                  <div className="time">{formatClockControl(game.parsed.timeControl, game.timeClass)}</div>
                </div>
                <div className="game-main">
                  <div className="opp">
                    vs {opponent} {rating ? <span className="rating">{rating}</span> : null}
                  </div>
                  <div className="meta">{game.parsed.opening}</div>
                </div>
                <div className="game-right">
                  <div className="result">{howLost(game.playerResult)}</div>
                  <Hint review={review} active={active} done={job?.done ?? 0} total={job?.total ?? 0} />
                </div>
              </button>
            )
          })}
        </div>
      )}
    </main>
  )
}

function Hint({
  review,
  active,
  done,
  total,
}: {
  review: GameReview | null
  active: boolean
  done: number
  total: number
}) {
  if (review?.decision.turningPoint) {
    return <div className="hint">Fumbled on move {review.decision.turningPoint.moveNumber}</div>
  }
  if (review) return <div className="hint quiet">No clear fumble</div>
  if (active) return <div className="hint waiting">Reading {done} of {total}</div>
  return <div className="hint waiting">Waiting</div>
}

function FumbleScreen({
  game,
  review,
  job,
  joke,
  onNextJoke,
  lossIndex,
  lossCount,
  onPreviousLoss,
  onNextLoss,
}: {
  game: LibraryGame
  review: GameReview | null
  job: { done: number; total: number } | null
  joke: string
  onNextJoke: () => void
  lossIndex: number
  lossCount: number
  onPreviousLoss: () => void
  onNextLoss: () => void
}) {
  const turning = review?.decision.turningPoint ?? null
  const focus = turning ? turning.ply - 1 : review ? review.game.moves.length : 0
  const [pinned, setPinned] = useState<number | null>(null)
  const [line, setLine] = useState<BetterLine | null>(null)
  const [lineIndex, setLineIndex] = useState(0)
  const [auto, setAuto] = useState(false)
  const moves = game.parsed.moves
  const index = Math.max(0, Math.min(moves.length, pinned ?? focus))
  const side = sideForPlayer(game.parsed, game.playerName)
  const inLine = line !== null
  const fen = inLine
    ? (line.fens[lineIndex] ?? line.fens[0] ?? game.parsed.startFen)
    : index === 0
      ? game.parsed.startFen
      : (moves[index - 1]?.fenAfter ?? game.parsed.startFen)
  const onFumble = Boolean(turning && !inLine && index === turning.ply - 1)
  const moveLabel = onFumble ? turning?.moveNumber : index === 0 ? null : moves[index - 1]?.moveNumber
  const opponent = side === 'w' ? game.parsed.black : game.parsed.white
  const rating = side === 'w' ? game.blackRating : game.whiteRating
  const cursor = inLine ? lineIndex : index
  const cursorMax = inLine ? line.fens.length - 1 : moves.length
  const lineLabel = !inLine ? null : lineIndex === 0 ? 'Better line' : (line.sans[lineIndex - 1] ?? 'Better line')
  const playedMove = turning ? moves[turning.ply - 1] : null
  const pieceSquare = !inLine && turning ? fumblePieceSquare(moves, turning.ply, index) : null
  const piecePoint = pieceSquare ? squarePoint(pieceSquare, side) : { x: 0.5, y: 0.85 }
  const bestArrow = onFumble ? parseUci(turning?.bestUci) : null
  const speechArrows =
    onFumble && playedMove
      ? [{ from: playedMove.from, to: playedMove.to }, ...(bestArrow ? [{ from: bestArrow.from, to: bestArrow.to }] : [])]
      : []
  const speechSpot = pieceSquare ? placeSpeech(pieceSquare, side, speechArrows, squaresInFen(fen)) : null

  useEffect(() => {
    if (!auto || !line || lineIndex >= line.fens.length - 1) return
    const last = line.fens.length - 1
    const timer = window.setTimeout(() => {
      setLineIndex((current) => Math.min(current + 1, last))
    }, 720)
    return () => window.clearTimeout(timer)
  }, [auto, line, lineIndex])

  function step(delta: number) {
    if (line) {
      setAuto(false)
      setLineIndex((current) => Math.max(0, Math.min(line.fens.length - 1, current + delta)))
      return
    }
    setPinned(Math.max(0, Math.min(moves.length, index + delta)))
  }

  function jump(end: 'start' | 'end') {
    if (line) {
      setAuto(false)
      setLineIndex(end === 'start' ? 0 : line.fens.length - 1)
      return
    }
    setPinned(end === 'start' ? 0 : moves.length)
  }

  function leaveLine() {
    setAuto(false)
    setLine(null)
    setLineIndex(0)
    if (turning) setPinned(turning.ply - 1)
  }

  function playLine() {
    if (!turning || !review) return
    const built = buildBetterLine(turning.fenBefore, review.betterPv, Math.round(turning.wpBefore))
    if (!built) return
    setLine(built)
    setLineIndex(0)
    setAuto(true)
  }

  const stepRef = useRef(step)
  const jumpRef = useRef(jump)
  useEffect(() => {
    stepRef.current = step
    jumpRef.current = jump
  })

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) return
      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        stepRef.current(-1)
      } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        stepRef.current(1)
      } else if (event.key === 'Home') {
        event.preventDefault()
        jumpRef.current('start')
      } else if (event.key === 'End') {
        event.preventDefault()
        jumpRef.current('end')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <main className="review">
      <section className="board-col">
        <div className="loss-nav">
          <button type="button" disabled={lossIndex <= 0} onClick={onPreviousLoss}>
            <span aria-hidden="true">←</span> Previous loss
          </button>
          <button type="button" disabled={lossIndex < 0 || lossIndex >= lossCount - 1} onClick={onNextLoss}>
            Next loss <span aria-hidden="true">→</span>
          </button>
        </div>
        <div className="game-meta">
          <div className="game-title">
            <h2>
              vs {opponent} {rating ? <span className="rating">{rating}</span> : null}
            </h2>
            <div className="sub">
              {formatGameDate(game.parsed.date, game.endTime)} · {formatClockControl(game.parsed.timeControl, game.timeClass)} ·{' '}
              {howLost(game.playerResult)}
            </div>
          </div>
        </div>
        <div className={`board-stage dock-${speechSpot?.dock ?? 'above'}`}>
          <BoardView
            fen={fen}
            orientation={side}
            review={review}
            positionIndex={index}
            arrows={inLine && line ? lineArrows(line, lineIndex) : undefined}
          />
          {turning && joke ? (
            <SpeechBubble
              joke={joke}
              spot={speechSpot}
              pieceX={piecePoint.x}
              pieceY={piecePoint.y}
              docked={!pieceSquare}
              onAnother={onNextJoke}
            />
          ) : null}
        </div>
        <div className="controls">
          <button type="button" className="ctrl" aria-label="First position" disabled={cursor === 0} onClick={() => jump('start')}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M4 3v10M12.2 3.2L7 8l5.2 4.8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <button type="button" className="ctrl" aria-label="Previous move" disabled={cursor === 0} onClick={() => step(-1)}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M10.5 3.2L5.5 8l5 4.8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <div className={`ctrl current${onFumble || inLine ? '' : ' quiet'}`}>{lineLabel ?? (moveLabel ? `Move ${moveLabel}` : 'Start')}</div>
          <button type="button" className="ctrl" aria-label="Next move" disabled={cursor === cursorMax} onClick={() => step(1)}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M5.5 3.2L10.5 8l-5 4.8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <button type="button" className="ctrl" aria-label="Last position" disabled={cursor === cursorMax} onClick={() => jump('end')}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M12 3v10M3.8 3.2L9 8l-5.2 4.8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          {turning ? (
            <button type="button" className="jump-fumble" disabled={!inLine && onFumble} onClick={leaveLine}>
              Jump to fumble
            </button>
          ) : null}
        </div>
        {review ? (
          <WinChart
            points={review.points}
            turningPly={turning?.ply ?? null}
            before={turning ? Math.round(turning.wpBefore) : null}
            after={turning ? Math.round(turning.wpAfter) : null}
            moveNumber={turning?.moveNumber ?? null}
            onPick={(ply) => {
              setAuto(false)
              setLine(null)
              setLineIndex(0)
              setPinned(ply)
            }}
          />
        ) : (
          <div className="chart-card">
            <div className="chart-head">
              <div className="label">Win chance</div>
              <div className="drop quiet">{job ? `Reading ${job.done} of ${job.total}` : 'Waiting for the engine'}</div>
            </div>
          </div>
        )}
      </section>
      <aside className="side">
        {turning && review ? (
          <FumbleCard
            turning={turning}
            better={review.bestSan}
            onPlayLine={review.betterPv.length > 0 ? playLine : null}
            lineNote={inLine && line ? `This line keeps you at ${line.keepPercent}%.` : null}
            onBack={leaveLine}
          />
        ) : null}
        {!turning && review ? (
          <div className="one-liner">
            <div className="kicker">This loss</div>
            <p>{review.noTurnText}</p>
          </div>
        ) : null}
        {!review ? (
          <div className="one-liner">
            <div className="kicker">The fumble</div>
            <p>{job ? `Reading the game. ${job.done} of ${job.total} positions.` : 'The engine is getting to this game.'}</p>
          </div>
        ) : null}
        {turning ? (
          <div className="legend">
            <div className="legend-item">
              <span className="swatch red" /> The move you played
            </div>
            <div className="legend-item">
              <span className="swatch green" /> The move that held the position
            </div>
          </div>
        ) : null}
      </aside>
    </main>
  )
}

function lineArrows(line: BetterLine, lineIndex: number): BoardArrow[] {
  const uci = lineIndex === 0 ? line.ucis[0] : line.ucis[lineIndex - 1]
  const parsed = parseUci(uci)
  if (!parsed) return []
  return [{ from: parsed.from, to: parsed.to, color: '#9AD94F' }]
}

function FumbleCard({
  turning,
  better,
  onPlayLine,
  lineNote,
  onBack,
}: {
  turning: ScoredMove
  better: string | null
  onPlayLine: (() => void) | null
  lineNote: string | null
  onBack: () => void
}) {
  const before = Math.round(turning.wpBefore)
  const after = Math.round(turning.wpAfter)
  const closer =
    before >= 50
      ? better
        ? <> <span className="good">{better}</span> kept you on top.</>
        : ' A different move kept you on top.'
      : better
        ? <> <span className="good">{better}</span> was the move to hold.</>
        : ' The position did not come back.'
  return (
    <div className="one-liner">
      <div className="kicker">The fumble</div>
      <p>You had a {before}% chance to win.</p>
      <p>
        After <span className="bad">{turning.san}</span> it fell to {after}%.{closer}
      </p>
      <div className="move-pills">
        <div className="pill played">
          <span className="which">You played</span>
          <span className="mv">{turning.san}</span>
        </div>
        {better ? (
          <div className="pill better">
            <span className="which">Better move</span>
            <span className="mv">{better}</span>
          </div>
        ) : null}
        {onPlayLine ? (
          <button type="button" className="play-line" onClick={onPlayLine}>
            Play the better line
          </button>
        ) : null}
      </div>
      {lineNote ? (
        <div className="line-status">
          <p>{lineNote}</p>
          <button type="button" className="back-game" onClick={onBack}>
            Back to the game
          </button>
        </div>
      ) : null}
    </div>
  )
}
