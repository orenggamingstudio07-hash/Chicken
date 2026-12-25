interface ChickenSpriteProps {
  mood: 'idle' | 'hopping' | 'win' | 'roasted';
  theme?: 'dungeon' | 'highway';
}

/**
 * Rich 2.5D studio-shaded animated chicken with independent skeletal parts:
 * - Soft layered gradients (warm cream highlights, cool belly shading, glossy comb & beak)
 * - Blinking eyelids & nervous glancing pupils
 * - Breathing squash-and-stretch body anchored at feet
 * - Secondary jiggle on comb, wattle & tail feathers
 * - Articulated flapping wing & alternating striding legs during hop
 * - Landing dust puffs & dynamic scaling contact shadow
 * - Detailed roasted/hit state with curling smoke & tumbling feathers
 */
export function ChickenSprite({ mood, theme = 'dungeon' }: ChickenSpriteProps) {
  const isBust = mood === 'roasted';
  const isRoastedLook = isBust && theme === 'dungeon';
  const isRoadkill = isBust && theme === 'highway';
  const isWin = mood === 'win';
  const isHop = mood === 'hopping';

  return (
    <div
      className={`chicken-sprite chicken-${mood} ${isRoadkill ? 'chicken-roadkill' : ''}`}
      aria-label={`Chicken ${mood}`}
    >
      {/* Dynamic ground shadow shrinks during leap */}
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

      {/* Shimmering 3D Crown on Win */}
      {isWin && (
        <svg className="chicken-crown" viewBox="0 0 60 36" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="crnGold" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fef9c3" />
              <stop offset="45%" stopColor="#facc15" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
          </defs>
          <path
            d="M5 30 L9 8 L21 19 L30 4 L39 19 L51 8 L55 30 Z"
            fill="url(#crnGold)"
            stroke="#713f12"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <circle cx="30" cy="20" r="3.6" fill="#ef4444" stroke="#713f12" strokeWidth="1.2" />
          <circle cx="16" cy="23" r="2.2" fill="#38bdf8" stroke="#0c4a6e" strokeWidth="0.8" />
          <circle cx="44" cy="23" r="2.2" fill="#38bdf8" stroke="#0c4a6e" strokeWidth="0.8" />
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

      <svg viewBox="0 0 160 160" className="chicken-svg" role="img">
        <defs>
          {/* Body plush shading */}
          <radialGradient id={isRoastedLook ? 'bodyRoast' : 'bodyPlush'} cx="38%" cy="32%" r="72%">
            <stop offset="0%" stopColor={isRoastedLook ? '#d97706' : '#fffdf7'} />
            <stop offset="48%" stopColor={isRoastedLook ? '#b45309' : '#f8fafc'} />
            <stop offset="82%" stopColor={isRoastedLook ? '#78350f' : '#d5dfed'} />
            <stop offset="100%" stopColor={isRoastedLook ? '#451a03' : '#aebdd4'} />
          </radialGradient>

          {/* Soft neck/breast fluff gradient */}
          <radialGradient id={isRoastedLook ? 'chestRoast' : 'chestPlush'} cx="50%" cy="28%" r="70%">
            <stop offset="0%" stopColor={isRoastedLook ? '#f59e0b' : '#ffffff'} />
            <stop offset="100%" stopColor={isRoastedLook ? '#92400e' : '#e2e8f0'} stopOpacity="0.2" />
          </radialGradient>

          {/* Wing sculpted gradient */}
          <linearGradient id={isRoastedLook ? 'wingRoast' : 'wingPlush'} x1="0" y1="0" x2="0.8" y2="1">
            <stop offset="0%" stopColor={isRoastedLook ? '#b45309' : '#ffffff'} />
            <stop offset="65%" stopColor={isRoastedLook ? '#78350f' : '#dbe4f0'} />
            <stop offset="100%" stopColor={isRoastedLook ? '#451a03' : '#9eb0ca'} />
          </linearGradient>

          {/* Glossy red comb & wattle */}
          <linearGradient id={isRoastedLook ? 'combRoast' : 'combGloss'} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={isRoastedLook ? '#991b1b' : '#ff6b6b'} />
            <stop offset="45%" stopColor={isRoastedLook ? '#7f1d1d' : '#ef4444'} />
            <stop offset="100%" stopColor={isRoastedLook ? '#450a0a' : '#991b1b'} />
          </linearGradient>

          {/* Sculpted golden beak */}
          <linearGradient id="beakTop" x1="0" y1="0" x2="1" y2="0.8">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="48%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#c2410c" />
          </linearGradient>

          <linearGradient id="beakBot" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ea580c" />
            <stop offset="100%" stopColor="#9a3412" />
          </linearGradient>

          {/* Legs */}
          <linearGradient id="legGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#c2410c" />
          </linearGradient>

          {/* Eye sclera glossy */}
          <radialGradient id="eyeSclera" cx="35%" cy="30%" r="72%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="72%" stopColor="#fef9e7" />
            <stop offset="100%" stopColor="#d6d3c4" />
          </radialGradient>

          {/* Soft ambient shadow under wing */}
          <filter id="softDrop" x="-15%" y="-15%" width="130%" height="135%">
            <feDropShadow dx="0" dy="3" stdDeviation="2.5" floodColor="#1e293b" floodOpacity="0.28" />
          </filter>
        </defs>

        {/* ===== BACK LEG (alternates during hop!) ===== */}
        <g className="chk-leg-back">
          <path
            d="M78 118 L77 138"
            stroke="url(#legGrad)"
            strokeWidth="7.5"
            strokeLinecap="round"
          />
          {/* Back leg darker drumstick cuff */}
          <path d="M72 115 Q78 124 85 116" fill={isRoastedLook ? '#78350f' : '#c6d2e3'} />
          {/* 3 toes */}
          <path
            d="M77 137 L93 139 M77 137 L87 144 M77 137 L69 140"
            stroke="#c2410c"
            strokeWidth="5.2"
            strokeLinecap="round"
          />
          <path
            d="M77 136 L91 138 M77 136 L85 142"
            stroke="#fbbf24"
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity="0.7"
          />
        </g>

        {/* ===== FRONT LEG ===== */}
        <g className="chk-leg-front">
          <path
            d="M61 118 L60 139"
            stroke="url(#legGrad)"
            strokeWidth="8"
            strokeLinecap="round"
          />
          {/* Front feathered drumstick */}
          <path d="M53 114 Q61 126 70 116" fill={isRoastedLook ? '#92400e' : '#e2e8f0'} />
          {/* 3 toes */}
          <path
            d="M60 138 L78 140 M60 138 L72 145 M60 138 L50 141"
            stroke="#d97706"
            strokeWidth="5.6"
            strokeLinecap="round"
          />
          <path
            d="M60 137 L75 139 M60 137 L70 143"
            stroke="#fde047"
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity="0.85"
          />
        </g>

        {/* ===== BODY RIG (breathes & squashes anchored at hips) ===== */}
        <g className="chk-body-rig">
          {/* Articulated TAIL FEATHERS (gentle wag) */}
          <g className="chk-tail">
            <path
              d="M36 92 C14 88 8 72 19 64 C24 68 30 74 37 78 Z"
              fill={isRoastedLook ? '#78350f' : '#e2e8f0'}
              stroke={isRoastedLook ? '#451a03' : '#7b8aa3'}
              strokeWidth="1.8"
            />
            <path
              d="M34 86 C15 76 14 57 26 51 C31 58 36 66 42 74 Z"
              fill={isRoastedLook ? '#92400e' : '#f8fafc'}
              stroke={isRoastedLook ? '#451a03' : '#8d9cb5'}
              strokeWidth="1.8"
            />
            <path
              d="M40 78 C27 64 31 46 42 46 C46 53 48 63 50 74 Z"
              fill={isRoastedLook ? '#b45309' : '#ffffff'}
              stroke={isRoastedLook ? '#451a03' : '#9aa9c2'}
              strokeWidth="1.6"
            />
          </g>

          {/* Sculpted Plump Body */}
          <path
            d="M36 92 C29 70 43 44 65 34 C82 26 102 31 112 46 C122 61 120 88 108 106 C94 126 48 128 36 92 Z"
            fill={`url(#${isRoastedLook ? 'bodyRoast' : 'bodyPlush'})`}
            stroke={isRoastedLook ? '#451a03' : '#64748b'}
            strokeWidth="2.2"
          />

          {/* Fluffy Breast Feather Highlight Layers */}
          <path
            d="M90 66 C108 68 115 86 104 103 C93 116 74 118 65 110 C75 103 82 86 90 66 Z"
            fill={`url(#${isRoastedLook ? 'chestRoast' : 'chestPlush'})`}
          />
          {!isRoastedLook && (
            <g fill="none" stroke="#cbd5e1" strokeWidth="2.2" strokeLinecap="round" opacity="0.72">
              <path d="M90 80 C96 84 98 90 94 95" />
              <path d="M81 94 C87 99 90 104 86 109" />
              <path d="M68 106 C74 111 78 114 73 117" />
            </g>
          )}

          {/* Subtle warm bounce light from floor / fire */}
          <path
            d="M46 112 C62 122 92 120 106 104"
            fill="none"
            stroke={isRoastedLook ? '#fb923c' : '#fde68a'}
            strokeWidth="4"
            strokeLinecap="round"
            opacity={isRoastedLook ? '0.55' : '0.28'}
          />

          {/* Glossy Red Comb (secondary jiggle!) */}
          <g className="chk-comb" filter="url(#softDrop)">
            <path
              d="M57 42 C49 23 62 11 71 23 C75 8 92 8 94 25 C103 17 112 26 104 37 C100 41 92 43 84 43 C73 43 63 44 57 42 Z"
              fill={`url(#${isRoastedLook ? 'combRoast' : 'combGloss'})`}
              stroke={isRoastedLook ? '#3b0707' : '#7f1d1d'}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            {!isRoastedLook && (
              <>
                <ellipse cx="64" cy="24" rx="4" ry="2.2" fill="#fca5a5" opacity="0.8" transform="rotate(-35 64 24)" />
                <ellipse cx="83" cy="19" rx="5.2" ry="2.5" fill="#fca5a5" opacity="0.78" transform="rotate(-22 83 19)" />
                <ellipse cx="99" cy="27" rx="3.2" ry="1.8" fill="#fca5a5" opacity="0.7" transform="rotate(20 99 27)" />
              </>
            )}
          </g>

          {/* Floppy Red Wattle (secondary jiggle!) */}
          <g className="chk-wattle">
            <path
              d="M104 68 C112 72 113 88 103 91 C94 93 92 79 98 70 Z"
              fill={`url(#${isRoastedLook ? 'combRoast' : 'combGloss'})`}
              stroke={isRoastedLook ? '#3b0707' : '#7f1d1d'}
              strokeWidth="1.8"
            />
            {!isRoastedLook && (
              <ellipse cx="103" cy="77" rx="2.5" ry="4.5" fill="#fca5a5" opacity="0.6" transform="rotate(-10 103 77)" />
            )}
          </g>

          {/* Sculpted 2-Part Golden Beak */}
          <g className="chk-beak">
            {/* Lower beak */}
            <path
              d="M101 64 L126 64 L103 74 Z"
              fill="url(#beakBot)"
              stroke="#7c2d12"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            {/* Tongue inside open beak on hop / bust / win */}
            {(isBust || isHop || isWin) && (
              <path
                d="M104 64 L117 65 C115 70 107 71 104 67 Z"
                fill="#fb7185"
              />
            )}
            {/* Upper beak */}
            <path
              d="M99 54 L132 61 L101 66 Z"
              fill="url(#beakTop)"
              stroke="#7c2d12"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            {/* Specular highlight + nostril */}
            <path d="M104 57 L123 61" stroke="#fef9c3" strokeWidth="2.2" strokeLinecap="round" opacity="0.7" />
            <ellipse cx="108" cy="59.5" rx="1.6" ry="1" fill="#7c2d12" />
          </g>

          {/* ===== EXPRESSIVE EYES (blinking + glancing pupils!) ===== */}
          {isBust ? (
            <g>
              {/* Right bulging eye */}
              <circle cx="103" cy="48" r="12" fill="url(#eyeSclera)" stroke="#334155" strokeWidth="2.2" />
              <circle cx="106" cy="49" r="3.6" fill="#0f172a" />
              <circle cx="107" cy="47.5" r="1.2" fill="#ffffff" />

              {/* Left X-eye */}
              <circle cx="80" cy="52" r="15.5" fill="#fef08a" stroke="#451a03" strokeWidth="2.4" />
              <g stroke="#1e1b2e" strokeWidth="4.2" strokeLinecap="round">
                <line x1="72" y1="44" x2="88" y2="60" />
                <line x1="88" y1="44" x2="72" y2="60" />
              </g>
            </g>
          ) : (
            <g className="chk-eyes">
              {/* Far eye */}
              <g>
                <circle cx="103" cy="48" r="11.5" fill="url(#eyeSclera)" stroke="#64748b" strokeWidth="1.9" />
                <g className="chk-pupils">
                  <circle cx="106.5" cy="48.5" r="4.4" fill="#1e293b" />
                  <circle cx="106.5" cy="48.5" r="2.2" fill="#020617" />
                  <circle cx="108" cy="46.7" r="1.7" fill="#ffffff" />
                </g>
                <ellipse className="chk-eyelid" cx="103" cy="48" rx="11.5" ry="11.5" fill={isRoastedLook ? '#b45309' : '#f1f5f9'} />
              </g>

              {/* Near prominent eye */}
              <g>
                <circle cx="80" cy="51.5" r="15" fill="url(#eyeSclera)" stroke="#475569" strokeWidth="2.1" />
                <g className="chk-pupils">
                  <circle cx="85.5" cy="52" r="5.8" fill="#1e293b" />
                  <circle cx="85.5" cy="52" r="3" fill="#020617" />
                  <circle cx="87.5" cy="49.5" r="2.3" fill="#ffffff" />
                  <circle cx="83.5" cy="54" r="1.1" fill="#ffffff" opacity="0.65" />
                </g>
                {/* Upper curved glossy rim */}
                <path d="M69 44 A12.5 12.5 0 0 1 83 39" fill="none" stroke="#ffffff" strokeWidth="2.8" strokeLinecap="round" opacity="0.88" />
                {/* Animated blinking eyelid */}
                <ellipse className="chk-eyelid" cx="80" cy="51.5" rx="15" ry="15" fill={isRoastedLook ? '#b45309' : '#f1f5f9'} />
              </g>

              {/* Tiny expressive eyebrow ridge */}
              <path
                d="M66 39 Q79 31 92 37"
                fill="none"
                stroke={isRoastedLook ? '#451a03' : '#94a3b8'}
                strokeWidth="2.4"
                strokeLinecap="round"
                opacity="0.7"
              />
            </g>
          )}

          {/* Soft blush cheek */}
          {!isRoastedLook && (
            <ellipse cx="75" cy="68" rx="6.2" ry="3.4" fill="#fb7185" opacity="0.34" />
          )}

          {/* ===== ARTICULATED WING (layered feathers + shoulder pivot!) ===== */}
          <g className="chk-wing-rig" filter="url(#softDrop)">
            <path
              d="M44 78 C37 64 52 54 67 66 C82 78 81 97 66 104 C53 109 44 96 44 78 Z"
              fill={`url(#${isRoastedLook ? 'wingRoast' : 'wingPlush'})`}
              stroke={isRoastedLook ? '#451a03' : '#8596b0'}
              strokeWidth="2"
            />
            {/* Layered primary feather curves */}
            <path
              d="M49 82 C54 88 63 90 71 86"
              fill="none"
              stroke={isRoastedLook ? '#78350f' : '#94a3b8'}
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d="M52 91 C58 96 66 97 72 93"
              fill="none"
              stroke={isRoastedLook ? '#78350f' : '#94a3b8'}
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            {/* Top wing specular */}
            {!isRoastedLook && (
              <path d="M51 67 C56 64 62 66 66 71" fill="none" stroke="#ffffff" strokeWidth="3.2" strokeLinecap="round" opacity="0.82" />
            )}
          </g>
        </g>
      </svg>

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
