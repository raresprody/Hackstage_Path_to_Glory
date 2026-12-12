export type SectorId = "mainstage" | "southbar" | "sponsor" | "underground";

export interface Sector {
  id: SectorId;
  name: string;
  tag: string;
  kind: string;
  density: number; // 0-100 %
  queueMin: number; // minutes
  capacity: number; // people
}

export type DropMechanic = "1+1" | "-25%" | "-30%" | "FREE+NC";

export interface FlashDrop {
  id: string;
  sectorId: SectorId;
  title: string;
  copy: string;
  mechanic: DropMechanic;
  stockTotal: number;
  stockLeft: number;
  createdAt: number;
  expiresAt: number;
  crowdAtTrigger: number;
  ronPerRedemption: number;
  source: "agent" | "manual";
}

export interface SignedToken {
  id: string;
  title: string;
  sector: string;
  exp: number;
  nonce: string;
  v: number; // RON value at redemption
  sig: string;
}

export interface Pass {
  id: string;
  kind: "flash" | "reward";
  title: string;
  subtitle: string;
  sectorId: SectorId | "any";
  token: SignedToken;
  claimedAt: number;
  status: "active" | "redeemed";
}

export interface Quest {
  id: string;
  title: string;
  description: string;
  sound?: string;
  hashtag: string;
  reward: number;
  status: "open" | "done";
  verifiedViews?: number;
  url?: string;
}

export interface Submission {
  id: string;
  handle: string;
  questTitle: string;
  views: number;
  url: string;
  at: number;
  sound: string;
  seed?: boolean;
}

export interface Redemption {
  id: string;
  passId: string;
  title: string;
  sectorId: SectorId | "any";
  ron: number;
  at: number;
  offline: boolean;
}

export interface AgentLogEntry {
  id: string;
  at: number;
  level: "info" | "think" | "action" | "warn";
  text: string;
}

export type ScanVerdict = "valid" | "expired" | "double" | "forged" | "malformed";

export interface ScanResult {
  id: string;
  at: number;
  verdict: ScanVerdict;
  title: string;
  ron: number;
  offline: boolean;
  detail: string;
}

export interface QueuedTx {
  id: string;
  passId: string;
  title: string;
  sectorId: SectorId | "any";
  ron: number;
  at: number;
}

export interface ScannerState {
  airplane: boolean;
  redeemedNonces: string[];
  queue: QueuedTx[];
  lastResult: ScanResult | null;
  history: ScanResult[];
}

export interface UserProfile {
  nickname: string;
  citizenNo: number;
  balance: number;
  onboarded?: boolean;
  bonusAt?: number;
}

export interface PulseState {
  v: number; // schema version
  rev: number; // monotonic revision (sync)
  user: UserProfile;
  sectors: Sector[];
  scenario: string;
  targets: Record<SectorId, number>;
  boost: Record<SectorId, number>;
  lastDropAt: Record<SectorId, number>;
  autopilot: boolean;
  liveSim: boolean;
  drops: FlashDrop[];
  passes: Pass[];
  quests: Quest[];
  submissions: Submission[];
  redemptions: Redemption[];
  agentLog: AgentLogEntry[];
  scanner: ScannerState;
  baseline: {
    revenue: number;
    views: number;
    videos: number;
    redemptionsBySector: Record<SectorId, number>;
  };
}

export type UiCommand =
  | { target: "app"; cmd: "tab"; tab: AppTab }
  | { target: "app"; cmd: "verifyQuest"; questId: string }
  | { target: "cc"; cmd: "tab"; tab: "roi" | "viral" }
  | { target: "all"; cmd: "toast"; text: string; tone?: "info" | "success" | "warn" };

export type AppTab = "radar" | "quests" | "vault";
