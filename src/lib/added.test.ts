import { describe, expect, it } from 'vitest'
import { loadAddedGames, mergeAdded, removeAddedGame, saveAddedGame } from './added'
import type { LibraryGame } from './library'

function memory(): Storage {
  const data = new Map<string, string>()
  return {
    get length() {
      return data.size
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => {
      data.delete(key)
    },
    setItem: (key, value) => {
      data.set(key, value)
    },
  }
}

function game(id: string): LibraryGame {
  return {
    id,
    source: 'chesscom',
    parsed: { id, moves: [{ san: 'e4' }] },
    playerName: 'Lunichessplay',
  } as LibraryGame
}

describe('added games', () => {
  it('keeps added games per player, newest first, and drops a duplicate', () => {
    const store = memory()
    saveAddedGame(store, 'Lunichessplay', game('https://www.chess.com/game/live/111'))
    saveAddedGame(store, 'Lunichessplay', game('https://www.chess.com/game/live/222'))
    saveAddedGame(store, 'Other', game('https://www.chess.com/game/live/333'))
    saveAddedGame(store, 'lunichessplay', game('https://www.chess.com/game/live/111'))
    const saved = loadAddedGames(store, 'Lunichessplay')
    expect(saved.map((entry) => entry.id)).toEqual([
      'https://www.chess.com/game/live/111',
      'https://www.chess.com/game/live/222',
    ])
    expect(loadAddedGames(store, 'Other')).toHaveLength(1)
  })

  it('places added games above the feed and hides one that is already in it', () => {
    const feed = [game('https://www.chess.com/game/live/15')]
    const added = [game('https://www.chess.com/game/live/99'), game('https://www.chess.com/game/live/15')]
    const list = mergeAdded(feed, added)
    expect(list.map((entry) => [entry.id, entry.added])).toEqual([
      ['https://www.chess.com/game/live/99', true],
      ['https://www.chess.com/game/live/15', false],
    ])
  })

  it('removes an added game and leaves the feed alone', () => {
    const store = memory()
    saveAddedGame(store, 'Lunichessplay', game('https://www.chess.com/game/live/99'))
    expect(removeAddedGame(store, 'Lunichessplay', '99')).toEqual([])
    expect(loadAddedGames(store, 'Lunichessplay')).toEqual([])
  })
})
