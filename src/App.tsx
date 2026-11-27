import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { fetchChessComGame, fetchRecentLosses } from './api/chesscom'
import { loadAddedGames, mergeAdded, removeAddedGame, saveAddedGame, type ListedGame } from './lib/added'
import { BoardView, type BoardArrow } from './components/BoardView'
import { Brand, BrandMark } from './components/Brand'
import { Speaker } from './components/Speaker'
import { WinChart } from './components/WinChart'
import { useAnalysis } from './hooks/useAnalysis'
import { loadConnection, saveConnection } from './lib/connection'
import { formatClockControl, formatGameDate, howLost, isLossResult, resultLabel, resultTone } from './lib/format'
import { chessComIdFromPgn, readGameQuery } from './lib/gameQuery'
import { JOKES, jokesForList, nextJoke, openingJoke } from './lib/jokes'
import type { LibraryGame } from './lib/library'
import { libraryFromPgn } from './lib/library'
import { buildBetterLine, type BetterLine } from './lib/line'
import { loadFumblePieces, rememberFumblePieces } from './lib/pieceMemory'
import { sideForPlayer, type ParsedGame } from './lib/pgn'
import { reviewGame, type GameReview } from './lib/review'
import { formatHash, gameSlug, openingRoute, parseHash, sameGame, type AppRoute } from './lib/route'
import type { EvalPoint, ScoredMove, Side } from './lib/types'
import { parseUci } from './lib/uci'

const DEPTH = 12
const LOSS_COUNT = 15

type Screen = 'landing' | 'losses' | 'fumble'

export default function App() {
  const saved = loadConnection()
  const [screen, setScreen] = useState<Screen>('landing')
  const [username, setUsername] = useState(saved?.source === 'chesscom' ? saved.username : '')
  const [displayName, setDisplayName] = useState('')
  const [feed, setFeed] = useState<LibraryGame[]>([])
  const [added, setAdded] = useState<LibraryGame[]>([])
  const [reachedLimit, setReachedLimit] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [landingJoke, setLandingJoke] = useState(openingJoke)
  const [playerMenu, setPlayerMenu] = useState(false)
  const [switchName, setSwitchName] = useState('')
  const [switchNote, setSwitchNote] = useState<string | null>(null)
  const analysis = useAnalysis()
  const loadGen = useRef(0)
  const selectedRef = useRef<string | null>(null)
  const applyRef = useRef<(route: AppRoute, mode: 'push' | 'replace') => void>(() => {})

  const games = useMemo(() => mergeAdded(feed, added), [feed, added])
  const selected = games.find((game) => game.id === selectedId) ?? null
  const [knownPieces, setKnownPieces] = useState<Record<string, string>>({})

  useEffect(() => {
    if (!displayName) {
      setKnownPieces({})
      return
    }
    setKnownPieces(loadFumblePieces(window.localStorage, displayName))
  }, [displayName])

  useEffect(() => {
    if (!displayName) return
    const updates: Record<string, string> = {}
    for (const game of games) {
      const evals = analysis.getEvals(game.parsed.id, DEPTH)
      if (!evals) continue
      updates[game.id] = fumblePiece(game, evals) ?? ''
    }
    if (Object.keys(updates).length === 0) return
    setKnownPieces((current) => {
      const next = { ...current }
      let changed = false
      for (const [id, piece] of Object.entries(updates)) {
        if (next[id] !== piece) {
          next[id] = piece
          changed = true
        }
      }
      if (!changed) return current
      rememberFumblePieces(window.localStorage, displayName, next)
      return next
    })
  }, [displayName, games, analysis.version, analysis.getEvals])

  useEffect(() => {
    if (screen !== 'landing') return
    const timer = window.setInterval(() => setLandingJoke(nextJoke()), 9000)
    return () => window.clearInterval(timer)
  }, [screen])

  useEffect(() => {
    if (games.length === 0) return
    const picked = games.find((game) => game.id === selectedRef.current)
    const ordered = picked ? [picked, ...games.filter((game) => game.id !== picked.id)] : games
    void analysis.run(
      ordered.map((game) => game.parsed),
      DEPTH,
    )
    return () => analysis.cancel()
  }, [games, analysis.run, analysis.cancel])

  function showLosses(user: string, mode: 'push' | 'replace') {
    setScreen('losses')
    setSelectedId(null)
    selectedRef.current = null
    setError(null)
    setStatus(null)
    writeRoute({ screen: 'losses', user }, mode)
  }

  function showGame(game: LibraryGame, user: string, mode: 'push' | 'replace') {
    setSelectedId(game.id)
    selectedRef.current = game.id
    setScreen('fumble')
    setNotice(null)
    setError(null)
    setStatus(null)
    writeRoute({ screen: 'fumble', user, gameSlug: gameSlug(game.id) }, mode)
  }

  function prioritize(game: LibraryGame, list: LibraryGame[] = games) {
    const evals = analysis.getEvals(game.parsed.id, DEPTH)
    if (evals || analysis.job?.gameId === game.parsed.id) return
    const rest = list.filter((entry) => entry.id !== game.id)
    void analysis.run([game.parsed, ...rest.map((entry) => entry.parsed)], DEPTH)
  }

  function keepGame(game: LibraryGame, user: string, mode: 'push' | 'replace', list: ListedGame[]) {
    const existing = list.find((entry) => entry.id === game.id || sameGame(entry.id, gameSlug(game.id)))
    if (existing) {
      showGame(existing, user, mode)
      prioritize(existing, list)
      return
    }
    const next = saveAddedGame(window.localStorage, user, game)
    setAdded(next)
    showGame(game, user, mode)
  }

  async function loadPlayer(requested: string, slug: string | null, mode: 'push' | 'replace') {
    const gen = ++loadGen.current
    const hadPlayer = displayName !== ''
    setBusy(true)
    setError(null)
    setSwitchNote(null)
    setNotice(null)
    if (!hadPlayer) setStatus('Looking up the player...')
    try {
      const result = await fetchRecentLosses({
        username: requested,
        limit: LOSS_COUNT,
        onProgress: (message) => {
          if (gen !== loadGen.current) return
          if (hadPlayer) setSwitchNote(message)
          else setStatus(message)
        },
      })
      if (gen !== loadGen.current) return
      saveConnection({ source: 'chesscom', username: result.username, timeClass: 'all', limit: LOSS_COUNT })
      const savedAdded = loadAddedGames(window.localStorage, result.username).filter((game) =>
        belongsToPlayer(game, result.username),
      )
      const merged = mergeAdded(result.games, savedAdded)
      setUsername(result.username)
      setDisplayName(result.username)
      setFeed(result.games)
      setAdded(savedAdded)
      setReachedLimit(result.reachedLimit)
      setStatus(null)
      setSwitchNote(null)
      setPlayerMenu(false)
      if (!slug) {
        showLosses(result.username, mode)
        return
      }
      const found = merged.find((game) => sameGame(game.id, slug))
      if (found) {
        showGame(found, result.username, mode)
        return
      }
      if (/^\d+$/.test(slug)) {
        setStatus('Looking for that game...')
        const looked = await fetchChessComGame({
          username: result.username,
          gameId: slug,
          onProgress: (message) => {
            if (gen === loadGen.current) setStatus(message)
          },
        })
        if (gen !== loadGen.current) return
        setStatus(null)
        if (looked.game) {
          keepGame(looked.game, result.username, mode, merged)
          return
        }
      }
      setNotice(missingGame(result.username))
      showLosses(result.username, 'replace')
    } catch (caught) {
      if (gen !== loadGen.current) return
      if (caught instanceof DOMException && caught.name === 'AbortError') return
      const message = caught instanceof Error ? caught.message : 'Something went wrong looking up that player.'
      if (hadPlayer) setSwitchNote(message)
      else {
        setError(message)
        setScreen('landing')
      }
      setStatus(null)
    } finally {
      if (gen === loadGen.current) setBusy(false)
    }
  }

  async function findSpecific(query: string): Promise<string | null> {
    const parsed = readGameQuery(query)
    if (parsed.kind === 'empty') return 'Paste a Chess.com game link or a PGN.'
    if (parsed.kind === 'invalid') return "That doesn't look like a Chess.com game link or a PGN."
    if (!displayName) return 'Look up a player first.'
    if (parsed.kind === 'id') {
      const found = games.find((game) => sameGame(game.id, parsed.id))
      if (found) {
        showGame(found, displayName, 'push')
        prioritize(found)
        return null
      }
      const gen = ++loadGen.current
      setBusy(true)
      setNotice(null)
      try {
        const looked = await fetchChessComGame({
          username: displayName,
          gameId: parsed.id,
          onProgress: (message) => {
            if (gen === loadGen.current) setStatus(message)
          },
        })
        if (gen !== loadGen.current) return null
        setStatus(null)
        if (!looked.game) return missingGame(displayName)
        keepGame(looked.game, displayName, 'push', games)
        return null
      } catch (caught) {
        if (gen !== loadGen.current) return null
        if (caught instanceof DOMException && caught.name === 'AbortError') return null
        return caught instanceof Error ? caught.message : 'That game could not be loaded.'
      } finally {
        if (gen === loadGen.current) setBusy(false)
      }
    }
    const numeric = chessComIdFromPgn(parsed.pgn)
    const built = libraryFromPgn({
      pgn: parsed.pgn,
      id: numeric ? `https://www.chess.com/game/live/${numeric}` : undefined,
      source: 'paste',
      playerName: displayName,
    })
    if ('error' in built) return 'That PGN could not be read. Check that the moves are all there.'
    if (!playerInGame(built.game.parsed, displayName)) {
      return `${displayName} isn't in that PGN. Paste a game they played.`
    }
    keepGame(built.game, displayName, 'push', games)
    return null
  }

  function openLoss(game: LibraryGame) {
    showGame(game, displayName, 'push')
    prioritize(game)
  }

  function shiftLoss(delta: number) {
    const index = games.findIndex((game) => game.id === selectedId)
    const next = games[index + delta]
    if (!next) return
    openLoss(next)
  }

  function removeAdded(game: LibraryGame) {
    setAdded(removeAddedGame(window.localStorage, displayName, game.id))
    if (selectedId === game.id || (selectedId && sameGame(selectedId, gameSlug(game.id)))) {
      showLosses(displayName, 'replace')
    }
  }

  function openLanding() {
    setPlayerMenu(false)
    setError(null)
    setStatus(null)
    setNotice(null)
    setSwitchNote(null)
    setScreen('landing')
    writeRoute({ screen: 'landing' }, 'push')
  }

  function goHome() {
    setError(null)
    setStatus(null)
    setNotice(null)
    setPlayerMenu(false)
    if (displayName) {
      showLosses(displayName, 'push')
      return
    }
    setScreen('landing')
    writeRoute({ screen: 'landing' }, 'push')
  }

  async function applyRoute(route: AppRoute, mode: 'push' | 'replace') {
    if (route.screen === 'landing') {
      loadGen.current += 1
      setBusy(false)
      setScreen('landing')
      setSelectedId(null)
      selectedRef.current = null
      setStatus(null)
      setError(null)
      writeRoute(route, mode)
      return
    }
    const sameUser = displayName !== '' && displayName.toLowerCase() === route.user.toLowerCase()
    if (sameUser) {
      if (route.screen === 'losses') {
        showLosses(displayName, mode)
        return
      }
      const found = games.find((game) => sameGame(game.id, route.gameSlug))
      if (found) {
        showGame(found, displayName, mode)
        prioritize(found)
        return
      }
      if (/^\d+$/.test(route.gameSlug)) {
        const gen = ++loadGen.current
        setBusy(true)
        setStatus('Looking for that game...')
        try {
          const looked = await fetchChessComGame({
            username: displayName,
            gameId: route.gameSlug,
            onProgress: (message) => {
              if (gen === loadGen.current) setStatus(message)
            },
          })
          if (gen !== loadGen.current) return
          setStatus(null)
          if (looked.game) {
            keepGame(looked.game, displayName, mode, games)
            return
          }
        } catch (caught) {
          if (gen !== loadGen.current) return
          if (!(caught instanceof DOMException && caught.name === 'AbortError')) {
            setNotice(caught instanceof Error ? caught.message : missingGame(displayName))
          }
          setStatus(null)
          showLosses(displayName, 'replace')
          return
        } finally {
          if (gen === loadGen.current) setBusy(false)
        }
      }
      setNotice(missingGame(displayName))
      showLosses(displayName, 'replace')
      return
    }
    await loadPlayer(route.user, route.screen === 'fumble' ? route.gameSlug : null, mode)
  }

  useEffect(() => {
    applyRef.current = (route, mode) => {
      void applyRoute(route, mode)
    }
  })

  useEffect(() => {
    const stored = loadConnection()
    const route = openingRoute(window.location.hash, stored?.source === 'chesscom' ? stored.username : null)
    if (route.screen !== 'landing') void applyRef.current(route, 'replace')
    function onPop() {
      void applyRef.current(parseHash(window.location.hash), 'replace')
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  function submitLanding(event: FormEvent) {
    event.preventDefault()
    const requested = username.trim().replace(/^@/, '')
    if (!requested) {
      setError('Enter a Chess.com username.')
      return
    }
    void loadPlayer(requested, null, 'push')
  }

  function submitSwitch(event: FormEvent) {
    event.preventDefault()
    const requested = switchName.trim().replace(/^@/, '')
    if (!requested) {
      setSwitchNote('Enter a Chess.com username.')
      return
    }
    if (requested.toLowerCase() === displayName.toLowerCase()) {
      setPlayerMenu(false)
      setSwitchNote(null)
      return
    }
    void loadPlayer(requested, null, 'push')
  }

  return (
    <>
      <header className="nav">
        <Brand onHome={goHome} />
        {screen === 'landing' ? <div /> : null}
        {screen !== 'landing' && displayName ? (
          <div className="nav-right">
            {screen === 'fumble' ? (
              <button type="button" className="back-link" onClick={() => showLosses(displayName, 'push')}>
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path d="M10 3.2L5 8l5 4.8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                All losses
              </button>
            ) : null}
            <PlayerSwitch
              name={displayName}
              open={playerMenu}
              value={switchName}
              note={switchNote}
              busy={busy}
              onToggle={() => {
                setPlayerMenu((open) => !open)
                setSwitchNote(null)
                setSwitchName('')
              }}
              onClose={() => setPlayerMenu(false)}
              onChange={setSwitchName}
              onSubmit={submitSwitch}
              onLanding={openLanding}
            />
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
          onSubmit={submitLanding}
        />
      ) : null}
      {screen === 'losses' ? (
        <LossList
          games={games}
          feedCount={feed.length}
          displayName={displayName}
          reachedLimit={reachedLimit}
          selectedId={selectedId}
          notice={notice}
          status={status}
          busy={busy}
          job={analysis.job}
          analysisError={analysis.error}
          reviewFor={(game) => {
            const evals = analysis.getEvals(game.parsed.id, DEPTH)
            if (!evals) return null
            return reviewGame(game.parsed, sideForPlayer(game.parsed, game.playerName), evals, DEPTH)
          }}
          onOpen={openLoss}
          onRemove={removeAdded}
          onFind={findSpecific}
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
          joke={jokeForGame(selected.id, games, (game) => {
            const evals = analysis.getEvals(game.parsed.id, DEPTH)
            if (evals) return fumblePiece(game, evals)
            const remembered = knownPieces[game.id]
            if (!remembered) return null
            return remembered
          })}
          lossIndex={games.findIndex((game) => game.id === selected.id)}
          lossCount={games.length}
          onPreviousLoss={() => shiftLoss(-1)}
          onNextLoss={() => shiftLoss(1)}
        />
      ) : null}
    </>
  )
}

function missingGame(name: string): string {
  return `That game isn't in ${name}'s public archives. Check the link, or paste the PGN.`
}

function belongsToPlayer(game: LibraryGame, name: string): boolean {
  if (game.playerName.trim().toLowerCase() === name.trim().toLowerCase()) return true
  return playerInGame(game.parsed, name)
}

function playerInGame(game: ParsedGame, name: string): boolean {
  const needle = name.trim().toLowerCase()
  if (!needle) return false
  return game.white.toLowerCase() === needle || game.black.toLowerCase() === needle
}

function fumblePiece(game: LibraryGame, evals: EvalPoint[] | null): string | null {
  if (!evals) return null
  const side = sideForPlayer(game.parsed, game.playerName)
  const review = reviewGame(game.parsed, side, evals, DEPTH)
  const turning = review.decision.turningPoint
  const sharpest = review.decision.sharpest
  const loss = isLossResult(game.playerResult, game.parsed.result, side === 'w')
  const drop = !loss && sharpest && sharpest.drop > 0 ? sharpest : null
  const focus = turning ?? drop
  if (!focus) return null
  return game.parsed.moves[focus.ply - 1]?.piece ?? null
}

function jokeForGame(
  gameId: string,
  games: LibraryGame[],
  pieceFor: (game: LibraryGame) => string | null,
): string {
  const assigned = jokesForList(games.map((game) => pieceFor(game)))
  const index = games.findIndex((game) => game.id === gameId)
  if (index >= 0) return assigned[index] ?? JOKES[0]
  return JOKES[0]
}

function writeRoute(route: AppRoute, mode: 'push' | 'replace') {
  const next = formatHash(route)
  const current = window.location.hash
  const same = current === next || (next === '' && (current === '' || current === '#' || current === '#/'))
  if (same) return
  const url = `${window.location.pathname}${window.location.search}${next}`
  if (mode === 'replace') history.replaceState(null, '', url)
  else history.pushState(null, '', url)
}

function PlayerSwitch({
  name,
  open,
  value,
  note,
  busy,
  onToggle,
  onClose,
  onChange,
  onSubmit,
  onLanding,
}: {
  name: string
  open: boolean
  value: string
  note: string | null
  busy: boolean
  onToggle: () => void
  onClose: () => void
  onChange: (value: string) => void
  onSubmit: (event: FormEvent) => void
  onLanding: () => void
}) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    function onDown(event: MouseEvent) {
      if (!box.current?.contains(event.target as Node)) onClose()
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  return (
    <div className="user-menu" ref={box}>
      <button
        type="button"
        className="user-pill"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={onToggle}
      >
        <span className="user-dot" />
        <span>{name}</span>
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
          <path d="M2.5 4.5L6 8l3.5-3.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open ? (
        <form className="user-pop" role="dialog" aria-label="Switch player" onSubmit={onSubmit}>
          <label htmlFor="switch-player">Another Chess.com username</label>
          <input
            id="switch-player"
            type="text"
            placeholder="Username"
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            autoFocus
            value={value}
            onChange={(event) => onChange(event.target.value)}
          />
          <button className="cta" type="submit" disabled={busy}>
            {busy ? 'Looking...' : 'Show losses'}
          </button>
          {note ? (
            <p className="form-note" role="status">
              {note}
            </p>
          ) : null}
          <button type="button" className="pop-link" onClick={onLanding}>
            Start page
          </button>
        </form>
      ) : null}
    </div>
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
  feedCount,
  displayName,
  reachedLimit,
  selectedId,
  notice,
  status,
  busy,
  job,
  analysisError,
  reviewFor,
  onOpen,
  onRemove,
  onFind,
}: {
  games: ListedGame[]
  feedCount: number
  displayName: string
  reachedLimit: boolean
  selectedId: string | null
  notice: string | null
  status: string | null
  busy: boolean
  job: { gameId: string; done: number; total: number } | null
  analysisError: string | null
  reviewFor: (game: LibraryGame) => GameReview | null
  onOpen: (game: LibraryGame) => void
  onRemove: (game: LibraryGame) => void
  onFind: (query: string) => Promise<string | null>
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [findNote, setFindNote] = useState<string | null>(null)
  const title =
    feedCount === 0
      ? 'Your recent losses'
      : feedCount === 1
        ? 'Your most recent loss'
        : `Your ${feedCount} most recent losses`
  const subtitle = reachedLimit
    ? 'Pick a game to see the move that slipped, and the one that would have kept you in it.'
    : games.length === 0
      ? 'Nothing in the public archives was a loss.'
      : "That's every public loss we could find."

  async function submit(event: FormEvent) {
    event.preventDefault()
    setFindNote(null)
    const message = await onFind(query)
    if (message) setFindNote(message)
  }

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <h1>{title}</h1>
          <p>{subtitle}</p>
        </div>
      </div>
      <div className="find-wrap">
        <button type="button" className="find-toggle" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
          Find a specific game
        </button>
        {open ? (
          <form className="find-game" onSubmit={(event) => void submit(event)}>
            <label htmlFor="game-query">
              Paste a Chess.com game link or a PGN. A new game stays at the top of the list. Wins and draws open on the
              biggest drop.
            </label>
            <textarea
              id="game-query"
              rows={3}
              spellCheck={false}
              placeholder="https://www.chess.com/game/live/..."
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            <button className="find-go" type="submit" disabled={busy}>
              {busy ? 'Looking...' : 'Open game'}
            </button>
            {findNote ? (
              <p className="form-note error" role="alert">
                {findNote}
              </p>
            ) : status ? (
              <p className="form-note" role="status">
                {status}
              </p>
            ) : null}
          </form>
        ) : null}
      </div>
      {notice ? <p className="form-note">{notice}</p> : null}
      {analysisError ? (
        <p className="form-note error" role="alert">
          {analysisError}
        </p>
      ) : null}
      {games.length === 0 ? (
        <div className="empty">
          <h2>No recent losses</h2>
          <p>
            The public games for {displayName} did not include a loss. You can still paste a link or a PGN above.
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
            const loss = isLossResult(game.playerResult, game.parsed.result, side === 'w')
            const outcome = loss ? howLost(game.playerResult) : resultLabel(game.playerResult, game.parsed.result, side === 'w')
            const tone = resultTone(outcome)
            return (
              <div key={game.id} className={`game-row${selectedId === game.id ? ' selected' : ''}${game.added ? ' has-added' : ''}`}>
                <button type="button" className="game" onClick={() => onOpen(game)}>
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
                    {game.added ? <span className="added-tag">Added</span> : null}
                    <div className={`result${tone === 'win' ? ' win' : tone === 'draw' ? ' none' : ''}`}>{outcome}</div>
                    <Hint review={review} loss={loss} active={active} done={job?.done ?? 0} total={job?.total ?? 0} />
                  </div>
                </button>
                {game.added ? (
                  <button type="button" className="added-remove" onClick={() => onRemove(game)}>
                    Remove
                  </button>
                ) : null}
              </div>
            )
          })}
        </div>
      )}
    </main>
  )
}

function Hint({
  review,
  loss,
  active,
  done,
  total,
}: {
  review: GameReview | null
  loss: boolean
  active: boolean
  done: number
  total: number
}) {
  if (review?.decision.turningPoint) {
    return <div className="hint">Fumbled on move {review.decision.turningPoint.moveNumber}</div>
  }
  if (review && !loss && review.decision.sharpest && review.decision.sharpest.drop > 0) {
    return <div className="hint">Biggest drop on move {review.decision.sharpest.moveNumber}</div>
  }
  if (review) return <div className="hint quiet">{loss ? 'No clear fumble' : 'No big drop'}</div>
  if (active) return <div className="hint waiting">Reading {done} of {total}</div>
  return <div className="hint waiting">Waiting</div>
}

function FumbleScreen({
  game,
  review,
  job,
  joke,
  lossIndex,
  lossCount,
  onPreviousLoss,
  onNextLoss,
}: {
  game: LibraryGame
  review: GameReview | null
  job: { done: number; total: number } | null
  joke: string
  lossIndex: number
  lossCount: number
  onPreviousLoss: () => void
  onNextLoss: () => void
}) {
  const side = sideForPlayer(game.parsed, game.playerName)
  const loss = isLossResult(game.playerResult, game.parsed.result, side === 'w')
  const turning = review?.decision.turningPoint ?? null
  const sharpest = review?.decision.sharpest ?? null
  const dropMove = !loss && sharpest && sharpest.drop > 0 ? sharpest : null
  const focus = turning ?? dropMove
  const focusAt = focus ? focus.ply - 1 : review ? review.game.moves.length : 0
  const [pinned, setPinned] = useState<number | null>(null)
  const [line, setLine] = useState<BetterLine | null>(null)
  const [lineIndex, setLineIndex] = useState(0)
  const [auto, setAuto] = useState(false)
  const moves = game.parsed.moves
  const index = Math.max(0, Math.min(moves.length, pinned ?? focusAt))
  const inLine = line !== null
  const fen = inLine
    ? (line.fens[lineIndex] ?? line.fens[0] ?? game.parsed.startFen)
    : index === 0
      ? game.parsed.startFen
      : (moves[index - 1]?.fenAfter ?? game.parsed.startFen)
  const onFocus = Boolean(focus && !inLine && index === focus.ply - 1)
  const moveLabel = onFocus ? focus?.moveNumber : index === 0 ? null : moves[index - 1]?.moveNumber
  const opponent = side === 'w' ? game.parsed.black : game.parsed.white
  const rating = side === 'w' ? game.blackRating : game.whiteRating
  const cursor = inLine ? lineIndex : index
  const cursorMax = inLine ? line.fens.length - 1 : moves.length
  const lineLabel = !inLine ? null : lineIndex === 0 ? 'Better line' : (line.sans[lineIndex - 1] ?? 'Better line')
  const playedMove = focus ? moves[focus.ply - 1] : null
  const bestArrow = onFocus ? parseUci(focus?.bestUci) : null
  const dropArrows: BoardArrow[] =
    dropMove && onFocus && playedMove
      ? [
          { from: playedMove.from, to: playedMove.to, color: '#E0564C' },
          ...(bestArrow ? [{ from: bestArrow.from, to: bestArrow.to, color: '#9AD94F' }] : []),
        ]
      : []
  const center = inLine
    ? lineLabel
    : onFocus && turning
      ? 'The fumble'
      : onFocus && dropMove
        ? 'The drop'
        : moveLabel
          ? `Move ${moveLabel}`
          : 'Start'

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
    if (focus) setPinned(focus.ply - 1)
  }

  function playLine() {
    if (!focus || !review) return
    const built = buildBetterLine(focus.fenBefore, review.betterPv, Math.round(focus.wpBefore))
    if (!built) return
    setLine(built)
    setLineIndex(0)
    setAuto(true)
    if (window.matchMedia('(max-width: 768px)').matches) {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      boardRef.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
    }
  }

  const boardRef = useRef<HTMLDivElement>(null)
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

  const outcome = outcomeSentence(game, side)
  const speaker =
    focus && playedMove && joke ? (
      <Speaker joke={joke} piece={playedMove.piece} color={playedMove.color} square={playedMove.from} />
    ) : null

  return (
    <main className="review">
      <section className="board-col">
        {speaker ? <div className="speaker-mobile">{speaker}</div> : null}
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
              {resultLabel(game.playerResult, game.parsed.result, side === 'w')}
            </div>
          </div>
        </div>
        <div className="board-stage" ref={boardRef}>
          <BoardView
            fen={fen}
            orientation={side}
            review={review}
            positionIndex={index}
            arrows={inLine && line ? lineArrows(line, lineIndex) : dropMove ? dropArrows : undefined}
          />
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
          <div className={`ctrl current${onFocus || inLine ? '' : ' quiet'}`}>{center}</div>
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
          {focus ? (
            <button type="button" className="jump-fumble" disabled={!inLine && onFocus} onClick={leaveLine}>
              {turning ? 'Jump to fumble' : 'Jump to the drop'}
            </button>
          ) : null}
        </div>
        {review && focus ? (
          <WinChart
            points={review.points}
            turningPly={focus.ply}
            before={Math.round(focus.wpBefore)}
            after={Math.round(focus.wpAfter)}
            moveNumber={focus.moveNumber}
            onPick={(ply) => {
              setAuto(false)
              setLine(null)
              setLineIndex(0)
              setPinned(ply)
            }}
          />
        ) : review ? (
          <WinChart
            points={review.points}
            turningPly={null}
            before={null}
            after={null}
            moveNumber={null}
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
        {!turning && dropMove && review ? (
          <DropCard
            outcome={outcome}
            move={dropMove}
            better={review.bestSan}
            onPlayLine={review.betterPv.length > 0 ? playLine : null}
            lineNote={inLine && line ? `This line keeps you at ${line.keepPercent}%.` : null}
            onBack={leaveLine}
          />
        ) : null}
        {!turning && !dropMove && review && !loss ? (
          <div className="one-liner">
            <div className="kicker">This game</div>
            <p>{outcome} Nothing in it gave the position away.</p>
          </div>
        ) : null}
        {!turning && !dropMove && review && loss ? (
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
        {focus ? (
          <div className="legend">
            <div className="legend-item">
              <span className="swatch red" /> The move you played
            </div>
            <div className="legend-item">
              <span className="swatch green" /> The move that held the position
            </div>
          </div>
        ) : null}
        {speaker ? <div className="speaker-desktop">{speaker}</div> : null}
      </aside>
    </main>
  )
}

function outcomeSentence(game: LibraryGame, side: Side): string {
  const label = resultLabel(game.playerResult, game.parsed.result, side === 'w')
  if (label === 'Win') return 'You won this one.'
  if (resultTone(label) === 'draw') return 'This one ended as a draw.'
  return 'This one was not a loss.'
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
      <MoveChoices played={turning.san} better={better} onPlayLine={onPlayLine} lineNote={lineNote} onBack={onBack} />
    </div>
  )
}

function DropCard({
  outcome,
  move,
  better,
  onPlayLine,
  lineNote,
  onBack,
}: {
  outcome: string
  move: ScoredMove
  better: string | null
  onPlayLine: (() => void) | null
  lineNote: string | null
  onBack: () => void
}) {
  const before = Math.round(move.wpBefore)
  const after = Math.round(move.wpAfter)
  return (
    <div className="one-liner">
      <div className="kicker">Biggest drop</div>
      <p>{outcome}</p>
      <p>
        The biggest drop was move {move.moveNumber}, <span className="bad">{move.san}</span>, from {before}% to {after}%.
        {better ? <> <span className="good">{better}</span> kept more of the position.</> : null}
      </p>
      <MoveChoices played={move.san} better={better} onPlayLine={onPlayLine} lineNote={lineNote} onBack={onBack} />
    </div>
  )
}

function MoveChoices({
  played,
  better,
  onPlayLine,
  lineNote,
  onBack,
}: {
  played: string
  better: string | null
  onPlayLine: (() => void) | null
  lineNote: string | null
  onBack: () => void
}) {
  return (
    <>
      <div className="move-pills">
        <div className="pill played">
          <span className="which">You played</span>
          <span className="mv">{played}</span>
        </div>
        {better ? (
          <div className="pill better">
            <span className="which">Better move</span>
            <span className="mv">{better}</span>
          </div>
        ) : null}
      </div>
      {onPlayLine ? (
        <button type="button" className="play-line" onClick={onPlayLine}>
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
            <path d="M3 1.4v9.2L10.2 6 3 1.4z" fill="currentColor" />
          </svg>
          Play the better line
        </button>
      ) : null}
      {lineNote ? (
        <div className="line-status">
          <p>{lineNote}</p>
          <button type="button" className="back-game" onClick={onBack}>
            Back to the game
          </button>
        </div>
      ) : null}
    </>
  )
}
