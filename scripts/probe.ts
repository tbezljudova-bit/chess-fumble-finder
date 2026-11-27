import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { parseGame, sideForPlayer } from '../src/lib/pgn.ts'
import { reviewGame } from '../src/lib/review.ts'
import type { EvalPoint } from '../src/lib/types.ts'
import { toWhite } from '../src/engine/parse.ts'

const require = createRequire(import.meta.url)
const init = require('stockfish')

type Engine = {
  processCommand: (command: string) => void
  listener: ((line: string) => void) | null
  terminate: () => void
}

const depth = Number(process.env.DEPTH || 12)
const playerName = process.argv[3] || 'Jordan Hale'
const pgn = readFileSync(process.argv[2] || '', 'utf8')

const parsed = parseGame(pgn, 'probe')
if ('error' in parsed) {
  console.error(parsed.error)
  process.exit(1)
}

const handlers: Array<(line: string) => void> = []
const engine = init('lite-single', (line: string) => {
  handlers[handlers.length - 1]?.(String(line))
}) as Engine
await boot(engine)

const game = parsed.game
const fens = [game.startFen, ...game.moves.map((move) => move.fenAfter)]
const evals: EvalPoint[] = []
for (let ply = 0; ply < fens.length; ply += 1) {
  const fen = fens[ply] ?? game.startFen
  const chess = new Chess(fen)
  if (chess.isCheckmate()) {
    evals.push({ ply, cpWhite: null, mateWhite: chess.turn() === 'w' ? -1 : 1, bestUci: null })
    continue
  }
  if (chess.isDraw()) {
    evals.push({ ply, cpWhite: 0, mateWhite: null, bestUci: null })
    continue
  }
  const raw = await search(engine, fen, depth)
  const white = toWhite(fen, raw.cp, raw.mate)
  evals.push({ ply, ...white, bestUci: raw.bestMove })
  const wp = white.mateWhite
    ? `mate ${white.mateWhite}`
    : white.cpWhite === null
      ? '?'
      : `${white.cpWhite}`
  const move = game.moves[ply - 1]
  console.log(`${String(ply).padStart(3)} ${move ? move.san.padEnd(8) : 'start'.padEnd(8)} ${wp.padStart(8)}  ${raw.bestMove ?? ''}`)
}

const player = sideForPlayer(game, playerName)
const review = reviewGame(game, player, evals, depth)
const turn = review.decision.turningPoint
console.log('---')
console.log(`player ${review.playerName} (${player}) vs ${review.opponentName}`)
console.log(`opening ${game.opening} phase ${review.phase ?? '-'}`)
if (!turn || !review.mistake) {
  console.log(review.noTurnText)
} else {
  console.log(
    `TURN move ${turn.moveNumber} ${turn.san} drop ${turn.drop.toFixed(1)} irrev ${turn.irreversible.toFixed(1)} ${review.mistake.type}/${review.mistake.underlying ?? '-'} piece ${review.mistake.piece} afterCapture ${review.mistake.afterCapture} best ${review.bestSan} clock ${review.clockSeconds}`,
  )
  console.log(review.explanation?.happened)
}
engine.terminate()

function boot(engine: Engine): Promise<void> {
  return new Promise((resolve) => {
    handlers.push((line) => {
      if (line.includes('readyok')) {
        handlers.pop()
        resolve()
      }
    })
    engine.processCommand('uci')
    engine.processCommand('setoption name Hash value 16')
    engine.processCommand('isready')
  })
}

function search(
  engine: Engine,
  fen: string,
  searchDepth: number,
): Promise<{ cp: number | null; mate: number | null; bestMove: string | null }> {
  return new Promise((resolve) => {
    let cp: number | null = null
    let mate: number | null = null
    let seen = 0
    handlers.push((text) => {
      if (text.startsWith('info ') && text.includes(' score ') && !text.includes('bound')) {
        const depthMatch = / depth (\d+)/.exec(text)
        if (!depthMatch || Number(depthMatch[1]) < seen) return
        seen = Number(depthMatch[1])
        const cpMatch = / score cp (-?\d+)/.exec(text)
        const mateMatch = / score mate (-?\d+)/.exec(text)
        cp = cpMatch ? Number(cpMatch[1]) : null
        mate = mateMatch ? Number(mateMatch[1]) : null
      }
      if (text.includes('bestmove')) {
        handlers.pop()
        const best = /bestmove\s+(\S+)/.exec(text)?.[1] ?? null
        resolve({ cp, mate, bestMove: best === '(none)' ? null : best })
      }
    })
    engine.processCommand(`position fen ${fen}`)
    engine.processCommand(`go depth ${searchDepth}`)
  })
}
