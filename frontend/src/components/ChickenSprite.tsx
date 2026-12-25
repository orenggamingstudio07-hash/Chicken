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

      {/* Orbiting dizzy stars on Highway roadkill only (Dungeon uses real smoke & sparks!) */}
      {isRoadkill && (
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

      {/* Soft billowing charcoal smoke & heat plume rising off the roasting chicken */}
      {isRoastedLook && (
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
      )}

      {/* Pulsing fiery furnace heat halo wrapping behind the chicken */}
      {isRoastedLook && (
        <div className="roast-heat-halo" aria-hidden="true" />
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

      {/* Glowing hot ember bed + translucent wrapping flames + popping sizzle sparks */}
      {isRoastedLook && (
        <>
          <div className="roast-ember-bed" aria-hidden="true" />
          <svg
            className="roast-front-flames"
            viewBox="0 0 180 128"
            preserveAspectRatio="xMidYMax meet"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="fgFlameSide" x1="0" y1="1" x2="0" y2="0">
                <stop offset="0%" stopColor="#b91c1c" stopOpacity="0.95" />
                <stop offset="42%" stopColor="#ea580c" stopOpacity="0.88" />
                <stop offset="78%" stopColor="#f59e0b" stopOpacity="0.55" />
                <stop offset="100%" stopColor="#fef08a" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="fgFlameLow" x1="0" y1="1" x2="0" y2="0">
                <stop offset="0%" stopColor="#dc2626" stopOpacity="0.95" />
                <stop offset="48%" stopColor="#f97316" stopOpacity="0.85" />
                <stop offset="85%" stopColor="#fde047" stopOpacity="0.48" />
                <stop offset="100%" stopColor="#fef9c3" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="fgFlameCore" x1="0" y1="1" x2="0" y2="0">
                <stop offset="0%" stopColor="#fefce8" stopOpacity="0.98" />
                <stop offset="45%" stopColor="#fde047" stopOpacity="0.78" />
                <stop offset="100%" stopColor="#f97316" stopOpacity="0" />
              </linearGradient>
            </defs>

            {/* Left tall flame tongue licking up beside the chicken's wing */}
            <path
              className="flame-tongue ft-side-l"
              d="M6 128 C2 96 14 76 18 52 C24 68 34 54 32 22 C44 50 54 68 58 92 C60 108 58 122 54 128 Z"
              fill="url(#fgFlameSide)"
            />
            {/* Right tall flame tongue licking up beside the chicken's head/chest */}
            <path
              className="flame-tongue ft-side-r"
              d="M126 128 C122 104 132 76 144 44 C146 66 156 54 162 24 C170 58 178 90 174 128 Z"
              fill="url(#fgFlameSide)"
            />
            {/* Low curling flames wrapping gently across the chicken's feet (face & chest stay clear!) */}
            <path
              className="flame-tongue ft-fg-a"
              d="M16 128 C14 104 28 86 38 74 C46 92 56 80 66 66 C74 86 84 96 92 72 C102 92 114 82 122 64 C134 86 150 96 164 128 Z"
              fill="url(#fgFlameLow)"
            />
            {/* Bright white-yellow sizzling furnace tongues at base */}
            <path
              className="flame-tongue ft-fg-b"
              d="M36 128 C38 110 50 98 58 84 C68 104 78 94 90 80 C100 98 110 104 120 88 C132 104 142 114 144 128 Z"
              fill="url(#fgFlameCore)"
            />
          </svg>
          <div className="roast-sparks" aria-hidden="true">
            <i /><i /><i /><i /><i /><i /><i /><i /><i /><i />
          </div>
        </>
      )}
    </div>
  );
}
