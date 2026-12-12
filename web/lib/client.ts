/** Client REST pentru backend-ul din ai/ (docs/CONTRACTS.md). */
import { API_URL, getAdminToken } from "./config";
import type {
  ClaimResponse, Clip, DecisionEntry, Health, ManualOffer, Offer, Quest, QuestCreate,
  State, Validation, ValidationResult, WalletItem, ZoneId,
} from "./types";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function call<T>(path: string, init: RequestInit & { admin?: boolean; timeoutMs?: number } = {}): Promise<T> {
  const { admin, timeoutMs = 8000, ...rest } = init;
  const headers = new Headers(rest.headers);
  if (rest.body) headers.set("content-type", "application/json");
  if (admin) {
    const t = getAdminToken();
    if (t) headers.set("x-pulse-admin", t);
  }
  const res = await fetch(API_URL + path, { ...rest, headers, signal: rest.signal ?? AbortSignal.timeout(timeoutMs) });
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail = typeof body.detail === "string" ? body.detail : JSON.stringify(body.detail ?? body);
    } catch {
      /* fără corp */
    }
    throw new ApiError(res.status, detail);
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}

const post = (body: unknown) => ({ method: "POST", body: JSON.stringify(body) });
const qs = (p: Record<string, string | number | boolean | undefined>) => {
  const e = Object.entries(p).filter(([, v]) => v !== undefined) as [string, string][];
  return e.length ? "?" + new URLSearchParams(e.map(([k, v]) => [k, String(v)])).toString() : "";
};

/* ---------- public ---------- */
export const getHealth = () => call<Health>("/health", { timeoutMs: 4000 });
export const getKeys = () => call<{ alg: string; public_key: string; ephemeral: boolean }>("/keys");
export const getState = () => call<State>("/state");
export const getOffers = (includeExpired = false) => call<Offer[]>("/offers" + qs({ include_expired: includeExpired || undefined }));
export const getOffer = (id: string) => call<Offer>(`/offers/${id}`);
/** Idempotent pe device. 409 = oferta s-a terminat (stoc sau timp). */
export const claimOffer = (id: string, deviceId: string) => call<ClaimResponse>(`/offers/${id}/claim`, post({ device_id: deviceId }));
export const postValidations = (items: Validation[]) => call<ValidationResult[]>("/validations", post({ items }));
export const getDecisions = () => call<DecisionEntry[]>("/decisions");
export const getQuests = (includeInactive = false) => call<Quest[]>("/quests" + qs({ include_inactive: includeInactive || undefined }));
export const getClips = (p: { status?: "approved" | "all" | "pending" | "rejected"; quest_id?: string; device_id?: string; limit?: number } = {}) =>
  call<Clip[]>("/clips" + qs(p));
/** 409 la link duplicat, quest încheiat sau cont blocat. */
export const submitClip = (questId: string, body: { device_id: string; handle: string; url: string }) =>
  call<Clip>(`/quests/${questId}/clips`, post(body));
export const getWallet = (deviceId: string) => call<WalletItem[]>(`/wallet/${deviceId}`);

/* ---------- admin (command center, header X-Pulse-Admin) ---------- */
const admin = (body?: unknown, method = "POST") => ({ method, admin: true, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
export const createOffer = (b: ManualOffer) => call<Offer>("/offers", admin(b));
export const stopOffer = (id: string) => call<unknown>(`/offers/${id}`, admin(undefined, "DELETE"));
export const simReset = () => call<unknown>("/sim/reset", admin({}));
export const simJump = (to: "start" | "headliner" | "underground_peak" | number) => call<unknown>("/sim/jump", admin({ to }));
export const simSpeed = (speed: number) => call<unknown>("/sim/speed", admin({ speed }));
export const simOverride = (zone: ZoneId, occupancy: number) => call<unknown>("/sim/override", admin({ zone, occupancy }));
export const setAutopilot = (on: boolean) => call<unknown>("/sim/autopilot", admin({ on }));
export const createQuest = (b: QuestCreate) => call<Quest>("/quests", admin(b));
export const stopQuest = (id: string) => call<unknown>(`/quests/${id}`, admin(undefined, "DELETE"));
export const approveClip = (id: string) => call<Clip>(`/clips/${id}/approve`, admin({}));
export const rejectClip = (id: string) => call<Clip>(`/clips/${id}/reject`, admin({}));
/** boost: adaugă `views` vizualizări cu 5% like-uri (scara de premii din /app) */
export const demoClip = (id: string, kind: "viral" | "bots" | "deleted" | "boost", views?: number) =>
  call<unknown>(`/clips/${id}/demo`, admin(views ? { kind, views } : { kind }));
