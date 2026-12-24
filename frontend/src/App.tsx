import { useEffect } from 'react';
import {
  Car,
  Flame,
  History,
  Info,
  LogOut,
  Plus,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ControlDeck } from './components/ControlDeck';
import { FairnessModal } from './components/FairnessModal';
import { GameBoard } from './components/GameBoard';
import { HistoryDrawer } from './components/HistoryDrawer';
import { RulesModal } from './components/RulesModal';
import { useGameStore } from './store/useGameStore';

export function App() {
  const {
    init,
    loading,
    theme,
    setTheme,
    balance,
    operatorId,
    displayName,
    cashierUrl,
    closeUrl,
    error,
    clearError,
    soundEnabled,
    toggleSound,
    currentRound,
    startRound,
    step,
    cashOut,
    resetDemoBalance,
    setHistoryOpen,
    setRulesOpen,
    fairnessOpen,
    historyOpen,
    rulesOpen,
  } = useGameStore();

  useEffect(() => {
    void init();
  }, [init]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (fairnessOpen || historyOpen || rulesOpen) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Space') {
        e.preventDefault();
        if (currentRound?.status === 'IN_PROGRESS') {
          void step();
        } else {
          void startRound();
        }
      } else if (e.key === 'c' || e.key === 'C') {
        if (currentRound?.status === 'IN_PROGRESS' && currentRound.currentStep > 0) {
          e.preventDefault();
          void cashOut();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentRound, startRound, step, cashOut, fairnessOpen, historyOpen, rulesOpen]);

  return (
    <div className="app-shell">
      <header className="top-bar">
        {/* Top Row (Left on desktop): Brand Logo */}
        <div className="top-row-main">
          <div className="brand-logo" aria-label="Chicken Road">
            <span className="logo-word">CHICKEN</span>
            <span className="logo-word logo-r">R</span>
            <span className="logo-egg" aria-hidden="true" />
            <span className="logo-word logo-word-trail">AD</span>
            {theme === 'highway' && <span className="logo-badge-2">2</span>}
          </div>

          {/* Wallet Pill (stays next to brand on phone, aligned right on desktop) */}
          <div className="wallet-pill wallet-mobile-slot">
            <span className="wallet-coin-dot" aria-hidden="true">₹</span>
            {displayName && <span className="player-tag">{displayName}</span>}
            <strong>
              {balance.toLocaleString('en-IN', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </strong>
            {operatorId ? (
              cashierUrl && (
                <a
                  href={cashierUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="wallet-add"
                  title="Add Cash / Withdraw"
                  aria-label="Add Cash or Withdraw"
                >
                  <Plus size={12} strokeWidth={2.8} />
                </a>
              )
            ) : (
              <button
                type="button"
                className="wallet-reset"
                title="Reset demo balance to ₹10,000"
                aria-label="Reset demo balance"
                disabled={currentRound?.status === 'IN_PROGRESS'}
                onClick={() => void resetDemoBalance()}
              >
                <RotateCcw size={12} />
              </button>
            )}
          </div>
        </div>

        {/* Controls group (Row 2 on phone, inline right on desktop) */}
        <div className="header-controls">
          <div className="theme-switch" role="group" aria-label="Game theme">
            <button
              type="button"
              className={theme === 'dungeon' ? 'ts-active ts-dungeon' : ''}
              onClick={() => setTheme('dungeon')}
              title="Classic Dungeon theme"
              aria-label="Dungeon theme"
            >
              <Flame size={14} />
              <span className="ts-label">Dungeon</span>
            </button>
            <button
              type="button"
              className={theme === 'highway' ? 'ts-active ts-highway' : ''}
              onClick={() => setTheme('highway')}
              title="Highway Traffic theme"
              aria-label="Highway theme"
            >
              <Car size={14} />
              <span className="ts-label">Highway</span>
            </button>
          </div>

          <div className="wallet-pill wallet-desktop-slot">
            <span className="wallet-coin-dot" aria-hidden="true">₹</span>
            {displayName && <span className="player-tag">{displayName}</span>}
            <strong>
              {balance.toLocaleString('en-IN', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </strong>
            {operatorId ? (
              cashierUrl && (
                <a
                  href={cashierUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="wallet-add"
                  title="Add Cash / Withdraw"
                  aria-label="Add Cash or Withdraw"
                >
                  <Plus size={12} strokeWidth={2.8} />
                </a>
              )
            ) : (
              <button
                type="button"
                className="wallet-reset"
                title="Reset demo balance to ₹10,000"
                aria-label="Reset demo balance"
                disabled={currentRound?.status === 'IN_PROGRESS'}
                onClick={() => void resetDemoBalance()}
              >
                <RotateCcw size={12} />
              </button>
            )}
          </div>

          {/* Unified sleek utility capsule */}
          <div className="utility-bar" role="group" aria-label="Game tools">
            <button
              type="button"
              className="util-btn util-help"
              onClick={() => setRulesOpen(true)}
              title="How to play & RTP"
              aria-label="How to play"
            >
              <Info size={15} />
              <span className="util-label">Rules</span>
            </button>
            <button
              type="button"
              className="util-btn"
              onClick={() => setHistoryOpen(true)}
              title="Round History"
              aria-label="Round History"
            >
              <History size={16} />
            </button>
            <button
              type="button"
              className="util-btn"
              onClick={toggleSound}
              title={soundEnabled ? 'Mute sound' : 'Unmute sound'}
              aria-label={soundEnabled ? 'Mute sound' : 'Unmute sound'}
            >
              {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
            </button>
            {closeUrl && (
              <a
                href={closeUrl}
                className="util-btn"
                title="Back to Lobby"
                aria-label="Back to Lobby"
              >
                <LogOut size={15} />
              </a>
            )}
          </div>
        </div>
      </header>

      {error && (
        <div className="toast-error" role="alert">
          <span>{error}</span>
          <button type="button" onClick={clearError} aria-label="Dismiss error">
            <X size={15} />
          </button>
        </div>
      )}

      <main className="main-stage">
        {loading ? (
          <div className="loading-stage">
            <Flame size={38} className="pulse-flame" />
            <p>Loading Chicken Road…</p>
          </div>
        ) : (
          <>
            <GameBoard />
            <ControlDeck />
          </>
        )}
      </main>

      <FairnessModal />
      <HistoryDrawer />
      <RulesModal />
    </div>
  );
}

export default App;
