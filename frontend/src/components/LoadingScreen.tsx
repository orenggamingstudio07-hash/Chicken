import { Car, Flame } from 'lucide-react';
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
      <div className="loading-panel">
        <div className={`loading-mode-pill ${isHighway ? 'mode-highway' : 'mode-dungeon'}`}>
          {isHighway ? <Car size={13} strokeWidth={2.5} /> : <Flame size={13} strokeWidth={2.5} />}
          <span>{isHighway ? 'HIGHWAY MODE' : 'DUNGEON MODE'}</span>
        </div>

        <div className="loading-stage-track" aria-hidden="true">
          <div className="loading-chicken-wrap">
            <img
              src="/chicken/hop.webp"
              alt=""
              width={112}
              height={112}
              className="loading-chicken-img"
              loading="eager"
              decoding="sync"
              draggable={false}
            />
            <span className="loading-chicken-shadow" />
          </div>
          <div className="loading-lane-strip">
            <span className="loading-lane-dashes" />
          </div>
        </div>

        <div className="loading-title">
          <span className="lt-white">CHICKEN</span>{' '}
          <span className="lt-gold">ROAD</span>
          {isHighway && <span className="lt-badge">2</span>}
        </div>

        <div className="loading-progress-wrap" aria-hidden="true">
          <div className="loading-progress-track">
            <span className="loading-progress-bar" />
          </div>
        </div>

        <p className="loading-subtitle">
          <span className="loading-status-dot" aria-hidden="true" />
          <span>{isHighway ? 'Warming up traffic lanes…' : 'Lighting dungeon torches…'}</span>
        </p>
      </div>

      {/* Bottom skeleton matching ControlDeck silhouette to avoid layout shift */}
      <div className="loading-deck-skeleton" aria-hidden="true">
        <div className="lds-inner">
          <div className="lds-block lds-bet" />
          <div className="lds-block lds-diff" />
          <div className="lds-block lds-cta" />
        </div>
      </div>
    </div>
  );
}
