import { useEffect, useState } from 'react';
import {
  Car,
  Flame,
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
    sound.startBgm(theme);
  }, [theme]);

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
        {/* Top Row (Left on desktop): Brand Logo */}
        <div className="top-row-main">
          <div className="brand-logo" aria-label="Chicken Road">
            <span className="logo-word">CHICKEN</span>
            <span className="logo-road-group">
              <span className="logo-word logo-gold">R</span>
              <svg className="logo-egg" viewBox="0 0 28 34" aria-hidden="true">
                <path
                  d="M14 2 C7.2 2 2.5 12.2 2.5 20.6 C2.5 27.6 7.4 32 14 32 C20.6 32 25.5 27.6 25.5 20.6 C25.5 12.2 20.8 2 14 2 Z"
                  fill="#facc15"
                  stroke="#451a03"
                  strokeWidth="2.8"
                />
                {/* Crisp flat cel-shaded crescent shadow (no gradient!) */}
                <path
                  d="M19.8 10 C22.5 14.5 23.2 19 22.8 22.5 C22.2 27.4 18.2 30.2 12.8 30.2 C10.6 30.2 8.7 29.7 7.2 28.8 C9.4 29.2 11.8 29 14.2 28 C18.8 26 21.4 21.6 21.4 16.2 C21.4 13.9 20.8 11.7 19.8 10 Z"
                  fill="#eab308"
                />
                {/* Crisp flat specular shine oval */}
                <ellipse
                  cx="9.6"
                  cy="13"
                  rx="2.6"
                  ry="4.8"
                  fill="#fef9c3"
                  transform="rotate(-18 9.6 13)"
                />
                <circle cx="15.8" cy="8.5" r="1.4" fill="#fef9c3" />
              </svg>
              <span className="logo-word logo-gold">AD</span>
            </span>
            {theme === 'highway' && <span className="logo-badge-2">2</span>}
          </div>

          {/* Mobile-only right group: wallet + hamburger on ONE clean upper row */}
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

      {/* Mobile slide-out sidebar menu */}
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
          <LoadingScreen theme={theme} />
        ) : (
          <>
            {/* Mobile-only floating variant toggle outside navbar on right side */}
            <div className="theme-switch mobile-theme-float" role="group" aria-label="Game theme">
              <button
                type="button"
                className={theme === 'dungeon' ? 'ts-active ts-dungeon' : ''}
                onClick={() => setTheme('dungeon')}
                title="Classic Dungeon theme"
                aria-label="Dungeon theme"
              >
                <Flame size={14} />
              </button>
              <button
                type="button"
                className={theme === 'highway' ? 'ts-active ts-highway' : ''}
                onClick={() => setTheme('highway')}
                title="Highway Traffic theme"
                aria-label="Highway theme"
              >
                <Car size={14} />
              </button>
            </div>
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
