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
            <h2>How to Play</h2>
          </div>
          <button type="button" className="icon-btn" onClick={() => setRulesOpen(false)}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-body rules-body">
          <ul>
            <li><strong>Single-player instant game:</strong> You play directly against the server — no waiting for other players or tables.</li>
            <li><strong>Step forward one lane at a time:</strong> Each safe lane raises your multiplier.</li>
            <li><strong>Cash out anytime:</strong> Lock in your payout after any safe lane before getting hit by oncoming traffic.</li>
            <li><strong>Reach the Golden Egg:</strong> Clearing the final lane automatically awards the maximum multiplier for that difficulty.</li>
            <li><strong>RTP {((config?.rtp ?? 0.98) * 100).toFixed(0)}%:</strong> Multipliers are computed with exact <code>BigDecimal</code> math and floored to 2 decimals.</li>
            <li><strong>Keyboard controls:</strong> Press <kbd>Space</kbd> to Play / Go and <kbd>C</kbd> to Cash Out.</li>
          </ul>

          <div className="rules-table">
            <div className="rt-head">
              <span>Mode</span>
              <span>Lanes</span>
              <span>Trap Odds</span>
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
