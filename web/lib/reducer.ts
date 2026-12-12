/**
 * Starea live a ecranelor, construită din mesajele WS (D7). Pură: fără rețea, fără React.
 * Aceeași funcție primește și mesajele din reluarea offline (scenario.ts), deci ecranele
 * nu știu dacă sunt pe backend sau pe demo.
 */
import type { Clip, DecisionEntry, Offer, PulseMessage, Quest, State, ValidationResult, ZoneId } from "./types";

export type Source = "connecting" | "live" | "demo";

export interface PulseView {
  source: Source;
  /** true când WS-ul e conectat sau demo-ul rulează */
  connected: boolean;
  state: State | null;
  decisions: DecisionEntry[]; // cel mai nou primul
  clips: Clip[]; // aprobate, pentru billboard
  validations: (ValidationResult & { zone: ZoneId; ts: number })[]; // cele mai noi primele
  /** cheia publică cu care se verifică voucherele (backend sau scenariul de demo) */
  publicKey: string | null;
}

export const emptyView = (source: Source = "connecting"): PulseView => ({
  source, connected: false, state: null, decisions: [], clips: [], validations: [], publicKey: null,
});

const MAX_DECISIONS = 120;
const MAX_VALIDATIONS = 60;

const upsert = <T, K extends keyof T>(list: T[], item: T, key: K): T[] => {
  const i = list.findIndex((x) => x[key] === item[key]);
  if (i < 0) return [...list, item];
  const next = list.slice();
  next[i] = { ...list[i], ...item };
  return next;
};

const withState = (v: PulseView, f: (s: State) => Partial<State>): PulseView =>
  v.state ? { ...v, state: { ...v.state, ...f(v.state) } } : v;

export function reduce(v: PulseView, m: PulseMessage): PulseView {
  switch (m.type) {
    case "state":
      return { ...v, state: m.data };
    case "offer.created":
    case "offer.rotated":
      return withState(v, (s) => ({ offers: upsert<Offer, "offer_id">(s.offers, m.data, "offer_id") }));
    case "offer.expired":
      return withState(v, (s) => ({ offers: s.offers.filter((o) => o.offer_id !== m.data.offer_id) }));
    case "decision":
      return v.decisions.some((d) => d.id === m.data.id) ? v : { ...v, decisions: [m.data, ...v.decisions].slice(0, MAX_DECISIONS) };
    case "decision.explained":
      return {
        ...v,
        decisions: v.decisions.map((d) => (d.id === m.data.id ? { ...d, ai_text: m.data.ai_text, ai_model: m.data.ai_model } : d)),
      };
    case "quest.created":
      return withState(v, (s) => ({ quests: upsert<Quest, "quest_id">(s.quests ?? [], m.data, "quest_id") }));
    case "quest.expired":
      return withState(v, (s) => ({ quests: (s.quests ?? []).filter((q) => q.quest_id !== m.data.quest_id) }));
    case "clip.created":
      return v; // în moderare, nu intră pe billboard
    case "clip.approved":
      return { ...v, clips: upsert<Clip, "clip_id">(v.clips, m.data, "clip_id").sort((a, b) => b.views - a.views) };
    case "clip.flagged":
      return { ...v, clips: v.clips.filter((c) => c.clip_id !== m.data.clip_id) };
    case "clips.views": {
      const by = new Map(m.data.clips.map((c) => [c.clip_id, c]));
      return { ...v, clips: v.clips.map((c) => ({ ...c, ...(by.get(c.clip_id) ?? {}) })).sort((a, b) => b.views - a.views) };
    }
    case "validation":
      return { ...v, validations: [{ ...m.data, ts: m.ts }, ...v.validations].slice(0, MAX_VALIDATIONS) };
    case "sim.reset":
      return { ...v, decisions: [], clips: [], validations: [] };
    case "wallet.reward":
      return v; // îl preia vault.ts pentru telefonul cu device_id-ul lui
    default:
      return v;
  }
}

/* ---------- selectori folosiți de ecrane ---------- */

export const zoneById = (v: PulseView, id: ZoneId) => v.state?.zones.find((z) => z.id === id);
/** Oferta de pe ecranul de lângă coada din `zone` (cel mult una, conform contractului). */
export const offerShownAt = (v: PulseView, zone: ZoneId) => v.state?.offers.find((o) => o.shown_at === zone) ?? null;
export const offersRedeemAt = (v: PulseView, zone: ZoneId) => v.state?.offers.filter((o) => o.redeem_at === zone) ?? [];
export const kpi = (v: PulseView, id: string) => v.state?.kpis.find((k) => k.id === id);
export const walkMinutes = (v: PulseView, from: ZoneId, to: ZoneId) => v.state?.walk_minutes[`${from}>${to}`];
