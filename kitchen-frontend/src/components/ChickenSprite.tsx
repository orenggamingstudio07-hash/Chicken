interface ChickenSpriteProps {
  mood: 'idle' | 'hopping' | 'win' | 'roasted';
}

const SPRITES = {
  idle: '/chicken/idle.webp',
  hop: '/chicken/hop.webp',
  win: '/chicken/win.webp',
  roast: '/chicken/roast.webp',
} as const;

if (typeof window !== 'undefined') {
  for (const src of Object.values(SPRITES)) {
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
  }
}

export function ChickenSprite({ mood }: ChickenSpriteProps) {
  const isBust = mood === 'roasted';
  const isWin = mood === 'win';
  const isHop = mood === 'hopping';

  const spriteSrc = isBust
    ? SPRITES.roast
    : isWin
      ? SPRITES.win
      : isHop
        ? SPRITES.hop
        : SPRITES.idle;

  return (
    <div className={`chicken-sprite chicken-${mood}`} aria-label={`Chicken ${mood}`}>
      <div className="chicken-shadow" />

      {isHop && (
        <div className="dust-puffs" aria-hidden="true">
          <span className="dust d1" />
          <span className="dust d2" />
          <span className="dust d3" />
        </div>
      )}

      {isBust && (
        <>
          <div className="feather-burst" aria-hidden="true">
            <span className="feather f1" />
            <span className="feather f2" />
            <span className="feather f3" />
            <span className="feather f4" />
            <span className="feather f5" />
            <span className="feather f6" />
          </div>
          <div className="roast-smoke-plume" aria-hidden="true">
            <span className="smoke-puff sp1" />
            <span className="smoke-puff sp2" />
            <span className="smoke-puff sp3" />
            <span className="smoke-puff sp4" />
            <span className="smoke-puff sp5" />
            <span className="smoke-puff sp6" />
            <span className="smoke-puff sp7" />
            <span className="smoke-puff sp8" />
          </div>
          <div className="roast-heat-halo" aria-hidden="true" />
        </>
      )}

      <img
        src={spriteSrc}
        alt={`Chicken ${mood}`}
        className="chicken-svg chicken-img-3d"
        width={320}
        height={320}
        loading="eager"
        decoding="sync"
        draggable={false}
      />

      {isBust && (
        <>
          <div className="roast-ember-bed" aria-hidden="true" />
          <div className="roast-sparks" aria-hidden="true">
            <i /><i /><i /><i /><i /><i /><i /><i /><i /><i />
          </div>
        </>
      )}
    </div>
  );
}
