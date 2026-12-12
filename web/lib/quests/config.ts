// Quest-uri TikTok: constante comune pentru /app, /billboard și /command-center/quests.
// Formele de date vin din docs/CONTRACTS.md, „Quest-uri și clipuri” (T31, T22).

export type ZoneId = "mainstage" | "south_bar" | "sponsor_arena" | "underground";

export const ZONES: Record<ZoneId, { name: string; short: string }> = {
  mainstage: { name: "Nibiru Arena", short: "Arena" },
  underground: { name: "Nibiru Central Stage", short: "Central Stage" },
  south_bar: { name: "HYPE și barurile din sud", short: "HYPE" },
  sponsor_arena: { name: "Pavilionul partenerilor", short: "Parteneri" },
};

export const ZONE_IDS = Object.keys(ZONES) as ZoneId[];

export function zoneName(id: string) {
  return ZONES[id as ZoneId]?.name ?? id;
}

/** Praguri duble (vizualizări + like-uri), ca să nu treacă boții. Doar afișate în /app, premiul îl dă organizatorul. */
export const TIERS = [
  { level: 1, views: 10_000, likes: 500, reward: "50 de credite la food court" },
  { level: 2, views: 50_000, likes: 2_500, reward: "Merch oficial gratuit" },
  { level: 3, views: 200_000, likes: 10_000, reward: "Upgrade VIP" },
] as const;

/** Reper pentru reclame plătite, ca să comparăm CPM-ul. Estimare de lucru. */
export const PAID_CPM_RON = 30;

export const REWARD_LABEL: Record<string, string> = {
  softdrink: "Răcoritoare",
  merch: "Merch",
  credits: "Credite",
};
