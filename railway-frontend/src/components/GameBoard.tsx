import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { ChickenSprite } from './ChickenSprite';
import { RailwayBarrier, TrainSvg } from './TrainSvg';

function useBoardMetrics() {
  const getMetrics = () => {
    const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
    if (w <= 480) {
      // Show 3 balanced tracks with a subtle peek of the next track for scrolling
      const laneWidth = Math.max(96, Math.min(136, Math.floor(w / 3.4)));
      const startWidth = Math.max(78, Math.round(laneWidth * 0.78));
      const finishWidth = Math.max(120, Math.round(laneWidth * 1.15));
      return { laneWidth, startWidth, finishWidth };
    }
    if (w <= 768) {
      return { laneWidth: 140, startWidth: 128, finishWidth: 176 };
    }
    return { laneWidth: 168, startWidth: 168, finishWidth: 224 };
  };

  const [metrics, setMetrics] = useState(getMetrics);

  useEffect(() => {
    const onResize = () => setMetrics(getMetrics());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return metrics;
}

function CrossingSignalPost({ active, busted }: { active: boolean; busted: boolean }) {
  return (
    <div
      className={`rail-signal-post ${active ? 'sig-green' : busted ? 'sig-red' : 'sig-warn'}`}
      aria-hidden="true"
    >
      <span className="sig-light sig-top" />
      <span className="sig-light sig-bot" />
    </div>
  );
}

function formatMult(val: number): string {
  if (val >= 10000) return `${Math.round(val).toLocaleString('en-IN')}x`;
  if (val >= 1000) return `${val.toFixed(1)}x`;
  return `${val.toFixed(2)}x`;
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
    ? 'derailed'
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
      className={`board-shell theme-railway ${isBusted ? 'board-shake' : ''}`}
      aria-label="Chicken Express railway crossing board"
    >
      <div className="top-progress-track" aria-hidden="true">
        <div
          className="top-progress-fill rail-progress-fill"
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
          className="corridor rail-corridor"
          style={{ width: `${START_WIDTH + totalLanes * LANE_WIDTH + FINISH_WIDTH}px` }}
        >
          {/* Start Station Platform */}
          <div className="start-pad rail-start-platform" style={{ width: `${START_WIDTH}px` }}>
            <div className="station-sign" aria-hidden="true">
              <span>PF-1</span>
            </div>
            <div className="platform-tactile-strip" aria-hidden="true" />
            <div className="station-lamp lamp-top" aria-hidden="true" />
            <div className="station-lamp lamp-bot" aria-hidden="true" />
          </div>

          {/* Parallel Railway Tracks */}
          {multipliers.map((mult, idx) => {
            const laneNumber = idx + 1;
            const isPastCleared = isBusted ? laneNumber <= currentStep : laneNumber < currentStep;
            const isCurrentActive = laneNumber === currentStep && (isActive || isCashedOut || isWonEgg);
            const isNext = isActive && idx === currentStep;
            const isBustHere = isBusted && bustLane === idx;
            const isPendingTarget = isActive && pendingSlot === laneNumber && !isBustHere;
            const isBarrierDown = (isPastCleared || isCurrentActive) && !isBustHere;
            const isRevealedTrap = Boolean(trapMap?.[idx]);
            const isRevealedSafe = trapMap != null && !trapMap[idx];
            const trainVariant = (idx % 5) as 0 | 1 | 2 | 3 | 4;
            const trainDuration = 2.8 + ((idx * 31) % 5) * 0.42;
            const trainDelay = -(((idx * 1.43) + 0.35) % trainDuration);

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
                className={`lane rail-lane ${stateClass}`}
                style={{ width: `${LANE_WIDTH}px` }}
                onClick={() => {
                  if (isNext && !busy) {
                    void step();
                  }
                }}
                role={isNext ? 'button' : undefined}
                tabIndex={isNext ? 0 : undefined}
                title={isNext ? `Cross track ${laneNumber} (${formatMult(mult)})` : undefined}
              >
                {/* Wooden sleepers, tie plates & twin steel rails over real ballast gravel */}
                <div className="rail-track-bed" aria-hidden="true">
                  <div className="rail-sleepers" />
                  <div className="rail-steel rail-left" />
                  <div className="rail-steel rail-right" />
                </div>

                {/* Small track signal indicator at top */}
                <CrossingSignalPost active={isBarrierDown} busted={isBustHere || isRevealedTrap} />

                {/* Moving / slammed / halted trains */}
                <div className="highway-traffic-track rail-traffic-track" aria-hidden="true">
                  {!isBarrierDown && !isBustHere && (
                    <div
                      className={`train-runner ${isRevealedTrap ? 'train-runner-trap' : ''} ${isPendingTarget ? 'train-runner-pending' : ''}`}
                      style={{
                        animationDuration: `${trainDuration.toFixed(2)}s`,
                        animationDelay: `${trainDelay.toFixed(2)}s`,
                      }}
                    >
                      <TrainSvg variant={trainVariant} />
                    </div>
                  )}

                  {isBustHere && (
                    <>
                      <div className="rail-spark-marks" />
                      <div className="train-slam-hit">
                        <TrainSvg variant={trainVariant} crashing />
                      </div>
                      <div className="crash-impact-ring rail-impact-ring" />
                    </>
                  )}

                  {isBarrierDown && (
                    <div className="train-stopped-behind">
                      <TrainSvg variant={trainVariant} />
                    </div>
                  )}
                </div>

                {/* Yellow & black crossing barrier slams down on safe cleared tracks */}
                {isBarrierDown && <RailwayBarrier />}

                {/* Crossing plate multiplier medallion */}
                <div className="manhole-wrap">
                  {isPastCleared ? (
                    <div className="golden-chicken-coin manhole-coin">
                      <div className="coin-inner">
                        <span className="coin-check">✓</span>
                      </div>
                    </div>
                  ) : isCurrentActive ? (
                    <div className="highway-current-tag rail-current-tag">
                      <span>{formatMult(mult)}</span>
                    </div>
                  ) : (
                    <div className="manhole-badge rail-badge">
                      <span className="manhole-text">{formatMult(mult)}</span>
                      {isNext && <span className="next-ring rail-next-ring" aria-hidden="true" />}
                    </div>
                  )}
                </div>

                {/* Gravel ridge divider between tracks */}
                <div className="rail-divider" aria-hidden="true" />
              </div>
            );
          })}

          {/* Finish Platform: Golden Express Shrine */}
          <div
            className={`finish-gate rail-finish-platform ${isWonEgg ? 'finish-won' : ''}`}
            style={{ width: `${FINISH_WIDTH}px` }}
          >
            <div className="platform-tactile-strip tactile-right" aria-hidden="true" />
            <div className="station-sign sign-gold" aria-hidden="true">
              <span>GOLD</span>
            </div>

            <div className="egg-shrine">
              <div className="egg-spotlight" aria-hidden="true" />
              <div className="egg-holder">
                <svg className="golden-egg" viewBox="0 0 96 122" aria-label="Golden Egg">
                  <defs>
                    <radialGradient id="goldEggGradRail" cx="34%" cy="28%" r="70%">
                      <stop offset="0%" stopColor="#fefce8" />
                      <stop offset="30%" stopColor="#fde047" />
                      <stop offset="68%" stopColor="#f59e0b" />
                      <stop offset="100%" stopColor="#b45309" />
                    </radialGradient>
                  </defs>
                  <path
                    d="M48 8 C24 8 10 46 10 74 C10 98 26 114 48 114 C70 114 86 98 86 74 C86 46 72 8 48 8 Z"
                    fill="url(#goldEggGradRail)"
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

          {/* Animated Hero Chicken */}
          <div
            className="chicken-track"
            style={{ transform: `translate3d(${chickenLeftPx}px, 0, 0)` }}
          >
            <ChickenSprite mood={chickenMood} />
          </div>
        </div>
      </div>
    </section>
  );
}
