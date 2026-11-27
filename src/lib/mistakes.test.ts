import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { classifyMistake } from './mistakes'
import { parseClk, baseSecondsFromTimeControl } from './clock'
import { parseGame, splitPgn } from './pgn'
import { phaseAt } from './phase'

function fenOf(setup: (chess: Chess) => void): string {
  const chess = new Chess()
  chess.clear()
  setup(chess)
  return chess.fen()
}

describe('classifyMistake', () => {
  it('calls an undefended queen a hanging piece', () => {
    const fen = fenOf((chess) => {
      chess.put({ type: 'k', color: 'w' }, 'e1')
      chess.put({ type: 'q', color: 'w' }, 'd1')
      chess.put({ type: 'k', color: 'b' }, 'e8')
      chess.put({ type: 'n', color: 'b' }, 'c3')
    })
    const mistake = classifyMistake({
      fenBefore: fen,
      playedUci: 'e1d2',
      bestUci: 'd1d2',
      player: 'w',
      clockSeconds: 240,
      baseSeconds: 600,
      afterCapture: true,
    })
    expect(mistake.type).toBe('hanging_piece')
    expect(mistake.piece).toBe('queen')
    expect(mistake.afterCapture).toBe(true)
  })

  it('calls a knight fork a missed tactic', () => {
    const fen = fenOf((chess) => {
      chess.put({ type: 'k', color: 'w' }, 'e1')
      chess.put({ type: 'n', color: 'w' }, 'd5')
      chess.put({ type: 'p', color: 'w' }, 'h2')
      chess.put({ type: 'k', color: 'b' }, 'e8')
      chess.put({ type: 'r', color: 'b' }, 'a8')
      chess.put({ type: 'p', color: 'b' }, 'b7')
    })
    const mistake = classifyMistake({
      fenBefore: fen,
      playedUci: 'h2h3',
      bestUci: 'd5c7',
      player: 'w',
      clockSeconds: null,
      baseSeconds: null,
      afterCapture: false,
    })
    expect(mistake.type).toBe('missed_tactic')
    expect(mistake.piece).toBe('knight')
  })

  it('calls a free queen a missed capture', () => {
    const fen = fenOf((chess) => {
      chess.put({ type: 'k', color: 'w' }, 'e1')
      chess.put({ type: 'n', color: 'w' }, 'g5')
      chess.put({ type: 'p', color: 'w' }, 'a2')
      chess.put({ type: 'k', color: 'b' }, 'e8')
      chess.put({ type: 'q', color: 'b' }, 'h7')
    })
    const mistake = classifyMistake({
      fenBefore: fen,
      playedUci: 'a2a3',
      bestUci: 'g5h7',
      player: 'w',
      clockSeconds: 90,
      baseSeconds: 300,
      afterCapture: false,
    })
    expect(mistake.type).toBe('missed_capture')
    expect(mistake.piece).toBe('queen')
  })

  it('calls a king move the better defense when nothing is hanging', () => {
    const fen = fenOf((chess) => {
      chess.put({ type: 'k', color: 'w' }, 'g1')
      chess.put({ type: 'p', color: 'w' }, 'a2')
      chess.put({ type: 'n', color: 'w' }, 'b1')
      chess.put({ type: 'k', color: 'b' }, 'e8')
    })
    const mistake = classifyMistake({
      fenBefore: fen,
      playedUci: 'a2a3',
      bestUci: 'g1h1',
      player: 'w',
      clockSeconds: null,
      baseSeconds: null,
      afterCapture: false,
    })
    expect(mistake.type).toBe('king_safety')
    expect(mistake.piece).toBe('king')
  })

  it('calls a loose pawn an unforced pawn weakness', () => {
    const fen = fenOf((chess) => {
      chess.put({ type: 'k', color: 'w' }, 'e1')
      chess.put({ type: 'p', color: 'w' }, 'e4')
      chess.put({ type: 'p', color: 'w' }, 'a2')
      chess.put({ type: 'k', color: 'b' }, 'e8')
      chess.put({ type: 'p', color: 'b' }, 'd5')
    })
    const mistake = classifyMistake({
      fenBefore: fen,
      playedUci: 'a2a3',
      bestUci: 'e4e5',
      player: 'w',
      clockSeconds: null,
      baseSeconds: null,
      afterCapture: false,
    })
    expect(mistake.type).toBe('pawn_weakness')
    expect(mistake.piece).toBe('pawn')
  })

  it('lets a short clock override the underlying mistake', () => {
    const fen = fenOf((chess) => {
      chess.put({ type: 'k', color: 'w' }, 'e1')
      chess.put({ type: 'q', color: 'w' }, 'd1')
      chess.put({ type: 'k', color: 'b' }, 'e8')
      chess.put({ type: 'n', color: 'b' }, 'c3')
    })
    const mistake = classifyMistake({
      fenBefore: fen,
      playedUci: 'e1d2',
      bestUci: 'd1a4',
      player: 'w',
      clockSeconds: 8,
      baseSeconds: 600,
      afterCapture: true,
    })
    expect(mistake.type).toBe('time_trouble')
    expect(mistake.underlying).toBe('hanging_piece')
  })
})

describe('clocks, phase, and pgn', () => {
  it('parses clock comments and time controls', () => {
    expect(parseClk('[%clk 0:00:08]')).toBe(8)
    expect(parseClk('[%clk 1:02:03]')).toBe(3723)
    expect(parseClk('[%clk 0:05]')).toBe(5)
    expect(baseSecondsFromTimeControl('180+2')).toBe(180)
    expect(baseSecondsFromTimeControl('1/86400')).toBeNull()
  })

  it('reads a game with clocks and keeps the time available before the move', () => {
    const pgn = `[Event "Sample"]
[White "Alex Carter"]
[Black "Jordan Hale"]
[Result "1-0"]
[TimeControl "600"]
[Opening "Italian Game"]

1. e4 {[%clk 0:09:58]} e5 {[%clk 0:09:57]} 2. Nf3 {[%clk 0:09:40]} Nc6 {[%clk 0:00:06]} 1-0`
    const parsed = parseGame(pgn, 'clock-game')
    expect('game' in parsed).toBe(true)
    if (!('game' in parsed)) return
    const blackSecond = parsed.game.moves[3]
    expect(blackSecond?.san).toBe('Nc6')
    expect(blackSecond?.clockBefore).toBe(597)
    expect(parsed.game.opening).toBe('Italian Game')
    expect(parsed.game.baseSeconds).toBe(600)
    expect(phaseAt(parsed.game.startFen)).toBe('opening')
  })

  it('splits two pasted games', () => {
    const text = `[Event "A"]
[White "A"]
[Black "B"]
[Result "*"]

1. e4 e5 *

[Event "B"]
[White "C"]
[Black "D"]
[Result "*"]

1. d4 d5 *`
    expect(splitPgn(text)).toHaveLength(2)
  })

  it('calls a queenless low-material position an endgame', () => {
    const chess = new Chess()
    chess.clear()
    chess.put({ type: 'k', color: 'w' }, 'e1')
    chess.put({ type: 'r', color: 'w' }, 'a1')
    chess.put({ type: 'k', color: 'b' }, 'e8')
    const fen = chess.fen().replace(/ 1$/, ' 40')
    expect(phaseAt(fen)).toBe('endgame')
  })
})
