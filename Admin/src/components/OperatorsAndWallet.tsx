import { useEffect, useState } from 'react';
import { Copy, KeyRound, Plus, RefreshCw, Save } from 'lucide-react';
import { formatMoney, formatTime } from '../api';
import type { GameSettings, LedgerEntry, OperatorItem, OutboxItem } from '../types';

export function OperatorsPage({
  operators,
  onCreate,
  onToggle,
  onRotate,
}: {
  operators: OperatorItem[];
  onCreate: (body: { id: string; name: string; walletUrl: string; cashierUrl?: string }) => Promise<OperatorItem>;
  onToggle: (id: string, enabled: boolean) => Promise<void>;
  onRotate: (id: string) => Promise<OperatorItem>;
}) {
  const [id, setId] = useState('');
  const [name, setName] = useState('');
  const [walletUrl, setWalletUrl] = useState('');
  const [cashierUrl, setCashierUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [revealedSecret, setRevealedSecret] = useState<{ opId: string; secret: string } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const created = await onCreate({
        id: id.trim(),
        name: name.trim(),
        walletUrl: walletUrl.trim(),
        cashierUrl: cashierUrl.trim() || undefined,
      });
      if (created.secret) {
        setRevealedSecret({ opId: created.id, secret: created.secret });
      }
      setId('');
      setName('');
      setWalletUrl('');
      setCashierUrl('');
      setMsg(`Operator "${created.id}" created.`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      {msg && <div className="alert alert-ok">{msg}</div>}
      {revealedSecret && (
        <div className="alert alert-gold" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
          <strong>
            One-time HMAC Secret for &ldquo;{revealedSecret.opId}&rdquo; — copy and save it now (not shown again!):
          </strong>
          <div className="secret-box">
            <span style={{ flex: 1 }}>{revealedSecret.secret}</span>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => void navigator.clipboard?.writeText(revealedSecret.secret)}
            >
              <Copy size={13} /> Copy
            </button>
          </div>
        </div>
      )}

      <div className="card">
        <div className="card-head">
          <h3>Register B2B Operator</h3>
          <span>Seamless Wallet integration</span>
        </div>
        <form className="card-body" onSubmit={handleCreate}>
          <div className="form-grid">
            <div className="field">
              <label>Operator ID</label>
              <input
                className="input"
                placeholder="e.g. demo-partner"
                required
                value={id}
                onChange={(e) => setId(e.target.value)}
              />
            </div>
            <div className="field">
              <label>Display Name</label>
              <input
                className="input"
                placeholder="e.g. Partner Gaming"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="field">
              <label>Wallet API URL</label>
              <input
                className="input"
                placeholder="https://partner.example/wallet"
                required
                value={walletUrl}
                onChange={(e) => setWalletUrl(e.target.value)}
              />
            </div>
            <div className="field">
              <label>Cashier URL (Optional)</label>
              <input
                className="input"
                placeholder="https://partner.example/cashier"
                value={cashierUrl}
                onChange={(e) => setCashierUrl(e.target.value)}
              />
            </div>
          </div>
          <div style={{ marginTop: 12 }}>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              <Plus size={15} /> Create Operator
            </button>
          </div>
        </form>
      </div>

      <div className="card">
        <div className="card-head">
          <h3>Configured Operators</h3>
          <span>{operators.length} registered</span>
        </div>
        <div className="table-scroll">
          {operators.length === 0 ? (
            <div className="empty-box">No operators registered yet.</div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Name</th>
                  <th>Wallet URL</th>
                  <th>Status</th>
                  <th>Updated</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {operators.map((op) => (
                  <tr key={op.id}>
                    <td className="mono"><strong>{op.id}</strong></td>
                    <td>{op.name}</td>
                    <td className="mono muted">{op.walletUrl}</td>
                    <td>
                      <span className={`badge ${op.enabled ? 'badge-green' : 'badge-red'}`}>
                        {op.enabled ? 'ENABLED' : 'DISABLED'}
                      </span>
                    </td>
                    <td className="muted">{formatTime(op.updatedAt)}</td>
                    <td className="text-right">
                      <div style={{ display: 'inline-flex', gap: 6 }}>
                        <button
                          type="button"
                          className={`btn btn-sm ${op.enabled ? 'btn-red' : 'btn-green'}`}
                          onClick={() => void onToggle(op.id, !op.enabled)}
                        >
                          {op.enabled ? 'Disable' : 'Enable'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={async () => {
                            const updated = await onRotate(op.id);
                            if (updated.secret) {
                              setRevealedSecret({ opId: updated.id, secret: updated.secret });
                            }
                          }}
                        >
                          <KeyRound size={13} /> Rotate Secret
                        </button>
                      </div>
                    </td>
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

export function WalletPage({
  outbox,
  ledger,
  currency,
  onRetry,
}: {
  outbox: OutboxItem[];
  ledger: LedgerEntry[];
  currency: string;
  onRetry: (id: string) => Promise<void>;
}) {
  const pendingCount = outbox.filter((o) => !o.done).length;
  return (
    <>
      <div className="card">
        <div className="card-head">
          <h3>Operator Wallet Retry Queue (Outbox)</h3>
          <span>{pendingCount} pending · {outbox.length} total</span>
        </div>
        <div className="table-scroll">
          {outbox.length === 0 ? (
            <div className="empty-box">Outbox is empty — all operator wallet callbacks succeeded.</div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Created</th>
                  <th>Kind</th>
                  <th>Operator</th>
                  <th>Tx ID</th>
                  <th className="text-right">Amount</th>
                  <th className="text-right">Attempts</th>
                  <th>Status</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {outbox.map((e) => (
                  <tr key={e.id}>
                    <td className="muted">{formatTime(e.createdAt)}</td>
                    <td><span className="badge badge-blue">{e.kind}</span></td>
                    <td>{e.operatorId ?? '—'}</td>
                    <td className="mono">{e.transactionId}</td>
                    <td className="text-right num">{formatMoney(e.amount, currency)}</td>
                    <td className="text-right num">{e.attempts}</td>
                    <td>
                      <span className={`badge ${e.done ? 'badge-green' : 'badge-gold'}`}>
                        {e.done ? 'DELIVERED' : 'PENDING'}
                      </span>
                    </td>
                    <td className="text-right">
                      {!e.done && (
                        <button
                          type="button"
                          className="btn btn-sm btn-primary"
                          onClick={() => void onRetry(e.id)}
                        >
                          <RefreshCw size={13} /> Retry Now
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <h3>Demo Wallet Ledger</h3>
          <span>Latest {ledger.length} entries</span>
        </div>
        <div className="table-scroll">
          {ledger.length === 0 ? (
            <div className="empty-box">No demo wallet transactions yet.</div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Player</th>
                  <th>Type</th>
                  <th>Reason</th>
                  <th className="text-right">Amount</th>
                  <th className="text-right">Balance After</th>
                  <th>Ref</th>
                </tr>
              </thead>
              <tbody>
                {ledger.map((l, idx) => (
                  <tr key={`${l.referenceId}-${idx}`}>
                    <td className="muted">{formatTime(l.timestamp)}</td>
                    <td className="mono">{l.playerId}</td>
                    <td>
                      <span
                        className={`badge ${
                          l.type === 'CREDIT'
                            ? 'badge-green'
                            : l.type === 'DEBIT'
                              ? 'badge-red'
                              : 'badge-blue'
                        }`}
                      >
                        {l.type}
                      </span>
                    </td>
                    <td className="muted">{l.reason}</td>
                    <td className="text-right num">{formatMoney(l.amount, currency)}</td>
                    <td className="text-right num">{formatMoney(l.balanceAfter, currency)}</td>
                    <td className="mono muted">{l.referenceId.slice(0, 10)}…</td>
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

export function SettingsPage({
  settings,
  onSave,
}: {
  settings: GameSettings | null;
  onSave: (body: {
    rtp: number;
    difficultyRtps: Record<string, number>;
    minBet: number;
    maxBet: number;
    maxWin: number;
  }) => Promise<void>;
}) {
  const [rtpPct, setRtpPct] = useState('98');
  const [diffRtpPcts, setDiffRtpPcts] = useState<Record<string, string>>({
    EASY: '98',
    MEDIUM: '98',
    HARD: '98',
    HARDCORE: '98',
  });
  const [minBet, setMinBet] = useState('10');
  const [maxBet, setMaxBet] = useState('10000');
  const [maxWin, setMaxWin] = useState('1000000');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!settings) return;
    setRtpPct(String(settings.rtpPct));
    if (settings.difficultyRtpPcts) {
      setDiffRtpPcts({
        EASY: String(settings.difficultyRtpPcts.EASY ?? settings.rtpPct),
        MEDIUM: String(settings.difficultyRtpPcts.MEDIUM ?? settings.rtpPct),
        HARD: String(settings.difficultyRtpPcts.HARD ?? settings.rtpPct),
        HARDCORE: String(settings.difficultyRtpPcts.HARDCORE ?? settings.rtpPct),
      });
    }
    setMinBet(String(settings.minBet));
    setMaxBet(String(settings.maxBet));
    setMaxWin(String(settings.maxWin));
  }, [settings]);

  const parsedRtp = Number(rtpPct);
  const edgePreview = Number.isFinite(parsedRtp) ? Math.max(0, 100 - parsedRtp).toFixed(2) : '—';

  const applyDefaultToAll = () => {
    setDiffRtpPcts({
      EASY: rtpPct,
      MEDIUM: rtpPct,
      HARD: rtpPct,
      HARDCORE: rtpPct,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    try {
      await onSave({
        rtp: Number(rtpPct) / 100,
        difficultyRtps: {
          EASY: Number(diffRtpPcts.EASY) / 100,
          MEDIUM: Number(diffRtpPcts.MEDIUM) / 100,
          HARD: Number(diffRtpPcts.HARD) / 100,
          HARDCORE: Number(diffRtpPcts.HARDCORE) / 100,
        },
        minBet: Number(minBet),
        maxBet: Number(maxBet),
        maxWin: Number(maxWin),
      });
      setSavedMsg('Settings & per-difficulty RTP saved — applied immediately to all new rounds.');
    } finally {
      setSaving(false);
    }
  };

  const diffRows: Array<{ id: 'EASY' | 'MEDIUM' | 'HARD' | 'HARDCORE'; label: string; badgeClass: string }> = [
    { id: 'EASY', label: 'Easy', badgeClass: 'badge-green' },
    { id: 'MEDIUM', label: 'Medium', badgeClass: 'badge-blue' },
    { id: 'HARD', label: 'Hard', badgeClass: 'badge-gold' },
    { id: 'HARDCORE', label: 'Hardcore', badgeClass: 'badge-red' },
  ];

  return (
    <>
      {savedMsg && <div className="alert alert-ok">{savedMsg}</div>}
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        {/* Per-Difficulty RTP Card */}
        <div className="card">
          <div className="card-head">
            <h3>RTP (%) &amp; House Edge by Difficulty</h3>
            <span>Set different profit margin for Easy, Medium, Hard &amp; Hardcore</span>
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Difficulty</th>
                  <th className="text-right">Lanes</th>
                  <th>Target RTP (%)</th>
                  <th className="text-right">House Edge</th>
                  <th className="text-right">Lane 1 Mult</th>
                  <th className="text-right">Max Mult</th>
                </tr>
              </thead>
              <tbody>
                {diffRows.map((row) => {
                  const raw = diffRtpPcts[row.id] ?? rtpPct;
                  const val = Number(raw);
                  const edge = Number.isFinite(val) ? (100 - val).toFixed(2) : '—';
                  const info = settings?.difficultyConfigs?.find((c) => c.id === row.id);
                  return (
                    <tr key={row.id}>
                      <td>
                        <span className={`badge ${row.badgeClass}`}>{row.label}</span>
                      </td>
                      <td className="text-right num muted">{info?.lanes ?? '—'}</td>
                      <td style={{ width: 170 }}>
                        <input
                          type="number"
                          className="input"
                          style={{ width: 130, height: 32 }}
                          min={20}
                          max={99}
                          step={0.1}
                          value={raw}
                          onChange={(e) =>
                            setDiffRtpPcts((prev) => ({ ...prev, [row.id]: e.target.value }))
                          }
                          aria-label={`${row.label} RTP percentage`}
                          required
                        />
                      </td>
                      <td className="text-right num">
                        <strong className="pos">{edge}%</strong>
                      </td>
                      <td className="text-right num">
                        {info ? `${info.firstMultiplier.toFixed(2)}×` : '—'}
                      </td>
                      <td className="text-right num muted">
                        {info
                          ? `${info.maxMultiplier >= 1000 ? info.maxMultiplier.toLocaleString('en-IN', { maximumFractionDigits: 1 }) : info.maxMultiplier.toFixed(2)}×`
                          : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Default RTP & Bet Limits Card */}
        <div className="card">
          <div className="card-head">
            <h3>Default RTP &amp; Bet Limit Settings</h3>
            <span>Fallback House Edge: {edgePreview}%</span>
          </div>
          <div className="card-body">
            <div className="form-grid">
              <div className="field">
                <label>Default / Fallback RTP (%)</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    type="number"
                    className="input"
                    style={{ flex: 1 }}
                    min={20}
                    max={99}
                    step={0.1}
                    value={rtpPct}
                    onChange={(e) => setRtpPct(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="btn"
                    onClick={applyDefaultToAll}
                    title="Copy default RTP into Easy, Medium, Hard & Hardcore"
                  >
                    Apply to All
                  </button>
                </div>
              </div>
              <div className="field">
                <label>Min Bet ({settings?.currency ?? 'INR'})</label>
                <input
                  type="number"
                  className="input"
                  min={1}
                  step={1}
                  value={minBet}
                  onChange={(e) => setMinBet(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label>Max Bet ({settings?.currency ?? 'INR'})</label>
                <input
                  type="number"
                  className="input"
                  min={1}
                  step={10}
                  value={maxBet}
                  onChange={(e) => setMaxBet(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label>Max Win Cap ({settings?.currency ?? 'INR'})</label>
                <input
                  type="number"
                  className="input"
                  min={100}
                  step={100}
                  value={maxWin}
                  onChange={(e) => setMaxWin(e.target.value)}
                  required
                />
              </div>
            </div>

            <div style={{ marginTop: 14, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                <Save size={15} /> {saving ? 'Saving…' : 'Save Settings'}
              </button>
              <span className="muted" style={{ fontSize: '0.78rem' }}>
                Allowed RTP range: 20%–99%. Changes persist in MongoDB and apply to all newly started rounds.
              </span>
            </div>
          </div>
        </div>
      </form>

      <div className="card">
        <div className="card-head">
          <h3>System Info</h3>
          <span>Read-only runtime status</span>
        </div>
        <div className="card-body">
          <div className="detail-grid">
            <div className="detail-box">
              <span>Currency</span>
              <strong>{settings?.currency ?? 'INR'}</strong>
            </div>
            <div className="detail-box">
              <span>Storage Mode</span>
              <strong>{settings?.mongoConnected ? 'MongoDB (Persistent)' : 'In-Memory'}</strong>
            </div>
            <div className="detail-box">
              <span>Active Player Sessions</span>
              <strong>{settings?.activeSessions ?? 0}</strong>
            </div>
            <div className="detail-box">
              <span>Demo Starting Balance</span>
              <strong>{formatMoney(settings?.demoStartingBalance ?? 10000, settings?.currency)}</strong>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
