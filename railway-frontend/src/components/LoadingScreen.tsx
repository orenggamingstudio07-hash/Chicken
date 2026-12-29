export function LoadingScreen() {
  return (
    <div
      className="loading-stage loading-railway"
      role="status"
      aria-live="polite"
      aria-label="Loading Chicken Express"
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
          <span className="lt-gold">EXPRESS</span>
        </div>
      </div>
    </div>
  );
}
