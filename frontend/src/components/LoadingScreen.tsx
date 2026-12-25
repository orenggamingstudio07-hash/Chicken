import type { GameTheme } from '../store/useGameStore';

interface LoadingScreenProps {
  theme: GameTheme;
}

export function LoadingScreen({ theme }: LoadingScreenProps) {
  const isHighway = theme === 'highway';

  return (
    <div
      className={`loading-stage ${isHighway ? 'loading-highway' : 'loading-dungeon'}`}
      role="status"
      aria-live="polite"
      aria-label="Loading Chicken Road"
    >
      <div className="loading-minimal">
        <div className="loading-chicken-wrap" aria-hidden="true">
          <img
            src="/chicken/hop.webp"
            alt=""
            width={128}
            height={128}
            className="loading-chicken-img"
            loading="eager"
            decoding="sync"
            draggable={false}
          />
          <span className="loading-chicken-shadow" />
        </div>

        <div className="loading-title">
          <span className="lt-white">CHICKEN</span>{' '}
          <span className="lt-gold">ROAD</span>
          {isHighway && <span className="lt-badge">2</span>}
        </div>
      </div>
    </div>
  );
}
