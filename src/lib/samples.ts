import bishop from '../../samples/loose-bishop.pgn?raw'
import knight from '../../samples/italian-knight.pgn?raw'
import queen from '../../samples/sicilian-queen.pgn?raw'
import { libraryFromPgn, type LibraryGame } from './library'

export type SampleSpec = {
  id: string
  title: string
  blurb: string
  pgn: string
  playerName: string
}

export const SAMPLES: SampleSpec[] = [
  {
    id: 'sample-bishop',
    title: 'The loose bishop',
    blurb: 'Jordan Hale as White in an Italian. A fictional rapid game, bundled so the demo works with no network.',
    pgn: bishop.trim(),
    playerName: 'Jordan Hale',
  },
  {
    id: 'sample-queen',
    title: 'The queen on d6',
    blurb: 'Jordan Hale as White in a Sicilian. Another fictional game for the offline pattern view.',
    pgn: queen.trim(),
    playerName: 'Jordan Hale',
  },
  {
    id: 'sample-knight',
    title: 'The knight on e4',
    blurb: 'Jordan Hale as Black in an Italian. Fictional, and unfinished on purpose.',
    pgn: knight.trim(),
    playerName: 'Jordan Hale',
  },
]

export function sampleGame(id: string): LibraryGame {
  const spec = SAMPLES.find((entry) => entry.id === id) ?? SAMPLES[0]
  if (!spec) throw new Error('No sample games are bundled.')
  return toLibrary(spec)
}

export function sampleGames(): LibraryGame[] {
  return SAMPLES.map(toLibrary)
}

function toLibrary(spec: SampleSpec): LibraryGame {
  const built = libraryFromPgn({
    pgn: spec.pgn,
    id: spec.id,
    source: 'sample',
    playerName: spec.playerName,
    timeClass: 'rapid',
  })
  if ('error' in built) throw new Error(built.error)
  return built.game
}
