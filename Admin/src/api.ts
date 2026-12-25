import type {
  ActiveRoundsResponse,
  AdminHealth,
  GameSettings,
  LedgerEntry,
  OperatorItem,
  OutboxItem,
  OverviewResponse,
  PlayerSummary,
  RoundsPageResponse,
} from './types';

const ADMIN_KEY_STORAGE = 'chicken_road_admin_key';

export function getSavedAdminKey(): string {
  try {
    return sessionStorage.getItem(ADMIN_KEY_STORAGE) ?? '';
  } catch {
    return '';
  }
}

export function saveAdminKey(key: string): void {
  try {
    if (key) sessionStorage.setItem(ADMIN_KEY_STORAGE, key);
    else sessionStorage.removeItem(ADMIN_KEY_STORAGE);
  } catch {
    // ignore storage limits
  }
}

function qs(params: Record<string, string | number | undefined | null>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      sp.set(k, String(v).trim());
    }
  }
  const str = sp.toString();
  return str ? `?${str}` : '';
}

async function adminFetch<T>(adminKey: string, path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  headers.set('X-Admin-Key', adminKey);
  if (init?.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(path, { ...init, headers });
  if (res.status === 401) {
    throw new Error('UNAUTHORIZED');
  }
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const err = (await res.json()) as { message?: string; error?: string };
      if (err.message) msg = err.message;
      else if (err.error) msg = err.error;
    } catch {
      // keep fallback
    }
    throw new Error(msg);
  }
  return (await res.json()) as T;
}

export const adminApi = {
  health: (key: string) => adminFetch<AdminHealth>(key, '/api/admin/health'),

  overview: (
    key: string,
    filters: { from?: string; to?: string; difficulty?: string },
  ) => adminFetch<OverviewResponse>(key, `/api/admin/overview${qs(filters)}`),

  rounds: (
    key: string,
    filters: {
      from?: string;
      to?: string;
      difficulty?: string;
      status?: string;
      search?: string;
      page?: number;
      size?: number;
    },
  ) => adminFetch<RoundsPageResponse>(key, `/api/admin/rounds${qs(filters)}`),

  exportCsv: async (
    key: string,
    filters: { from?: string; to?: string; difficulty?: string; status?: string; search?: string },
  ) => {
    const res = await fetch(`/api/admin/rounds/export.csv${qs(filters)}`, {
      headers: { 'X-Admin-Key': key },
    });
    if (res.status === 401) throw new Error('UNAUTHORIZED');
    if (!res.ok) throw new Error(`Export failed (${res.status})`);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chicken-road-pnl-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  },

  activeRounds: (key: string) =>
    adminFetch<ActiveRoundsResponse>(key, '/api/admin/active-rounds'),

  players: (key: string, search?: string) =>
    adminFetch<PlayerSummary[]>(key, `/api/admin/players${qs({ search })}`),

  operators: (key: string) => adminFetch<OperatorItem[]>(key, '/api/admin/operators'),

  createOperator: (
    key: string,
    body: { id: string; name: string; walletUrl: string; cashierUrl?: string },
  ) =>
    adminFetch<OperatorItem>(key, '/api/admin/operators', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateOperator: (
    key: string,
    id: string,
    body: { name?: string; walletUrl?: string; cashierUrl?: string; enabled?: boolean },
  ) =>
    adminFetch<OperatorItem>(key, `/api/admin/operators/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  rotateOperatorSecret: (key: string, id: string) =>
    adminFetch<OperatorItem>(key, `/api/admin/operators/${encodeURIComponent(id)}/rotate-secret`, {
      method: 'POST',
    }),

  outbox: (key: string) => adminFetch<OutboxItem[]>(key, '/api/admin/outbox?limit=150'),

  retryOutbox: (key: string, id: string) =>
    adminFetch<{ id: string; done: boolean; attempts: number }>(
      key,
      `/api/admin/outbox/${encodeURIComponent(id)}/retry`,
      { method: 'POST' },
    ),

  ledger: (key: string) => adminFetch<LedgerEntry[]>(key, '/api/admin/ledger?limit=150'),

  getSettings: (key: string) => adminFetch<GameSettings>(key, '/api/admin/settings'),

  updateSettings: (
    key: string,
    body: {
      rtp?: number;
      difficultyRtps?: Record<string, number>;
      minBet?: number;
      maxBet?: number;
      maxWin?: number;
    },
  ) =>
    adminFetch<GameSettings>(key, '/api/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
};

export function formatMoney(value: number | null | undefined, currency = 'INR'): string {
  const num = typeof value === 'number' && Number.isFinite(value) ? value : 0;
  const symbol = currency === 'INR' ? '₹' : `${currency} `;
  const sign = num < 0 ? '-' : '';
  return `${sign}${symbol}${Math.abs(num).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatSignedMoney(value: number, currency = 'INR'): string {
  if (value > 0) return `+${formatMoney(value, currency)}`;
  return formatMoney(value, currency);
}

export function formatTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
}

export function computePresetRange(preset: 'today' | '7d' | '30d' | 'all'): { from?: string; to?: string } {
  if (preset === 'all') return {};
  const now = new Date();
  const start = new Date(now);
  if (preset === 'today') {
    start.setHours(0, 0, 0, 0);
  } else if (preset === '7d') {
    start.setDate(start.getDate() - 6);
    start.setHours(0, 0, 0, 0);
  } else {
    start.setDate(start.getDate() - 29);
    start.setHours(0, 0, 0, 0);
  }
  return { from: start.toISOString(), to: now.toISOString() };
}
