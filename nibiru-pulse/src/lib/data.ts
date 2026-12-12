import type { PulseState, Sector, SectorId, Submission } from "./types";
import { uid } from "./util";

export const SECTOR_META: Record<SectorId, { x: number; y: number; w: number; h: number; color: string }> = {
  mainstage: { x: 16, y: 6, w: 68, h: 32, color: "#C1A5FC" },
  southbar: { x: 10, y: 60, w: 36, h: 30, color: "#FFA0D1" },
  sponsor: { x: 56, y: 48, w: 36, h: 24, color: "#BCE7FF" },
  underground: { x: 56, y: 76, w: 36, h: 16, color: "#DDBB63" },
};

export const INITIAL_SECTORS: Sector[] = [
  { id: "mainstage", name: "Mainstage Orbit", tag: "Headliner Stage", kind: "stage", density: 68, queueMin: 9, capacity: 32000 },
  { id: "southbar", name: "South Bar Sector", tag: "F&B Hub", kind: "bar", density: 44, queueMin: 6, capacity: 4200 },
  { id: "sponsor", name: "Sponsor Arena", tag: "BCR / Red Bull", kind: "brand", density: 52, queueMin: 4, capacity: 6000 },
  { id: "underground", name: "Underground Stage", tag: "Global Records", kind: "stage", density: 47, queueMin: 3, capacity: 5500 },
];

export const SCENARIOS: Record<string, { label: string; hint: string; density: Record<SectorId, number> }> = {
  normal: {
    label: "Normal Flow",
    hint: "Distribuție echilibrată, early evening",
    density: { mainstage: 68, southbar: 44, sponsor: 52, underground: 47 },
  },
  rush: {
    label: "Headliner Rush",
    hint: "Mainstage 92% • South Bar 14%",
    density: { mainstage: 92, southbar: 14, sponsor: 38, underground: 31 },
  },
  dip: {
    label: "Sponsor Arena Dip",
    hint: "Sponsor Arena coboară la 19%",
    density: { mainstage: 74, southbar: 51, sponsor: 19, underground: 58 },
  },
};

export const CREATORS = [
  "@andreea.vibes", "@mihai.on.tour", "@ioana_dances", "@vladthebeat", "@bianca.festival",
  "@costi_pov", "@raluca.moves", "@darius.drops", "@ela.nibiru", "@tudor.techno",
  "@sabina.sunset", "@radu.ravelog", "@cami.outfits", "@alexpov.ro", "@denisa.wave",
];

export const GR_TRACKS = [
  "Nibiru Nights (Remix)",
  "Litoral 3AM",
  "Cosmic Costinești",
  "Orbit (Club Edit)",
];

export const QUEST_SEED = [
  {
    id: "q-outfit",
    title: "Nibiru Outfit Transition",
    description: "Tranziție de outfit pe sunetul oficial Global Records „Nibiru Nights (Remix)” + #NibiruPulse",
    sound: "Nibiru Nights (Remix)",
    hashtag: "#NibiruPulse",
    reward: 250,
  },
  {
    id: "q-energy",
    title: "Crowd Energy Check",
    description: "POV de 10 secunde din Underground Stage sau Sponsor Arena",
    sound: "Litoral 3AM",
    hashtag: "#NibiruPulse #CrowdCheck",
    reward: 200,
  },
  {
    id: "q-squad",
    title: "Squad Roll Call",
    description: "Dă tag la 2 prieteni care vin la Nibiru",
    sound: "Cosmic Costinești",
    hashtag: "#NibiruSquad",
    reward: 150,
  },
];

export const STORE_ITEMS = [
  { id: "drink", title: "Free Drink Voucher", subtitle: "Orice băutură la orice bar", cost: 200, ron: 35, sectorId: "southbar" as const },
  { id: "merch", title: "Global Records Merch Drop", subtitle: "Tricou ediție limitată Nibiru", cost: 350, ron: 90, sectorId: "underground" as const },
  { id: "vip", title: "VIP Fast-Track Entry", subtitle: "Intrare pe banda VIP, o dată", cost: 400, ron: 120, sectorId: "mainstage" as const },
];

function seedSubmissions(now: number): Submission[] {
  const rows: Array<[string, string, number, number]> = [
    ["@andreea.vibes", "Nibiru Outfit Transition", 48200, 4],
    ["@vladthebeat", "Crowd Energy Check", 22950, 9],
    ["@ioana_dances", "Nibiru Outfit Transition", 61300, 14],
    ["@costi_pov", "Crowd Energy Check", 9400, 21],
    ["@bianca.festival", "Squad Roll Call", 5120, 26],
    ["@darius.drops", "Nibiru Outfit Transition", 17800, 33],
  ];
  return rows.map(([handle, questTitle, views, minAgo], i) => ({
    id: uid("sub"),
    handle,
    questTitle,
    views,
    url: `https://www.tiktok.com/${handle}/video/73920${18450 + i * 7}`,
    at: now - minAgo * 60_000,
    seed: true,
    sound: questTitle.includes("Outfit") ? GR_TRACKS[0] : questTitle.includes("Energy") ? GR_TRACKS[1] : GR_TRACKS[2],
  }));
}

export function createInitialState(): PulseState {
  const now = Date.now();
  return {
    v: 3,
    rev: 1,
    user: { nickname: "Alex", citizenNo: 4092, balance: 150 },
    sectors: INITIAL_SECTORS.map((s) => ({ ...s })),
    scenario: "normal",
    targets: { ...SCENARIOS.normal.density },
    boost: { mainstage: 0, southbar: 0, sponsor: 0, underground: 0 },
    lastDropAt: { mainstage: 0, southbar: 0, sponsor: 0, underground: 0 },
    autopilot: true,
    liveSim: true,
    drops: [],
    passes: [],
    quests: QUEST_SEED.map((q) => ({ ...q, status: "open" as const })),
    submissions: seedSubmissions(now),
    redemptions: [],
    agentLog: [
      { id: uid("log"), at: now - 90_000, level: "info", text: "Pulse Yield Agent online. Monitorizez 4 sectoare la 1 Hz." },
      { id: uid("log"), at: now - 60_000, level: "info", text: "Prag declanșare: densitate < 30% • marjă minimă protejată: 38%." },
    ],
    scanner: { airplane: false, redeemedNonces: [], queue: [], lastResult: null, history: [] },
    baseline: {
      revenue: 14850,
      views: 428500,
      videos: 142,
      redemptionsBySector: { mainstage: 41, southbar: 118, sponsor: 63, underground: 37 },
    },
  };
}
