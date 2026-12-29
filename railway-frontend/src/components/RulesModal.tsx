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
            <h2>How to Play · Chicken Express</h2>
          </div>
          <button type="button" className="icon-btn" onClick={() => setRulesOpen(false)}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-body rules-body">
          <ul>
            <li><strong>Single-player instant game:</strong> Cross the dusk railway tracks directly against the server — no waiting.</li>
            <li><strong>One track at a time:</strong> Each safe crossing drops the yellow/black barrier arm to halt oncoming trains and boosts your multiplier.</li>
            <li><strong>Cash out anytime:</strong> Lock in your payout after any safe track before getting hit by an express train.</li>
            <li><strong>Reach the Golden Platform:</strong> Clearing the final track awards the maximum multiplier for that difficulty.</li>
            <li><strong>RTP {((config?.rtp ?? 0.98) * 100).toFixed(0)}%:</strong> Multipliers use exact <code>BigDecimal</code> math, floored to 2 decimals.</li>
            <li><strong>Keyboard controls:</strong> Press <kbd>Space</kbd> to Play / Cross and <kbd>C</kbd> to Cash Out.</li>
          </ul>

          <div className="rules-table">
            <div className="rt-head">
              <span>Mode</span>
              <span>Tracks</span>
              <span>Train Odds</span>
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
