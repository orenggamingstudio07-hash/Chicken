import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { ChickenSprite } from './ChickenSprite';

function useBoardMetrics() {
  const getMetrics = () => {
    const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
    if (w <= 480) {
      const laneWidth = Math.max(96, Math.min(136, Math.floor(w / 3.4)));
      const startWidth = Math.max(78, Math.round(laneWidth * 0.78));
      const finishWidth = Math.max(120, Math.round(laneWidth * 1.15));
      return { laneWidth, startWidth, finishWidth };
    }
    if (w <= 768) {
      return { laneWidth: 140, startWidth: 128, finishWidth: 176 };
    }
    return { laneWidth: 170, startWidth: 168, finishWidth: 224 };
  };

  const [metrics, setMetrics] = useState(getMetrics);

  useEffect(() => {
    const onResize = () => setMetrics(getMetrics());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return metrics;
}

function GasFlameRing({ live }: { live: boolean }) {
  return (
    <div className={`stove-flame-wrap ${live ? 'sf-live' : 'sf-hint'}`} aria-hidden="true">
      <div className="sf-glow" />
      <div className="sf-blue-halo" />
      <svg className="sf-svg" viewBox="0 0 200 200">
        <defs>
          <radialGradient id="burnerHeatGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fef08a" stopOpacity={live ? '0.95' : '0.45'} />
            <stop offset="42%" stopColor="#f97316" stopOpacity={live ? '0.78' : '0.32'} />
            <stop offset="72%" stopColor="#ea580c" stopOpacity={live ? '0.35' : '0.12'} />
            <stop offset="100%" stopColor="#dc2626" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="100" cy="100" r="96" fill="url(#burnerHeatGlow)" />
        <path
          className="sf-organic sf-outer"
          d="M100 10 C112 28 124 22 134 38 C148 30 156 46 168 58 C184 58 178 78 190 94 C180 112 192 126 174 142 C176 158 156 162 146 174 C132 186 116 176 100 190 C84 176 68 186 54 174 C44 162 24 158 26 142 C8 126 20 112 10 94 C22 78 16 58 32 58 C44 46 52 30 66 38 C76 22 88 28 100 10 Z"
          fill={live ? '#ea580c' : 'rgba(234,88,12,0.45)'}
          opacity={live ? 0.92 : 0.65}
        />
        <circle className="sf-blue-ring" cx="100" cy="100" r="46" />
      </svg>
    </div>
  );
}

/**
 * Heavy cast-iron frying pan sizzling directly on top of the active gas burner
 * with bubbling golden oil, crispy golden fried chicken, and rising steam/sparks.
 */
function SizzlingPanFry() {
  return (
    <div className="sizzle-pan-wrap" aria-hidden="true">
      <div className="pan-steam">
        <span className="ps ps1" />
        <span className="ps ps2" />
        <span className="ps ps3" />
        <span className="ps ps4" />
      </div>

      {/* Back layer: Heavy cast-iron skillet, handle & hot golden oil pool */}
      <svg className="sizzle-pan-svg" viewBox="0 0 220 260">
        <defs>
          <radialGradient id="panIronOuter" cx="40%" cy="35%" r="65%">
            <stop offset="0%" stopColor="#52525b" />
            <stop offset="56%" stopColor="#18181b" />
            <stop offset="100%" stopColor="#09090b" />
          </radialGradient>
          <radialGradient id="panOilPool" cx="45%" cy="40%" r="60%">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="38%" stopColor="#f59e0b" />
            <stop offset="76%" stopColor="#b45309" />
            <stop offset="100%" stopColor="#78350f" />
          </radialGradient>
          <linearGradient id="panHandleGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#09090b" />
            <stop offset="40%" stopColor="#52525b" />
            <stop offset="70%" stopColor="#27272a" />
            <stop offset="100%" stopColor="#09090b" />
          </linearGradient>
        </defs>

        <ellipse cx="110" cy="176" rx="88" ry="80" fill="rgba(0,0,0,0.64)" />

        <g>
          <rect x="97" y="10" width="26" height="86" rx="11" fill="url(#panHandleGrad)" stroke="#09090b" strokeWidth="3" />
          <ellipse cx="110" cy="28" rx="6" ry="8" fill="#1c1917" stroke="#52525b" strokeWidth="1.5" />
          <rect x="92" y="82" width="36" height="16" rx="4" fill="#27272a" stroke="#09090b" strokeWidth="2.5" />
          <circle cx="101" cy="90" r="2.6" fill="#a1a1aa" />
          <circle cx="119" cy="90" r="2.6" fill="#a1a1aa" />
        </g>

        <circle cx="110" cy="170" r="84" fill="url(#panIronOuter)" stroke="#09090b" strokeWidth="4" />
        <circle cx="110" cy="170" r="76" fill="none" stroke="#71717a" strokeWidth="2" opacity="0.55" />
        <circle cx="110" cy="170" r="70" fill="url(#panOilPool)" />
        <circle className="oil-ring or1" cx="110" cy="170" r="52" fill="none" stroke="#fef9c3" strokeWidth="2" opacity="0.6" />
        <circle className="oil-ring or2" cx="110" cy="170" r="38" fill="none" stroke="#fef08a" strokeWidth="1.8" opacity="0.55" />
      </svg>

      {/* Real 3D roasted chicken sprite sitting INSIDE the sizzling hot oil */}
      <div className="pan-chicken-bowl">
        <img
          src="/chicken/roast.webp"
          alt="Fried chicken"
          className="pan-real-chicken-img"
          draggable={false}
        />
      </div>

      {/* Front oil bubbles + glossy rim meniscus wrapping across chicken base */}
      <svg className="sizzle-pan-front" viewBox="0 0 220 260">
        <defs>
          <linearGradient id="frontOilLip" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fde047" stopOpacity="0.1" />
            <stop offset="45%" stopColor="#f59e0b" stopOpacity="0.72" />
            <stop offset="100%" stopColor="#92400e" stopOpacity="0.95" />
          </linearGradient>
        </defs>
        <path
          d="M42 184 C64 202 156 202 178 184 A70 70 0 0 1 42 184 Z"
          fill="url(#frontOilLip)"
        />
        <path
          d="M36 184 A76 76 0 0 0 184 184"
          fill="none"
          stroke="#18181b"
          strokeWidth="12"
          strokeLinecap="round"
        />
        <path
          d="M40 184 A72 72 0 0 0 180 184"
          fill="none"
          stroke="#52525b"
          strokeWidth="2"
          opacity="0.6"
        />
        <circle className="oil-pop op1" cx="68" cy="176" r="4.5" fill="#fef9c3" />
        <circle className="oil-pop op2" cx="154" cy="172" r="4" fill="#fef08a" />
        <circle className="oil-pop op3" cx="84" cy="206" r="4.8" fill="#fef9c3" />
        <circle className="oil-pop op4" cx="142" cy="204" r="3.8" fill="#fef08a" />
        <circle className="oil-pop op5" cx="56" cy="186" r="3.4" fill="#fef08a" />
        <circle className="oil-pop op6" cx="164" cy="188" r="4.2" fill="#fef9c3" />
      </svg>

      <div className="pan-oil-sparks">
        <i /><i /><i /><i /><i /><i />
      </div>
    </div>
  );
}

function formatMult(val: number): string {
  if (val >= 10000) return `${Math.round(val).toLocaleString('en-IN')}x`;
  if (val >= 1000) return `${val.toFixed(1)}x`;
  return `${val.toFixed(2)}x`;
}

const CHEF_STATIONS = [
  { src: '/kitchen/chef-master.png', alt: 'Master Chef' },
  { src: '/kitchen/chef-white.png', alt: 'Summer Dress Cook' },
  { src: '/kitchen/chef-striped.png', alt: 'Striped Apron Cook' },
  { src: '/kitchen/chef-floral.png', alt: 'Floral Dress Baker' },
  { src: '/kitchen/chef-casual.png', alt: 'Home Cook' },
  { src: '/kitchen/chef-pink.png', alt: 'Bakery Cook' },
  { src: '/kitchen/chef-olive.png', alt: 'Tomato Sprinkle Cook' },
  { src: '/kitchen/chef-cook.png', alt: 'Line Cook' },
  { src: '/kitchen/chef-tandoori.png', alt: 'Tandoori Chef' },
] as const;

if (typeof window !== 'undefined') {
  [
    '/kitchen/burner.png',
    '/kitchen/cloche.png',
    '/textures/steel-counter.png',
    ...CHEF_STATIONS.map((c) => c.src),
  ].forEach((src) => {
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
  });
}

function isIdleGlow(isSealedSafe: boolean, isBustHere: boolean, isRevealedTrap: boolean): boolean {
  return !isSealedSafe && !isBustHere && !isRevealedTrap;
}

export function GameBoard() {
  const { config, selectedDifficulty, currentRound, hopping, pendingSlot, banner, step, busy } =
    useGameStore();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const { laneWidth: LANE_WIDTH, startWidth: START_WIDTH, finishWidth: FINISH_WIDTH } = useBoardMetrics();
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);
  const scrollRafRef = useRef<number | null>(null);
  const scrollDelayRef = useRef<number | null>(null);
  const edgeRafRef = useRef<number | null>(null);
  const prevSlotRef = useRef<number>(0);

  const activeDiff = config?.difficulties.find(
    (d) => d.id === (currentRound?.difficulty ?? selectedDifficulty),
  );

  const multipliers = currentRound?.multipliers ?? activeDiff?.multipliers ?? [];
  const totalLanes = multipliers.length;
  const isActive = currentRound?.status === 'IN_PROGRESS';
  const isBusted = currentRound?.status === 'BUSTED';
  const isWonEgg = currentRound?.status === 'WON_EGG';
  const isCashedOut = currentRound?.status === 'CASHED_OUT';
  const currentStep = currentRound?.currentStep ?? 0;
  const bustLane = currentRound?.bustLane;
  const trapMap = currentRound?.trapMap;

  const serverSlot = isBusted && bustLane != null ? bustLane + 1 : isWonEgg ? totalLanes : currentStep;
  const chickenSlot = pendingSlot ?? serverSlot;

  const chickenLeftPx =
    chickenSlot === 0
      ? START_WIDTH / 2
      : START_WIDTH + (chickenSlot - 0.5) * LANE_WIDTH;

  const chickenMood = isBusted
    ? 'roasted'
    : isWonEgg || isCashedOut
      ? 'win'
      : hopping
        ? 'hopping'
        : 'idle';

  const cancelCameraScroll = () => {
    if (scrollDelayRef.current !== null) {
      window.clearTimeout(scrollDelayRef.current);
      scrollDelayRef.current = null;
    }
    if (scrollRafRef.current !== null) {
      window.cancelAnimationFrame(scrollRafRef.current);
      scrollRafRef.current = null;
    }
  };

  const updateScrollEdges = () => {
    if (edgeRafRef.current !== null) return;
    edgeRafRef.current = window.requestAnimationFrame(() => {
      edgeRafRef.current = null;
      const el = scrollerRef.current;
      if (!el) return;
      const nextLeft = el.scrollLeft > 4;
      const nextRight = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
      setCanScrollLeft((prev) => (prev === nextLeft ? prev : nextLeft));
      setCanScrollRight((prev) => (prev === nextRight ? prev : nextRight));
    });
  };

  const animateScrollTo = (target: number, durationMs: number) => {
    const el = scrollerRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    const clampedTarget = Math.max(0, Math.min(maxScroll, target));
    const start = el.scrollLeft;
    const distance = clampedTarget - start;
    if (Math.abs(distance) < 2) {
      updateScrollEdges();
      return;
    }
    const startTime = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / durationMs);
      const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      el.scrollLeft = start + distance * eased;
      if (t < 1) {
        scrollRafRef.current = window.requestAnimationFrame(tick);
      } else {
        scrollRafRef.current = null;
        updateScrollEdges();
      }
    };
    scrollRafRef.current = window.requestAnimationFrame(tick);
  };

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    cancelCameraScroll();

    const prevSlot = prevSlotRef.current;
    prevSlotRef.current = chickenSlot;

    const anchor = el.clientWidth <= 480 ? 0.22 : 0.28;
    const target = Math.max(0, chickenLeftPx - el.clientWidth * anchor);
    const isForwardHop = chickenSlot > prevSlot && prevSlot >= 0 && chickenSlot > 0;
    const delayMs = isForwardHop ? 240 : 0;
    const panMs = isForwardHop ? 220 : 180;

    if (delayMs > 0) {
      scrollDelayRef.current = window.setTimeout(() => {
        scrollDelayRef.current = null;
        animateScrollTo(target, panMs);
      }, delayMs);
    } else {
      animateScrollTo(target, panMs);
    }

    return cancelCameraScroll;
  }, [chickenLeftPx, chickenSlot, currentRound?.roundId, selectedDifficulty, LANE_WIDTH]);

  useEffect(() => {
    updateScrollEdges();
    window.addEventListener('resize', updateScrollEdges);
    return () => {
      window.removeEventListener('resize', updateScrollEdges);
      cancelCameraScroll();
      if (edgeRafRef.current !== null) {
        window.cancelAnimationFrame(edgeRafRef.current);
      }
    };
  }, [totalLanes, LANE_WIDTH]);

  const scrollBy = (delta: number) => {
    const el = scrollerRef.current;
    if (!el) return;
    cancelCameraScroll();
    animateScrollTo(el.scrollLeft + delta, 240);
  };

  return (
    <section
      className={`board-shell theme-kitchen ${isBusted ? 'board-shake' : ''}`}
      aria-label="Chef's Grill stovetop board"
    >
      <div className="top-progress-track" aria-hidden="true">
        <div
          className="top-progress-fill"
          style={{ width: `${totalLanes > 0 ? Math.min(100, (currentStep / totalLanes) * 100) : 0}%` }}
        />
      </div>

      {canScrollLeft && (
        <button
          type="button"
          className="cam-btn cam-left"
          onClick={() => scrollBy(-LANE_WIDTH * 2)}
          title="Scroll left"
        >
          <ChevronLeft size={20} />
        </button>
      )}
      {canScrollRight && (
        <button
          type="button"
          className="cam-btn cam-right"
          onClick={() => scrollBy(LANE_WIDTH * 2)}
          title="Scroll right"
        >
          <ChevronRight size={20} />
        </button>
      )}

      {banner && (
        <div className={`result-banner result-${banner.kind}`} role="status">
          <strong>{banner.title}</strong>
          <span>{banner.subtitle}</span>
        </div>
      )}

      {isBusted && <div className="bust-flash-overlay" aria-hidden="true" />}

      <div
        className="board-scroller"
        ref={scrollerRef}
        onScroll={updateScrollEdges}
        onPointerDown={cancelCameraScroll}
        onWheel={cancelCameraScroll}
        onTouchStart={cancelCameraScroll}
      >
        <div
          className="corridor kitchen-corridor"
          style={{ width: `${START_WIDTH + totalLanes * LANE_WIDTH + FINISH_WIDTH}px` }}
        >
          <div className="start-pad kitchen-prep-pad" style={{ width: `${START_WIDTH}px` }}>
            <div className="kitchen-sign" aria-hidden="true">
              <span>PREP</span>
            </div>
            <div className="prep-edge-trim" aria-hidden="true" />
          </div>

          {multipliers.map((mult, idx) => {
            const laneNumber = idx + 1;
            const isPastCleared = isBusted ? laneNumber <= currentStep : laneNumber < currentStep;
            const isCurrentActive = laneNumber === currentStep && (isActive || isCashedOut || isWonEgg);
            const isNext = isActive && idx === currentStep;
            const isBustHere = isBusted && bustLane === idx;
            const isSealedSafe = (isPastCleared || isCurrentActive) && !isBustHere;
            const isRevealedTrap = Boolean(trapMap?.[idx]);
            const isRevealedSafe = trapMap != null && !trapMap[idx];

            const stateClass = isBustHere
              ? 'lane-bust'
              : isCurrentActive
                ? 'lane-current'
                : isPastCleared
                  ? 'lane-passed'
                  : isNext
                    ? 'lane-next'
                    : isRevealedTrap
                      ? 'lane-revealed-trap'
                      : isRevealedSafe
                        ? 'lane-revealed-safe'
                        : 'lane-idle';

            return (
              <div
                key={idx}
                data-lane-index={idx}
                className={`lane stove-lane ${stateClass}`}
                style={{ width: `${LANE_WIDTH}px` }}
                onClick={() => {
                  if (isNext && !busy) {
                    void step();
                  }
                }}
                role={isNext ? 'button' : undefined}
                tabIndex={isNext ? 0 : undefined}
                title={isNext ? `Step onto burner ${laneNumber} (${formatMult(mult)})` : undefined}
              >
                {/* Dedicated 3D chef standing behind each stovetop burner station */}
                <div
                  className={`station-chef ${
                    isBustHere || isRevealedTrap
                      ? 'chef-cooking'
                      : isSealedSafe
                        ? 'chef-happy'
                        : isNext
                          ? 'chef-ready'
                          : ''
                  }`}
                  style={{ animationDelay: `${-((idx * 0.43) % 2.4).toFixed(2)}s` }}
                  aria-hidden="true"
                >
                  <img
                    src={CHEF_STATIONS[idx % CHEF_STATIONS.length].src}
                    alt={CHEF_STATIONS[idx % CHEF_STATIONS.length].alt}
                    className="station-chef-img"
                    draggable={false}
                  />
                </div>

                <div className="burner-zone" aria-hidden="true">
                  <div className="burner-recess" />
                  {isIdleGlow(isSealedSafe, isBustHere, isRevealedTrap) && (
                    <div className={`pilot-blue-ring ${isNext ? 'pilot-bright' : ''}`} />
                  )}
                  <img
                    src="/kitchen/burner.png"
                    alt=""
                    className="burner-img"
                    draggable={false}
                  />
                  {(isBustHere || isRevealedTrap) && <GasFlameRing live={isBustHere} />}
                  {isBustHere && <SizzlingPanFry />}
                  {isSealedSafe && (
                    <div className="cloche-cover">
                      <img
                        src="/kitchen/cloche.png"
                        alt=""
                        className="cloche-img"
                        draggable={false}
                      />
                    </div>
                  )}
                </div>

                <div className="burner-badge-wrap">
                  {isBustHere ? (
                    <div className="burner-mult-badge badge-bust">
                      <span className="manhole-text">{formatMult(mult)}</span>
                    </div>
                  ) : isPastCleared ? (
                    <div className="safe-serve-coin">
                      <span className="coin-check">✓</span>
                    </div>
                  ) : isCurrentActive ? (
                    <div className="kitchen-current-tag">
                      <span>{formatMult(mult)}</span>
                    </div>
                  ) : (
                    <div className={`burner-mult-badge ${isNext ? 'badge-next' : ''}`}>
                      <span className="manhole-text">{formatMult(mult)}</span>
                    </div>
                  )}
                </div>

                <div className="stove-knob-slot" aria-hidden="true">
                  <span
                    className={`stove-knob ${
                      isBustHere || isRevealedTrap
                        ? 'knob-hot'
                        : isSealedSafe
                          ? 'knob-safe'
                          : isNext
                            ? 'knob-ready'
                            : ''
                    }`}
                  />
                </div>

                <div className="stove-seam" aria-hidden="true" />
              </div>
            );
          })}

          <div
            className={`finish-gate kitchen-feast-pad ${isWonEgg ? 'finish-won' : ''}`}
            style={{ width: `${FINISH_WIDTH}px` }}
          >
            <div className="kitchen-sign sign-feast" aria-hidden="true">
              <span>FEAST</span>
            </div>
            <div className="prep-edge-trim trim-right" aria-hidden="true" />

            <div className="egg-shrine">
              <div className="egg-spotlight" aria-hidden="true" />
              <div className="egg-holder">
                <svg className="golden-egg" viewBox="0 0 96 122" aria-label="Golden Egg">
                  <defs>
                    <radialGradient id="goldEggGradKitchen" cx="34%" cy="28%" r="70%">
                      <stop offset="0%" stopColor="#fefce8" />
                      <stop offset="30%" stopColor="#fde047" />
                      <stop offset="68%" stopColor="#f59e0b" />
                      <stop offset="100%" stopColor="#b45309" />
                    </radialGradient>
                  </defs>
                  <path
                    d="M48 8 C24 8 10 46 10 74 C10 98 26 114 48 114 C70 114 86 98 86 74 C86 46 72 8 48 8 Z"
                    fill="url(#goldEggGradKitchen)"
                    stroke="#713f12"
                    strokeWidth="4.5"
                  />
                  <ellipse cx="34" cy="40" rx="9" ry="18" fill="#ffffff" opacity="0.58" transform="rotate(-18 34 40)" />
                  <circle cx="57" cy="28" r="4" fill="#fef9c3" opacity="0.9" />
                </svg>
                <span className="egg-mult-overlay">
                  {multipliers.length > 0 ? formatMult(multipliers[multipliers.length - 1]) : '—'}
                </span>
              </div>
              <div className="egg-pedestal-base" aria-hidden="true" />
            </div>
          </div>

          {!isBusted && (
            <div
              className="chicken-track"
              style={{ transform: `translate3d(${chickenLeftPx}px, 0, 0)` }}
            >
              <ChickenSprite mood={chickenMood} />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
