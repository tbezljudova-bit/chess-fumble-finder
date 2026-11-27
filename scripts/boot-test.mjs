import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const init = require('stockfish')
const engine = init('lite-single', (line) => {
  console.log('LINE', JSON.stringify(String(line)))
  if (String(line) === 'uciok') {
    engine.processCommand('setoption name Hash value 16')
    engine.processCommand('isready')
  }
  if (String(line) === 'readyok') {
    console.log('READY')
    engine.terminate()
  }
})
engine.processCommand('uci')
setTimeout(() => {
  console.log('TIMEOUT')
  process.exit(1)
}, 4000)
