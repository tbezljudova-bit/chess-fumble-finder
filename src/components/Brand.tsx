const piece = `${import.meta.env.BASE_URL}pieces/wN.svg`

export function BrandMark({ large = false }: { large?: boolean }) {
  const size = large ? 72 : 32
  const half = size / 2
  return (
    <span className={large ? 'hero-mark' : 'mark'} aria-hidden="true">
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size}>
        <rect width={half} height={half} fill="#EBECD0" />
        <rect x={half} width={half} height={half} fill="#779556" />
        <rect y={half} width={half} height={half} fill="#779556" />
        <rect x={half} y={half} width={half} height={half} fill="#EBECD0" />
      </svg>
      <img className={large ? 'hero-piece' : 'mark-piece'} src={piece} alt="" />
    </span>
  )
}

export function Brand({ onHome }: { onHome: () => void }) {
  return (
    <button type="button" className="brand" onClick={onHome}>
      <BrandMark />
      <div className="brand-name">
        Fumble <span>Finder</span>
      </div>
    </button>
  )
}
