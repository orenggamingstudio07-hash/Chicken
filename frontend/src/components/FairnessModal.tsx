import { useEffect, useState } from 'react';
import { CheckCircle2, RefreshCw, ShieldCheck, X } from 'lucide-react';
import { api } from '../api';
import { useGameStore } from '../store/useGameStore';
import type { DifficultyId, VerifyResponse } from '../types';

export function FairnessModal() {
  const {
    fairnessOpen,
    fairness,
    verifyPrefill,
    config,
    setFairnessOpen,
    updateClientSeed,
    rotateServerSeed,
  } = useGameStore();

  const [tab, setTab] = useState<'seeds' | 'verify'>('seeds');
  const [clientSeedInput, setClientSeedInput] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const [vServerSeed, setVServerSeed] = useState('');
  const [vClientSeed, setVClientSeed] = useState('');
  const [vNonce, setVNonce] = useState('0');
  const [vDifficulty, setVDifficulty] = useState<DifficultyId>('EASY');
  const [verifyResult, setVerifyResult] = useState<VerifyResponse | null>(null);

  useEffect(() => {
    if (!fairnessOpen) return;
    setStatusMsg(null);
    setLocalError(null);
    setClientSeedInput(fairness?.clientSeed ?? '');

    if (verifyPrefill) {
      setTab('verify');
      setVServerSeed(verifyPrefill.serverSeed);
      setVClientSeed(verifyPrefill.clientSeed);
      setVNonce(String(verifyPrefill.nonce));
      setVDifficulty(verifyPrefill.difficulty);
      setVerifyResult(null);
    } else {
      setTab('seeds');
    }
  }, [fairnessOpen, fairness?.clientSeed, verifyPrefill]);

  if (!fairnessOpen) return null;

  const handleSaveClientSeed = async () => {
    setLocalError(null);
    setStatusMsg(null);
    try {
      await updateClientSeed(clientSeedInput);
      setStatusMsg('Client seed updated.');
    } catch (e) {
      setLocalError(e instanceof Error ? e.message : 'Update failed');
    }
  };

  const handleRotate = async () => {
    setLocalError(null);
    setStatusMsg(null);
    try {
      await rotateServerSeed();
      setStatusMsg('New server seed generated! Previous seed is now revealed below for verification.');
    } catch (e) {
      setLocalError(e instanceof Error ? e.message : 'Rotation failed');
    }
  };

  const handleVerify = async () => {
    setLocalError(null);
    setVerifyResult(null);
    try {
      const res = await api.verifyRound({
        serverSeed: vServerSeed.trim(),
        clientSeed: vClientSeed.trim(),
        nonce: Number(vNonce),
        difficulty: vDifficulty,
      });
      setVerifyResult(res);
    } catch (e) {
      setLocalError(e instanceof Error ? e.message : 'Verification failed');
    }
  };

  return (
    <div className="modal-backdrop" onClick={() => setFairnessOpen(false)}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Provably Fair">
        <div className="modal-head">
          <div className="modal-title">
            <ShieldCheck size={20} />
            <h2>Provably Fair</h2>
          </div>
          <button type="button" className="icon-btn" onClick={() => setFairnessOpen(false)}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-tabs">
          <button type="button" className={tab === 'seeds' ? 'tab-active' : ''} onClick={() => setTab('seeds')}>
            Seeds
          </button>
          <button type="button" className={tab === 'verify' ? 'tab-active' : ''} onClick={() => setTab('verify')}>
            Verify Round
          </button>
        </div>

        {localError && <div className="inline-alert alert-error">{localError}</div>}
        {statusMsg && (
          <div className="inline-alert alert-ok">
            <CheckCircle2 size={15} /> {statusMsg}
          </div>
        )}

        {tab === 'seeds' ? (
          <div className="modal-body">
            <p className="modal-note">
              Every lane is derived on the Spring Boot server using{' '}
              <code>HMAC-SHA256(serverSeed, clientSeed:nonce:laneIndex)</code>.
              Rotate your server seed to reveal the previous seed and verify past rounds.
            </p>

            <label className="field">
              <span>Active Server Seed Hash (SHA-256)</span>
              <input type="text" readOnly value={fairness?.serverSeedHash ?? ''} className="mono" />
            </label>

            <div className="field-row">
              <label className="field">
                <span>Client Seed</span>
                <input
                  type="text"
                  value={clientSeedInput}
                  disabled={!fairness?.canChangeSeed}
                  onChange={(e) => setClientSeedInput(e.target.value)}
                  className="mono"
                />
              </label>
              <button
                type="button"
                className="btn-secondary"
                disabled={!fairness?.canChangeSeed}
                onClick={() => void handleSaveClientSeed()}
              >
                Save
              </button>
            </div>

            <div className="field-stats">
              <span>Next Nonce: <strong>{fairness?.nextNonce ?? 0}</strong></span>
              <button
                type="button"
                className="btn-secondary"
                disabled={!fairness?.canChangeSeed}
                onClick={() => void handleRotate()}
              >
                <RefreshCw size={14} /> Rotate Seed Pair
              </button>
            </div>

            {fairness?.previousServerSeed && (
              <div className="revealed-seed-box">
                <div className="field">
                  <span>Previously Revealed Server Seed</span>
                  <input type="text" readOnly value={fairness.previousServerSeed} className="mono" />
                </div>
                <button
                  type="button"
                  className="btn-link"
                  onClick={() => {
                    setVServerSeed(fairness.previousServerSeed ?? '');
                    setVClientSeed(fairness.clientSeed);
                    setVNonce('0');
                    setTab('verify');
                  }}
                >
                  Open in Verifier →
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="modal-body">
            <label className="field">
              <span>Server Seed (unhashed)</span>
              <input
                type="text"
                value={vServerSeed}
                onChange={(e) => setVServerSeed(e.target.value)}
                placeholder="Paste revealed 64-char hex server seed"
                className="mono"
              />
            </label>

            <div className="field-grid-3">
              <label className="field">
                <span>Client Seed</span>
                <input
                  type="text"
                  value={vClientSeed}
                  onChange={(e) => setVClientSeed(e.target.value)}
                  className="mono"
                />
              </label>
              <label className="field">
                <span>Nonce</span>
                <input type="number" min={0} value={vNonce} onChange={(e) => setVNonce(e.target.value)} />
              </label>
              <label className="field">
                <span>Difficulty</span>
                <select value={vDifficulty} onChange={(e) => setVDifficulty(e.target.value as DifficultyId)}>
                  {(config?.difficulties ?? []).map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <button type="button" className="btn-primary-sm" onClick={() => void handleVerify()}>
              Compute &amp; Verify Lanes
            </button>

            {verifyResult && (
              <div className="verify-output">
                <div className="verify-hash">
                  <strong>SHA-256 Hash:</strong> <code className="mono">{verifyResult.serverSeedHash}</code>
                </div>
                <div className="verify-lane-grid">
                  {verifyResult.trapMap.map((isTrap, i) => (
                    <div key={i} className={`verify-cell ${isTrap ? 'cell-trap' : 'cell-safe'}`}>
                      <span>#{i + 1}</span>
                      <strong>{isTrap ? '🔥' : '✓'}</strong>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
