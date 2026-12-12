// Ajutoare de afișare pentru ecranele de challenge-uri video (/billboard, /command-center/quests).
import { ZONE_NAMES } from "@/data/mockPulseData";

export const zoneName = (id: string) => ZONE_NAMES[id as keyof typeof ZONE_NAMES] ?? id;

/** QR-ul de pe billboard duce în Pulse, la challenge-uri: niciun link spre profiluri de pe rețele reale. */
export const profileUrl = (handle: string) => `${typeof window === "undefined" ? "" : window.location.origin}/app#creator=${encodeURIComponent(handle)}`;

/** Reper pentru reclame plătite, ca să comparăm CPM-ul. Estimare de lucru. */
export const PAID_CPM_RON = 30;

export function compact(n: number) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1).replace(/\.0$/, "") + "M";
  if (n >= 10_000) return Math.round(n / 1000) + "k";
  if (n >= 1_000) return (n / 1000).toFixed(1).replace(/\.0$/, "") + "k";
  return String(Math.round(n));
}

/** Link de test pentru demo, pe un domeniu rezervat pentru exemple (nu duce nicăieri). */
export function demoUrl(handle: string) {
  const digits = Array.from({ length: 12 }, () => Math.floor(Math.random() * 10)).join("");
  return `https://clips.example/${handle}/${digits}`;
}
