import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  Building2,
  Gamepad2,
  LogOut,
  Menu,
  RefreshCw,
  Settings,
  ShieldCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { adminApi, computePresetRange, getSavedAdminKey, saveAdminKey } from './api';
import { LiveGamesPage, PlayersPage } from './components/LiveAndPlayers';
import { OperatorsPage, SettingsPage, WalletPage } from './components/OperatorsAndWallet';
import { OverviewPage } from './components/OverviewPage';
import { RoundsPage } from './components/RoundsPage';
import type {
  ActiveRoundsResponse,
  AdminHealth,
  AdminPage,
  DatePreset,
  GameSettings,
  LedgerEntry,
  OperatorItem,
  OutboxItem,
  OverviewResponse,
  PlayerSummary,
  RoundsPageResponse,
} from './types';

const PAGE_TITLES: Record<AdminPage, string> = {
  overview: 'Profit & Loss Dashboard',
  rounds: 'Round History & Ledger',
  live: 'Live Active Games',
  players: 'Players & P&L',
  operators: 'B2B Operators',
  wallet: 'Wallet & Retry Outbox',
  settings: 'Game Risk & Settings',
};

export function App() {
  const [adminKey, setAdminKey] = useState<string>(() => getSavedAdminKey());
  const [keyInput, setKeyInput] = useState<string>(() => getSavedAdminKey());
  const [authError, setAuthError] = useState<string | null>(null);
  const [health, setHealth] = useState<AdminHealth | null>(null);
  const [page, setPage] = useState<AdminPage>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Filters
  const [preset, setPreset] = useState<DatePreset>('all');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [overviewDiff, setOverviewDiff] = useState('');

  const [roundDiff, setRoundDiff] = useState('');
  const [roundStatus, setRoundStatus] = useState('');
  const [roundSearch, setRoundSearch] = useState('');
  const [roundPage, setRoundPage] = useState(0);
  const [playerSearch, setPlayerSearch] = useState('');

  // Data slices
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [roundsData, setRoundsData] = useState<RoundsPageResponse | null>(null);
  const [activeData, setActiveData] = useState<ActiveRoundsResponse | null>(null);
  const [players, setPlayers] = useState<PlayerSummary[]>([]);
  const [operators, setOperators] = useState<OperatorItem[]>([]);
  const [outbox, setOutbox] = useState<OutboxItem[]>([]);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [settings, setSettings] = useState<GameSettings | null>(null);

  const dateRange = useCallback(() => {
    if (preset === 'custom') {
      return {
        from: customFrom ? new Date(`${customFrom}T00:00:00`).toISOString() : undefined,
        to: customTo ? new Date(`${customTo}T23:59:59.999`).toISOString() : undefined,
      };
    }
    return computePresetRange(preset);
  }, [preset, customFrom, customTo]);

  const handleApiError = useCallback((e: unknown) => {
    const msg = e instanceof Error ? e.message : 'Something went wrong';
    if (msg === 'UNAUTHORIZED') {
      saveAdminKey('');
      setAdminKey('');
      setHealth(null);
      setAuthError('Invalid or expired Admin Key. Please sign in again.');
      return;
    }
    setError(msg);
  }, []);

  const verifyAndLogin = useCallback(async (key: string) => {
    const trimmed = key.trim();
    if (!trimmed) {
      setAuthError('Please enter the Admin Key.');
      return;
    }
    setBusy(true);
    setAuthError(null);
    try {
      const h = await adminApi.health(trimmed);
      saveAdminKey(trimmed);
      setAdminKey(trimmed);
      setHealth(h);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Unable to reach backend';
      setAuthError(msg === 'UNAUTHORIZED' ? 'Invalid Admin Key (X-Admin-Key).' : msg);
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (adminKey && !health) {
      void verifyAndLogin(adminKey);
    }
  }, [adminKey, health, verifyAndLogin]);

  const loadPageData = useCallback(
    async (silent = false) => {
      if (!adminKey || !health) return;
      if (!silent) setBusy(true);
      try {
        const range = dateRange();
        if (page === 'overview') {
          const res = await adminApi.overview(adminKey, { ...range, difficulty: overviewDiff });
          setOverview(res);
        } else if (page === 'rounds') {
          const res = await adminApi.rounds(adminKey, {
            ...range,
            difficulty: roundDiff,
            status: roundStatus,
            search: roundSearch,
            page: roundPage,
            size: 25,
          });
          setRoundsData(res);
        } else if (page === 'live') {
          const res = await adminApi.activeRounds(adminKey);
          setActiveData(res);
        } else if (page === 'players') {
          const res = await adminApi.players(adminKey, playerSearch);
          setPlayers(res);
        } else if (page === 'operators') {
          const res = await adminApi.operators(adminKey);
          setOperators(res);
        } else if (page === 'wallet') {
          const [ob, lg] = await Promise.all([
            adminApi.outbox(adminKey),
            adminApi.ledger(adminKey),
          ]);
          setOutbox(ob);
          setLedger(lg);
        } else if (page === 'settings') {
          const res = await adminApi.getSettings(adminKey);
          setSettings(res);
        }
        setError(null);
      } catch (e) {
        handleApiError(e);
      } finally {
        if (!silent) setBusy(false);
      }
    },
    [
      adminKey,
      health,
      page,
      dateRange,
      overviewDiff,
      roundDiff,
      roundStatus,
      roundSearch,
      roundPage,
      playerSearch,
      handleApiError,
    ],
  );

  useEffect(() => {
    void loadPageData(false);
  }, [loadPageData]);

  useEffect(() => {
    if (!adminKey || !health || !autoRefresh) return;
    if (page !== 'overview' && page !== 'live' && page !== 'wallet') return;
    const ms = page === 'live' ? 5000 : 10000;
    const id = window.setInterval(() => void loadPageData(true), ms);
    return () => window.clearInterval(id);
  }, [adminKey, health, autoRefresh, page, loadPageData]);

  const logout = () => {
    saveAdminKey('');
    setAdminKey('');
    setHealth(null);
    setOverview(null);
  };

  if (!health) {
    return (
      <div className="login-shell">
        <form
          className="login-card"
          onSubmit={(e) => {
            e.preventDefault();
            void verifyAndLogin(keyInput);
          }}
        >
          <div className="login-brand">
            <div className="brand-mark">
              <ShieldCheck size={22} />
            </div>
            <div>
              <h1>Chicken Road Admin</h1>
              <p>Profit &amp; Loss · Players · Operators · Risk</p>
            </div>
          </div>

          <p className="login-note">
            Enter your backend <code>X-Admin-Key</code> (default local key is <code>dev-admin-key</code>).
          </p>

          {authError && <div className="alert alert-error">{authError}</div>}

          <div className="field">
            <label htmlFor="admin-key-input">Admin Key</label>
            <input
              id="admin-key-input"
              type="password"
              className="input"
              placeholder="Enter X-Admin-Key"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              autoFocus
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={busy}>
            <ShieldCheck size={16} />
            {busy ? 'Verifying…' : 'Sign In to Admin Panel'}
          </button>
        </form>
      </div>
    );
  }

  const currency = overview?.kpis.currency ?? health.currency ?? 'INR';
  const liveCount = activeData?.count ?? overview?.kpis.activeRounds ?? 0;
  const pendingOutbox = overview?.kpis.pendingOutbox ?? outbox.filter((o) => !o.done).length;

  const navItems: Array<{ id: AdminPage; label: string; icon: React.ReactNode; badge?: number; warn?: boolean }> = [
    { id: 'overview', label: 'Profit & Loss', icon: <BarChart3 size={17} /> },
    { id: 'rounds', label: 'Round Ledger', icon: <Gamepad2 size={17} /> },
    { id: 'live', label: 'Live Games', icon: <Activity size={17} />, badge: liveCount > 0 ? liveCount : undefined },
    { id: 'players', label: 'Players', icon: <Users size={17} /> },
    { id: 'operators', label: 'Operators (B2B)', icon: <Building2 size={17} /> },
    { id: 'wallet', label: 'Wallet & Outbox', icon: <Wallet size={17} />, badge: pendingOutbox > 0 ? pendingOutbox : undefined, warn: true },
    { id: 'settings', label: 'Game Settings', icon: <Settings size={17} /> },
  ];

  const selectPage = (next: AdminPage) => {
    setPage(next);
    setSidebarOpen(false);
  };

  return (
    <div className="admin-shell">
      {sidebarOpen && <div className="sidebar-overlay" onClick={() => setSidebarOpen(false)} />}

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-mark">
            <ShieldCheck size={19} />
          </div>
          <div>
            <strong>Chicken Road</strong>
            <span>Admin Console</span>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Admin navigation">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`nav-item ${page === item.id ? 'active' : ''}`}
              onClick={() => selectPage(item.id)}
            >
              {item.icon}
              <span>{item.label}</span>
              {item.badge !== undefined && (
                <span className={`nav-badge ${item.warn ? 'warn' : ''}`}>{item.badge}</span>
              )}
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="conn-status">
            <span className={`dot ${health.mongoConnected ? 'dot-green' : 'dot-amber'}`} />
            {health.mongoConnected ? 'MongoDB Connected' : 'In-Memory Mode'}
          </div>
          <button type="button" className="btn" onClick={logout}>
            <LogOut size={15} /> Sign Out
          </button>
        </div>
      </aside>

      <div className="admin-main">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-toggle"
              onClick={() => setSidebarOpen((o) => !o)}
              aria-label="Toggle menu"
            >
              <Menu size={18} />
            </button>
            <h2>{PAGE_TITLES[page]}</h2>
          </div>

          <div className="topbar-actions">
            <button
              type="button"
              className={`btn btn-sm ${autoRefresh ? 'btn-green' : ''}`}
              onClick={() => setAutoRefresh((v) => !v)}
              title="Toggle automatic refresh"
            >
              <Activity size={13} />
              <span className="hide-mobile">{autoRefresh ? 'Live Sync ON' : 'Live Sync OFF'}</span>
            </button>
            <button
              type="button"
              className="btn btn-sm"
              disabled={busy}
              onClick={() => void loadPageData(false)}
            >
              <RefreshCw size={13} />
              <span className="hide-mobile">Refresh</span>
            </button>
          </div>
        </header>

        <main className="content">
          {error && (
            <div className="alert alert-error">
              <span>{error}</span>
              <button type="button" className="btn btn-sm" onClick={() => setError(null)}>
                <X size={14} />
              </button>
            </div>
          )}

          {page === 'overview' && (
            <OverviewPage
              data={overview}
              preset={preset}
              from={customFrom}
              to={customTo}
              difficulty={overviewDiff}
              onPresetChange={setPreset}
              onCustomChange={(f, t) => {
                setCustomFrom(f);
                setCustomTo(t);
              }}
              onDifficultyChange={setOverviewDiff}
              onExportCsv={() =>
                void adminApi
                  .exportCsv(adminKey, { ...dateRange(), difficulty: overviewDiff })
                  .catch(handleApiError)
              }
              onNavigateRounds={(diff) => {
                if (diff) setRoundDiff(diff);
                setRoundPage(0);
                setPage('rounds');
              }}
            />
          )}

          {page === 'rounds' && (
            <RoundsPage
              data={roundsData}
              currency={currency}
              difficulty={roundDiff}
              status={roundStatus}
              search={roundSearch}
              page={roundPage}
              onFilterChange={(patch) => {
                if (patch.difficulty !== undefined) setRoundDiff(patch.difficulty);
                if (patch.status !== undefined) setRoundStatus(patch.status);
                if (patch.search !== undefined) setRoundSearch(patch.search);
                if (patch.page !== undefined) setRoundPage(patch.page);
              }}
              onExportCsv={() =>
                void adminApi
                  .exportCsv(adminKey, {
                    ...dateRange(),
                    difficulty: roundDiff,
                    status: roundStatus,
                    search: roundSearch,
                  })
                  .catch(handleApiError)
              }
            />
          )}

          {page === 'live' && <LiveGamesPage data={activeData} currency={currency} />}

          {page === 'players' && (
            <PlayersPage
              players={players}
              currency={currency}
              search={playerSearch}
              onSearchChange={setPlayerSearch}
              onInspectPlayer={(id) => {
                setRoundSearch(id);
                setRoundPage(0);
                setPage('rounds');
              }}
            />
          )}

          {page === 'operators' && (
            <OperatorsPage
              operators={operators}
              onCreate={async (body) => {
                try {
                  const created = await adminApi.createOperator(adminKey, body);
                  await loadPageData(true);
                  return created;
                } catch (e) {
                  handleApiError(e);
                  throw e;
                }
              }}
              onToggle={async (id, enabled) => {
                try {
                  await adminApi.updateOperator(adminKey, id, { enabled });
                  await loadPageData(true);
                } catch (e) {
                  handleApiError(e);
                }
              }}
              onRotate={async (id) => {
                try {
                  return await adminApi.rotateOperatorSecret(adminKey, id);
                } catch (e) {
                  handleApiError(e);
                  throw e;
                }
              }}
            />
          )}

          {page === 'wallet' && (
            <WalletPage
              outbox={outbox}
              ledger={ledger}
              currency={currency}
              onRetry={async (id) => {
                try {
                  await adminApi.retryOutbox(adminKey, id);
                  await loadPageData(true);
                } catch (e) {
                  handleApiError(e);
                }
              }}
            />
          )}

          {page === 'settings' && (
            <SettingsPage
              settings={settings}
              onSave={async (body) => {
                try {
                  const updated = await adminApi.updateSettings(adminKey, body);
                  setSettings(updated);
                } catch (e) {
                  handleApiError(e);
                  throw e;
                }
              }}
            />
          )}
        </main>
      </div>
    </div>
  );
}

export default App;
