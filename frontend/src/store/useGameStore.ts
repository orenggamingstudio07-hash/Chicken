import confetti from 'canvas-confetti';
import { create } from 'zustand';
import { api } from '../api';
import { sound } from '../audio';
import type {
  ConfigResponse,
  DifficultyId,
  FairnessView,
  HistoryItem,
  RoundView,
} from '../types';

export interface VerifyPrefill {
  serverSeed: string;
  clientSeed: string;
  nonce: number;
  difficulty: DifficultyId;
}

export type GameTheme = 'dungeon' | 'highway';

const THEME_KEY = 'chicken_road_theme';

function loadSavedTheme(): GameTheme {
  try {
    return localStorage.getItem(THEME_KEY) === 'highway' ? 'highway' : 'dungeon';
  } catch {
    return 'dungeon';
  }
}

interface GameStore {
  config: ConfigResponse | null;
  theme: GameTheme;
  balance: number;
  currency: string;
  operatorId: string | null;
  displayName: string | null;
  cashierUrl: string | null;
  closeUrl: string | null;
  selectedDifficulty: DifficultyId;
  betAmount: number;
  currentRound: RoundView | null;
  fairness: FairnessView | null;
  history: HistoryItem[];
  loading: boolean;
  busy: boolean;
  hopping: boolean;
  pendingSlot: number | null;
  soundEnabled: boolean;
  error: string | null;
  banner: { kind: 'win' | 'egg' | 'bust'; title: string; subtitle: string } | null;
  fairnessOpen: boolean;
  historyOpen: boolean;
  rulesOpen: boolean;
  verifyPrefill: VerifyPrefill | null;

  init: () => Promise<void>;
  setTheme: (theme: GameTheme) => void;
  setBetAmount: (amount: number) => void;
  setDifficulty: (difficulty: DifficultyId) => void;
  startRound: () => Promise<void>;
  step: () => Promise<void>;
  cashOut: () => Promise<void>;
  updateClientSeed: (seed: string) => Promise<void>;
  rotateServerSeed: () => Promise<void>;
  resetDemoBalance: () => Promise<void>;
  toggleSound: () => void;
  clearError: () => void;
  setFairnessOpen: (open: boolean, prefill?: VerifyPrefill | null) => void;
  setHistoryOpen: (open: boolean) => void;
  setRulesOpen: (open: boolean) => void;
}

let hopTimer: number | null = null;
const HOP_DURATION_MS = 220;

/**
 * Detects real-time visual overlap between the chicken's target landing zone (manhole)
 * and any moving vehicle sprite on the target Highway lane (front, middle, or rear bumper).
 */
function detectCarCollisionOnLane(laneIndex: number): boolean {
  const laneEl = document.querySelector<HTMLElement>(`[data-lane-index="${laneIndex}"]`);
  if (!laneEl) return false;
  const carImg = laneEl.querySelector<HTMLElement>('.car-runner .car-sprite-img');
  const zoneEl = laneEl.querySelector<HTMLElement>('.manhole-badge');
  if (!carImg || !zoneEl) return false;

  const carRect = carImg.getBoundingClientRect();
  const zoneRect = zoneEl.getBoundingClientRect();
  if (carRect.height <= 0 || zoneRect.height <= 0) return false;

  // Trim tiny transparent padding on vehicle PNGs / manhole halo so hits feel fair & accurate
  const carTop = carRect.top + carRect.height * 0.08;
  const carBottom = carRect.bottom - carRect.height * 0.08;
  const zoneTop = zoneRect.top + zoneRect.height * 0.06;
  const zoneBottom = zoneRect.bottom - zoneRect.height * 0.06;

  return carBottom > zoneTop && carTop < zoneBottom;
}

function celebrate(big: boolean) {
  confetti({
    particleCount: big ? 130 : 65,
    spread: big ? 95 : 65,
    origin: { y: 0.62 },
    colors: ['#fbbf24', '#f59e0b', '#fef08a', '#34d399', '#fb923c'],
  });
}

function loseEffect(isHighway: boolean, bustLane?: number | null) {
  // Erupt directly from the busted lane on screen so the loss burst feels connected to the action
  let originX = 0.5;
  let originY = 0.56;
  if (typeof window !== 'undefined' && bustLane != null) {
    const laneEl = document.querySelector<HTMLElement>(`[data-lane-index="${bustLane}"]`);
    if (laneEl) {
      const rect = laneEl.getBoundingClientRect();
      if (rect.width > 0 && window.innerWidth > 0 && window.innerHeight > 0) {
        originX = Math.max(0.08, Math.min(0.92, (rect.left + rect.width / 2) / window.innerWidth));
        originY = Math.max(0.25, Math.min(0.78, (rect.top + rect.height * 0.68) / window.innerHeight));
      }
    }
  }

  if (isHighway) {
    // Crash debris + white feathers + red splash burst from impact point
    confetti({
      particleCount: 55,
      spread: 110,
      startVelocity: 40,
      gravity: 1.25,
      decay: 0.91,
      scalar: 0.95,
      ticks: 105,
      origin: { x: originX, y: originY },
      colors: ['#dc2626', '#ef4444', '#f8fafc', '#facc15', '#334155'],
      shapes: ['circle', 'square'],
    });
    confetti({
      particleCount: 28,
      spread: 75,
      startVelocity: 28,
      gravity: 0.95,
      drift: 0.4,
      scalar: 1.1,
      ticks: 120,
      origin: { x: originX, y: originY - 0.04 },
      colors: ['#ffffff', '#fee2e2', '#b91c1c'],
      shapes: ['circle'],
    });
  } else {
    // Dungeon fiery embers + rising charred ash + smoke flecks
    confetti({
      particleCount: 65,
      angle: 90,
      spread: 85,
      startVelocity: 44,
      gravity: 1.05,
      decay: 0.92,
      scalar: 0.9,
      ticks: 120,
      origin: { x: originX, y: originY },
      colors: ['#ef4444', '#f97316', '#facc15', '#475569', '#1f2937'],
      shapes: ['circle', 'square'],
    });
    confetti({
      particleCount: 30,
      angle: 90,
      spread: 130,
      startVelocity: 26,
      gravity: 0.65,
      ticks: 135,
      scalar: 0.72,
      origin: { x: originX, y: originY - 0.05 },
      colors: ['#fef08a', '#fb923c', '#334155'],
      shapes: ['circle'],
    });
  }
}

export const useGameStore = create<GameStore>((set, get) => ({
  config: null,
  theme: loadSavedTheme(),
  balance: 0,
  currency: 'INR',
  operatorId: null,
  displayName: null,
  cashierUrl: null,
  closeUrl: null,
  selectedDifficulty: 'EASY',
  betAmount: 100,
  currentRound: null,
  fairness: null,
  history: [],
  loading: true,
  busy: false,
  hopping: false,
  pendingSlot: null,
  soundEnabled: true,
  error: null,
  banner: null,
  fairnessOpen: false,
  historyOpen: false,
  rulesOpen: false,
  verifyPrefill: null,

  init: async () => {
    set({ loading: true, error: null });
    try {
      // 1. Handle Operations 2051/2052 launch (?token=...&partner_code=...&gid=...)
      const params = new URLSearchParams(window.location.search);
      const opsToken = params.get('token');
      const partnerCode = params.get('partner_code') ?? params.get('partnerCode');
      const launchCode = params.get('launch');

      if (opsToken || partnerCode) {
        const opsPayload: Record<string, string> = {};
        const opsKeys = [
          'token', 'partner_code', 'partnerCode', 'gid',
          'game_code', 'gameCode', 'username', 'user_id', 'userId',
          'currency', 'lang', 'extsess', 'close_url', 'closeUrl',
        ];
        for (const k of opsKeys) {
          const val = params.get(k);
          if (val) {
            opsPayload[k] = val;
            params.delete(k);
          }
        }
        await api.exchangeOperationsLaunch(opsPayload);
        const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}${window.location.hash}`;
        window.history.replaceState({}, '', nextUrl);
      } else if (launchCode) {
        // 2. Handle Direct B2B / Mock Operator single-use launch (?launch=<code>)
        await api.exchangeLaunchCode(launchCode);
        params.delete('launch');
        const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}${window.location.hash}`;
        window.history.replaceState({}, '', nextUrl);
      }

      const [config, state] = await Promise.all([api.getConfig(), api.getState()]);
      set({
        config,
        balance: state.balance,
        currency: state.currency,
        operatorId: state.operatorId ?? null,
        displayName: state.displayName ?? null,
        cashierUrl: state.cashierUrl ?? null,
        closeUrl: state.closeUrl ?? null,
        currentRound: state.activeRound ?? null,
        selectedDifficulty: state.activeRound?.difficulty ?? 'EASY',
        fairness: state.fairness,
        history: state.history,
        loading: false,
      });
    } catch (e) {
      set({
        loading: false,
        error: e instanceof Error ? e.message : 'Unable to connect to Spring Boot backend',
      });
    }
  },

  setTheme: (theme: GameTheme) => {
    sound.playClick();
    sound.startBgm(theme);
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore storage errors
    }
    set({ theme });
  },

  setBetAmount: (amount: number) => {
    const { config } = get();
    const min = config?.minBet ?? 10;
    const max = config?.maxBet ?? 10000;
    const clamped = Math.max(min, Math.min(max, Math.round(amount * 100) / 100));
    set({ betAmount: clamped });
  },

  setDifficulty: (difficulty: DifficultyId) => {
    const active = get().currentRound?.status === 'IN_PROGRESS';
    if (active) return;
    sound.playClick();
    sound.startBgm(get().theme);
    set({ selectedDifficulty: difficulty, currentRound: null, banner: null });
  },

  startRound: async () => {
    const { busy, betAmount, selectedDifficulty, theme } = get();
    if (busy) return;
    sound.startBgm(theme);
    set({ busy: true, error: null, banner: null });
    try {
      const res = await api.startRound(betAmount, selectedDifficulty);
      sound.playStart();
      set({
        balance: res.balance,
        currentRound: res.round,
        fairness: res.fairness,
        history: res.history,
        busy: false,
      });
    } catch (e) {
      set({ busy: false, error: e instanceof Error ? e.message : 'Failed to start round' });
    }
  },

  step: async () => {
    const { busy, currentRound, theme } = get();
    if (busy || !currentRound || currentRound.status !== 'IN_PROGRESS') return;
    sound.startBgm(theme);

    const targetLaneIndex = currentRound.currentStep;
    const targetSlot = targetLaneIndex + 1;
    const carCollision = get().theme === 'highway' && detectCarCollisionOnLane(targetLaneIndex);

    // Instant hop on tap with zero artificial delay waiting for touchdown:
    // - SAFE: barricade drops & car halts behind it immediately on server reply (even mid-hop!)
    // - BUSTED: crash hits immediately on server reply (mid-jump, never land -> pause -> crash!)
    if (hopTimer) window.clearTimeout(hopTimer);
    set({ busy: true, hopping: true, pendingSlot: targetSlot, error: null });
    hopTimer = window.setTimeout(() => set({ hopping: false }), HOP_DURATION_MS);

    try {
      const res = await api.step(currentRound.roundId, carCollision);
      const next = res.round;

      if (next.status === 'BUSTED') {
        if (hopTimer) {
          window.clearTimeout(hopTimer);
          hopTimer = null;
        }
        const isHighway = get().theme === 'highway';
        if (isHighway) {
          sound.playCrash();
        } else {
          sound.playBust();
        }
        loseEffect(isHighway, next.bustLane);
        set({
          balance: res.balance,
          currentRound: next,
          fairness: res.fairness,
          history: res.history,
          busy: false,
          hopping: false,
          pendingSlot: null,
          banner: {
            kind: 'bust',
            title: isHighway ? 'HIT & CRASHED!' : 'ROASTED!',
            subtitle: isHighway
              ? `Collision on lane ${(next.bustLane ?? 0) + 1} · Lost ${formatMoney(next.betAmount)}`
              : `Fire trap on lane ${(next.bustLane ?? 0) + 1} · Lost ${formatMoney(next.betAmount)}`,
          },
        });
      } else if (next.status === 'WON_EGG') {
        sound.playGoldenEgg(get().theme);
        celebrate(true);
        set({
          balance: res.balance,
          currentRound: next,
          fairness: res.fairness,
          history: res.history,
          busy: false,
          pendingSlot: null,
          banner: {
            kind: 'egg',
            title: 'GOLDEN EGG!',
            subtitle: `${next.currentMultiplier.toFixed(2)}× · Won ${formatMoney(next.payout)}`,
          },
        });
      } else {
        sound.playHop(next.currentStep);
        set({
          balance: res.balance,
          currentRound: next,
          fairness: res.fairness,
          history: res.history,
          busy: false,
          pendingSlot: null,
        });
      }
    } catch (e) {
      if (hopTimer) window.clearTimeout(hopTimer);
      set({
        busy: false,
        pendingSlot: null,
        hopping: false,
        error: e instanceof Error ? e.message : 'Network error — please try again.',
      });
      // Silently resync server state in case the step landed before the connection dropped
      try {
        const state = await api.getState();
        set({
          balance: state.balance,
          currentRound: state.activeRound ?? get().currentRound,
          fairness: state.fairness,
          history: state.history,
        });
      } catch {
        // keep current UI state if still offline
      }
    }
  },

  cashOut: async () => {
    const { busy, currentRound, theme } = get();
    if (busy || !currentRound || currentRound.status !== 'IN_PROGRESS' || currentRound.currentStep === 0) {
      return;
    }
    sound.startBgm(theme);
    set({ busy: true, error: null });
    try {
      const res = await api.cashOut(currentRound.roundId);
      sound.playCashOut(get().theme);
      celebrate(false);
      set({
        balance: res.balance,
        currentRound: res.round,
        fairness: res.fairness,
        history: res.history,
        busy: false,
        banner: {
          kind: 'win',
          title: `CASHED OUT ${res.round.currentMultiplier.toFixed(2)}×`,
          subtitle: `Won ${formatMoney(res.round.payout)}`,
        },
      });
    } catch (e) {
      set({ busy: false, error: e instanceof Error ? e.message : 'Cash out failed' });
    }
  },

  updateClientSeed: async (seed: string) => {
    set({ error: null });
    try {
      const fairness = await api.updateClientSeed(seed);
      set({ fairness });
    } catch (e) {
      set({ error: e instanceof Error ? e.message : 'Could not update client seed' });
      throw e;
    }
  },

  rotateServerSeed: async () => {
    set({ error: null });
    try {
      const state = await api.rotateServerSeed();
      set({
        balance: state.balance,
        fairness: state.fairness,
        history: state.history,
      });
    } catch (e) {
      set({ error: e instanceof Error ? e.message : 'Could not rotate seed' });
      throw e;
    }
  },

  resetDemoBalance: async () => {
    set({ busy: true, error: null });
    try {
      const state = await api.resetDemoBalance();
      sound.playClick();
      set({
        balance: state.balance,
        fairness: state.fairness,
        history: state.history,
        busy: false,
      });
    } catch (e) {
      set({ busy: false, error: e instanceof Error ? e.message : 'Could not reset balance' });
    }
  },

  toggleSound: () => {
    const next = !get().soundEnabled;
    sound.setEnabled(next);
    set({ soundEnabled: next });
  },

  clearError: () => set({ error: null }),

  setFairnessOpen: (open: boolean, prefill?: VerifyPrefill | null) =>
    set({ fairnessOpen: open, verifyPrefill: open ? (prefill ?? null) : null }),

  setHistoryOpen: (open: boolean) => set({ historyOpen: open }),

  setRulesOpen: (open: boolean) => set({ rulesOpen: open }),
}));

export function formatMoney(value: number): string {
  return `₹${value.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
