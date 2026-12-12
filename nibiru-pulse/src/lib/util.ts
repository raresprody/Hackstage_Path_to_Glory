export function uid(prefix = "id"): string {
  const rnd = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}${rnd}`;
}

export function randomHex(bytes = 8): string {
  const arr = new Uint8Array(bytes);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < bytes; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
}

export const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

export const fmtInt = (n: number) => Math.round(n).toLocaleString("ro-RO");

export const fmtRon = (n: number) => `${Math.round(n).toLocaleString("ro-RO")} RON`;

export function fmtCountdown(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  if (s >= 3600) return `${Math.floor(s / 3600)}h ${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}m`;
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export function fmtClock(ts: number): string {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:${String(d.getSeconds()).padStart(2, "0")}`;
}

export function timeAgo(ts: number, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - ts) / 1000));
  if (s < 60) return `acum ${s}s`;
  const m = Math.round(s / 60);
  if (m < 60) return `acum ${m} min`;
  return `acum ${Math.round(m / 60)} h`;
}

export function densityLevel(d: number): { label: string; color: string; tw: string } {
  if (d < 40) return { label: "Chill", color: "#74CA3B", tw: "text-emerald-400" };
  if (d <= 75) return { label: "Active", color: "#DDBB63", tw: "text-amber-400" };
  return { label: "Congested", color: "#FF6A6A", tw: "text-red-400" };
}

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}
