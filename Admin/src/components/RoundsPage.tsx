import { useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Search, ShieldCheck, X } from 'lucide-react';
import { formatMoney, formatSignedMoney, formatTime } from '../api';
import type { AdminRoundRecord, RoundsPageResponse } from '../types';

interface RoundsPageProps {
  data: RoundsPageResponse | null;
  currency: string;
  difficulty: string;
  status: string;
  search: string;
  page: number;
  onFilterChange: (patch: { difficulty?: string; status?: string; search?: string; page?: number }) => void;
  onExportCsv: () => void;
}

export function RoundsPage({
  data,
  currency,
  difficulty,
  status,
  search,
  page,
  onFilterChange,
  onExportCsv,
}: RoundsPageProps) {
  const [selected, setSelected] = useState<AdminRoundRecord | null>(null);
  const items = data?.items ?? [];

  return (
    <>
      <div className="filter-bar">
        <div className="search-wrap">
          <Search size={15} />
          <input
            type="text"
            className="input"
            placeholder="Search player ID, round ID, operator…"
            value={search}
            onChange={(e) => onFilterChange({ search: e.target.value, page: 0 })}
          />
        </div>

        <select
          className="select"
          value={difficulty}
          onChange={(e) => onFilterChange({ difficulty: e.target.value, page: 0 })}
        >
          <option value="">All Difficulties</option>
          <option value="EASY">Easy</option>
          <option value="MEDIUM">Medium</option>
          <option value="HARD">Hard</option>
          <option value="HARDCORE">Hardcore</option>
        </select>

        <select
          className="select"
          value={status}
          onChange={(e) => onFilterChange({ status: e.target.value, page: 0 })}
        >
          <option value="">All Outcomes</option>
          <option value="BUSTED">Busted</option>
          <option value="CASHED_OUT">Cashed Out</option>
          <option value="WON_EGG">Golden Egg</option>
        </select>

        <button type="button" className="btn btn-primary" onClick={onExportCsv}>
          <Download size={15} />
          Export CSV
        </button>
      </div>

      {/* Filtered totals summary */}
      <div className="kpi-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
        <div className="kpi-card">
          <div className="kpi-top"><span>Filtered Bets</span></div>
          <div className="kpi-val">{formatMoney(data?.filteredBets ?? 0, currency)}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-top"><span>Filtered Payouts</span></div>
          <div className="kpi-val">{formatMoney(data?.filteredPayouts ?? 0, currency)}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-top"><span>Filtered House P&amp;L</span></div>
          <div className={`kpi-val ${(data?.filteredHouseProfit ?? 0) >= 0 ? 'pos' : 'neg'}`}>
            {formatSignedMoney(data?.filteredHouseProfit ?? 0, currency)}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <h3>Round Ledger</h3>
          <span>{data?.total ?? 0} total rounds · Click a row for Provably-Fair proof</span>
        </div>

        <div className="table-scroll">
          {items.length === 0 ? (
            <div className="empty-box">No rounds match your current filters.</div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Round ID</th>
                  <th>Player</th>
                  <th>Source</th>
                  <th>Diff</th>
                  <th>Status</th>
                  <th className="text-right">Steps</th>
                  <th className="text-right">Mult</th>
                  <th className="text-right">Bet</th>
                  <th className="text-right">Payout</th>
                  <th className="text-right">House P&amp;L</th>
                </tr>
              </thead>
              <tbody>
                {items.map((r) => (
                  <tr key={r.roundId} className="clickable" onClick={() => setSelected(r)}>
                    <td className="muted">{formatTime(r.finishedAt ?? r.startedAt)}</td>
                    <td className="mono">{r.roundId.slice(0, 8)}…</td>
                    <td className="mono">{r.playerId}</td>
                    <td><span className="badge badge-muted">{r.operatorId}</span></td>
                    <td>{r.difficulty}</td>
                    <td>
                      <span
                        className={`badge ${
                          r.status === 'BUSTED'
                            ? 'badge-red'
                            : r.status === 'WON_EGG'
                              ? 'badge-gold'
                              : 'badge-green'
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="text-right num">
                      {r.stepsCleared}/{r.totalLanes}
                    </td>
                    <td className="text-right num">{r.multiplier.toFixed(2)}×</td>
                    <td className="text-right num">{formatMoney(r.betAmount, currency)}</td>
                    <td className="text-right num">{formatMoney(r.payout, currency)}</td>
                    <td className={`text-right num ${r.houseProfit >= 0 ? 'pos' : 'neg'}`}>
                      <strong>{formatSignedMoney(r.houseProfit, currency)}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="pagination">
          <span>
            Page {page + 1} of {data?.totalPages ?? 1}
          </span>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className="btn btn-sm"
              disabled={page <= 0}
              onClick={() => onFilterChange({ page: page - 1 })}
            >
              <ChevronLeft size={14} /> Prev
            </button>
            <button
              type="button"
              className="btn btn-sm"
              disabled={!data || page + 1 >= data.totalPages}
              onClick={() => onFilterChange({ page: page + 1 })}
            >
              Next <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Round Inspector Modal */}
      {selected && (
        <div className="modal-backdrop" onClick={() => setSelected(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <ShieldCheck size={18} style={{ color: '#b45309' }} />
                Round Inspector &amp; Fairness Proof
              </h3>
              <button type="button" className="btn btn-sm" onClick={() => setSelected(null)}>
                <X size={15} />
              </button>
            </div>
            <div className="modal-body">
              <div className="detail-grid">
                <div className="detail-box">
                  <span>Round ID</span>
                  <strong className="mono">{selected.roundId}</strong>
                </div>
                <div className="detail-box">
                  <span>Player / Source</span>
                  <strong className="mono">
                    {selected.playerId} ({selected.operatorId})
                  </strong>
                </div>
                <div className="detail-box">
                  <span>Bet / Payout</span>
                  <strong className="num">
                    {formatMoney(selected.betAmount, currency)} → {formatMoney(selected.payout, currency)}
                  </strong>
                </div>
                <div className="detail-box">
                  <span>House Profit / Loss</span>
                  <strong className={`num ${selected.houseProfit >= 0 ? 'pos' : 'neg'}`}>
                    {formatSignedMoney(selected.houseProfit, currency)}
                  </strong>
                </div>
                <div className="detail-box">
                  <span>Outcome / Multiplier</span>
                  <strong>
                    {selected.status} · {selected.multiplier.toFixed(2)}× ({selected.stepsCleared}/{selected.totalLanes})
                  </strong>
                </div>
                <div className="detail-box">
                  <span>Nonce</span>
                  <strong className="mono">{selected.nonce}</strong>
                </div>
              </div>

              <div className="detail-box">
                <span>Server Seed Hash (SHA-256)</span>
                <strong className="mono">{selected.serverSeedHash}</strong>
              </div>
              <div className="detail-box">
                <span>Client Seed</span>
                <strong className="mono">{selected.clientSeed}</strong>
              </div>
              {selected.revealedServerSeed && (
                <div className="detail-box">
                  <span>Revealed Server Seed</span>
                  <strong className="mono pos">{selected.revealedServerSeed}</strong>
                </div>
              )}

              {selected.trapMap && selected.trapMap.length > 0 && (
                <div>
                  <div className="pnl-label" style={{ marginBottom: 6 }}>
                    Trap Map ({selected.trapMap.length} lanes)
                  </div>
                  <div className="trap-grid">
                    {selected.trapMap.map((isTrap, i) => (
                      <div key={i} className={`trap-cell ${isTrap ? 'trap-hit' : 'trap-safe'}`}>
                        #{i + 1} {isTrap ? 'TRAP' : 'OK'}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
