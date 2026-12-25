import type {
  ConfigResponse,
  DifficultyId,
  FairnessView,
  OperatorSessionResponse,
  RoundActionResponse,
  StateResponse,
  VerifyResponse,
} from './types';

const PLAYER_ID_KEY = 'chicken_road_player_id';
const SESSION_TOKEN_KEY = 'chicken_road_operator_token';

function getPlayerId(): string {
  try {
    let id = localStorage.getItem(PLAYER_ID_KEY);
    if (!id) {
      const randomPart =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID().slice(0, 8)
          : Math.random().toString(36).slice(2, 10);
      id = `player-${randomPart}`;
      localStorage.setItem(PLAYER_ID_KEY, id);
    }
    return id;
  } catch {
    return 'demo-player';
  }
}

export function getSessionToken(): string | null {
  try {
    return sessionStorage.getItem(SESSION_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setSessionToken(token: string | null): void {
  try {
    if (token) {
      sessionStorage.setItem(SESSION_TOKEN_KEY, token);
    } else {
      sessionStorage.removeItem(SESSION_TOKEN_KEY);
    }
  } catch {
    // ignore storage restrictions
  }
}

async function request<T>(
  path: string,
  init?: RequestInit,
  options?: { timeoutMs?: number; retryGet?: boolean },
): Promise<T> {
  const headers = new Headers(init?.headers);
  const token = getSessionToken();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  } else {
    headers.set('X-Player-Id', getPlayerId());
  }
  if (init?.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const method = (init?.method ?? 'GET').toUpperCase();
  const timeoutMs = options?.timeoutMs ?? 10000;
  const maxAttempts = method === 'GET' && options?.retryGet !== false ? 2 : 1;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(path, { ...init, headers, signal: controller.signal });
      window.clearTimeout(timer);
      if (!res.ok) {
        let message = `Request failed (${res.status})`;
        try {
          const err = (await res.json()) as { error?: string; message?: string };
          if (err?.message) message = err.message;
          else if (err?.error) message = err.error;
        } catch {
          // keep fallback message
        }
        throw new Error(message);
      }
      return (await res.json()) as T;
    } catch (err) {
      window.clearTimeout(timer);
      const isAbort = err instanceof DOMException && err.name === 'AbortError';
      const isNetworkErr =
        isAbort ||
        (err instanceof TypeError && /fetch|network/i.test(err.message));

      if (isNetworkErr && attempt < maxAttempts) {
        await new Promise((resolve) => window.setTimeout(resolve, 450));
        continue;
      }
      if (isAbort) {
        throw new Error('Network slow — request timed out. Please try again.');
      }
      if (err instanceof TypeError && /fetch|network/i.test(err.message)) {
        throw new Error('Connection lost — check your internet and try again.');
      }
      throw err;
    }
  }
  throw new Error('Network error — please try again.');
}

export const api = {
  exchangeLaunchCode: async (code: string) => {
    const res = await fetch('/api/operator/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    });
    if (!res.ok) {
      let msg = 'Launch link expired or invalid. Please relaunch from your account.';
      try {
        const err = (await res.json()) as { message?: string };
        if (err?.message) msg = err.message;
      } catch {
        // keep default
      }
      throw new Error(msg);
    }
    const session = (await res.json()) as OperatorSessionResponse;
    setSessionToken(session.token);
    return session;
  },
  exchangeOperationsLaunch: async (payload: Record<string, string>) => {
    const res = await fetch('/api/operator/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      let msg = 'Session expired or invalid. Please relaunch from your lobby.';
      try {
        const err = (await res.json()) as { message?: string };
        if (err?.message) msg = err.message;
      } catch {
        // keep default
      }
      throw new Error(msg);
    }
    const session = (await res.json()) as OperatorSessionResponse;
    setSessionToken(session.token);
    return session;
  },
  getConfig: () => request<ConfigResponse>('/api/config'),
  getState: () => request<StateResponse>('/api/state'),
  startRound: (betAmount: number, difficulty: DifficultyId) =>
    request<RoundActionResponse>('/api/round/start', {
      method: 'POST',
      body: JSON.stringify({ betAmount, difficulty }),
    }),
  step: (roundId: string, carCollision = false) =>
    request<RoundActionResponse>('/api/round/step', {
      method: 'POST',
      body: JSON.stringify({ roundId, carCollision }),
    }),
  cashOut: (roundId: string) =>
    request<RoundActionResponse>('/api/round/cashout', {
      method: 'POST',
      body: JSON.stringify({ roundId }),
    }),
  updateClientSeed: (clientSeed: string) =>
    request<FairnessView>('/api/fairness/client-seed', {
      method: 'POST',
      body: JSON.stringify({ clientSeed }),
    }),
  rotateServerSeed: () =>
    request<StateResponse>('/api/fairness/rotate', { method: 'POST' }),
  verifyRound: (payload: {
    serverSeed: string;
    clientSeed: string;
    nonce: number;
    difficulty: DifficultyId;
  }) =>
    request<VerifyResponse>('/api/fairness/verify', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  resetDemoBalance: () =>
    request<StateResponse>('/api/wallet/reset-demo', { method: 'POST' }),
};
