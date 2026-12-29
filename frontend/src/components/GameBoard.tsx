import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { CarSvg, RoadBarricade } from './CarSvg';
import { ChickenSprite } from './ChickenSprite';

function useBoardMetrics() {
  const getMetrics = () => {
    const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
    if (w <= 380) {
      return { laneWidth: 72, startWidth: 80, finishWidth: 118, isCompact: true };
    }
    if (w <= 480) {
      return { laneWidth: 88, startWidth: 84, finishWidth: 128, isCompact: true };
    }
    if (w <= 768) {
      return { laneWidth: 122, startWidth: 118, finishWidth: 164, isCompact: false };
    }
    return { laneWidth: 166, startWidth: 164, finishWidth: 220, isCompact: false };
  };

  const [metrics, setMetrics] = useState(getMetrics);

  useEffect(() => {
    const onResize = () => setMetrics(getMetrics());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return metrics;
}

function RealisticFlame({ live }: { live: boolean }) {
  return (
    <div className={`fire-eruption ${live ? 'fire-live' : 'fire-hint'}`} aria-hidden="true">
      <div className="fire-ambient-glow" />
      {live && <div className="fire-blast-ring" />}
      <svg className="flame-svg" viewBox="0 0 140 240" preserveAspectRatio="xMidYMax meet">
        <defs>
          <linearGradient id="flameOuterRed" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#991b1b" />
            <stop offset="38%" stopColor="#dc2626" />
            <stop offset="78%" stopColor="#ea580c" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#f97316" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="flameMidOrange" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#ea580c" />
            <stop offset="46%" stopColor="#f97316" />
            <stop offset="86%" stopColor="#facc15" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#fef08a" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="flameCoreYellow" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="32%" stopColor="#fef9c3" />
            <stop offset="72%" stopColor="#fde047" />
            <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
          </linearGradient>
        </defs>
        {/* Outer whipping crimson tongues */}
        <path
          className="flame-tongue ft-outer"
          d="M14 238 C8 198 20 172 16 142 C28 158 32 138 28 106 C42 126 48 92 44 58 C58 84 68 48 70 10 C82 54 90 90 100 62 C100 98 112 122 120 96 C118 134 134 152 124 184 C132 206 130 226 126 238 Z"
          fill="url(#flameOuterRed)"
        />
        {/* Secondary side dancing tongues */}
        <path
          className="flame-tongue ft-mid-l"
          d="M22 238 C16 204 30 182 26 154 C38 172 44 140 50 96 C58 132 64 114 70 72 C76 112 86 134 94 108 C98 148 112 174 118 150 C122 186 124 214 118 238 Z"
          fill="url(#flameMidOrange)"
        />
        {/* Bright golden licking inner core */}
        <path
          className="flame-tongue ft-core"
          d="M38 238 C34 212 46 190 48 164 C56 180 62 150 69 112 C78 148 86 176 92 158 C96 186 106 206 102 238 Z"
          fill="url(#flameCoreYellow)"
        />
        {/* White-hot furnace jet base */}
        <path
          className="flame-tongue ft-jet"
          d="M48 238 C48 216 58 198 70 166 C82 198 92 216 92 238 Z"
          fill="#fefce8"
          opacity="0.95"
        />
      </svg>
      {live && (
        <div className="embers">
          <i /><i /><i /><i /><i /><i /><i /><i />
        </div>
      )}
    </div>
  );
}

function GrassBush({ className }: { className: string }) {
  return (
    <svg className={`grass-bush ${className}`} viewBox="0 0 110 110" aria-hidden="true">
      <defs>
        <radialGradient id="bushLeafDark" cx="35%" cy="30%" r="72%">
          <stop offset="0%" stopColor="#65a30d" />
          <stop offset="55%" stopColor="#3f6212" />
          <stop offset="100%" stopColor="#14532d" />
        </radialGradient>
        <radialGradient id="bushLeafMid" cx="32%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#bef264" />
          <stop offset="48%" stopColor="#65a30d" />
          <stop offset="100%" stopColor="#166534" />
        </radialGradient>
        <radialGradient id="bushLeafTop" cx="30%" cy="25%" r="72%">
          <stop offset="0%" stopColor="#ecfccb" />
          <stop offset="45%" stopColor="#84cc16" />
          <stop offset="100%" stopColor="#3f6212" />
        </radialGradient>
      </defs>
      {/* Base canopy cluster */}
      <circle cx="28" cy="58" r="24" fill="url(#bushLeafDark)" />
      <circle cx="58" cy="70" r="26" fill="url(#bushLeafDark)" />
      <circle cx="56" cy="34" r="24" fill="url(#bushLeafDark)" />
      <circle cx="26" cy="30" r="20" fill="url(#bushLeafDark)" />
      <circle cx="78" cy="52" r="20" fill="url(#bushLeafDark)" />
      {/* Mid foliage puffs */}
      <circle cx="34" cy="48" r="18" fill="url(#bushLeafMid)" />
      <circle cx="54" cy="56" r="18" fill="url(#bushLeafMid)" />
      <circle cx="52" cy="28" r="16" fill="url(#bushLeafMid)" />
      <circle cx="22" cy="74" r="15" fill="url(#bushLeafMid)" />
      <circle cx="72" cy="64" r="14" fill="url(#bushLeafMid)" />
      {/* Sunlit top leaf tips */}
      <circle cx="30" cy="38" r="10" fill="url(#bushLeafTop)" />
      <circle cx="48" cy="46" r="9" fill="url(#bushLeafTop)" />
      <circle cx="46" cy="22" r="8" fill="url(#bushLeafTop)" />
      <circle cx="22" cy="66" r="7" fill="url(#bushLeafTop)" />
      <circle cx="64" cy="56" r="7" fill="url(#bushLeafTop)" />
      <circle cx="36" cy="20" r="6" fill="url(#bushLeafTop)" />
    </svg>
  );
}

function formatMult(val: number): string {
  if (val >= 10000) return `${Math.round(val).toLocaleString('en-IN')}x`;
  if (val >= 1000) return `${val.toFixed(1)}x`;
  return `${val.toFixed(2)}x`;
}

export function GameBoard() {
  const { config, theme, selectedDifficulty, currentRound, hopping, pendingSlot, banner, step, busy } = useGameStore();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const { laneWidth: LANE_WIDTH, startWidth: START_WIDTH, finishWidth: FINISH_WIDTH } = useBoardMetrics();
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);
  const scrollRafRef = useRef<number | null>(null);
  const scrollDelayRef = useRef<number | null>(null);
  const edgeRafRef = useRef<number | null>(null);
  const prevSlotRef = useRef<number>(0);

  const isHighway = theme === 'highway';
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
      // Smooth easeInOutCubic so lanes start gliding gently and settle softly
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

  // Strict 2-phase choreography:
  // 1) Chicken completes its silky-smooth hop on a 100% still road (0ms -> 380ms)
  // 2) THEN lanes glide smoothly into place (400ms -> 740ms)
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
  }, [chickenLeftPx, chickenSlot, currentRound?.roundId, selectedDifficulty, theme, LANE_WIDTH]);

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
      className={`board-shell theme-${theme} ${isBusted ? 'board-shake' : ''}`}
      aria-label="Chicken Road game board"
    >
      {/* Mini progress bar pinned cleanly at top edge */}
      <div className="top-progress-track" aria-hidden="true">
        <div
          className="top-progress-fill"
          style={{ width: `${totalLanes > 0 ? Math.min(100, (currentStep / totalLanes) * 100) : 0}%` }}
        />
      </div>

      {/* Camera peek controls */}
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

      {/* Outcome Banner */}
      {banner && (
        <div className={`result-banner result-${banner.kind}`} role="status">
          <strong>{banner.title}</strong>
          <span>{banner.subtitle}</span>
        </div>
      )}

      {/* Brief red impact flash across the board on loss (mirrors win confetti drama) */}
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
          className="corridor"
          style={{ width: `${START_WIDTH + totalLanes * LANE_WIDTH + FINISH_WIDTH}px` }}
        >
          {/* Start Zone */}
          <div className="start-pad" style={{ width: `${START_WIDTH}px` }}>
            {isHighway ? (
              <div className="grass-decor" aria-hidden="true">
                <GrassBush className="bush-top-left" />
                <GrassBush className="bush-mid-left" />
                <GrassBush className="bush-bottom-left" />
                <div className="cartoon-tree tree-a" />
                <div className="cartoon-tree tree-b" />
                <div className="sidewalk-strip" />
              </div>
            ) : (
              <div className="dungeon-start-wall" aria-hidden="true">
                <div className="start-pillar" />
                <div className="dungeon-arch-start" />
              </div>
            )}
          </div>

          {/* Crossing Lanes */}
          {multipliers.map((mult, idx) => {
            const laneNumber = idx + 1;
            const isPastCleared = isBusted ? laneNumber <= currentStep : laneNumber < currentStep;
            const isCurrentActive = laneNumber === currentStep && (isActive || isCashedOut || isWonEgg);
            const isNext = isActive && idx === currentStep;
            const isBustHere = isBusted && bustLane === idx;
            const isPendingTarget = isHighway && isActive && pendingSlot === laneNumber && !isBustHere;
            const isBarricadedLane = isHighway && (isPastCleared || isCurrentActive) && !isBustHere;
            const isRevealedTrap = Boolean(trapMap?.[idx]);
            const isRevealedSafe = trapMap != null && !trapMap[idx];
            const carVariant = (idx % 5) as 0 | 1 | 2 | 3 | 4;
            const trafficDuration = 2.6 + ((idx * 37) % 5) * 0.45;
            const trafficDelay = -(((idx * 1.37) + 0.4) % trafficDuration);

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
                className={`lane ${stateClass}`}
                style={{ width: `${LANE_WIDTH}px` }}
                onClick={() => {
                  if (isNext && !busy) {
                    void step();
                  }
                }}
                role={isNext ? 'button' : undefined}
                tabIndex={isNext ? 0 : undefined}
                title={isNext ? `Cross to lane ${laneNumber} (${formatMult(mult)})` : undefined}
              >
                {/* Ceiling spotlight beam on the current lane where the chicken stands */}
                {(isCurrentActive || isBustHere) && !isHighway && (
                  <div className={`spotlight-beam ${isBustHere ? 'beam-bust' : ''}`} aria-hidden="true" />
                )}

                {/* Dungeon theme: Top 3D coin/medallion + tall vaulted iron furnace arch */}
                {!isHighway && (
                  <>
                    <div className="medallion-wrap">
                      {isPastCleared ? (
                        <div className="golden-chicken-coin" title={`Cleared ${formatMult(mult)}`}>
                          <div className="coin-inner">
                            <svg viewBox="0 0 64 64" className="coin-chicken-icon" aria-hidden="true">
                              <path
                                d="M18 42 C14 31 21 20 31 19 C38 18 44 21 47 26 L55 30 L47 34 C46 43 38 48 28 48 C22 48 19 46 18 42 Z"
                                fill="#a16207"
                                opacity="0.88"
                              />
                              <circle cx="38" cy="27" r="3" fill="#fef08a" />
                              <path d="M27 19 C25 13 31 12 33 16 C35 12 40 13 39 18" stroke="#a16207" strokeWidth="3.5" fill="none" strokeLinecap="round" />
                            </svg>
                          </div>
                        </div>
                      ) : (
                        <div className="mult-medallion">
                          <div className="medallion-inner">
                            <span className="medallion-text">{formatMult(mult)}</span>
                          </div>
                          {isNext && <span className="next-ring" aria-hidden="true" />}
                        </div>
                      )}
                    </div>

                    {/* Tall Vaulted Iron Furnace Gate */}
                    <div className="furnace-arch" aria-hidden="true">
                      <div className="arch-frame">
                        <div className="arch-bars">
                          <span /><span /><span /><span /><span />
                        </div>
                        <div className="arch-crossbar" />
                        <div className="arch-glow" />
                      </div>
                    </div>

                    {/* Roaring Multi-Tongued Fire Eruption */}
                    {(isBustHere || isRevealedTrap) && (
                      <RealisticFlame live={isBustHere} />
                    )}
                  </>
                )}

                {/* Highway theme (Chicken Road 2): Continuous moving traffic + barricade on crossed lanes! */}
                {isHighway && (
                  <>
                    {/* Full-lane clipped traffic road stream */}
                    <div className="highway-traffic-track" aria-hidden="true">
                      {/* Continuous moving oncoming cars on uncrossed lanes (not busted, not barricaded) */}
                      {!isBarricadedLane && !isBustHere && (
                        <div
                          className={`car-runner ${isRevealedTrap ? 'car-runner-trap' : ''} ${isPendingTarget ? 'car-runner-pending' : ''}`}
                          style={{
                            animationDuration: `${trafficDuration.toFixed(2)}s`,
                            animationDelay: `${trafficDelay.toFixed(2)}s`,
                          }}
                        >
                          <CarSvg variant={carVariant} />
                        </div>
                      )}

                      {/* Busted lane: tire skid marks + car slams directly onto chicken + impact flash! */}
                      {isBustHere && (
                        <>
                          <div className="skid-marks">
                            <span className="skid s-l" />
                            <span className="skid s-r" />
                          </div>
                          <div className="car-slam-hit">
                            <CarSvg variant={carVariant} crashing />
                          </div>
                          <div className="crash-impact-ring" />
                        </>
                      )}

                      {/* Every barricaded/crossed lane shows the blocked car stopped visibly right behind the barricade */}
                      {isBarricadedLane && (
                        <div className="car-stopped-behind">
                          <CarSvg variant={carVariant} />
                        </div>
                      )}
                    </div>

                    {/* Dropped 3D yellow/black road barricade appears immediately once lane is confirmed safe */}
                    {isBarricadedLane && (
                      <RoadBarricade />
                    )}

                    {/* Multiplier manhole cover */}
                    <div className="manhole-wrap">
                      {isPastCleared ? (
                        <div className="golden-chicken-coin manhole-coin">
                          <div className="coin-inner">
                            <span className="coin-check">✓</span>
                          </div>
                        </div>
                      ) : isCurrentActive ? (
                        <div className="highway-current-tag">
                          <span>{formatMult(mult)}</span>
                        </div>
                      ) : (
                        <div className="manhole-badge">
                          <span className="manhole-text">{formatMult(mult)}</span>
                          {isNext && <span className="next-ring" aria-hidden="true" />}
                        </div>
                      )}
                    </div>
                  </>
                )}

                {/* Dashed lane separator */}
                <div className="lane-divider" aria-hidden="true" />
              </div>
            );
          })}

          {/* Finish Gate: Golden Egg Shrine */}
          <div className={`finish-gate ${isWonEgg ? 'finish-won' : ''}`} style={{ width: `${FINISH_WIDTH}px` }}>
            {isHighway && (
              <div className="finish-grass" aria-hidden="true">
                <div className="checkered-strip" />
                <GrassBush className="bush-top-right" />
                <GrassBush className="bush-bottom-right" />
                <div className="cartoon-tree tree-finish-a" />
                <div className="cartoon-tree tree-finish-b" />
              </div>
            )}

            <div className="egg-shrine">
              <div className="egg-spotlight" aria-hidden="true" />
              <div className="egg-holder">
                <svg className="golden-egg" viewBox="0 0 96 122" aria-label="Golden Egg">
                  <defs>
                    <radialGradient id="goldEggGrad" cx="34%" cy="28%" r="70%">
                      <stop offset="0%" stopColor="#fefce8" />
                      <stop offset="30%" stopColor="#fde047" />
                      <stop offset="68%" stopColor="#f59e0b" />
                      <stop offset="100%" stopColor="#b45309" />
                    </radialGradient>
                  </defs>
                  <path
                    d="M48 8 C24 8 10 46 10 74 C10 98 26 114 48 114 C70 114 86 98 86 74 C86 46 72 8 48 8 Z"
                    fill="url(#goldEggGrad)"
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

          {/* Solid walkway floor ledge (Dungeon) */}
          {!isHighway && <div className="dungeon-floor" aria-hidden="true" />}

          {/* Animated Hero Chicken */}
          <div
            className="chicken-track"
            style={{ transform: `translate3d(${chickenLeftPx}px, 0, 0)` }}
          >
            <ChickenSprite mood={chickenMood} theme={theme} />
          </div>
        </div>
      </div>
    </section>
  );
}
