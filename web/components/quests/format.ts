// Ajutoare de afișare pentru ecranele de quest-uri TikTok (/billboard, /command-center/quests).
import { ZONE_NAMES } from "@/data/mockPulseData";

export const zoneName = (id: string) => ZONE_NAMES[id as keyof typeof ZONE_NAMES] ?? id;

export const profileUrl = (handle: string) => `https://www.tiktok.com/@${handle}`;

/** Reper pentru reclame plătite, ca să comparăm CPM-ul. Estimare de lucru. */
export const PAID_CPM_RON = 30;

export function compact(n: number) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1).replace(/\.0$/, "") + "M";
  if (n >= 10_000) return Math.round(n / 1000) + "k";
  if (n >= 1_000) return (n / 1000).toFixed(1).replace(/\.0$/, "") + "k";
  return String(Math.round(n));
}

/** Link de test pentru demo; ID-urile încep cu 7512 ca să se vadă că nu sunt reale. */
export function demoUrl(handle: string) {
  const digits = Array.from({ length: 15 }, () => Math.floor(Math.random() * 10)).join("");
  return `https://www.tiktok.com/@${handle}/video/7512${digits}`;
}
