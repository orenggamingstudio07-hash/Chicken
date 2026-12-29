interface ChickenSpriteProps {
  mood: 'idle' | 'hopping' | 'win' | 'derailed';
}

const SPRITES = {
  idle: '/chicken/idle.webp',
  hop: '/chicken/hop.webp',
  win: '/chicken/win.webp',
  derailed: '/chicken/roast.webp',
} as const;

if (typeof window !== 'undefined') {
  for (const src of Object.values(SPRITES)) {
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
  }
}

export function ChickenSprite({ mood }: ChickenSpriteProps) {
  const isBust = mood === 'derailed';
  const isWin = mood === 'win';
  const isHop = mood === 'hopping';

  const spriteSrc = isWin ? SPRITES.win : isHop ? SPRITES.hop : SPRITES.idle;

  return (
    <div
      className={`chicken-sprite chicken-${mood} ${isBust ? 'chicken-roadkill' : ''}`}
      aria-label={`Chicken ${mood}`}
    >
      <div className="chicken-shadow" />

      {/* Impact dust / gravel splash when hit by a train */}
      {isBust && (
        <div className="crash-splatter" aria-hidden="true">
          <svg viewBox="0 0 180 120" className="splatter-puddle">
            <path
              d="M42 64 C28 54 34 38 52 40 C58 26 78 24 88 36 C104 22 128 30 126 48 C148 48 156 68 138 78 C146 92 124 102 108 92 C96 106 72 104 66 90 C44 98 26 84 36 72 C24 68 30 62 42 64 Z"
              fill="#b91c1c"
              opacity="0.9"
            />
            <ellipse cx="78" cy="58" rx="28" ry="16" fill="#dc2626" opacity="0.86" />
            <circle cx="24" cy="52" r="6" fill="#dc2626" />
            <circle cx="156" cy="56" r="7" fill="#b91c1c" />
            <circle cx="144" cy="28" r="5" fill="#dc2626" />
          </svg>
          <span className="splat-drop sd1" />
          <span className="splat-drop sd2" />
          <span className="splat-drop sd3" />
          <span className="splat-drop sd4" />
        </div>
      )}

      {isHop && (
        <div className="dust-puffs" aria-hidden="true">
          <span className="dust d1" />
          <span className="dust d2" />
          <span className="dust d3" />
        </div>
      )}

      {isBust && (
        <div className="feather-burst" aria-hidden="true">
          <span className="feather f1" />
          <span className="feather f2" />
          <span className="feather f3" />
          <span className="feather f4" />
          <span className="feather f5" />
          <span className="feather f6" />
        </div>
      )}

      {isBust && (
        <svg className="dizzy-stars" viewBox="0 0 110 42" aria-hidden="true">
          <g className="star-orbit-a">
            <path
              d="M22 22 L25 13 L28 22 L37 22 L30 27 L33 36 L25 30 L17 36 L20 27 L13 22Z"
              fill="#fde047"
              stroke="#78350f"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          </g>
          <g className="star-orbit-b">
            <path
              d="M84 14 L86.5 7 L89 14 L96 14 L90.5 18.5 L92.5 25 L86.5 20.5 L80.5 25 L82.5 18.5 L77 14Z"
              fill="#fef08a"
              stroke="#78350f"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          </g>
        </svg>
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
    </div>
  );
}
