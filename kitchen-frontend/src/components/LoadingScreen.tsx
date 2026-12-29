export function LoadingScreen() {
  return (
    <div
      className="loading-stage loading-kitchen"
      role="status"
      aria-live="polite"
      aria-label="Loading Chef's Grill"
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
          <span className="lt-white">CHEF&apos;S</span>{' '}
          <span className="lt-gold">GRILL</span>
        </div>
      </div>
    </div>
  );
}
