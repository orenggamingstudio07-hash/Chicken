import { Activity, Search } from 'lucide-react';
import { formatMoney, formatSignedMoney, formatTime } from '../api';
import type { ActiveRoundsResponse, PlayerSummary } from '../types';

export function LiveGamesPage({
  data,
  currency,
}: {
  data: ActiveRoundsResponse | null;
  currency: string;
}) {
  const items = data?.items ?? [];
  return (
    <>
      <div className="kpi-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
        <div className="kpi-card">
          <div className="kpi-top">
            <span>Active Games Now</span>
            <Activity size={15} className="pos" />
          </div>
          <div className="kpi-val pos">{data?.count ?? 0}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-top"><span>Total Bets At Risk</span></div>
          <div className="kpi-val">{formatMoney(data?.totalAtRisk ?? 0, currency)}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-top"><span>Max Live Exposure</span></div>
          <div className="kpi-val" style={{ color: '#c2410c' }}>
            {formatMoney(data?.totalExposure ?? 0, currency)}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <h3>In-Progress Rounds</h3>
          <span>Updates automatically when Auto-Refresh is on</span>
        </div>
        <div className="table-scroll">
          {items.length === 0 ? (
            <div className="empty-box">No active rounds right now.</div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Started</th>
                  <th>Round ID</th>
                  <th>Player</th>
                  <th>Source</th>
                  <th>Difficulty</th>
                  <th className="text-right">Step</th>
                  <th className="text-right">Multiplier</th>
                  <th className="text-right">Bet</th>
                  <th className="text-right">Potential Payout</th>
                </tr>
              </thead>
              <tbody>
                {items.map((r) => (
                  <tr key={r.roundId}>
                    <td className="muted">{formatTime(r.startedAt)}</td>
                    <td className="mono">{r.roundId.slice(0, 8)}…</td>
                    <td className="mono">{r.playerId}</td>
                    <td><span className="badge badge-muted">{r.operatorId}</span></td>
                    <td><span className="badge badge-blue">{r.difficulty}</span></td>
                    <td className="text-right num">
                      {r.currentStep}/{r.totalLanes}
                    </td>
                    <td className="text-right num">{r.currentMultiplier.toFixed(2)}×</td>
                    <td className="text-right num">{formatMoney(r.betAmount, currency)}</td>
                    <td className="text-right num" style={{ color: '#b45309' }}>
                      <strong>{formatMoney(r.potentialPayout, currency)}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </>
  );
}

export function PlayersPage({
  players,
  currency,
  search,
  onSearchChange,
  onInspectPlayer,
}: {
  players: PlayerSummary[];
  currency: string;
  search: string;
  onSearchChange: (val: string) => void;
  onInspectPlayer: (playerId: string) => void;
}) {
  return (
    <>
      <div className="filter-bar">
        <div className="search-wrap">
          <Search size={15} />
          <input
            type="text"
            className="input"
            placeholder="Search player ID or operator…"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>
        <span className="muted" style={{ fontSize: '0.8rem', fontWeight: 700 }}>
          {players.length} players found
        </span>
      </div>

      <div className="card">
        <div className="card-head">
          <h3>Player Profit &amp; Loss Breakdown</h3>
          <span>Click any player to inspect their rounds</span>
        </div>
        <div className="table-scroll">
          {players.length === 0 ? (
            <div className="empty-box">No player activity yet.</div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Player ID</th>
                  <th>Source</th>
                  <th>Live</th>
                  <th className="text-right">Rounds</th>
                  <th className="text-right">W / L</th>
                  <th className="text-right">Win %</th>
                  <th className="text-right">Total Bets</th>
                  <th className="text-right">Payouts</th>
                  <th className="text-right">House P&amp;L</th>
                  <th className="text-right">Demo Bal</th>
                  <th>Last Active</th>
                </tr>
              </thead>
              <tbody>
                {players.map((p) => (
                  <tr
                    key={p.playerId}
                    className="clickable"
                    onClick={() => onInspectPlayer(p.playerId)}
                  >
                    <td className="mono"><strong>{p.playerId}</strong></td>
                    <td><span className="badge badge-muted">{p.operatorId}</span></td>
                    <td>
                      {p.hasActiveRound ? (
                        <span className="badge badge-green">PLAYING</span>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                    <td className="text-right num">{p.rounds}</td>
                    <td className="text-right num">
                      {p.wins} / {p.losses}
                    </td>
                    <td className="text-right num">{p.winRatePct.toFixed(1)}%</td>
                    <td className="text-right num">{formatMoney(p.totalBets, currency)}</td>
                    <td className="text-right num">{formatMoney(p.totalPayouts, currency)}</td>
                    <td className={`text-right num ${p.houseProfit >= 0 ? 'pos' : 'neg'}`}>
                      <strong>{formatSignedMoney(p.houseProfit, currency)}</strong>
                    </td>
                    <td className="text-right num muted">
                      {p.demoBalance != null ? formatMoney(p.demoBalance, currency) : '—'}
                    </td>
                    <td className="muted">{formatTime(p.lastActiveAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </>
  );
}
