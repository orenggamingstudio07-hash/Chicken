export type DifficultyId = 'EASY' | 'MEDIUM' | 'HARD' | 'HARDCORE';

export type RoundStatus = 'IN_PROGRESS' | 'CASHED_OUT' | 'BUSTED' | 'WON_EGG';

export interface DifficultyInfo {
  id: DifficultyId;
  label: string;
  lanes: number;
  safeSlots: number;
  trapSlots: number;
  totalSlots: number;
  trapProbability: number;
  maxMultiplier: number;
  multipliers: number[];
}

export interface ConfigResponse {
  rtp: number;
  minBet: number;
  maxBet: number;
  maxWin: number;
  demoStartingBalance: number;
  currency: string;
  difficulties: DifficultyInfo[];
}

export interface FairnessView {
  serverSeedHash: string;
  clientSeed: string;
  nextNonce: number;
  previousServerSeed?: string;
  previousServerSeedHash?: string;
  canChangeSeed: boolean;
}

export interface RoundView {
  roundId: string;
  difficulty: DifficultyId;
  betAmount: number;
  status: RoundStatus;
  currentStep: number;
  totalLanes: number;
  bustLane?: number;
  currentMultiplier: number;
  nextMultiplier?: number;
  payout: number;
  potentialPayout: number;
  multipliers: number[];
  trapMap?: boolean[];
  serverSeedHash: string;
  revealedServerSeed?: string;
  clientSeed: string;
  nonce: number;
  startedAt: string;
  finishedAt?: string;
}

export interface HistoryItem {
  roundId: string;
  difficulty: DifficultyId;
  betAmount: number;
  status: RoundStatus;
  stepsCleared: number;
  totalLanes: number;
  multiplier: number;
  payout: number;
  profit: number;
  serverSeedHash: string;
  revealedServerSeed?: string;
  clientSeed: string;
  nonce: number;
  finishedAt: string;
}

export interface StateResponse {
  playerId: string;
  displayName?: string;
  operatorId?: string;
  cashierUrl?: string;
  closeUrl?: string;
  balance: number;
  currency: string;
  activeRound?: RoundView;
  fairness: FairnessView;
  history: HistoryItem[];
}

export interface OperatorSessionResponse {
  token: string;
  tokenType: string;
  playerId: string;
  displayName: string;
  operatorId: string;
  expiresInSeconds: number;
  balance?: number;
  currency: string;
  cashierUrl?: string;
  partnerCode?: string;
  gid?: string;
  gameCode?: string;
  lang?: string;
  closeUrl?: string;
}

export interface RoundActionResponse {
  balance: number;
  round: RoundView;
  fairness: FairnessView;
  history: HistoryItem[];
}

export interface VerifyResponse {
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  difficulty: DifficultyId;
  trapMap: boolean[];
  multipliers: number[];
}
