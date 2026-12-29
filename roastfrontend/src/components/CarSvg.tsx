interface CarSvgProps {
  variant: 0 | 1 | 2 | 3 | 4;
  crashing?: boolean;
}

const CAR_ASSETS: Record<0 | 1 | 2 | 3 | 4, { src: string; alt: string }> = {
  0: { src: '/cars/beetle.png', alt: 'Red Beetle' },
  1: { src: '/cars/van.png', alt: 'Yellow Van' },
  2: { src: '/cars/police.png', alt: 'Police Cruiser' },
  3: { src: '/cars/firetruck.png', alt: 'Fire Truck' },
  4: { src: '/cars/icecream.png', alt: 'Ice Cream Truck' },
};

/**
 * Photorealistic top-down vehicle sprites for the Highway (Chicken Road 2) theme
 * with soft headlight cones and animated emergency siren glow overlays.
 */
export function CarSvg({ variant, crashing }: CarSvgProps) {
  const asset = CAR_ASSETS[variant];

  return (
    <div className={`highway-car car-v${variant} ${crashing ? 'car-crash' : ''}`} aria-hidden="true">
      {/* Headlight cones projecting down onto the asphalt */}
      <div className="headlight-beams">
        <span className="beam beam-l" />
        <span className="beam beam-r" />
      </div>

      {/* Realistic studio-rendered transparent PNG sprite */}
      <img
        src={asset.src}
        alt={asset.alt}
        className="car-sprite-img"
        draggable={false}
      />

      {/* Flashing emergency siren glows on Police Cruiser & Fire Truck */}
      {variant === 2 && (
        <div className="siren-glow-police">
          <span className="glow-blue" />
          <span className="glow-red" />
        </div>
      )}
      {variant === 3 && (
        <div className="siren-glow-fire">
          <span className="glow-red-wide" />
        </div>
      )}
    </div>
  );
}

/**
 * 3D yellow-and-black striped road barricade that drops into crossed safe lanes
 * to block oncoming highway traffic (Chicken Road 2 style).
 */
export function RoadBarricade() {
  return (
    <div className="road-barricade" aria-hidden="true">
      <svg viewBox="0 0 132 76" className="barricade-svg">
        <defs>
          <clipPath id="barClip">
            <rect x="8" y="14" width="116" height="30" rx="5" />
          </clipPath>
          <linearGradient id="legGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#94a3b8" />
            <stop offset="100%" stopColor="#475569" />
          </linearGradient>
          <linearGradient id="barTop" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="100%" stopColor="#eab308" />
          </linearGradient>
        </defs>

        {/* Ground shadow */}
        <ellipse cx="26" cy="68" rx="14" ry="5" fill="rgba(0,0,0,0.42)" />
        <ellipse cx="106" cy="68" rx="14" ry="5" fill="rgba(0,0,0,0.42)" />

        {/* Left & Right steel legs */}
        <rect x="19" y="42" width="14" height="25" rx="3" fill="url(#legGrad)" stroke="#1e293b" strokeWidth="2.5" />
        <rect x="99" y="42" width="14" height="25" rx="3" fill="url(#legGrad)" stroke="#1e293b" strokeWidth="2.5" />
        <rect x="14" y="61" width="24" height="7" rx="3" fill="#64748b" stroke="#1e293b" strokeWidth="2" />
        <rect x="94" y="61" width="24" height="7" rx="3" fill="#64748b" stroke="#1e293b" strokeWidth="2" />

        {/* Top metal rim / 3D lip */}
        <rect x="6" y="10" width="120" height="36" rx="7" fill="#334155" stroke="#0f172a" strokeWidth="3" />

        {/* Striped diagonal hazard plank */}
        <g clipPath="url(#barClip)">
          <rect x="8" y="14" width="116" height="30" fill="url(#barTop)" />
          <polygon points="10,44 26,44 42,14 26,14" fill="#334155" />
          <polygon points="40,44 56,44 72,14 56,14" fill="#334155" />
          <polygon points="70,44 86,44 102,14 86,14" fill="#334155" />
          <polygon points="100,44 116,44 132,14 116,14" fill="#334155" />
          {/* Gloss highlight */}
          <rect x="8" y="14" width="116" height="6" fill="#ffffff" opacity="0.28" />
        </g>

        {/* Top warning bolts */}
        <circle cx="26" cy="29" r="3" fill="#e2e8f0" stroke="#1e293b" strokeWidth="1.2" />
        <circle cx="106" cy="29" r="3" fill="#e2e8f0" stroke="#1e293b" strokeWidth="1.2" />
      </svg>
    </div>
  );
}
