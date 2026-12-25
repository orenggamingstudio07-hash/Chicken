interface ChickenSpriteProps {
  mood: 'idle' | 'hopping' | 'win' | 'roasted';
  theme?: 'dungeon' | 'highway';
}

const SPRITES = {
  idle: '/chicken/idle.webp',
  hop: '/chicken/hop.webp',
  win: '/chicken/win.webp',
  roast: '/chicken/roast.webp',
} as const;

// Warm browser image cache immediately at module load for 0ms state swaps
if (typeof window !== 'undefined') {
  for (const src of Object.values(SPRITES)) {
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
  }
}

/**
 * Photorealistic 3D studio-rendered chicken sprites (compact transparent WebP, ~57 KB total)
 * matching the Highway 3D vehicles & Dungeon forge theme with instant 0ms mood switching.
 */
export function ChickenSprite({ mood, theme = 'dungeon' }: ChickenSpriteProps) {
  const isBust = mood === 'roasted';
  const isRoastedLook = isBust && theme === 'dungeon';
  const isRoadkill = isBust && theme === 'highway';
  const isWin = mood === 'win';
  const isHop = mood === 'hopping';

  const spriteSrc = isRoastedLook
    ? SPRITES.roast
    : isWin
      ? SPRITES.win
      : isHop
        ? SPRITES.hop
        : SPRITES.idle;

  return (
    <div
      className={`chicken-sprite chicken-${mood} ${isRoadkill ? 'chicken-roadkill' : ''}`}
      aria-label={`Chicken ${mood}`}
    >
      {/* Dynamic ground contact shadow */}
      <div className="chicken-shadow" />

      {/* Stylized arcade red splash puddle + flying droplets on Highway accident */}
      {isRoadkill && (
        <div className="crash-splatter" aria-hidden="true">
          <svg viewBox="0 0 180 120" className="splatter-puddle">
            <path
              d="M42 64 C28 54 34 38 52 40 C58 26 78 24 88 36 C104 22 128 30 126 48 C148 48 156 68 138 78 C146 92 124 102 108 92 C96 106 72 104 66 90 C44 98 26 84 36 72 C24 68 30 62 42 64 Z"
              fill="#b91c1c"
              opacity="0.92"
            />
            <ellipse cx="78" cy="58" rx="28" ry="16" fill="#dc2626" opacity="0.88" />
            <ellipse cx="96" cy="52" rx="14" ry="8" fill="#ef4444" opacity="0.65" />
            <circle cx="22" cy="52" r="7" fill="#dc2626" />
            <circle cx="158" cy="56" r="8" fill="#b91c1c" />
            <circle cx="144" cy="28" r="5" fill="#dc2626" />
            <circle cx="48" cy="102" r="6" fill="#b91c1c" />
            <circle cx="122" cy="106" r="5.5" fill="#dc2626" />
          </svg>
          <span className="splat-drop sd1" />
          <span className="splat-drop sd2" />
          <span className="splat-drop sd3" />
          <span className="splat-drop sd4" />
          <span className="splat-drop sd5" />
          <span className="splat-drop sd6" />
        </div>
      )}

      {/* Landing / takeoff dust puffs */}
      {isHop && (
        <div className="dust-puffs" aria-hidden="true">
          <span className="dust d1" />
          <span className="dust d2" />
          <span className="dust d3" />
        </div>
      )}

      {/* Tumbling feathers on bust */}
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

      {/* Orbiting dizzy stars on bust */}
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

      {/* Thick billowing dark charcoal smoke curls when roasted */}
      {isRoastedLook && (
        <svg className="roast-smoke" viewBox="0 0 140 96" aria-hidden="true">
          <circle className="smoke s1" cx="46" cy="70" r="14" fill="#334155" />
          <circle className="smoke s2" cx="72" cy="64" r="18" fill="#1f2937" />
          <circle className="smoke s3" cx="96" cy="72" r="13" fill="#475569" />
          <circle className="smoke s4" cx="58" cy="56" r="15" fill="#64748b" />
          <circle className="smoke s5" cx="84" cy="58" r="12" fill="#94a3b8" />
        </svg>
      )}

      {/* Preloaded 3D WebP sprite — eager + sync decode for instant zero-flicker swaps */}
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

      {/* Foreground licking flame tongues wrapping right in front of the chicken's feet! */}
      {isRoastedLook && (
        <svg className="roast-front-flames" viewBox="0 0 160 88" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
          <defs>
            <linearGradient id="fgFlameOrange" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="#dc2626" />
              <stop offset="55%" stopColor="#f97316" />
              <stop offset="100%" stopColor="#fde047" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="fgFlameYellow" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="#fef9c3" />
              <stop offset="65%" stopColor="#facc15" />
              <stop offset="100%" stopColor="#f97316" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            className="flame-tongue ft-fg-a"
            d="M14 88 C10 62 24 46 28 24 C36 44 44 36 52 14 C60 40 70 48 80 18 C90 46 98 34 108 10 C114 40 126 48 134 26 C140 50 150 66 146 88 Z"
            fill="url(#fgFlameOrange)"
            opacity="0.92"
          />
          <path
            className="flame-tongue ft-fg-b"
            d="M32 88 C30 68 42 54 48 38 C56 58 66 56 76 34 C86 58 98 54 106 32 C112 56 126 66 128 88 Z"
            fill="url(#fgFlameYellow)"
            opacity="0.9"
          />
        </svg>
      )}
    </div>
  );
}
