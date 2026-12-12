import type { Quest, Submission, TickerEvent, User, Voucher } from "./types";
import { FLASH_DURATION_MS, HASHTAG, TICKET_GATE } from "./config";

// Toți creatorii sunt fictivi. Fără nume sau conturi reale.
export const APP_USER_ID = "u1"; // telefonul din demo, modul „La festival”
export const HOME_USER_ID = "u6"; // același telefon, modul „Acasă”

export interface SeedData {
  users: User[];
  quests: Quest[];
  submissions: Submission[];
  vouchers: Voucher[];
  ticker: TickerEvent[];
}

const MIN = 60_000;

export function buildSeed(now = Date.now()): SeedData {
  const users: User[] = [
    // la festival
    { id: "u1", mode: "festival", handle: "andreea.vibes", name: "Andreea", followers: 2_340, avatar: "🌊", banned: false },
    { id: "u2", mode: "festival", handle: "alex_m", name: "Alex M.", followers: 18_200, avatar: "🔥", banned: false },
    { id: "u3", mode: "festival", handle: "ioana.wav", name: "Ioana", followers: 42_600, avatar: "🎧", banned: false },
    { id: "u4", mode: "festival", handle: "radu.drops", name: "Radu", followers: 3_120, avatar: "⚡", banned: false },
    { id: "u5", mode: "festival", handle: "mihai.costinesti", name: "Mihai", followers: 880, avatar: "🏖️", banned: false },
    // acasă
    { id: "u6", mode: "home", handle: "maria.home", name: "Maria", followers: 1_280, avatar: "🛋️", banned: false },
    { id: "u7", mode: "home", handle: "bia.sunset", name: "Bia", followers: 4_710, avatar: "🌅", banned: false },
    { id: "u8", mode: "home", handle: "vlad.din.sufragerie", name: "Vlad", followers: 640, avatar: "📺", banned: false },
    // conturi-problemă pentru demo-ul anti-fraudă
    { id: "u9", mode: "festival", handle: "clickfarm.ro", name: "Click Farm", followers: 610, avatar: "🤖", banned: false },
    {
      id: "u10", mode: "festival", handle: "fake.flex", name: "Flex", followers: 1_430, avatar: "👻", banned: true,
      banReason: "Post & Delete: video șters după primirea voucherului", bannedAt: now - 47 * MIN,
    },
  ];

  const day = { startsAt: now - 6 * 60 * MIN, active: true, slotsUsed: 0, multiplier: 1, kind: "daily" as const };
  const quests: Quest[] = [
    {
      ...day, id: "q-flash-b", kind: "flash", audience: "festival", emoji: "⚡", title: "Primele 50 de TikTok-uri la Stage B",
      prompt: "Stage B e aproape goală. Filmează setul de acum și ia puncte duble.",
      zone: "underground", reward: "2x puncte + bere fără alcool gratuită", rewardRon: 12, instant: true, multiplier: 2,
      slots: 50, slotsUsed: 17, startsAt: now - 8 * MIN, endsAt: now - 8 * MIN + FLASH_DURATION_MS,
    },
    // ---- la festival ----
    {
      ...day, id: "q-twin", audience: "festival", emoji: "👯", title: "Stranger Twin",
      prompt: "Găsește un străin cu aceeași culoare sau același accesoriu ca tine și filmați 5 secunde de handshake sau dans.",
      zone: "mainstage", reward: "2 băuturi răcoritoare gratuite (câte una)", rewardRon: 14, instant: true,
    },
    {
      ...day, id: "q-8vs3", audience: "festival", emoji: "🌙", title: "8 PM vs. 3 AM",
      prompt: "3 secunde cu „plec devreme azi” la 8 seara, apoi 3 secunde de haos la 3 dimineața.",
      zone: "food_court", reward: "15% reducere la Food Court", rewardRon: 10, instant: true,
    },
    {
      ...day, id: "q-mic", audience: "festival", emoji: "🎤", title: "10-Second Mic",
      prompt: "Întreabă 3 străini: „Ce scuză ai folosit ca să ajungi aici?”",
      zone: "south_bar", reward: "Apă gratuită + 2x puncte în clasament", rewardRon: 5, instant: true, multiplier: 2,
    },
    {
      ...day, id: "q-egg", audience: "festival", emoji: "🧢", title: "Sponsor Easter Egg",
      prompt: "Găsește omul de staff cu șapca neon din Sponsor Arena, spune-i „PULSE” și filmează-i reacția.",
      zone: "sponsor_arena", reward: "Mocktail gratuit de la sponsor", rewardRon: 15, instant: true,
    },
    // ---- acasă ----
    {
      ...day, id: "q-home-pov", audience: "home", emoji: "🥲", title: "Stuck at Home POV",
      prompt: "Cel mai trist sau cel mai amuzant motiv pentru care ratezi Nibiru, pe sunetul oficial al festivalului.",
      zone: "home", reward: "Top 3 pe zi câștigă bilet gratuit pentru mâine", rewardRon: 0, instant: false,
    },
    {
      ...day, id: "q-rave", audience: "home", emoji: "🪩", title: "Living Room Rave (Duet)",
      prompt: "Fă duet cu drop-ul oficial de pe Main Stage, dansând în pijama.",
      zone: "home", reward: "40% la bilet la 1k vizualizări · bilet gratuit la 15k", rewardRon: 0, instant: false,
      milestones: [
        { views: 1_000, reward: "40% reducere la bilet", valueRon: 120, ticket: true },
        { views: 15_000, reward: "Bilet gratuit", valueRon: 300, ticket: true },
      ],
    },
    {
      ...day, id: "q-fitcheck", audience: "home", emoji: "👗", title: "Fit Check fără bilet",
      prompt: "Transition cu outfit-ul complet de festival, filmat acasă.",
      zone: "home", reward: "Intri în tragerea zilnică pentru intrare gratuită", rewardRon: 0, instant: false,
    },
    // ---- legătura dintre acasă și festival ----
    {
      ...day, id: "q-send", audience: "cross", emoji: "💌", title: "Send Me to Nibiru",
      prompt: "Fă un clip cu un prieten (unul acasă, unul la festival) și etichetează-l. La 2.000 de vizualizări câștigați amândoi.",
      zone: "mainstage", reward: "Bilet gratuit pentru cel de acasă · VIP / 50 RON pentru cel de la festival",
      rewardRon: 0, instant: false, crossViews: 2_000,
    },
  ];

  let n = 0;
  const sub = (
    userId: string, questId: string, views: number, likes: number, status: Submission["status"],
    minsAgo: number, hourGain = 0.25, extra: Partial<Submission> = {},
  ): Submission => {
    n += 1;
    const handle = users.find((u) => u.id === userId)!.handle;
    const videoId = String(7_512_000_000_000_000_000n + BigInt(n) * 7_919_337n);
    return {
      id: "s" + n, userId, questId, videoId,
      url: `https://www.tiktok.com/@${handle}/video/${videoId}`,
      caption: `POV: Beach, Please! 🌊 ${HASHTAG} #BeachPlease`,
      views, likes, viewsHourAgo: Math.round(views * (1 - hourGain)), status, isPublic: true, botFlag: false,
      source: "demo", createdAt: now - minsAgo * MIN, ...extra,
    };
  };

  const submissions: Submission[] = [
    sub("u1", "q-twin", 8_420, 612, "approved", 95, 0.3), // s1: telefonul din demo (festival)
    sub("u2", "q-8vs3", 148_300, 9_870, "approved", 300, 0.08),
    sub("u3", "q-mic", 212_900, 14_200, "approved", 420, 0.05),
    sub("u4", "q-flash-b", 31_600, 2_410, "approved", 7, 0.3),
    sub("u7", "q-rave", 24_800, 1_930, "approved", 140, 0.35), // s5: bia, deja are bilet gratuit
    sub("u5", "q-egg", 12_300, 1_040, "approved", 60, 0.5),
    sub("u6", "q-rave", 2_150, 188, "approved", 45, 0.6), // s7: telefonul din demo (acasă)
    sub("u8", "q-send", 3_400, 270, "approved", 80, 0.4, { partnerHandle: "mihai.costinesti" }),
    sub("u9", "q-mic", 38_200, 41, "approved", 50, 0.9, {
      botFlag: true, botReason: "38.200 vizualizări, doar 41 like-uri (0,11%)",
    }),
    sub("u10", "q-8vs3", 9_100, 702, "approved", 180, 0.2, { isPublic: false }),
    sub("u5", "q-flash-b", 410, 38, "pending", 3, 1),
    sub("u7", "q-fitcheck", 1_250, 96, "pending", 2, 1),
    sub("u4", "q-twin", 760, 55, "pending", 1, 1),
    sub("u8", "q-home-pov", 980, 121, "pending", 4, 1),
  ];

  const base = { ticket: false, createdAt: now - 90 * MIN };
  const vouchers: Voucher[] = [
    {
      ...base, id: "v-seed-1", userId: "u1", submissionId: "s1", kind: "quest", title: "2 băuturi răcoritoare gratuite (câte una)",
      where: "Mainstage Orbit", valueRon: 14, status: "ready",
    },
    {
      ...base, id: "v-seed-10", userId: "u10", submissionId: "s10", kind: "quest", title: "15% reducere la Food Court",
      where: "Food Court", valueRon: 10, status: "revoked", revokedReason: "Video șters înainte de activare",
    },
    // bilete deja revendicate la poartă de cei care au venit de acasă
    {
      ...base, id: "v-bia-ticket", userId: "u7", submissionId: "s5", kind: "milestone", key: "m:s5:1", ticket: true,
      title: "Bilet gratuit", where: TICKET_GATE, valueRon: 300, status: "redeemed", redeemedAt: now - 70 * MIN,
    },
    {
      ...base, id: "v-vlad-ticket", userId: "u8", submissionId: "s8", kind: "cross", key: "x:s8:u8", ticket: true,
      title: "Bilet gratuit", where: TICKET_GATE, valueRon: 300, status: "redeemed", redeemedAt: now - 30 * MIN,
    },
  ];
  // vouchere de quest deja folosite, ca metricile să nu pornească de la zero
  const redeemedSeed: [string, string, string, number][] = [
    ["u2", "s2", "15% reducere la Food Court", 10], ["u3", "s3", "Apă gratuită + 2x puncte în clasament", 5],
    ["u4", "s4", "2x puncte + bere fără alcool gratuită", 12], ["u5", "s6", "Mocktail gratuit de la sponsor", 15],
  ];
  redeemedSeed.forEach(([userId, submissionId, title, valueRon], i) => {
    vouchers.push({
      id: "v-r" + i, userId, submissionId, kind: "quest", title, where: "South Bar Sector", valueRon, ticket: false,
      status: "redeemed", createdAt: now - (200 - i * 20) * MIN, redeemedAt: now - (150 - i * 20) * MIN,
    });
  });

  const ticker: TickerEvent[] = [
    { id: "t1", ts: now - 9 * MIN, kind: "flash", public: true, text: "⚡ FLASH QUEST LIVE la Stage B: primele 50 de TikTok-uri primesc 2x puncte + bere fără alcool!" },
    { id: "t2", ts: now - 7 * MIN, kind: "ticket", public: true, text: "🎟️ @vlad.din.sufragerie a câștigat un BILET GRATUIT cu „Send Me to Nibiru”. Ne vedem diseară!" },
    { id: "t3", ts: now - 5 * MIN, kind: "viral", public: true, text: "🔥 @ioana.wav a trecut de 200k vizualizări și a deblocat VIP Backstage!" },
    { id: "t4", ts: now - 3 * MIN, kind: "ticket", public: true, text: "🛋️ @bia.sunset a câștigat un BILET GRATUIT din sufragerie!" },
    { id: "t5", ts: now - 1 * MIN, kind: "info", public: true, text: "🧢 Caută omul cu șapca neon din Sponsor Arena și spune „PULSE”" },
  ];

  return { users, quests, submissions, vouchers, ticker };
}
