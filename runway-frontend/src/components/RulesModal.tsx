import { Info, ShieldCheck, X } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';

export function RulesModal() {
  const { rulesOpen, config, setRulesOpen, setFairnessOpen } = useGameStore();

  if (!rulesOpen) return null;

  return (
    <div className="modal-backdrop" onClick={() => setRulesOpen(false)}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Game rules">
        <div className="modal-head">
          <div className="modal-title">
            <Info size={20} />
            <h2>How to Play · Fashion Runway</h2>
          </div>
          <button type="button" className="icon-btn" onClick={() => setRulesOpen(false)}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-body rules-body">
          <ul>
            <li><strong>Single-player instant game:</strong> Strut across the spotlight red carpet directly against the server — no waiting.</li>
            <li><strong>Unlock glam accessories:</strong> Each safe tile lights up under the cameras, unlocks a new accessory in your tray, and raises your multiplier.</li>
            <li><strong>Cash out anytime:</strong> Lock in your payout after any safe step before hitting a runway trapdoor!</li>
            <li><strong>Become the Showstopper:</strong> Reach the Golden Crown at the end of the stage for the maximum jackpot multiplier.</li>
            <li><strong>RTP {((config?.rtp ?? 0.98) * 100).toFixed(0)}%:</strong> Multipliers use exact <code>BigDecimal</code> math, floored to 2 decimals.</li>
            <li><strong>Keyboard controls:</strong> Press <kbd>Space</kbd> to Play / Strut and <kbd>C</kbd> to Cash Out.</li>
          </ul>

          <div className="rules-table">
            <div className="rt-head">
              <span>Level</span>
              <span>Tiles</span>
              <span>Slip Odds</span>
              <span>Final Mult</span>
            </div>
            {(config?.difficulties ?? []).map((d) => (
              <div className="rt-row" key={d.id}>
                <strong>{d.label}</strong>
                <span>{d.lanes}</span>
                <span>{d.trapSlots}/{d.totalSlots} ({Math.round((d.trapSlots / d.totalSlots) * 100)}%)</span>
                <span>{d.maxMultiplier >= 1000 ? `${Math.round(d.maxMultiplier).toLocaleString('en-IN')}×` : `${d.maxMultiplier.toFixed(2)}×`}</span>
              </div>
            ))}
          </div>

          <button
            type="button"
            className="btn-link"
            onClick={() => {
              setRulesOpen(false);
              setFairnessOpen(true);
            }}
          >
            <ShieldCheck size={15} /> Verify Round Fairness →
          </button>
        </div>
      </div>
    </div>
  );
}
