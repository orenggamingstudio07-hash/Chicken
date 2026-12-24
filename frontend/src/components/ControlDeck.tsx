import { formatMoney, useGameStore } from '../store/useGameStore';

const QUICK_CHIPS = [10, 50, 100, 500];

export function ControlDeck() {
  const {
    config,
    balance,
    betAmount,
    selectedDifficulty,
    currentRound,
    busy,
    setBetAmount,
    setDifficulty,
    startRound,
    step,
    cashOut,
  } = useGameStore();

  const isActive = currentRound?.status === 'IN_PROGRESS';
  const minBet = config?.minBet ?? 10;
  const maxBet = Math.min(config?.maxBet ?? 10000, Math.max(minBet, balance));
  const currentStep = currentRound?.currentStep ?? 0;
  const canCashOut = isActive && currentStep > 0;
  const potentialPayout = currentRound?.potentialPayout ?? 0;
  const activeDiffId = isActive ? currentRound?.difficulty : selectedDifficulty;
  const activeDiff = config?.difficulties.find((d) => d.id === activeDiffId);

  return (
    <section className="control-console" aria-label="Game controls">
      <div className="console-inner">
        {/* Left: Compact Bet Box */}
        <div className="console-bet">
          <div className="bet-stepper-row">
            <button
              type="button"
              className="mini-cap"
              disabled={isActive || busy}
              onClick={() => setBetAmount(minBet)}
            >
              MIN
            </button>
            <div className="bet-value-box">
              <span className="bet-cur">₹</span>
              <input
                type="number"
                min={minBet}
                max={config?.maxBet ?? 10000}
                step={10}
                value={betAmount}
                disabled={isActive || busy}
                onChange={(e) => setBetAmount(Number(e.target.value) || minBet)}
                aria-label="Bet amount"
              />
            </div>
            <button
              type="button"
              className="mini-cap"
              disabled={isActive || busy}
              onClick={() => setBetAmount(maxBet)}
            >
              MAX
            </button>
          </div>

          <div className="chip-strip">
            {QUICK_CHIPS.map((amt) => (
              <button
                key={amt}
                type="button"
                className={`chip-pill ${betAmount === amt ? 'chip-selected' : ''}`}
                disabled={isActive || busy}
                onClick={() => setBetAmount(amt)}
              >
                ₹{amt}
              </button>
            ))}
          </div>
        </div>

        {/* Center: Difficulty Segmented Control */}
        <div className="console-diff">
          <div className="diff-head-row">
            <span className="diff-title">Difficulty</span>
            <span className="diff-chance">
              Chance of collision:{' '}
              <strong>
                {activeDiff ? `${Math.round((activeDiff.trapSlots / activeDiff.totalSlots) * 100)}%` : '—'}
              </strong>
            </span>
          </div>

          <div className="diff-segmented">
            {(config?.difficulties ?? []).map((diff) => {
              const selected = activeDiffId === diff.id;
              return (
                <button
                  key={diff.id}
                  type="button"
                  className={`seg-btn seg-${diff.id.toLowerCase()} ${selected ? 'seg-active' : ''}`}
                  disabled={isActive || busy}
                  onClick={() => setDifficulty(diff.id)}
                >
                  {diff.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Glossy 3D Gold CASH OUT + Vibrant Green GO / PLAY */}
        <div className="console-actions">
          {!isActive ? (
            <button
              type="button"
              className="arcade-btn arcade-green btn-play-wide"
              disabled={busy || balance < minBet}
              onClick={() => void startRound()}
            >
              <span className="arcade-main">{currentRound ? 'PLAY AGAIN' : 'PLAY'}</span>
              <span className="arcade-sub">{formatMoney(betAmount)}</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                className="arcade-btn arcade-gold"
                disabled={busy || !canCashOut}
                onClick={() => void cashOut()}
              >
                <span className="arcade-main">CASH OUT</span>
                <span className="arcade-sub">
                  {canCashOut ? formatMoney(potentialPayout) : 'Step #1'}
                </span>
              </button>

              <button
                type="button"
                className="arcade-btn arcade-green"
                disabled={busy}
                onClick={() => void step()}
              >
                <span className="arcade-main">GO</span>
                {currentRound?.nextMultiplier != null && (
                  <span className="arcade-sub">{currentRound.nextMultiplier.toFixed(2)}×</span>
                )}
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
