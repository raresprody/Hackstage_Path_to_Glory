import type { Tier, ZoneId } from "./types";

export const HASHTAG = "#Nibiru2026";
export const QR_TTL_MS = 5 * 60 * 1000; // QR-ul din wallet e valid 5 minute
export const FLASH_DURATION_MS = 30 * 60 * 1000;
export const BOT_MIN_VIEWS = 5000; // sub atât nu judecăm raportul
export const BOT_LIKE_RATIO = 0.02; // like-uri / vizualizări sub 2% = suspect
export const RISING_MAX_FOLLOWERS = 5000;
// Reper pentru reclame plătite (CPM). Estimare de lucru, se poate schimba din .env.
export const PAID_CPM_RON = Number(process.env.PAID_CPM_RON ?? 30);

// Același prag, premiu diferit pentru cine e acasă (bilete în loc de vouchere de bar).
export const TIERS: Tier[] = [
  { level: 1, views: 10_000, likes: 500, reward: "Voucher 50 RON mâncare / bar", valueRon: 50, rewardHome: "50% reducere la bilet", valueRonHome: 150 },
  { level: 2, views: 50_000, likes: 2_500, reward: "Merch oficial gratuit", valueRon: 120, rewardHome: "Bilet gratuit", valueRonHome: 300 },
  { level: 3, views: 200_000, likes: 10_000, reward: "VIP Backstage", valueRon: 600, rewardHome: "Abonament ediția următoare", valueRonHome: 900 },
];
export const TICKET_GATE = "Poarta principală · scanare la intrare";

export const ZONES: Record<ZoneId, { name: string; short: string }> = {
  mainstage: { name: "Mainstage Orbit", short: "Mainstage" },
  south_bar: { name: "South Bar Sector", short: "South Bar" },
  sponsor_arena: { name: "Sponsor Arena", short: "Sponsor Arena" },
  underground: { name: "Underground Stage (Stage B)", short: "Stage B" },
  food_court: { name: "Food Court & Chill Zone", short: "Food Court" },
  home: { name: "De acasă", short: "Acasă" },
};
