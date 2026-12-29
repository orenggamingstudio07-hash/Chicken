import { Search } from 'lucide-react';
import { formatMoney, formatSignedMoney, formatTime } from '../api';
import type { PlayerSummary } from '../types';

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
