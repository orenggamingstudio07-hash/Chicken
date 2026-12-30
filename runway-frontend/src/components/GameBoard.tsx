import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { RUNWAY_ACCESSORIES, useGameStore } from '../store/useGameStore';
import { ModelSprite } from './ModelSprite';

function useBoardMetrics() {
  const getMetrics = () => {
    const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
    if (w <= 480) {
      const laneWidth = Math.max(104, Math.min(138, Math.floor(w / 3.2)));
      const startWidth = Math.max(88, Math.round(laneWidth * 0.82));
      const finishWidth = Math.max(132, Math.round(laneWidth * 1.18));
      return { laneWidth, startWidth, finishWidth };
    }
    if (w <= 768) {
      return { laneWidth: 146, startWidth: 136, finishWidth: 184 };
    }
    return { laneWidth: 172, startWidth: 178, finishWidth: 248 };
  };

  const [metrics, setMetrics] = useState(getMetrics);

  useEffect(() => {
    const onResize = () => setMetrics(getMetrics());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return metrics;
}

function formatMult(val: number): string {
  if (val >= 10000) return `${Math.round(val).toLocaleString('en-IN')}x`;
  if (val >= 1000) return `${val.toFixed(1)}x`;
  return `${val.toFixed(2)}x`;
}

export function GameBoard() {
  const {
    config,
    selectedDifficulty,
    currentRound,
    walking,
    flashActive,
    pendingSlot,
    banner,
    step,
    busy,
  } = useGameStore();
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
  const modelSlot = pendingSlot ?? serverSlot;

  const modelLeftPx =
    modelSlot === 0
      ? START_WIDTH / 2
      : START_WIDTH + (modelSlot - 0.5) * LANE_WIDTH;

  const modelMood = isBusted
    ? 'slip'
    : isWonEgg || isCashedOut
      ? 'win'
      : walking
        ? 'walking'
        : 'idle';

  const unlockedAccessories = Array.from(
    { length: Math.min(currentStep, RUNWAY_ACCESSORIES.length) },
    (_, i) => RUNWAY_ACCESSORIES[i],
  );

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
    prevSlotRef.current = modelSlot;

    const anchor = el.clientWidth <= 480 ? 0.22 : 0.28;
    const target = Math.max(0, modelLeftPx - el.clientWidth * anchor);
    const isForward = modelSlot > prevSlot && prevSlot >= 0 && modelSlot > 0;
    const delayMs = isForward ? 240 : 0;
    const panMs = isForward ? 220 : 180;

    if (delayMs > 0) {
      scrollDelayRef.current = window.setTimeout(() => {
        scrollDelayRef.current = null;
        animateScrollTo(target, panMs);
      }, delayMs);
    } else {
      animateScrollTo(target, panMs);
    }

    return cancelCameraScroll;
  }, [modelLeftPx, modelSlot, currentRound?.roundId, selectedDifficulty, LANE_WIDTH]);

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
      className={`board-shell theme-runway ${isBusted ? 'board-shake' : ''}`}
      aria-label="Fashion Runway stage board"
    >
      <div className="top-progress-track" aria-hidden="true">
        <div
          className="top-progress-fill"
          style={{ width: `${totalLanes > 0 ? Math.min(100, (currentStep / totalLanes) * 100) : 0}%` }}
        />
      </div>

      {/* Live Glam Accessories Unlocked Ribbon */}
      {unlockedAccessories.length > 0 && (
        <div className="glam-tray" aria-label="Unlocked fashion accessories">
          {unlockedAccessories.map((item, i) => (
            <span key={i} className="glam-chip" title={item.name}>
              <span aria-hidden="true">{item.icon}</span>
              <span className="glam-chip-name">{item.name}</span>
            </span>
          ))}
        </div>
      )}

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

      {/* Paparazzi camera flash on safe strut */}
      {flashActive && <div className="camera-flash-overlay" aria-hidden="true" />}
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
          className="corridor runway-corridor"
          style={{ width: `${START_WIDTH + totalLanes * LANE_WIDTH + FINISH_WIDTH}px` }}
        >
          {/* Continuous overhead stage truss */}
          <div className="stage-truss" aria-hidden="true" />

          {/* Backstage Start Curtain Entrance */}
          <div className="start-pad runway-backstage" style={{ width: `${START_WIDTH}px` }}>
            <div className="backstage-arch" aria-hidden="true">
              <div className="arch-bulbs">
                <span /><span /><span /><span /><span />
              </div>
              <div className="curtain-drape drape-left" />
              <div className="curtain-drape drape-right" />
              <div className="curtain-tie tie-left" />
              <div className="curtain-tie tie-right" />
            </div>
            <div className="stage-sign" aria-hidden="true">
              <span>START</span>
            </div>
            <div className="start-carpet-entry" aria-hidden="true">
              <div className="carpet-gold-trim trim-top" />
              <div className="carpet-gold-trim trim-bot" />
            </div>
            <div className="catwalk-skirt" aria-hidden="true" />
            <div className="velvet-edge" aria-hidden="true" />
          </div>

          {/* Red-Carpet Spotlight Runway Tiles */}
          {multipliers.map((mult, idx) => {
            const laneNumber = idx + 1;
            const isPastCleared = isBusted ? laneNumber <= currentStep : laneNumber < currentStep;
            const isCurrentActive = laneNumber === currentStep && (isActive || isCashedOut || isWonEgg);
            const isNext = isActive && idx === currentStep;
            const isBustHere = isBusted && bustLane === idx;
            const isRevealedTrap = Boolean(trapMap?.[idx]);
            const isRevealedSafe = trapMap != null && !trapMap[idx];
            const acc = RUNWAY_ACCESSORIES[idx % RUNWAY_ACCESSORIES.length];
            const flashDelay = `${((idx * 37) % 19) * 0.25}s`;
            const glintDelay = `${((idx * 53) % 17) * 0.28}s`;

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
                className={`lane runway-lane ${stateClass}`}
                style={{ width: `${LANE_WIDTH}px` }}
                onClick={() => {
                  if (isNext && !busy) {
                    void step();
                  }
                }}
                role={isNext ? 'button' : undefined}
                tabIndex={isNext ? 0 : undefined}
                title={isNext ? `Strut to tile ${laneNumber} (${formatMult(mult)})` : undefined}
              >
                {/* Ambient stage backdrop & bokeh camera sparks */}
                <div className="lane-backdrop-panel" aria-hidden="true">
                  <span className="step-ghost-num">{String(laneNumber).padStart(2, '0')}</span>
                  <span className="audience-bokeh bokeh-a" style={{ animationDelay: flashDelay }} />
                  <span className="audience-bokeh bokeh-b" style={{ animationDelay: glintDelay }} />
                  <div className="crowd-silhouettes" />
                </div>

                {/* Top marquee spotlight fixture & beam cone */}
                <div className="spotlight-rig" aria-hidden="true">
                  <div className="spot-housing">
                    <span
                      className={`bulb ${
                        isNext || isCurrentActive || isPastCleared
                          ? 'bulb-lit'
                          : isBustHere || isRevealedTrap
                            ? 'bulb-trap'
                            : ''
                      }`}
                    />
                  </div>
                  {(isCurrentActive || isNext || isBustHere || isPastCleared) && (
                    <div
                      className={`spot-cone ${
                        isBustHere
                          ? 'cone-red'
                          : isNext
                            ? 'cone-pink'
                            : isPastCleared
                              ? 'cone-soft'
                              : 'cone-gold'
                      }`}
                    />
                  )}
                </div>

                {/* Boutique Fashion Accessory Showcase Card */}
                <div
                  className={`accessory-card ${isPastCleared || isCurrentActive ? 'acc-unlocked' : ''} ${
                    isNext ? 'acc-next' : ''
                  } ${isBustHere || isRevealedTrap ? 'acc-broken' : ''}`}
                  aria-hidden="true"
                >
                  <div className="accessory-ring">
                    <span className="accessory-icon">{isBustHere || isRevealedTrap ? '⚠️' : acc.icon}</span>
                  </div>
                  <span className="accessory-label">{isBustHere || isRevealedTrap ? 'Slip Trap' : acc.name}</span>
                  {isPastCleared && <span className="acc-check-dot">✓</span>}
                </div>

                {/* VIP Gold Stanchion Post & Draped Velvet Rope */}
                <div className="vip-rope-row" aria-hidden="true">
                  <div className="rope-cord" />
                  <div className="stanchion-post" />
                </div>

                {/* Plush Woven Red-Carpet Runway Strip */}
                <div className="red-carpet-strip" aria-hidden="true">
                  <div className="carpet-gold-trim trim-top" />
                  <div className="carpet-inner-line line-top" />
                  <div className="carpet-inner-line line-bot" />
                  <div className="carpet-gold-trim trim-bot" />
                  {(isCurrentActive || isNext) && <div className={`carpet-spot-pool ${isNext ? 'pool-pink' : 'pool-gold'}`} />}
                  {(isBustHere || isRevealedTrap) && (
                    <div className="trapdoor-pit">
                      <span className="trapdoor-x">✕</span>
                    </div>
                  )}
                </div>

                {/* Multiplier badge */}
                <div className="tile-badge-wrap">
                  {isBustHere ? (
                    <div className="tile-mult-badge badge-bust">
                      <span>{formatMult(mult)}</span>
                    </div>
                  ) : isPastCleared ? (
                    <div className="safe-glam-coin">
                      <span>✓</span>
                    </div>
                  ) : isCurrentActive ? (
                    <div className="runway-current-tag">
                      <span>{formatMult(mult)}</span>
                    </div>
                  ) : (
                    <div className={`tile-mult-badge ${isNext ? 'badge-next' : ''}`}>
                      <span>{formatMult(mult)}</span>
                    </div>
                  )}
                </div>

                {/* Marble Catwalk Skirt with Recessed Footlights */}
                <div className="catwalk-skirt" aria-hidden="true">
                  <span
                    className={`footlight-lamp ${
                      isPastCleared || isCurrentActive
                        ? 'lamp-gold'
                        : isNext
                          ? 'lamp-pink'
                          : isBustHere || isRevealedTrap
                            ? 'lamp-red'
                            : ''
                    }`}
                  />
                </div>

                <div className="runway-seam" aria-hidden="true" />
              </div>
            );
          })}

          {/* Finish Zone: Royal Golden Showstopper Arch & Crown Pedestal */}
          <div
            className={`finish-gate runway-finish ${isWonEgg ? 'finish-won' : ''}`}
            style={{ width: `${FINISH_WIDTH}px` }}
          >
            <div className="finish-arch" aria-hidden="true">
              <div className="arch-bulbs">
                <span /><span /><span /><span /><span />
              </div>
            </div>
            <div className="stage-sign sign-crown" aria-hidden="true">
              <span>SHOWSTOPPER</span>
            </div>
            <div className="velvet-edge edge-right" aria-hidden="true" />

            <div className="crown-shrine">
              <div className="crown-rays" aria-hidden="true" />
              <div className="crown-glow" aria-hidden="true" />
              <div className="crown-emoji" aria-label="Showstopper Crown">👑</div>
              <div className="crown-mult-pill">
                {multipliers.length > 0 ? formatMult(multipliers[multipliers.length - 1]) : '—'}
              </div>
              <div className="crown-pedestal-stack" aria-hidden="true">
                <div className="pedestal-tier tier-top" />
                <div className="pedestal-tier tier-mid" />
                <div className="pedestal-tier tier-base" />
              </div>
            </div>
            <div className="catwalk-skirt" aria-hidden="true" />
          </div>

          {/* Animated 3D Fashion Model grounded on the red carpet */}
          <div
            className="model-track"
            style={{ transform: `translate3d(${modelLeftPx}px, 0, 0)` }}
          >
            <ModelSprite mood={modelMood} />
          </div>
        </div>
      </div>
    </section>
  );
}
