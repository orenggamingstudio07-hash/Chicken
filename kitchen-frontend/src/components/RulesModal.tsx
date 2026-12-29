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
            <h2>How to Play · Chef&apos;s Grill</h2>
          </div>
          <button type="button" className="icon-btn" onClick={() => setRulesOpen(false)}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-body rules-body">
          <ul>
            <li><strong>Single-player instant game:</strong> Hop across the commercial stovetop directly against the server — no waiting.</li>
            <li><strong>One burner at a time:</strong> Each safe hop drops a gleaming steel cloche dome over the burner or frying pan and boosts your multiplier.</li>
            <li><strong>Serve anytime:</strong> Press <strong>SERVE</strong> to cash out your payout before triggering a roaring gas flame!</li>
            <li><strong>Reach the Royal Feast:</strong> Clearing the last burner awards the Golden Egg jackpot multiplier.</li>
            <li><strong>RTP {((config?.rtp ?? 0.98) * 100).toFixed(0)}%:</strong> Multipliers use exact <code>BigDecimal</code> math, floored to 2 decimals.</li>
            <li><strong>Keyboard controls:</strong> Press <kbd>Space</kbd> to Play / Step and <kbd>C</kbd> to Serve.</li>
          </ul>

          <div className="rules-table">
            <div className="rt-head">
              <span>Spice</span>
              <span>Burners</span>
              <span>Flame Odds</span>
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
