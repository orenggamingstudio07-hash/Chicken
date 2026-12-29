import { useEffect, useState } from 'react';
import {
  History,
  Info,
  LogOut,
  Menu,
  Plus,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { sound } from './audio';
import { ControlDeck } from './components/ControlDeck';
import { FairnessModal } from './components/FairnessModal';
import { GameBoard } from './components/GameBoard';
import { HistoryDrawer } from './components/HistoryDrawer';
import { LoadingScreen } from './components/LoadingScreen';
import { RulesModal } from './components/RulesModal';
import { useGameStore } from './store/useGameStore';

export function App() {
  const {
    init,
    loading,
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
    setHistoryOpen,
    setRulesOpen,
    fairnessOpen,
    historyOpen,
    rulesOpen,
  } = useGameStore();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    void init();
  }, [init]);

  useEffect(() => {
    sound.startAmbientLoop();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && menuOpen) {
        setMenuOpen(false);
        return;
      }
      if (fairnessOpen || historyOpen || rulesOpen || menuOpen) return;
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
  }, [currentRound, startRound, step, cashOut, fairnessOpen, historyOpen, rulesOpen, menuOpen]);

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="top-row-main">
          <div className="brand-logo" aria-label="Chicken Express">
            <span className="logo-word">CHICKEN</span>
            <span className="logo-road-group">
              <span className="logo-word logo-gold">EXPRESS</span>
            </span>
          </div>

          <div className="mobile-top-right">
            <div className="wallet-pill wallet-mobile-slot">
              <span className="wallet-coin-dot" aria-hidden="true">₹</span>
              {displayName && <span className="player-tag">{displayName}</span>}
              <strong>
                {balance.toLocaleString('en-IN', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </strong>
              {operatorId && cashierUrl && (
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
              )}
            </div>

            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setMenuOpen(true)}
              title="Open menu"
              aria-label="Open menu"
              aria-expanded={menuOpen}
            >
              <Menu size={17} />
            </button>
          </div>
        </div>

        <div className="header-controls">
          <div className="wallet-pill wallet-desktop-slot">
            <span className="wallet-coin-dot" aria-hidden="true">₹</span>
            {displayName && <span className="player-tag">{displayName}</span>}
            <strong>
              {balance.toLocaleString('en-IN', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </strong>
            {operatorId && cashierUrl && (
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
            )}
          </div>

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

      {menuOpen && (
        <div
          className="sidebar-backdrop"
          role="presentation"
          onClick={() => setMenuOpen(false)}
        >
          <aside
            className="mobile-sidebar"
            role="dialog"
            aria-modal="true"
            aria-label="Game menu"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sidebar-head">
              <strong>Menu</strong>
              <button
                type="button"
                className="sidebar-close"
                onClick={() => setMenuOpen(false)}
                aria-label="Close menu"
              >
                <X size={18} />
              </button>
            </div>

            <nav className="sidebar-nav" aria-label="Game tools">
              <button
                type="button"
                className="sidebar-item"
                onClick={() => {
                  setMenuOpen(false);
                  setRulesOpen(true);
                }}
              >
                <Info size={18} />
                <span>Rules &amp; RTP</span>
              </button>

              <button
                type="button"
                className="sidebar-item"
                onClick={() => {
                  setMenuOpen(false);
                  setHistoryOpen(true);
                }}
              >
                <History size={18} />
                <span>Round History</span>
              </button>

              <button
                type="button"
                className="sidebar-item"
                onClick={toggleSound}
              >
                {soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
                <span>Sound</span>
                <span className={`sidebar-badge ${soundEnabled ? 'badge-on' : 'badge-off'}`}>
                  {soundEnabled ? 'ON' : 'OFF'}
                </span>
              </button>

              {closeUrl && (
                <a href={closeUrl} className="sidebar-item">
                  <LogOut size={18} />
                  <span>Back to Lobby</span>
                </a>
              )}
            </nav>
          </aside>
        </div>
      )}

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
          <LoadingScreen />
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
