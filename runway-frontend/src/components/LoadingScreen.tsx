export function LoadingScreen() {
  return (
    <div
      className="loading-stage loading-runway"
      role="status"
      aria-live="polite"
      aria-label="Loading Fashion Runway"
    >
      <div className="loading-minimal">
        <div className="loading-crown" aria-hidden="true">👑</div>
        <div className="loading-title">
          <span className="lt-white">FASHION</span>{' '}
          <span className="lt-gold">RUNWAY</span>
        </div>
      </div>
    </div>
  );
}
