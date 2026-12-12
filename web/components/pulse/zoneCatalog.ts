// Zonele din /app (Festival Zones Explorer) și maparea lor pe zonele D1 ale backend-ului.
// Quest-urile vin din backend (kind "daily", câmpurile area și format_tag). Catalogul de mai jos e
// doar rezerva pentru modul demo (?demo=1 sau fără backend): aceleași texte ca în ai/pulse/quests.py.

import type { AppChallenge } from "@/data/mockPulseData";

export type AreaId = "main-stage" | "stage-b" | "food-court" | "chill-zone" | "entrance";

export type Area = {
  id: AreaId;
  name: string;
  /** porecla zonei */
  nick: string;
  vibe: string;
  /** zona D1 unde se validează premiile */
  wire: "mainstage" | "underground" | "south_bar" | "sponsor_arena";
  icon: "stage" | "bass" | "food" | "chill" | "gate";
};

export const AREAS: Area[] = [
  { id: "main-stage", name: "Main Stage", nick: "The Chaos Core", vibe: "High Energy · Crowd Moments", wire: "mainstage", icon: "stage" },
  { id: "stage-b", name: "Stage B", nick: "The Hidden Bass", vibe: "Techno · Trap", wire: "underground", icon: "bass" },
  { id: "food-court", name: "Food Court", nick: "Fuel & Gossip", vibe: "Food · Social", wire: "south_bar", icon: "food" },
  { id: "chill-zone", name: "Chill Zone", nick: "Side Quests & Easter Eggs", vibe: "Chill · Easter eggs", wire: "sponsor_arena", icon: "chill" },
  { id: "entrance", name: "Intrare", nick: "First Impressions", vibe: "Hype", wire: "mainstage", icon: "gate" },
];

export const areaOf = (id: string | null | undefined) => AREAS.find((a) => a.id === id);
/** flash-urile automate n-au zonă din /app: le punem pe prima zonă cu aceeași zonă D1 */
export const areaOfWire = (wire: string) => AREAS.find((a) => a.wire === wire)?.id ?? null;

export const ZONE_BONUS_AT = 2;

export type ZoneQuest = AppChallenge & { area: AreaId; format_tag: string };
export type ClipState = "pending" | "approved" | "rejected";

type Row = [AreaId, string, string, string, string, string];
// [zonă, titlu, format, prompt, tipul premiului, premiul]
const CATALOG: Row[] = [
  ["main-stage", "The 5-Second Crowd Choir", "Social Chaos", "Convinge cel puțin 5 necunoscuți din jurul tău să cânte sau să strige drop-ul următor, împreună, pe cameră.", "credits", "Skip-the-line la bar + puncte x2"],
  ["main-stage", "8 PM vs. 3 AM", "Plot Twist", "3 secunde la intrarea în Main Stage, fresh („diseară o iau ușor”), lipite de 3 secunde de haos la headliner.", "credits", "Credite la Food Court"],
  ["main-stage", "Shoulder POV Challenge", "Cinematic", "10 secunde de panoramare cinematică de pe umerii cuiva (sau hype pentru cineva de pe umeri), pe sunetul oficial Nibiru.", "softdrink", "Energizant gratuit"],
  ["stage-b", "The Bass Face Rating", "Reaction", "Filmează reacția prietenului tău la cel mai greu drop de la Stage B și dă-i notă de „bass face” de la 1 la 10, pe ecran.", "softdrink", "1+1 răcoritoare la barul Stage B"],
  ["stage-b", "Stranger Twin Handshake", "Co-op", "Găsește la Stage B un necunoscut cu aceeași culoare sau același accesoriu ca tine și inventați pe loc un salut de 5 secunde.", "softdrink", "2 răcoritoare, câte una pentru fiecare"],
  ["stage-b", "Underrated Gem", "FOMO", "15 secunde cu textul „Toți sunt la Main Stage, noi trăim aici”.", "credits", "Puncte Rising Star x3"],
  ["food-court", "The 10-Second Mic", "Street Interview", "Întreabă 3 necunoscuți care mănâncă sau stau la coadă: „Ce scuză ai dat ca să fii aici?”", "credits", "20% la food truck, în credite"],
  ["food-court", "Bartender's Choice Roulette", "Taste Test", "Cere barmanului o băutură surpriză fără alcool (sau alege o gustare la întâmplare) și filmează prima reacție, nefiltrată.", "credits", "Apă + 25 RON credite la 5k vizualizări"],
  ["food-court", "Billboard Flex", "Meta", "Filmează-te arătând spre billboard-ul Nibiru din Food Court și reacționând la creatorul de pe locul 1.", "credits", "Credite la bar, pe loc"],
  ["chill-zone", "The Neon Cap Easter Egg", "Scavenger Hunt", "Găsește omul de staff cu șapcă neon de lângă zona partenerilor, șoptește-i parola „PULSE” și filmează-i reacția.", "merch", "Mocktail de la partener sau merch"],
  ["chill-zone", "Rate My Festival Fit", "Fit Check", "Roagă 3 oameni de pe fotolii să-ți noteze sincer ținuta de la 1 la 10, în 15 secunde.", "softdrink", "Înghețată sau iced coffee"],
  ["chill-zone", "2-Minute Recharge", "Relatable POV", "Un edit dramatic de „personaj principal care se odihnește între bătălii”, întins în Chill Zone, cu haosul festivalului în spate.", "merch", "Încărcare telefon + 10% la merch"],
  ["entrance", "The Gate Transition", "Transition", "Bate din palme în fața porților, în haine normale, apoi tranziție direct înăuntru, în ținută de festival.", "softdrink", "Răcoritoare de bun venit"],
  ["entrance", "Squad Introductions", "Group Trend", "15 secunde de prezentare rapidă a gașcii: fiecare primește un rol de festival („cel care își pierde telefonul”, „DJ-ul”, „mama grupului”).", "softdrink", "Voucher de grup: 4 răcoritoare la preț de 3"],
];

/** quest-urile din modul demo; `zone` e id-ul de pe hartă, ca la challenge-uri */
export function demoZoneQuests(mapOf: (wire: string) => string, hostOf: (wire: string) => string): ZoneQuest[] {
  return CATALOG.map(([area, title, format_tag, prompt, reward_type, reward_label], i) => {
    const wire = areaOf(area)!.wire;
    return {
      quest_id: `demo-${area}-${i}`,
      title,
      prompt,
      hashtag: "NibiruPulse",
      host: hostOf(wire),
      zone: mapOf(wire),
      reward_label,
      reward_type,
      slots_left: 500,
      expires_at_ms: 0,
      area,
      format_tag,
    };
  });
}
