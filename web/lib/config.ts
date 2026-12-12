/**
 * Unde e backend-ul. Pe Vercel: NEXT_PUBLIC_PULSE_API = URL-ul fix de pe Railway (T10).
 * NEXT_PUBLIC_PULSE_MODE: "auto" (implicit: live, cu trecere pe demo dacă backend-ul nu răspunde),
 * "live" (fără fallback) sau "demo" (doar scenariul offline, D9).
 * Override din URL: ?demo=1 sau ?live=1 (util la prezentare).
 */
export type Mode = "auto" | "live" | "demo";

export const API_URL = (process.env.NEXT_PUBLIC_PULSE_API ?? "http://localhost:8000").replace(/\/$/, "");
export const WS_URL = API_URL.replace(/^http/, "ws") + "/ws";
export const SCENARIO_URL = "/demo/scenario.json";

export function configuredMode(): Mode {
  if (typeof window !== "undefined") {
    const q = new URLSearchParams(window.location.search);
    if (q.get("demo") === "1") return "demo";
    if (q.get("live") === "1") return "live";
  }
  const m = process.env.NEXT_PUBLIC_PULSE_MODE;
  return m === "live" || m === "demo" ? m : "auto";
}

/**
 * Token-ul de admin nu intră niciodată în bundle (NEXT_PUBLIC_* e public).
 * Operatorul îl introduce o dată în command center; stă în localStorage pe laptopul lui.
 */
const ADMIN_KEY = "pulse:admin-token";
export function getAdminToken(): string | null {
  try {
    return typeof window === "undefined" ? null : localStorage.getItem(ADMIN_KEY);
  } catch {
    return null;
  }
}
export function setAdminToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(ADMIN_KEY, token);
    else localStorage.removeItem(ADMIN_KEY);
  } catch {
    /* Safari privat */
  }
}
