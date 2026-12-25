import {
  Activity,
  Award,
  Coins,
  Download,
  Flame,
  Gamepad2,
  Percent,
  TrendingDown,
  TrendingUp,
  Users,
} from 'lucide-react';
import { formatMoney, formatSignedMoney } from '../api';
import type { DatePreset, OverviewResponse } from '../types';
import { ProfitLossChart } from './ProfitLossChart';

interface OverviewPageProps {
  data: OverviewResponse | null;
  preset: DatePreset;
  from: string;
  to: string;
  difficulty: string;
  onPresetChange: (preset: DatePreset) => void;
  onCustomChange: (from: string, to: string) => void;
  onDifficultyChange: (diff: string) => void;
  onExportCsv: () => void;
  onNavigateRounds: (difficulty?: string) => void;
}

export function OverviewPage({
  data,
  preset,
  from,
  to,
  difficulty,
  onPresetChange,
  onCustomChange,
  onDifficultyChange,
  onExportCsv,
  onNavigateRounds,
}: OverviewPageProps) {
  const k = data?.kpis;
  const currency = k?.currency ?? 'INR';
  const isProfit = (k?.houseProfit ?? 0) >= 0;
  const totalRounds = k?.totalRounds ?? 0;
  const bustPct = totalRounds > 0 ? ((k?.bustedCount ?? 0) / totalRounds) * 100 : 0;
  const cashPct = totalRounds > 0 ? ((k?.cashedOutCount ?? 0) / totalRounds) * 100 : 0;
  const eggPct = totalRounds > 0 ? ((k?.wonEggCount ?? 0) / totalRounds) * 100 : 0;

  return (
    <>
      {/* Filters Toolbar */}
      <div className="filter-bar">
        <div className="preset-group" role="group" aria-label="Date range">
          {(
            [
              ['today', 'Today'],
              ['7d', '7 Days'],
              ['30d', '30 Days'],
              ['all', 'All Time'],
              ['custom', 'Custom'],
            ] as Array<[DatePreset, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`preset-btn ${preset === id ? 'active' : ''}`}
              onClick={() => onPresetChange(id)}
            >
              {label}
            </button>
          ))}
        </div>

        {preset === 'custom' && (
          <>
            <input
              type="date"
              className="input"
              value={from}
              onChange={(e) => onCustomChange(e.target.value, to)}
              aria-label="From date"
            />
            <input
              type="date"
              className="input"
              value={to}
              onChange={(e) => onCustomChange(from, e.target.value)}
              aria-label="To date"
            />
          </>
        )}

        <select
          className="select"
          value={difficulty}
          onChange={(e) => onDifficultyChange(e.target.value)}
          aria-label="Difficulty filter"
        >
          <option value="">All Difficulties</option>
          <option value="EASY">Easy</option>
          <option value="MEDIUM">Medium</option>
          <option value="HARD">Hard</option>
          <option value="HARDCORE">Hardcore</option>
        </select>

        <button
          type="button"
          className="btn btn-primary"
          style={{ marginLeft: 'auto' }}
          onClick={onExportCsv}
        >
          <Download size={15} />
          Export P&amp;L CSV
        </button>
      </div>

      {/* Hero Net House Profit & Loss Banner */}
      <section className={`pnl-hero ${isProfit ? 'is-profit' : 'is-loss'}`}>
        <div>
          <div className="pnl-label">Net House Profit / Loss (GGR)</div>
          <div className={`pnl-value ${isProfit ? 'pos' : 'neg'}`}>
            {formatSignedMoney(k?.houseProfit ?? 0, currency)}
          </div>
          <div className="pnl-sub">
            Total Bets ({formatMoney(k?.totalBets ?? 0, currency)}) minus Total Payouts (
            {formatMoney(k?.totalPayouts ?? 0, currency)})
          </div>
        </div>

        <div className="pnl-stats-inline">
          <div className="pnl-mini">
            <span>House Edge</span>
            <strong className={(k?.houseEdgePct ?? 0) >= 0 ? 'pos' : 'neg'}>
              {(k?.houseEdgePct ?? 0).toFixed(2)}%
            </strong>
          </div>
          <div className="pnl-mini">
            <span>Actual RTP</span>
            <strong>{(k?.actualRtpPct ?? 0).toFixed(2)}%</strong>
          </div>
          <div className="pnl-mini">
            <span>Target RTP</span>
            <strong style={{ color: '#b45309' }}>{(k?.targetRtpPct ?? 98).toFixed(2)}%</strong>
          </div>
          <div className="pnl-mini">
            <span>Live Exposure</span>
            <strong style={{ color: '#c2410c' }}>{formatMoney(k?.liveExposure ?? 0, currency)}</strong>
          </div>
        </div>
      </section>

      {/* 8 Core KPIs */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-top">
            <span>Total Turnover (Bets)</span>
            <Coins size={15} />
          </div>
          <div className="kpi-val">{formatMoney(k?.totalBets ?? 0, currency)}</div>
          <div className="kpi-foot">Avg Bet: {formatMoney(k?.avgBet ?? 0, currency)}</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>Total Player Payouts</span>
            <TrendingDown size={15} />
          </div>
          <div className="kpi-val">{formatMoney(k?.totalPayouts ?? 0, currency)}</div>
          <div className="kpi-foot">Avg Win Mult: {(k?.avgWinMultiplier ?? 0).toFixed(2)}×</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>House Profit / Loss</span>
            <TrendingUp size={15} />
          </div>
          <div className={`kpi-val ${isProfit ? 'pos' : 'neg'}`}>
            {formatSignedMoney(k?.houseProfit ?? 0, currency)}
          </div>
          <div className="kpi-foot">
            Status: <strong>{isProfit ? 'PROFIT' : 'LOSS'}</strong>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>Actual vs Target RTP</span>
            <Percent size={15} />
          </div>
          <div className="kpi-val">{(k?.actualRtpPct ?? 0).toFixed(2)}%</div>
          <div className="kpi-foot">Configured: {(k?.targetRtpPct ?? 98).toFixed(2)}%</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>Completed Rounds</span>
            <Gamepad2 size={15} />
          </div>
          <div className="kpi-val">{(k?.totalRounds ?? 0).toLocaleString('en-IN')}</div>
          <div className="kpi-foot">Busts: {k?.bustedCount ?? 0} · Wins: {(k?.cashedOutCount ?? 0) + (k?.wonEggCount ?? 0)}</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>Live Active Rounds</span>
            <Activity size={15} />
          </div>
          <div className="kpi-val" style={{ color: '#15803d' }}>{k?.activeRounds ?? 0}</div>
          <div className="kpi-foot">Bet at risk: {formatMoney(k?.liveAtRisk ?? 0, currency)}</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>Unique Players</span>
            <Users size={15} />
          </div>
          <div className="kpi-val">{k?.uniquePlayers ?? 0}</div>
          <div className="kpi-foot">Pending Outbox: {k?.pendingOutbox ?? 0}</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>Biggest Win / Trap</span>
            <Award size={15} />
          </div>
          <div className="kpi-val" style={{ color: '#b45309' }}>
            {formatMoney(k?.biggestPlayerWin ?? 0, currency)}
          </div>
          <div className="kpi-foot">Top Bust Bet: {formatMoney(k?.biggestHouseWin ?? 0, currency)}</div>
        </div>
      </div>

      {/* Chart + Outcome Breakdown */}
      <div className="grid-2">
        <div className="card">
          <div className="card-head">
            <h3>Daily Profit &amp; Loss</h3>
            <span>Blue: Bets · Green/Red: House P&amp;L</span>
          </div>
          <div className="card-body">
            <ProfitLossChart data={data?.dailySeries ?? []} currency={currency} />
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <h3>Outcome Split</h3>
            <span>{totalRounds} completed</span>
          </div>
          <div className="card-body">
            <div className="split-bar" aria-label="Round outcome distribution">
              <div className="split-seg" style={{ width: `${bustPct}%`, background: '#ef4444' }} />
              <div className="split-seg" style={{ width: `${cashPct}%`, background: '#22c55e' }} />
              <div className="split-seg" style={{ width: `${eggPct}%`, background: '#facc15' }} />
            </div>

            <div className="split-legend">
              <div className="legend-row">
                <div className="legend-left">
                  <span className="swatch" style={{ background: '#ef4444' }} />
                  <Flame size={14} className="neg" />
                  <span>Busted (House Won)</span>
                </div>
                <strong className="num">
                  {k?.bustedCount ?? 0} ({bustPct.toFixed(1)}%)
                </strong>
              </div>
              <div className="legend-row">
                <div className="legend-left">
                  <span className="swatch" style={{ background: '#22c55e' }} />
                  <span>Cashed Out (Player Won)</span>
                </div>
                <strong className="num">
                  {k?.cashedOutCount ?? 0} ({cashPct.toFixed(1)}%)
                </strong>
              </div>
              <div className="legend-row">
                <div className="legend-left">
                  <span className="swatch" style={{ background: '#facc15' }} />
                  <span>Golden Egg Jackpot</span>
                </div>
                <strong className="num">
                  {k?.wonEggCount ?? 0} ({eggPct.toFixed(1)}%)
                </strong>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Difficulty Breakdown + Operator Breakdown */}
      <div className="grid-2">
        <div className="card">
          <div className="card-head">
            <h3>Profit &amp; Loss by Difficulty</h3>
            <span>Click a row to filter rounds</span>
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Difficulty</th>
                  <th className="text-right">Rounds</th>
                  <th className="text-right">Bets</th>
                  <th className="text-right">Payouts</th>
                  <th className="text-right">House P&amp;L</th>
                  <th className="text-right">Actual / Target RTP</th>
                </tr>
              </thead>
              <tbody>
                {(data?.difficultyBreakdown ?? []).map((row) => (
                  <tr
                    key={row.key}
                    className="clickable"
                    onClick={() => onNavigateRounds(row.key)}
                  >
                    <td>
                      <span
                        className={`badge ${
                          row.key === 'EASY'
                            ? 'badge-green'
                            : row.key === 'MEDIUM'
                              ? 'badge-blue'
                              : row.key === 'HARD'
                                ? 'badge-gold'
                                : 'badge-red'
                        }`}
                      >
                        {row.key}
                      </span>
                    </td>
                    <td className="text-right num">{row.rounds}</td>
                    <td className="text-right num">{formatMoney(row.totalBets, currency)}</td>
                    <td className="text-right num">{formatMoney(row.totalPayouts, currency)}</td>
                    <td className={`text-right num ${row.houseProfit >= 0 ? 'pos' : 'neg'}`}>
                      <strong>{formatSignedMoney(row.houseProfit, currency)}</strong>
                    </td>
                    <td className="text-right num">
                      <strong>{row.actualRtpPct.toFixed(1)}%</strong>
                      {row.targetRtpPct != null && (
                        <span className="muted"> / {row.targetRtpPct.toFixed(1)}%</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <h3>P&amp;L by Source (Demo / Operators)</h3>
            <span>{(data?.operatorBreakdown ?? []).length} sources</span>
          </div>
          <div className="table-scroll">
            {(data?.operatorBreakdown ?? []).length === 0 ? (
              <div className="empty-box">No operator or demo activity yet.</div>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Source</th>
                    <th className="text-right">Rounds</th>
                    <th className="text-right">Bets</th>
                    <th className="text-right">House P&amp;L</th>
                    <th className="text-right">RTP %</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.operatorBreakdown ?? []).map((row) => (
                    <tr key={row.key}>
                      <td>
                        <span className="badge badge-muted">{row.key}</span>
                      </td>
                      <td className="text-right num">{row.rounds}</td>
                      <td className="text-right num">{formatMoney(row.totalBets, currency)}</td>
                      <td className={`text-right num ${row.houseProfit >= 0 ? 'pos' : 'neg'}`}>
                        <strong>{formatSignedMoney(row.houseProfit, currency)}</strong>
                      </td>
                      <td className="text-right num">{row.actualRtpPct.toFixed(2)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
