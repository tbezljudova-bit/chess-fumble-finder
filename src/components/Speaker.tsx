import { pieceFile, pieceName, squareIsLight } from '../lib/piece'

export function Speaker({
  joke,
  piece,
  color,
  square,
}: {
  joke: string
  piece: string
  color: string
  square: string
}) {
  const name = pieceName(piece)
  const light = squareIsLight(square)
  const src = `${import.meta.env.BASE_URL}pieces/${pieceFile(color, piece)}.svg`
  return (
    <div className="speaker-block">
      <p className="speaker-caption">
        The {name} on {square} has something to say
      </p>
      <div className="speaker">
        <div className={`speaker-tile${light ? ' light' : ' dark'}`}>
          <img src={src} alt="" />
        </div>
        <div className="speech">
          <p>{joke}</p>
        </div>
      </div>
    </div>
  )
}
