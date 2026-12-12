/**
 * Seara offline (D9) din web/public/demo/scenario.json, transformată în aceleași mesaje WS
 * ca de la backend. Pură: primește JSON-ul deja încărcat.
 */
import type { Clip, DecisionEntry, Kpi, Offer, PulseMessage, Quest, State, Zone, ZoneId } from "./types";

type Row = [ZoneId, number, number, number, Zone["level"], number];

export interface Scenario {
  version: number;
  seed: number;
  public_key_b64u: string;
  zone_fields: string[];
  zones: { id: ZoneId; name: string; kind: Zone["kind"]; capacity: number }[];
  walk_minutes: Record<string, number>;
  frames: { m: number; t: string; zones: Row[]; kpis: Record<string, number>; offers: string[]; quests: string[]; forecast: Record<ZoneId, [number, number]> }[];
  offers: (Offer & { from_minute: number; to_minute: number })[];
  quests: (Quest & { from_minute: number; to_minute: number })[];
  clips: (Clip & { from_minute: number })[];
  decisions: DecisionEntry[];
}

const KPI_META: Record<string, [string, string]> = {
  saved_sales: ["Vânzări salvate din cozi", "RON"],
  queue_mainstage: ["Coada la Mainstage", "min"],
  sponsor_visits: ["Vizite la Sponsor Arena", "oameni"],
  abandoned: ["Au renunțat la coadă", "oameni"],
  claims: ["Oferte revendicate", "vouchere"],
  quest_visits: ["Oameni aduși de quest-uri în zonele goale", "oameni"],
  ugc_clips: ["Clipuri aprobate", "clipuri"],
  ugc_views: ["Vizualizări (simulate)", "vizualizări"],
  ugc_cpm: ["Cost la 1.000 de vizualizări", "RON"],
  forecast_error: ["Eroarea prognozei cozii la 15 min", "min"],
};

const omit = (x: object, keys: string[]) => Object.fromEntries(Object.entries(x).filter(([k]) => !keys.includes(k)));

const minuteOf = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return ((h - 18 + 24) % 24) * 60 + m;
};

export function frameIndex(sc: Scenario, minute: number): number {
  return Math.max(0, Math.min(sc.frames.length - 1, sc.frames.findIndex((f) => f.m >= minute)));
}

export function stateAt(sc: Scenario, i: number, now: number, speed: number): State {
  const f = sc.frames[i];
  const meta = new Map(sc.zones.map((z) => [z.id, z]));
  const offers = new Map(sc.offers.map((o) => [o.offer_id, o]));
  const quests = new Map(sc.quests.map((q) => [q.quest_id, q]));
  const zones = f.zones.map(([id, occupancy, people, queue_minutes, level, abandoned]) => {
    const z = meta.get(id)!;
    return {
      id, name: z.name, kind: z.kind, capacity: z.capacity, occupancy, people, queue_minutes, level, abandoned,
      queue_length: 0, served_per_min: 0, revenue_ron: 0,
    } as Zone;
  });
  const kpis = Object.entries(f.kpis).map(([id, value]) => ({ id, value, label: KPI_META[id]?.[0] ?? id, unit: KPI_META[id]?.[1] ?? "" }) as Kpi);
  const strip = (x: object): unknown => omit(x, ["from_minute", "to_minute"]);
  return {
    now, sim_time: f.t, sim_minute: f.m, speed, running: true, zones,
    // orele ofertelor din înregistrare nu au sens acum: le punem pe ceasul demo-ului (sfârșitul ofertei = to_minute)
    offers: f.offers
      .map((id) => offers.get(id))
      .filter(Boolean)
      .map((o) => {
        const end = (o as { to_minute?: number }).to_minute;
        const left = end === undefined ? 900 : Math.max(60, ((end - f.m) * 60) / Math.max(1, speed));
        return { ...(strip(o!) as Offer), claim_until: Math.floor(now + 30), expires_at: Math.floor(now + left) };
      }),
    quests: f.quests.map((id) => quests.get(id)).filter(Boolean).map((q) => strip(q!) as Quest),
    kpis,
    walk_minutes: sc.walk_minutes,
    forecast: Object.entries(f.forecast).map(([zone, [q, o]]) => ({ zone, queue_15: q, queue_30: q, occupancy_15: o, occupancy_30: o })),
  } as State;
}

/** Mesajele care apar la trecerea de la cadrul `prev` la `i` (decizii, clipuri, oferte, quest-uri). */
export function messagesBetween(sc: Scenario, prev: number, i: number, now: number, speed: number): PulseMessage[] {
  const from = prev < 0 ? -1 : sc.frames[prev].m;
  const to = sc.frames[i].m;
  const out: PulseMessage[] = [];
  const state = stateAt(sc, i, now, speed);
  out.push({ type: "state", ts: now, data: state });
  const before = prev < 0 ? new Set<string>() : new Set(sc.frames[prev].offers);
  for (const o of state.offers) if (!before.has(o.offer_id)) out.push({ type: "offer.created", ts: now, data: o });
  for (const d of sc.decisions) {
    const m = minuteOf(d.sim_time);
    if (m > from && m <= to) out.push({ type: "decision", ts: now, data: d });
  }
  for (const c of sc.clips) if (c.from_minute > from && c.from_minute <= to) {
    out.push({ type: "clip.approved", ts: now, data: omit(c, ["from_minute"]) as Clip });
  }
  return out;
}

/** La un salt (pornire, jump) ecranele primesc tot istoricul până la minutul respectiv. */
export function seekMessages(sc: Scenario, i: number, now: number, speed: number): PulseMessage[] {
  return [{ type: "sim.reset", ts: now, data: { sim_time: sc.frames[i].t } } as PulseMessage, ...messagesBetween(sc, -1, i, now, speed)];
}
