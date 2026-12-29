interface TrainSvgProps {
  variant: 0 | 1 | 2 | 3 | 4;
  crashing?: boolean;
}

const TRAIN_ASSETS: Record<0 | 1 | 2 | 3 | 4, { src: string; alt: string }> = {
  0: { src: '/trains/steam.png', alt: 'Steam Express Locomotive' },
  1: { src: '/trains/bullet.png', alt: 'High-Speed Bullet Train' },
  2: { src: '/trains/freight.png', alt: 'Diesel Cargo Freight Train' },
  3: { src: '/trains/metro.png', alt: 'City Metro Express Train' },
  4: { src: '/trains/express.png', alt: 'Royal Blue Electric Express' },
};

// Warm browser image cache immediately for 0ms train rendering
if (typeof window !== 'undefined') {
  for (const asset of Object.values(TRAIN_ASSETS)) {
    const img = new Image();
    img.decoding = 'async';
    img.src = asset.src;
  }
}

/**
 * Photorealistic 3D studio-rendered top-down locomotives + coupled coaches
 * for Chicken Express (Railway Crossing), with bright headlight cones
 * and subtle steam plume on the classic steam engine.
 */
export function TrainSvg({ variant, crashing }: TrainSvgProps) {
  const asset = TRAIN_ASSETS[variant];

  return (
    <div className={`railway-train train-v${variant} ${crashing ? 'train-crash' : ''}`} aria-hidden="true">
      {/* Bright dual locomotive headlight beams cutting down the steel rails */}
      <div className="train-headlights">
        <span className="t-beam t-beam-l" />
        <span className="t-beam t-beam-r" />
      </div>

      {/* Subtle steam drifting from the classic steam locomotive */}
      {variant === 0 && (
        <div className="steam-plume-realistic">
          <span className="st-p p1" />
          <span className="st-p p2" />
          <span className="st-p p3" />
          <span className="st-p p4" />
        </div>
      )}

      {/* High-resolution transparent PNG sprite */}
      <img
        src={asset.src}
        alt={asset.alt}
        className="train-sprite-img"
        draggable={false}
      />
    </div>
  );
}

/**
 * Realistic yellow & black striped railway crossing barrier arm + blinking red
 * signal lamps that drops onto cleared safe tracks to stop oncoming trains.
 */
export function RailwayBarrier() {
  return (
    <div className="rail-barrier" aria-hidden="true">
      <svg viewBox="0 0 156 82" className="rail-barrier-svg">
        <defs>
          <clipPath id="railArmClip">
            <rect x="14" y="22" width="128" height="22" rx="4" />
          </clipPath>
          <linearGradient id="postMetal" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#1e293b" />
            <stop offset="45%" stopColor="#64748b" />
            <stop offset="100%" stopColor="#0f172a" />
          </linearGradient>
        </defs>

        {/* Ground shadows */}
        <ellipse cx="22" cy="70" rx="14" ry="5" fill="rgba(0,0,0,0.5)" />
        <ellipse cx="134" cy="70" rx="12" ry="4" fill="rgba(0,0,0,0.42)" />

        {/* Left cast-iron crossing post */}
        <rect x="14" y="12" width="16" height="58" rx="4" fill="url(#postMetal)" stroke="#090a0d" strokeWidth="2.5" />
        <rect x="8" y="62" width="28" height="9" rx="3" fill="#475569" stroke="#090a0d" strokeWidth="2" />

        {/* Right resting cradle post */}
        <rect x="128" y="34" width="12" height="36" rx="3" fill="url(#postMetal)" stroke="#090a0d" strokeWidth="2.5" />

        {/* Yellow & black diagonal crossing arm */}
        <rect x="12" y="20" width="132" height="26" rx="5" fill="#090a0d" stroke="#090a0d" strokeWidth="2.5" />
        <g clipPath="url(#railArmClip)">
          <rect x="14" y="22" width="128" height="22" fill="#facc15" />
          <polygon points="10,44 26,44 40,22 24,22" fill="#18181b" />
          <polygon points="38,44 54,44 68,22 52,22" fill="#18181b" />
          <polygon points="66,44 82,44 96,22 80,22" fill="#18181b" />
          <polygon points="94,44 110,44 124,22 108,22" fill="#18181b" />
          <polygon points="122,44 138,44 152,22 136,22" fill="#18181b" />
          <rect x="14" y="22" width="128" height="5" fill="#ffffff" opacity="0.28" />
        </g>

        {/* Three glowing red crossing lamps on the arm */}
        <circle className="barrier-lamp bl-1" cx="46" cy="33" r="5" fill="#ef4444" stroke="#450a0a" strokeWidth="1.5" />
        <circle className="barrier-lamp bl-2" cx="78" cy="33" r="5" fill="#ef4444" stroke="#450a0a" strokeWidth="1.5" />
        <circle className="barrier-lamp bl-3" cx="110" cy="33" r="5" fill="#ef4444" stroke="#450a0a" strokeWidth="1.5" />

        {/* Crossing signal top beacon */}
        <circle className="post-beacon" cx="22" cy="12" r="7" fill="#ef4444" stroke="#450a0a" strokeWidth="2" />
      </svg>
    </div>
  );
}
