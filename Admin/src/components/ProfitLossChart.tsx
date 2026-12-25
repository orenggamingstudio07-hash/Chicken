import { useState } from 'react';
import { formatMoney, formatSignedMoney } from '../api';
import type { BucketRow } from '../types';

interface ProfitLossChartProps {
  data: BucketRow[];
  currency: string;
}

export function ProfitLossChart({ data, currency }: ProfitLossChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (!data.length) {
    return (
      <div className="empty-box">
        No completed rounds in this date range yet. Play a few rounds to see Profit &amp; Loss trends.
      </div>
    );
  }

  const maxAbs = Math.max(
    1,
    ...data.map((d) => Math.max(d.totalBets, d.totalPayouts, Math.abs(d.houseProfit))),
  );

  const width = 680;
  const height = 230;
  const padL = 12;
  const padR = 12;
  const padT = 18;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const slotW = plotW / data.length;
  const barW = Math.min(28, Math.max(8, slotW * 0.28));
  const active = hoverIdx != null ? data[hoverIdx] : data[data.length - 1];

  return (
    <div className="chart-wrap">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: 'auto', display: 'block' }}
        role="img"
        aria-label="Daily bets, payouts, and house profit chart"
      >
        {/* Horizontal grid lines */}
        {[0, 0.25, 0.5, 0.75, 1].map((f) => {
          const y = padT + plotH * (1 - f);
          return (
            <line
              key={f}
              x1={padL}
              x2={width - padR}
              y1={y}
              y2={y}
              stroke="#e2e8f0"
              strokeDasharray={f === 0 ? undefined : '4 4'}
            />
          );
        })}

        {data.map((row, idx) => {
          const cx = padL + slotW * idx + slotW / 2;
          const betsH = Math.max(2, (row.totalBets / maxAbs) * plotH);
          const profitH = Math.max(2, (Math.abs(row.houseProfit) / maxAbs) * plotH);
          const isProfit = row.houseProfit >= 0;
          const isSelected = (hoverIdx ?? data.length - 1) === idx;

          return (
            <g
              key={row.key}
              onMouseEnter={() => setHoverIdx(idx)}
              onClick={() => setHoverIdx(idx)}
              style={{ cursor: 'pointer' }}
            >
              {isSelected && (
                <rect
                  x={cx - slotW * 0.44}
                  y={padT}
                  width={slotW * 0.88}
                  height={plotH}
                  rx={4}
                  fill="#f1f5f9"
                />
              )}
              {/* Turnover (Bets) bar */}
              <rect
                x={cx - barW - 2}
                y={padT + plotH - betsH}
                width={barW}
                height={betsH}
                rx={3}
                fill="#3b82f6"
                opacity={isSelected ? 1 : 0.78}
              />
              {/* House Profit / Loss bar */}
              <rect
                x={cx + 2}
                y={padT + plotH - profitH}
                width={barW}
                height={profitH}
                rx={3}
                fill={isProfit ? '#22c55e' : '#ef4444'}
                opacity={isSelected ? 1 : 0.85}
              />
              <text
                x={cx}
                y={height - 10}
                textAnchor="middle"
                fill={isSelected ? '#0f172a' : '#64748b'}
                fontSize="11"
                fontWeight={isSelected ? '700' : '500'}
              >
                {row.key.slice(5)}
              </text>
            </g>
          );
        })}
      </svg>

      {active && (
        <div className="chart-tooltip">
          <strong>{active.key}</strong>
          <span className="muted">Rounds: <strong style={{ color: '#0f172a' }}>{active.rounds}</strong></span>
          <span>
            <span className="swatch" style={{ background: '#3b82f6', display: 'inline-block', marginRight: 6 }} />
            Bets: <strong className="num">{formatMoney(active.totalBets, currency)}</strong>
          </span>
          <span className="muted">
            Payouts: <strong className="num" style={{ color: '#0f172a' }}>{formatMoney(active.totalPayouts, currency)}</strong>
          </span>
          <span className={active.houseProfit >= 0 ? 'pos' : 'neg'}>
            <span
              className="swatch"
              style={{
                background: active.houseProfit >= 0 ? '#16a34a' : '#dc2626',
                display: 'inline-block',
                marginRight: 6,
              }}
            />
            House P&amp;L: <strong className="num">{formatSignedMoney(active.houseProfit, currency)}</strong>
          </span>
          <span className="muted">RTP: <strong style={{ color: '#0f172a' }}>{active.actualRtpPct.toFixed(2)}%</strong></span>
        </div>
      )}
    </div>
  );
}
