import { History, ShieldCheck, X } from 'lucide-react';
import { formatMoney, useGameStore } from '../store/useGameStore';

export function HistoryDrawer() {
  const { historyOpen, history, setHistoryOpen, setFairnessOpen } = useGameStore();

  if (!historyOpen) return null;

  return (
    <div className="modal-backdrop" onClick={() => setHistoryOpen(false)}>
      <div className="drawer-panel" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Round history">
        <div className="modal-head">
          <div className="modal-title">
            <History size={20} />
            <h2>Round History</h2>
          </div>
          <button type="button" className="icon-btn" onClick={() => setHistoryOpen(false)}>
            <X size={18} />
          </button>
        </div>

        <div className="drawer-body">
          {history.length === 0 ? (
            <p className="empty-state">No completed rounds yet. Cross your first lane!</p>
          ) : (
            <div className="history-list">
              {history.map((item) => {
                const win = item.status === 'CASHED_OUT' || item.status === 'WON_EGG';
                return (
                  <div key={item.roundId} className={`history-row ${win ? 'hist-win' : 'hist-loss'}`}>
                    <div className="hist-top">
                      <span className="hist-badge">{item.difficulty}</span>
                      <span className="hist-status">
                        {item.status === 'WON_EGG'
                          ? 'GOLDEN EXPRESS'
                          : item.status === 'CASHED_OUT'
                            ? 'CASHED OUT'
                            : 'DERAILED'}
                      </span>
                      <span className={`hist-profit ${item.profit >= 0 ? 'pos' : 'neg'}`}>
                        {item.profit >= 0 ? '+' : ''}
                        {formatMoney(item.profit)}
                      </span>
                    </div>
                    <div className="hist-bottom">
                      <span>
                        Bet {formatMoney(item.betAmount)} · Lane {item.stepsCleared}/{item.totalLanes} ·{' '}
                        <strong>{win ? `${item.multiplier.toFixed(2)}×` : '0.00×'}</strong>
                      </span>
                      {item.revealedServerSeed ? (
                        <button
                          type="button"
                          className="btn-link-sm"
                          onClick={() => {
                            setHistoryOpen(false);
                            setFairnessOpen(true, {
                              serverSeed: item.revealedServerSeed!,
                              clientSeed: item.clientSeed,
                              nonce: item.nonce,
                              difficulty: item.difficulty,
                            });
                          }}
                        >
                          <ShieldCheck size={13} /> Verify
                        </button>
                      ) : (
                        <span className="hist-pending" title="Rotate server seed in Fairness modal to reveal">
                          Nonce #{item.nonce}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
