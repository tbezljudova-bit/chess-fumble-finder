/**
 * Classify every PGN in a directory with the same pipeline the app uses.
 * Usage: node scripts/.batch.mjs <dir> <playerName> [depth] [out.json]
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { Chess } from 'chess.js'

import { toWhite } from '../src/engine/parse.ts'
import { parseGame, sideForPlayer } from '../src/lib/pgn.ts'
import { reviewGame } from '../src/lib/review.ts'
import type { EvalPoint } from '../src/lib/types.ts'

const require = createRequire(import.meta.url)
const init = require('stockfish')

type Engine = {
  processCommand: (command: string) => void
  listener: ((line: string) => void) | null
  terminate: () => void
}

const dir = process.argv[2]
const playerName = process.argv[3]
const depth = Number(process.argv[4] || 12)
const outPath = process.argv[5] || '/tmp/turning-results.json'
if (!dir || !playerName) {
  console.error('usage: batch <dir> <player> [depth] [out.json]')
  process.exit(1)
}

const handlers: Array<(line: string) => void> = []
const engine = init('lite-single', (line: string) => {
  handlers[handlers.length - 1]?.(String(line))
}) as Engine

await boot(engine)

const files = readdirSync(dir)
  .filter((name) => name.endsWith('.pgn'))
  .sort()
const results: unknown[] = []

for (const file of files) {
  const pgn = readFileSync(join(dir, file), 'utf8')
  const parsed = parseGame(pgn, file)
  if ('error' in parsed) {
    const row = { file, error: parsed.error }
    results.push(row)
    console.log(JSON.stringify(row))
    continue
  }
  const game = parsed.game
  const side = sideForPlayer(game, playerName)
  const started = Date.now()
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
  }
  const review = reviewGame(game, side, evals, depth)
  const turn = review.decision.turningPoint
  const row = {
    file,
    date: game.date,
    white: game.white,
    black: game.black,
    result: game.result,
    player: review.playerName,
    side,
    opening: game.opening,
    move: turn ? turn.moveNumber : null,
    san: turn?.san ?? null,
    ply: turn?.ply ?? null,
    phase: review.phase,
    type: review.mistake?.type ?? null,
    underlying: review.mistake?.underlying ?? null,
    timeTrouble: review.mistake?.type === 'time_trouble',
    afterCapture: review.mistake?.afterCapture ?? false,
    piece: review.mistake?.piece ?? null,
    drop: turn ? Number(turn.drop.toFixed(1)) : null,
    irreversible: turn ? Number(turn.irreversible.toFixed(1)) : null,
    wpBefore: turn ? Math.round(turn.wpBefore) : null,
    wpAfter: turn ? Math.round(turn.wpAfter) : null,
    reason: review.decision.reason,
    bestSan: review.bestSan,
    noTurn: review.noTurnText,
    seconds: Number(((Date.now() - started) / 1000).toFixed(1)),
    plies: game.moves.length,
  }
  results.push(row)
  console.log(JSON.stringify(row))
}

writeFileSync(outPath, JSON.stringify(results, null, 2))
engine.terminate()
process.exit(0)

function boot(target: Engine): Promise<void> {
  return new Promise((resolve) => {
    handlers.push((line) => {
      if (line.includes('readyok')) {
        handlers.pop()
        resolve()
      }
    })
    target.processCommand('uci')
    target.processCommand('setoption name Hash value 32')
    target.processCommand('isready')
  })
}

function search(
  target: Engine,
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
    target.processCommand(`position fen ${fen}`)
    target.processCommand(`go depth ${searchDepth}`)
  })
}
