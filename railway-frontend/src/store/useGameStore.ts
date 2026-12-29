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

interface GameStore {
  config: ConfigResponse | null;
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

export function formatMoney(amount: number): string {
  return `₹${amount.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function detectTrainCollisionOnTrack(laneIndex: number): boolean {
  const laneEl = document.querySelector<HTMLElement>(`[data-lane-index="${laneIndex}"]`);
  if (!laneEl) return false;
  const trainEl = laneEl.querySelector<HTMLElement>('.train-runner .train-sprite-img');
  const zoneEl = laneEl.querySelector<HTMLElement>('.manhole-badge');
  if (!trainEl || !zoneEl) return false;

  const trainRect = trainEl.getBoundingClientRect();
  const zoneRect = zoneEl.getBoundingClientRect();
  if (trainRect.height <= 0 || zoneRect.height <= 0) return false;

  const trainTop = trainRect.top + trainRect.height * 0.06;
  const trainBottom = trainRect.bottom - trainRect.height * 0.06;
  const zoneTop = zoneRect.top + zoneRect.height * 0.06;
  const zoneBottom = zoneRect.bottom - zoneRect.height * 0.06;

  return trainBottom > zoneTop && trainTop < zoneBottom;
}

function celebrate(big: boolean) {
  confetti({
    particleCount: big ? 140 : 70,
    spread: big ? 95 : 68,
    origin: { y: 0.62 },
    colors: ['#fbbf24', '#f59e0b', '#fef08a', '#34d399', '#ef4444'],
  });
}

function derailEffect(bustLane?: number | null) {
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

  // Steel sparks + white feathers + crimson flash burst from rail impact
  confetti({
    particleCount: 65,
    spread: 115,
    startVelocity: 44,
    gravity: 1.2,
    decay: 0.91,
    scalar: 0.92,
    ticks: 110,
    origin: { x: originX, y: originY },
    colors: ['#facc15', '#f97316', '#dc2626', '#f8fafc', '#94a3b8'],
    shapes: ['circle', 'square'],
  });
  confetti({
    particleCount: 28,
    spread: 80,
    startVelocity: 30,
    gravity: 0.92,
    drift: 0.4,
    scalar: 1.1,
    ticks: 120,
    origin: { x: originX, y: originY - 0.04 },
    colors: ['#ffffff', '#fee2e2', '#fbbf24'],
    shapes: ['circle'],
  });
}

export const useGameStore = create<GameStore>((set, get) => ({
  config: null,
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
    sound.startAmbientLoop();
    set({ selectedDifficulty: difficulty, currentRound: null, banner: null });
  },

  startRound: async () => {
    const { busy, betAmount, selectedDifficulty } = get();
    if (busy) return;
    sound.startAmbientLoop();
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
    const { busy, currentRound } = get();
    if (busy || !currentRound || currentRound.status !== 'IN_PROGRESS') return;
    sound.startAmbientLoop();

    const targetLaneIndex = currentRound.currentStep;
    const targetSlot = targetLaneIndex + 1;
    const trainCollision = detectTrainCollisionOnTrack(targetLaneIndex);

    if (hopTimer) window.clearTimeout(hopTimer);
    set({ busy: true, hopping: true, pendingSlot: targetSlot, error: null });
    hopTimer = window.setTimeout(() => set({ hopping: false }), HOP_DURATION_MS);

    try {
      const res = await api.step(currentRound.roundId, trainCollision);
      const next = res.round;

      if (next.status === 'BUSTED') {
        if (hopTimer) {
          window.clearTimeout(hopTimer);
          hopTimer = null;
        }
        sound.playDerail();
        derailEffect(next.bustLane);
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
            title: 'DERAILED!',
            subtitle: `Express train hit on track ${(next.bustLane ?? 0) + 1} · Lost ${formatMoney(next.betAmount)}`,
          },
        });
      } else if (next.status === 'WON_EGG') {
        sound.playGoldenEgg();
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
            title: 'GOLDEN EXPRESS!',
            subtitle: `${next.currentMultiplier.toFixed(2)}× · Won ${formatMoney(next.payout)}`,
          },
        });
      } else {
        sound.playSafeCrossing(next.currentStep);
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
    const { busy, currentRound } = get();
    if (busy || !currentRound || currentRound.status !== 'IN_PROGRESS' || currentRound.currentStep === 0) {
      return;
    }
    sound.startAmbientLoop();
    set({ busy: true, error: null });
    try {
      const res = await api.cashOut(currentRound.roundId);
      sound.playCashOut();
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
      set({
        balance: state.balance,
        currentRound: state.activeRound ?? null,
        fairness: state.fairness,
        history: state.history,
        banner: null,
        busy: false,
      });
    } catch (e) {
      set({ busy: false, error: e instanceof Error ? e.message : 'Reset failed' });
    }
  },

  toggleSound: () => {
    const next = !get().soundEnabled;
    sound.setEnabled(next);
    set({ soundEnabled: next });
  },

  clearError: () => set({ error: null }),

  setFairnessOpen: (open, prefill = null) =>
    set({ fairnessOpen: open, verifyPrefill: open ? prefill : null }),
  setHistoryOpen: (open) => set({ historyOpen: open }),
  setRulesOpen: (open) => set({ rulesOpen: open }),
}));
