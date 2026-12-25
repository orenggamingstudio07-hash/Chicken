export type AdminPage =
  | 'overview'
  | 'rounds'
  | 'live'
  | 'players'
  | 'operators'
  | 'wallet'
  | 'settings';

export type DatePreset = 'today' | '7d' | '30d' | 'all' | 'custom';

export interface AdminHealth {
  status: string;
  mongoConnected: boolean;
  currency: string;
  activeSessions: number;
  timestamp: string;
}

export interface Kpis {
  totalRounds: number;
  activeRounds: number;
  uniquePlayers: number;
  totalBets: number;
  totalPayouts: number;
  houseProfit: number;
  actualRtpPct: number;
  targetRtpPct: number;
  houseEdgePct: number;
  bustedCount: number;
  cashedOutCount: number;
  wonEggCount: number;
  biggestPlayerWin: number;
  biggestHouseWin: number;
  avgBet: number;
  avgWinMultiplier: number;
  liveExposure: number;
  liveAtRisk: number;
  currency: string;
  pendingOutbox: number;
  mongoConnected: boolean;
}

export interface BucketRow {
  key: string;
  rounds: number;
  wins: number;
  losses: number;
  totalBets: number;
  totalPayouts: number;
  houseProfit: number;
  actualRtpPct: number;
  targetRtpPct?: number;
  houseEdgePct: number;
}

export interface OverviewResponse {
  kpis: Kpis;
  dailySeries: BucketRow[];
  difficultyBreakdown: BucketRow[];
  operatorBreakdown: BucketRow[];
}

export interface AdminRoundRecord {
  roundId: string;
  playerId: string;
  operatorId: string;
  difficulty: string;
  betAmount: number;
  status: 'BUSTED' | 'CASHED_OUT' | 'WON_EGG' | 'IN_PROGRESS';
  stepsCleared: number;
  totalLanes: number;
  multiplier: number;
  payout: number;
  houseProfit: number;
  playerProfit: number;
  trapMap?: boolean[];
  serverSeedHash: string;
  revealedServerSeed?: string;
  clientSeed: string;
  nonce: number;
  startedAt: string;
  finishedAt?: string;
}

export interface RoundsPageResponse {
  items: AdminRoundRecord[];
  total: number;
  page: number;
  size: number;
  totalPages: number;
  filteredBets: number;
  filteredPayouts: number;
  filteredHouseProfit: number;
}

export interface ActiveRoundItem {
  roundId: string;
  playerId: string;
  operatorId: string;
  difficulty: string;
  betAmount: number;
  currentStep: number;
  totalLanes: number;
  currentMultiplier: number;
  potentialPayout: number;
  startedAt: string;
}

export interface ActiveRoundsResponse {
  items: ActiveRoundItem[];
  count: number;
  totalAtRisk: number;
  totalExposure: number;
}

export interface PlayerSummary {
  playerId: string;
  operatorId: string;
  rounds: number;
  wins: number;
  losses: number;
  winRatePct: number;
  totalBets: number;
  totalPayouts: number;
  playerProfit: number;
  houseProfit: number;
  demoBalance: number | null;
  hasActiveRound: boolean;
  lastActiveAt?: string;
}

export interface OperatorItem {
  id: string;
  name: string;
  walletUrl: string;
  cashierUrl?: string;
  enabled: boolean;
  createdAt?: string;
  updatedAt?: string;
  secret?: string;
}

export interface OutboxItem {
  id: string;
  kind: string;
  operatorId?: string;
  playerId?: string;
  transactionId: string;
  amount: number;
  roundId?: string;
  attempts: number;
  done: boolean;
  nextAttemptAt: string;
  createdAt: string;
}

export interface LedgerEntry {
  playerId: string;
  type: string;
  amount: number;
  balanceAfter: number;
  referenceId: string;
  reason: string;
  timestamp: string;
}

export interface DifficultySettingInfo {
  id: 'EASY' | 'MEDIUM' | 'HARD' | 'HARDCORE';
  label: string;
  lanes: number;
  rtp: number;
  rtpPct: number;
  houseEdgePct: number;
  firstMultiplier: number;
  maxMultiplier: number;
}

export interface GameSettings {
  rtp: number;
  rtpPct: number;
  houseEdgePct: number;
  difficultyRtps: Record<string, number>;
  difficultyRtpPcts: Record<string, number>;
  difficultyHouseEdges: Record<string, number>;
  difficultyConfigs: DifficultySettingInfo[];
  minBet: number;
  maxBet: number;
  maxWin: number;
  demoStartingBalance: number;
  currency: string;
  historyLimit: number;
  mongoConnected: boolean;
  activeSessions: number;
}
