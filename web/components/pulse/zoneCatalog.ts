// Zonele din /app (tab-ul Quests) și maparea lor pe zonele D1 ale backend-ului.
// Quest-urile vin din backend (kind "daily": area, format_tag, mode, difficulty, milestones). Catalogul de mai jos e
// doar rezerva pentru modul demo (?demo=1 sau fără backend): aceleași texte și praguri ca în ai/pulse/quests.py.

import type { AppChallenge } from "@/data/mockPulseData";

export type AreaId = "entrance" | "main-stage" | "stage-b" | "food-court" | "chill-zone" | "home";
export type Difficulty = "easy" | "medium" | "hard";

export type Area = {
  id: AreaId;
  name: string;
  /** porecla zonei */
  nick: string;
  vibe: string;
  /** zona D1 unde se validează premiile */
  wire: "mainstage" | "underground" | "south_bar" | "sponsor_arena";
  icon: "stage" | "bass" | "food" | "chill" | "gate";
  /** unde se filmează, pe harta festivalului (festival-map.ts) */
  spot: string;
};

/** zonele festivalului, în ordinea din /app */
export const AREAS: Area[] = [
  { id: "entrance", name: "Intrare", nick: "First Impressions", vibe: "Hype", wire: "mainstage", icon: "gate", spot: "beraria" },
  { id: "main-stage", name: "Main Stage", nick: "The Chaos Core", vibe: "High Energy · Crowd", wire: "mainstage", icon: "stage", spot: "arena" },
  { id: "stage-b", name: "Stage B", nick: "The Hidden Bass", vibe: "Techno · Trap", wire: "underground", icon: "bass", spot: "central" },
  { id: "food-court", name: "Food Court", nick: "Fuel & Gossip", vibe: "Food · Social", wire: "south_bar", icon: "food", spot: "hype" },
  { id: "chill-zone", name: "Chill Zone", nick: "Side Quests & Easter Eggs", vibe: "Chill · Easter eggs", wire: "sponsor_arena", icon: "chill", spot: "parteneri" },
];

export const areaOf = (id: string | null | undefined) => AREAS.find((a) => a.id === id);

export const ZONE_BONUS_AT = 2;

export type Milestone = { views: number; min_likes: number; reward_label: string; reward_type: string; sponsor?: boolean };

export type ZoneQuest = AppChallenge & {
  area: AreaId;
  format_tag: string;
  mode: "festival" | "home";
  difficulty: Difficulty | null;
  milestones: Milestone[];
};
export type ClipState = "pending" | "approved" | "rejected";
/** cel mai bun clip al meu pe un quest */
export type QuestProgress = { status: ClipState; views: number; likes: number; unlocked: number[] };

/** id-ul din Vault al voucherului unei trepte (la fel ca în backend) */
export const milestoneId = (questId: string, step: number) => `${questId}-m${step}`;

/** treptele deblocate: vizualizări ȘI like-uri peste prag */
export const unlockedSteps = (ms: Milestone[], views: number, likes: number) =>
  ms.flatMap((m, i) => (views >= m.views && likes >= m.min_likes ? [i] : []));

type Step = [number, number, string, string, boolean?];
// Regula echipei: premii fără alcool și fără reduceri la bar.
export const LADDERS: Record<Difficulty | "home", Step[]> = {
  easy: [
    [0, 0, "Apă gratuită + 10 credite", "softdrink"],
    [5_000, 200, "Voucher mâncare 20 RON", "credits"],
    [25_000, 1_000, "Mocktail gratuit", "softdrink"],
    [100_000, 4_000, "Tricou oficial Nibiru", "merch"],
  ],
  medium: [
    [0, 0, "15 credite", "credits"],
    [5_000, 250, "Răcoritoare gratuită + Fast Lane la bar", "softdrink"],
    [25_000, 1_200, "Voucher 75 RON + apariție garantată pe Billboard", "credits"],
    [100_000, 5_000, "Hanorac merch + 150 RON credit pe brățară", "merch"],
  ],
  hard: [
    [0, 0, "Răcoritoare gratuită", "softdrink"],
    [10_000, 500, "100 RON credit + Skip-the-Line toată noaptea", "credits"],
    [50_000, 2_500, "Upgrade VIP în seara asta + Spotlight full-screen pe Billboard", "merch"],
    [150_000, 7_500, "Bilet GRATUIT ediția următoare + Marele premiu backstage", "ticket", true],
  ],
  home: [
    [0, 0, "Intrare la extragerea zilnică de bilete", "ticket"],
    [1_000, 50, "40% reducere la biletul de mâine", "ticket"],
    [15_000, 750, "Bilet GRATUIT mâine", "ticket"],
    [50_000, 2_500, "2 bilete GRATUITE (tu + un prieten)", "ticket"],
  ],
};

type Row = [AreaId, Difficulty | "home", string, string, string];
const CATALOG: Row[] = [
  ["entrance", "easy", "How I Entered vs. How I Left", "Before/After", "3 secunde la intrare, fresh, zicând „Diseară plec devreme” → tăietură bruscă la haosul de la 4 dimineața, la răsărit."],
  ["entrance", "easy", "Sneaker Evolution", "Visual Contrast", "Prim-plan cu adidașii curați la poartă, pe un sunet dramatic → tăietură la praful de după moshpit, la 3 dimineața."],
  ["main-stage", "easy", "1 Second Per Hour", "Montage", "Filmează o secundă în fiecare oră, de la 19:00 la 4:00, și arată toată transformarea nopții în 10 secunde."],
  ["chill-zone", "easy", "Battery 100% vs. 3%", "Relatable", "Telefonul la 100% și 0 poze la intrare → 5 secunde de montaj haotic → telefonul la 3% cu 200 de clipuri."],
  ["food-court", "easy", "Squad Roles in 10s", "Group Trend", "Câte 2 secunde cu fiecare prieten, cu eticheta lui pe ecran: „Dispare 3 ore”, „Mai face un rând”, „Fotograful”."],
  ["entrance", "medium", "Interview with “Future Me”", "Time Capsule", "La 20:00 pune-ți 3 întrebări pe cameră („Mai ai voce? Mai ai bani? L-am pierdut pe Alex?”). La 4:00 îți răspunzi singur."],
  ["main-stage", "medium", "Same Dance, 5 Locations", "Transition", "Același pas de 2 secunde în 5 locuri (poartă, coada la mâncare, Main Stage, Chill Zone, drumul spre casă), tăiat pe beat."],
  ["stage-b", "medium", "“Where Are You?” (WhatsApp POV)", "Comedy POV", "10 secunde în care îți cauți prietenul prin mulțime, cu mesajele reale peste: „Sunt lângă boxa din stânga” → „CARE STÂNGA?!”"],
  ["chill-zone", "medium", "Oscar Movie Trailer", "Cinematic", "5 momente banale (pahar gol, prieten obosit pe iarbă, coada la mâncare, lasere) în slow-motion, pe muzică de trailer epic."],
  ["food-court", "medium", "What Parents Think vs. Reality", "Plot Twist", "3 secunde în care bei liniștit apă plată la o masă → tăietură direct în mijlocul unui moshpit."],
  ["stage-b", "hard", "Pass the Beat (5 Strangers)", "Co-op Transition", "Un prieten începe o mișcare, apoi 4 necunoscuți o continuă exact, într-un singur clip fluid de 10 secunde."],
  ["main-stage", "hard", "One-Take: 20 High-Fives", "Action", "O singură dublă, fără tăieturi: alergi prin mulțime și încerci 20 de high-five-uri sau ciocniri de pahare în 15 secunde."],
  ["food-court", "hard", "Find Your Doppelgänger", "Scavenger Hunt", "Caută prin festival un necunoscut care seamănă cu tine (sau are exact aceeași ținută) și prinde reacția amândurora."],
  ["stage-b", "hard", "0 to 100 Crowd Hype", "Social Experiment", "Începe să dansezi singur într-un loc liber, cu textul „Hai să vedem câți se alătură în 15 secunde”, și filmează mulțimea care se strânge."],
  ["home", "home", "Stuck at Home POV", "Comedy POV", "Cel mai trist (sau amuzant) motiv pentru care ratezi Nibiru, pe sunetul oficial al festivalului."],
  ["home", "home", "Living Room Rave (Duet)", "Duet", "Duet cu drop-ul de la Main Stage: dansezi în pijama, în sufragerie, ca și cum ai fi în primul rând."],
  ["home", "home", "Boss/Parents Excuse Rehearsal", "Skit", "Repetă în oglindă cea mai convingătoare scuză ca să lipsești mâine de la job sau de la cursuri și să vii la Nibiru."],
];

/** quest-urile din modul demo; `zone` e id-ul de pe hartă, ca la challenge-uri */
export function demoZoneQuests(mapOf: (wire: string) => string, hostOf: (wire: string) => string): ZoneQuest[] {
  return CATALOG.map(([area, level, title, format_tag, prompt], i) => {
    const wire = areaOf(area)?.wire ?? "mainstage";
    const milestones = LADDERS[level].map(([views, min_likes, reward_label, reward_type, sponsor]) => ({ views, min_likes, reward_label, reward_type, sponsor }));
    return {
      quest_id: `demo${i}${area.replace("-", "")}`,
      title,
      prompt,
      hashtag: "NibiruPulse",
      host: hostOf(wire),
      zone: mapOf(wire),
      reward_label: milestones[0].reward_label,
      reward_type: milestones[0].reward_type,
      slots_left: 500,
      expires_at_ms: 0,
      area,
      format_tag,
      mode: area === "home" ? "home" : "festival",
      difficulty: level === "home" ? null : level,
      milestones,
    };
  });
}
