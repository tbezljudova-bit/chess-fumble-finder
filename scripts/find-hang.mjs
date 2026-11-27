import { Chess } from 'chess.js'

const moves = process.argv.slice(2)
const chess = new Chess()
for (const move of moves) chess.move(move)
console.log(chess.fen())
console.log(chess.ascii())
const fen = chess.fen()
for (const move of chess.moves({ verbose: true })) {
  const next = new Chess(fen)
  next.move(move)
  for (const capture of next.moves({ verbose: true })) {
    if (!capture.captured || capture.captured === 'p' || capture.captured === 'k') continue
    const after = new Chess(next.fen())
    after.move(capture)
    const recaptured = after.moves({ verbose: true }).some((reply) => reply.to === capture.to && reply.captured)
    const heavy = capture.captured === 'q' || capture.captured === 'r'
    const cheapAttacker = capture.piece === 'p' || capture.piece === 'n' || capture.piece === 'b'
    if (!recaptured || (heavy && cheapAttacker)) {
      console.log(
        `${move.san} hangs ${capture.captured} via ${capture.san}${move.captured ? ' (capture)' : ''}${recaptured ? ' (recapture exists)' : ''}`,
      )
      break
    }
  }
}
