/**
 * Nibiru Pulse: SINGURA sursă de date simulate pentru UI.
 *
 * - Formele respectă docs/DECISIONS.md: ID-urile zonelor (D1), reward_type (D2),
 *   voucherul V1.<device_id>.<payload> (D4), shown_at / redeem_at / stoc ≤ capacitatea liberă (brief).
 * - Componentele NU importă din acest fișier. Primesc totul prin props; paginile iau datele
 *   prin getPulseSnapshot() (și, mai târziu, usePulseLive() din web/data/usePulse.ts).
 *   Când web/lib are clientul API/WS (OPS), se schimbă doar acele funcții.
 * - Fără chei, fără semnături reale, fără logică de server. `sig` e un șir de formă, nu se verifică.
 * - Fără mărci terțe și fără handle-uri sociale reale: numele de mai jos sunt fictive.
 */

/* ---------- Tipuri (oglindesc contractul; se înlocuiesc cu web/lib/api-types.ts când există) ---------- */

export type ZoneId = "mainstage" | "south_bar" | "sponsor_arena" | "underground";
export type RewardType = "fasttrack" | "softdrink" | "credits" | "merch" | "discount";
export type ZoneLevel = "crowd" | "normal" | "free";

export interface Zone {
  id: ZoneId;
  name: string;
  kind: "stage" | "bar" | "activation";
  capacity: number; // oameni
  occupancy: number; // 0..1
  queue_minutes: number;
}

export interface Offer {
  offer_id: string; // [a-z0-9]{8}
  shown_at: ZoneId; // unde e coada (ecranul de lângă ea)
  redeem_at: ZoneId; // unde se folosește (zona liberă)
  reward_type: RewardType;
  title: string; // șablon fix (D12), majuscule în UI
  walk_minutes: number;
  stock: number; // ≤ capacitatea liberă din redeem_at
  stock_total: number;
  claim_until: number; // secunde Unix UTC
  expires_at: number; // secunde Unix UTC
  code: string; // codul uman de pe cotor
}

export interface Voucher {
  offer_id: string;
  device_id: string;
  claimed_at: number;
  qr: string; // V1.<device_id>.<payload>
}

export interface Quest {
  id: string;
  zone: ZoneId;
  title: string;
  task: string;
  hashtag: string;
  reward_credits: number;
}

export interface DecisionEntry {
  sim_time: string; // "22:40"
  from: ZoneId;
  to: ZoneId | null;
  text: string; // explicație scrisă de LLM în backend → doar în command center, sub titlul „Explicații generate de AI”
}

export type ScanOutcome = "valid" | "wrong_zone" | "used";

export interface ScanCase {
  outcome: ScanOutcome;
  title: string; // „VALID”, „ALTĂ ZONĂ”, „FOLOSIT”
  detail: string;
}

export interface Kpi {
  id: "saved_sales" | "queue_mainstage" | "sponsor_visits" | "forecast_error";
  label: string;
  value: string;
}

export interface PitchStep {
  id: number;
  title: string; // apare în bara Pitch Mode
  notes: string; // notițele vorbitorului (doar în panoul de pitch)
  target: "app" | "display" | "scanner" | "command" | "stage";
  action:
    | "none"
    | "claim"
    | "open_vault"
    | "flash_drop"
    | "scan_valid"
    | "scan_used"
    | "airplane_on"
    | "airplane_off"
    | "simulate_concert_end"
    | "reset";
}

export interface OnboardingStep {
  title: string;
  line: string; // un singur rând, 18px
}

export interface PulseSnapshot {
  now: number; // secunde Unix UTC (ancora demo-ului)
  sim_time: string;
  you_are_at: ZoneId;
  credits: number;
  next_reward: { label: string; at_credits: number };
  zones: Zone[];
  offer: Offer; // oferta principală: aceeași în hero, /app, bento, display, scanner, command center
  secondary_offer: Offer;
  walk_minutes: Partial<Record<`${ZoneId}>${ZoneId}`, number>>;
  quests: Quest[];
  decisions: DecisionEntry[];
  kpis: Kpi[];
  scanner: { zone: ZoneId; quota: number; cases: ScanCase[] };
  ticker: string[];
  onboarding: OnboardingStep[];
  pitch: PitchStep[];
}

/* ---------- Date ---------- */

const NOW = 1797107400; // ancoră fixă pentru demo (22:30 ora festivalului)
const DEVICE_ID = "dv7k2m9q";

export const ZONE_NAMES: Record<ZoneId, string> = {
  mainstage: "Nibiru Arena",
  south_bar: "HYPE",
  sponsor_arena: "Pavilionul partenerilor",
  underground: "Nibiru Central Stage",
};

export const REWARD_LABEL: Record<RewardType, string> = {
  fasttrack: "Fast-track",
  softdrink: "Răcoritoare gratuită",
  credits: "Credite",
  merch: "Merch",
  discount: "Reducere",
};

const zones: Zone[] = [
  { id: "mainstage", name: ZONE_NAMES.mainstage, kind: "stage", capacity: 32000, occupancy: 0.92, queue_minutes: 38 },
  { id: "south_bar", name: ZONE_NAMES.south_bar, kind: "bar", capacity: 4200, occupancy: 0.31, queue_minutes: 2 },
  { id: "sponsor_arena", name: ZONE_NAMES.sponsor_arena, kind: "activation", capacity: 6000, occupancy: 0.74, queue_minutes: 14 },
  { id: "underground", name: ZONE_NAMES.underground, kind: "stage", capacity: 5500, occupancy: 0.36, queue_minutes: 3 },
];

const offer: Offer = {
  offer_id: "lm40sb01",
  shown_at: "mainstage",
  redeem_at: "south_bar",
  reward_type: "discount",
  title: "−40% limonadă",
  walk_minutes: 2,
  stock: 38,
  stock_total: 60,
  claim_until: NOW + 90,
  expires_at: NOW + 630, // 10:30 rămase
  code: "PLS-8F2K-41",
};

const secondaryOffer: Offer = {
  offer_id: "ft23ug02",
  shown_at: "mainstage",
  redeem_at: "underground",
  reward_type: "fasttrack",
  title: "Fast-track Central Stage",
  walk_minutes: 3,
  stock: 12,
  stock_total: 60,
  claim_until: NOW + 90,
  expires_at: NOW + 512,
  code: "PLS-3UG7-12",
};

export function voucherFor(o: Offer, deviceId: string = DEVICE_ID): Voucher {
  const payload = `P1.${o.offer_id}.${o.shown_at}.${o.redeem_at}.${o.reward_type}.${o.claim_until}.${o.expires_at}.${o.stock}.mock-sig`;
  return { offer_id: o.offer_id, device_id: deviceId, claimed_at: NOW, qr: `V1.${deviceId}.${payload}` };
}

const snapshot: PulseSnapshot = {
  now: NOW,
  sim_time: "22:30",
  you_are_at: "mainstage",
  credits: 340,
  next_reward: { label: "merch", at_credits: 500 },
  zones,
  offer,
  secondary_offer: secondaryOffer,
  walk_minutes: {
    "mainstage>south_bar": 2,
    "mainstage>underground": 3,
    "mainstage>sponsor_arena": 4,
    "south_bar>sponsor_arena": 3,
    "sponsor_arena>underground": 2,
  },
  quests: [
    { id: "q-crowdcheck", zone: "underground", title: "Crowd check", task: "Un clip de 10 secunde din Central Stage", hashtag: "#NibiruPulse", reward_credits: 50 },
    { id: "q-squad", zone: "south_bar", title: "Squad la bar", task: "Voi trei la HYPE, un singur cadru", hashtag: "#PulseSquad", reward_credits: 80 },
    { id: "q-sunset", zone: "sponsor_arena", title: "Ora de aur", task: "Panorama festivalului din Pavilionul partenerilor", hashtag: "#PulseGolden", reward_credits: 60 },
  ],
  decisions: [
    { sim_time: "22:40", from: "mainstage", to: "south_bar", text: "Coada la Nibiru Arena ajunge la 41 de minute, HYPE e la 31%. −40% limonadă, 38 de locuri." },
    { sim_time: "22:31", from: "mainstage", to: "underground", text: "Central Stage începe la 23:00 și are loc. Fast-track pentru 60 de oameni." },
    { sim_time: "22:18", from: "sponsor_arena", to: null, text: "Peste 70% din capacitate, nicio ofertă." },
  ],
  kpis: [
    { id: "saved_sales", label: "Vânzări salvate din cozi", value: "4.180 lei" },
    { id: "queue_mainstage", label: "Coada la Nibiru Arena", value: "38 min" },
    { id: "sponsor_visits", label: "Vizite verificate la sponsor", value: "212" },
    { id: "forecast_error", label: "Eroarea prognozei la 20 min", value: "±6%" },
  ],
  scanner: {
    zone: "south_bar",
    quota: 20,
    cases: [
      { outcome: "valid", title: "Valid", detail: "−40% limonadă. Cota scanner-ului scade cu 1." },
      { outcome: "wrong_zone", title: "Altă zonă", detail: "Voucherul e pentru Nibiru Central Stage." },
      { outcome: "used", title: "Folosit", detail: "Scanat deja la 22:44 pe acest dispozitiv." },
    ],
  },
  ticker: [
    "Nibiru Arena · coadă 38 min",
    "HYPE · −40% limonadă",
    "Central Stage · fast-track",
    "Pavilionul partenerilor · 74% plin",
    "Quest nou la Central Stage · +50 credite",
  ],
  onboarding: [
    { title: "Vezi coada înainte să stai la ea", line: "Timpii de așteptare pe zone, live." },
    { title: "Mergi unde e loc", line: "Primești o ofertă pentru barul liber de lângă." },
    { title: "Arată QR-ul la bar", line: "Voucherul merge și fără semnal." },
  ],
  pitch: [
    { id: 1, target: "stage", action: "reset", title: "Coada de 40 de minute", notes: "Toată lumea a stat la coada de la bar în timp ce barul de alături era gol." },
    { id: 2, target: "command", action: "none", title: "Pulse vede cu 20 de minute înainte", notes: "Harta live: Nibiru Arena în magenta, HYPE în verde. Prognoza arată coada înainte să se formeze." },
    { id: 3, target: "display", action: "flash_drop", title: "Oferta apare lângă coadă", notes: "Ecranul de lângă coadă arată barul liber, drumul și un QR. Stocul nu trece de locurile libere." },
    { id: 4, target: "app", action: "claim", title: "Revendicare dintr-un tap", notes: "Cotorul se rupe, telefonul vibrează, stocul scade pe toate ecranele." },
    { id: 5, target: "app", action: "open_vault", title: "Voucherul stă în Vault", notes: "QR mare pe alb pentru barman, countdown live până la expirare." },
    { id: 6, target: "scanner", action: "airplane_on", title: "Barul pierde semnalul", notes: "Pornim modul avion pe scanner. Validarea continuă local." },
    { id: 7, target: "scanner", action: "scan_valid", title: "Validare offline", notes: "Semnătura se verifică pe telefon. Scanarea intră în coada de sincronizare." },
    { id: 8, target: "scanner", action: "scan_used", title: "Același voucher, a doua oară", notes: "Refuzat: deja folosit pe acest dispozitiv." },
    { id: 9, target: "scanner", action: "airplane_off", title: "Semnalul revine", notes: "Coada offline se golește în command center." },
    { id: 10, target: "command", action: "simulate_concert_end", title: "Final de concert", notes: "1.400 de oameni pleacă spre baruri. Sistemul mută oferta spre Central Stage. Vânzări salvate: +1.260 lei." },
  ],
};

/** Punctul unic de intrare pentru pagini. Întoarce o copie, ca UI-ul să poată muta starea local. */
export function getPulseSnapshot(): PulseSnapshot {
  return structuredClone(snapshot);
}

/** Starea după „Simulează final de concert la Nibiru Arena” (pasul 10 din pitch). */
export const CONCERT_END_PATCH = {
  zones: { mainstage: { occupancy: 0.98, queue_minutes: 46 }, underground: { occupancy: 0.22, queue_minutes: 1 } } as Partial<Record<ZoneId, Partial<Zone>>>,
  decision: {
    sim_time: "22:52",
    from: "mainstage",
    to: "underground",
    text: "Concertul se termină și vreo 1.400 de oameni pleacă spre baruri. Central Stage e la 22%. Fast-track și răcoritoare pentru 80 de oameni.",
  } satisfies DecisionEntry,
  saved_sales_delta_lei: 1260,
};

export const MOCK_DEVICE_ID = DEVICE_ID;

/* ---------- /app: harta 2.5D ----------
   Ecranul participantului folosește geometria din web/components/command-center/festival-map.ts.
   Zonele din D1 au un id pe hartă; restul zonelor de pe hartă sunt doar locale până se extinde D1. */

/** id-ul zonei din D1 -> id-ul zonei de pe hartă */
export const MAP_ZONE: Record<ZoneId, string> = {
  mainstage: "arena",
  south_bar: "hype",
  underground: "central",
  sponsor_arena: "parteneri",
};

export interface AppZone {
  map_id: string;
  name: string; // numele scurt, cum apare pe hartă
  occupancy: number; // 0..1
  queue_minutes: number;
}

/** Zonele arătate în tab-ul Zone, în ordinea în care le caută omul. */
export const APP_ZONES: AppZone[] = [
  { map_id: "arena", name: "Nibiru Arena", occupancy: 0.92, queue_minutes: 38 },
  { map_id: "hype", name: "HYPE", occupancy: 0.31, queue_minutes: 2 },
  { map_id: "central", name: "Nibiru Central Stage", occupancy: 0.36, queue_minutes: 3 },
  { map_id: "parteneri", name: "Pavilionul partenerilor", occupancy: 0.4, queue_minutes: 4 },
  { map_id: "piateta", name: "Piațeta și grădinile", occupancy: 0.5, queue_minutes: 6 },
  { map_id: "food", name: "Food street nord", occupancy: 0.7, queue_minutes: 14 },
  { map_id: "beraria", name: "Berăria și intrarea", occupancy: 0.62, queue_minutes: 9 },
  { map_id: "plaja", name: "Plaja și pontonul", occupancy: 0.25, queue_minutes: 2 },
];

/** Oferta din /app, în forma de care are nevoie ecranul. Vine din `offer` sau din canalul local al command center-ului. */
export interface AppOffer {
  offer_id: string;
  title: string;
  reward_type: string;
  from: string; // id pe hartă: unde e omul (shown_at)
  to: string; // id pe hartă: unde folosește voucherul (redeem_at)
  walk_minutes: number;
  stock: number;
  expires_at_ms: number;
  code: string;
}

/** Oferta demo pentru /app. Expirarea e relativă (secunde de la apariție), ca demo-ul să meargă oricând. */
export type DemoAppOffer = Omit<AppOffer, "expires_at_ms"> & { expires_in_s: number };

export const DEMO_APP_OFFER: DemoAppOffer = {
  offer_id: offer.offer_id,
  title: offer.title,
  reward_type: offer.reward_type,
  from: MAP_ZONE[offer.shown_at],
  to: MAP_ZONE[offer.redeem_at],
  walk_minutes: offer.walk_minutes,
  stock: offer.stock,
  expires_in_s: offer.expires_at - NOW, // 10:30
  code: offer.code,
};

/* ---------- /app: challenge-uri (quest-uri, T31) ----------
   Vin la fel ca ofertele: de la un punct de activare din festival, într-o zonă goală.
   Premiile sunt doar non-alcoolice. */

export interface AppChallenge {
  quest_id: string;
  title: string;
  prompt: string;
  hashtag: string;
  /** punctul de activare care trimite challenge-ul (numele zonei de pe hartă) */
  host: string;
  zone: string; // id pe hartă
  /** zona din /app (tab-ul Quests); lipsă = se deduce din zona de pe hartă */
  area?: string | null;
  reward_label: string;
  reward_type: string;
  slots_left: number;
  expires_at_ms: number;
}

export type DemoAppChallenge = Omit<AppChallenge, "expires_at_ms"> & { expires_in_s: number };

export const DEMO_APP_CHALLENGE: DemoAppChallenge = {
  quest_id: "q7k2m9xa",
  title: "Central Stage, la prima mână",
  prompt: "Filmează 10 secunde din fața scenei, cu sunetul serii, și pune hashtag-ul.",
  hashtag: "NibiruPulse",
  host: "Nibiru Central Stage",
  zone: "central",
  reward_label: "Răcoritoare din partea casei",
  reward_type: "softdrink",
  slots_left: 38,
  expires_in_s: 1800,
};

/** Un pass din Vault: voucher dintr-o ofertă sau premiu dintr-un challenge. */
export interface VaultEntry {
  id: string;
  kind: "offer" | "quest";
  title: string;
  to: string; // id pe hartă
  code: string;
  expires_at_ms: number | null;
  status: "ready" | "redeemed" | "revoked";
  /** ce se codifică în QR (voucherul semnat, când vine din web/lib) */
  qr: string;
}
