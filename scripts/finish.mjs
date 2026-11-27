import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { Chess } from 'chess.js'

const require = createRequire(import.meta.url)
const init = require('stockfish')
const extra = Number(process.argv[3] || 8)
const depth = Number(process.env.DEPTH || 12)
const chess = new Chess()
chess.loadPgn(readFileSync(process.argv[2], 'utf8'), { strict: false })

const engine = init('lite-single', (line) => {
  const text = String(line)
  const handler = handlers.at(-1)
  if (handler) handler(text)
})

const handlers = []
await new Promise((resolve) => {
  handlers.push((line) => {
    if (line.includes('readyok')) {
      handlers.pop()
      resolve()
    }
  })
  engine.processCommand('uci')
  engine.processCommand('isready')
})

for (let i = 0; i < extra; i += 1) {
  if (chess.isGameOver()) break
  const best = await bestMove(chess.fen())
  const move = chess.move(best)
  console.log(`${chess.history().length} ${move.san} ${chess.turn()}`)
}

console.log(chess.history().join(' '))
engine.terminate()

function bestMove(fen) {
  return new Promise((resolve) => {
    handlers.push((text) => {
      if (!text.includes('bestmove')) return
      handlers.pop()
      const best = /bestmove\s+(\S+)/.exec(text)?.[1]
      resolve(best)
    })
    engine.processCommand(`position fen ${fen}`)
    engine.processCommand(`go depth ${depth}`)
  })
}
