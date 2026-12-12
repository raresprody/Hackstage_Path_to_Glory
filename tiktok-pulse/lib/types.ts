// Schema comună pentru server (store) și cele 3 ecrane.

export type ZoneId = "mainstage" | "south_bar" | "sponsor_arena" | "underground" | "food_court" | "home";

export type Mode = "festival" | "home";

export interface User {
  id: string;
  mode: Mode; // la festival sau acasă
  handle: string; // fără @
  name: string;
  followers: number;
  avatar: string; // emoji, fără poze reale
  banned: boolean;
  banReason?: string;
  bannedAt?: number;
}

export type QuestKind = "daily" | "flash";
export type Audience = "festival" | "home" | "cross";

/** Prag pe vizualizări pentru un quest anume (ex. 1k → 40% la bilet). */
export interface Milestone {
  views: number;
  reward: string;
  valueRon: number;
  ticket: boolean;
}

export interface Quest {
  id: string;
  kind: QuestKind;
  audience: Audience;
  emoji: string;
  title: string;
  prompt: string;
  zone: ZoneId;
  reward: string; // ce primește omul, în cuvinte
  rewardRon: number; // costul estimat pentru organizator (pentru CPM)
  instant: boolean; // recompensa vine la trimitere (altfel: concurs sau praguri)
  milestones?: Milestone[];
  crossViews?: number; // „Send Me to Nibiru”: pragul colaborării
  multiplier: number; // 2 pentru flash quest
  slots?: number; // „primele 50”
  slotsUsed: number;
  startsAt: number;
  endsAt?: number; // doar flash
  active: boolean;
}

export type SubmissionStatus = "pending" | "approved" | "rejected";

export interface Submission {
  id: string;
  userId: string;
  questId: string;
  url: string;
  videoId: string;
  caption: string;
  partnerHandle?: string; // prietenul etichetat în quest-ul cross
  views: number;
  likes: number;
  viewsHourAgo: number; // pentru „Viral of the Hour”
  status: SubmissionStatus;
  isPublic: boolean; // false = șters sau privat pe TikTok
  botFlag: boolean;
  botReason?: string;
  source: "demo" | "tiktok-oembed"; // de unde am luat metadatele
  createdAt: number;
}

export type VoucherKind = "quest" | "tier1" | "tier2" | "tier3" | "milestone" | "cross";
export type VoucherStatus = "ready" | "active" | "redeemed" | "revoked" | "expired";

export interface Voucher {
  id: string;
  userId: string;
  submissionId: string;
  kind: VoucherKind;
  title: string;
  where: string;
  valueRon: number;
  ticket: boolean; // bilet sau reducere la bilet (pentru cei de acasă)
  key?: string; // evită dublarea premiilor pe praguri
  status: VoucherStatus;
  createdAt: number;
  activeUntil?: number; // QR valid 5 minute
  token?: string; // conținutul QR-ului, semnat HMAC
  redeemedAt?: number;
  revokedReason?: string;
}

export type TickerKind = "viral" | "flash" | "tier" | "ticket" | "ban" | "bot" | "submit" | "redeem" | "info";

export interface TickerEvent {
  id: string;
  ts: number;
  kind: TickerKind;
  text: string;
  public: boolean; // apare pe billboard
}

export interface Tier {
  level: 1 | 2 | 3;
  views: number;
  likes: number;
  reward: string;
  valueRon: number;
  rewardHome: string;
  valueRonHome: number;
}

export interface Metrics {
  organicViews: number;
  ugcVideos: number;
  vouchersRedeemed: number;
  vouchersIssued: number;
  rewardCostRon: number;
  cpmRon: number; // costul nostru la 1.000 de vizualizări
  paidCpmRon: number; // reper reclame plătite
  savingsRon: number;
  homeCreators: number;
  ticketsWon: number; // bilete / reduceri câștigate de cei de acasă
  ticketsConverted: number; // revendicate la poartă
}

export interface PublicState {
  now: number;
  version: number;
  hashtag: string;
  appUserId: string;
  homeUserId: string;
  source?: "demo" | "backend"; // de unde vin datele
  simTime?: string; // ora din festival, doar pe backend
  tiers: Tier[];
  users: User[];
  quests: Quest[];
  submissions: Submission[];
  vouchers: Voucher[];
  ticker: TickerEvent[];
  metrics: Metrics;
}
