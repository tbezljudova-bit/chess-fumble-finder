import { createRequire } from 'node:module'
import { performance } from 'node:perf_hooks'

const require = createRequire(import.meta.url)
const init = require('stockfish')

const fen = process.argv[2] || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const depth = Number(process.argv[3] || 10)

const lines = []
const engine = init('lite-single', (line) => {
  const text = String(line)
  lines.push(text)
  if (text.startsWith('bestmove')) {
    const elapsed = performance.now() - started
    const info = [...lines].reverse().find((entry) => entry.includes(' score '))
    console.log(JSON.stringify({ depth, ms: Math.round(elapsed), best: text, info }))
    engine.terminate()
  }
})

let started = 0
engine.processCommand('uci')
engine.processCommand('setoption name Hash value 16')
engine.processCommand('isready')
engine.processCommand(`position fen ${fen}`)
started = performance.now()
engine.processCommand(`go depth ${depth}`)
