import type { Quest, Submission, TickerEvent, User, Voucher } from "./types";
import { FLASH_DURATION_MS, HASHTAG } from "./config";

// Toți creatorii sunt fictivi. Fără nume sau conturi reale.
export const APP_USER_ID = "u1";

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
    { id: "u1", handle: "andreea.vibes", name: "Andreea", followers: 2_340, avatar: "🌊", banned: false },
    { id: "u2", handle: "alex_m", name: "Alex M.", followers: 18_200, avatar: "🔥", banned: false },
    { id: "u3", handle: "ioana.wav", name: "Ioana", followers: 42_600, avatar: "🎧", banned: false },
    { id: "u4", handle: "radu.drops", name: "Radu", followers: 3_120, avatar: "⚡", banned: false },
    { id: "u5", handle: "bia.sunset", name: "Bia", followers: 4_710, avatar: "🌅", banned: false },
    { id: "u6", handle: "mihai.costinesti", name: "Mihai", followers: 880, avatar: "🏖️", banned: false },
    { id: "u7", handle: "teo.raves", name: "Teo", followers: 12_050, avatar: "💜", banned: false },
    { id: "u8", handle: "clickfarm.ro", name: "Click Farm", followers: 610, avatar: "🤖", banned: false },
    {
      id: "u9", handle: "fake.flex", name: "Flex", followers: 1_430, avatar: "👻", banned: true,
      banReason: "Post & Delete: video șters după primirea voucherului", bannedAt: now - 47 * MIN,
    },
  ];

  const quests: Quest[] = [
    {
      id: "q-drop", kind: "daily", title: "Filmează drop-ul la Main Stage",
      prompt: "15–30 s cu momentul în care cade beat-ul. Pune " + HASHTAG + " în descriere.",
      zone: "mainstage", reward: "15% reducere la Bar", rewardRon: 8, multiplier: 1, slotsUsed: 0,
      startsAt: now - 6 * 60 * MIN, active: true,
    },
    {
      id: "q-outfit", kind: "daily", title: "Arată-ți outfit-ul de Ziua 2",
      prompt: "Un transition rapid cu outfit-ul de azi, pe plajă sau la intrare.",
      zone: "food_court", reward: "Apă gratuită", rewardRon: 5, multiplier: 1, slotsUsed: 0,
      startsAt: now - 6 * 60 * MIN, active: true,
    },
    {
      id: "q-sunset", kind: "daily", title: "Sunset POV la Food Court",
      prompt: "Apusul din Chill Zone, 15 s, cu prietenii în cadru.",
      zone: "food_court", reward: "Limonadă gratuită", rewardRon: 9, multiplier: 1, slotsUsed: 0,
      startsAt: now - 6 * 60 * MIN, active: true,
    },
    {
      id: "q-flash-b", kind: "flash", title: "Primele 50 de TikTok-uri la Stage B",
      prompt: "Stage B e aproape goală. Filmează setul de acum și ia puncte duble.",
      zone: "underground", reward: "2x puncte + băutură răcoritoare gratuită", rewardRon: 12, multiplier: 2,
      slots: 50, slotsUsed: 17, startsAt: now - 8 * MIN, endsAt: now - 8 * MIN + FLASH_DURATION_MS, active: true,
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
    sub("u1", "q-drop", 8_420, 612, "approved", 95, 0.3),
    sub("u2", "q-drop", 148_300, 9_870, "approved", 300, 0.08),
    sub("u3", "q-outfit", 212_900, 14_200, "approved", 420, 0.05),
    sub("u4", "q-flash-b", 31_600, 2_410, "approved", 7, 0.7),
    sub("u5", "q-sunset", 24_800, 1_930, "approved", 140, 0.35),
    sub("u6", "q-outfit", 12_300, 1_040, "approved", 60, 0.5),
    sub("u7", "q-drop", 67_400, 4_120, "approved", 210, 0.12),
    sub("u2", "q-outfit", 5_900, 480, "approved", 30, 0.6),
    sub("u8", "q-drop", 38_200, 41, "approved", 50, 0.9, {
      botFlag: true, botReason: "38.200 vizualizări, doar 41 like-uri (0,11%)",
    }),
    sub("u9", "q-outfit", 9_100, 702, "approved", 180, 0.2, { isPublic: false }),
    sub("u6", "q-flash-b", 410, 38, "pending", 3, 1),
    sub("u5", "q-flash-b", 1_250, 96, "pending", 2, 1),
    sub("u4", "q-sunset", 760, 55, "pending", 1, 1),
  ];

  const vouchers: Voucher[] = [
    {
      id: "v-seed-1", userId: "u1", submissionId: "s1", kind: "quest", title: "15% reducere la Bar",
      where: "South Bar Sector", valueRon: 8, status: "ready", createdAt: now - 94 * MIN,
    },
    {
      id: "v-seed-9", userId: "u9", submissionId: "s10", kind: "quest", title: "Apă gratuită",
      where: "Food Court", valueRon: 5, status: "revoked", createdAt: now - 170 * MIN,
      revokedReason: "Video șters înainte de activare",
    },
  ];
  // vouchere deja folosite de alții, ca metricile să nu pornească de la zero
  const redeemedSeed: [string, string, string, number][] = [
    ["u2", "s2", "15% reducere la Bar", 8], ["u3", "s3", "Apă gratuită", 5], ["u5", "s5", "Limonadă gratuită", 9],
    ["u7", "s7", "15% reducere la Bar", 8], ["u4", "s4", "Băutură răcoritoare gratuită", 12], ["u6", "s6", "Apă gratuită", 5],
  ];
  redeemedSeed.forEach(([userId, submissionId, title, valueRon], i) => {
    vouchers.push({
      id: "v-r" + i, userId, submissionId, kind: "quest", title, where: "South Bar Sector", valueRon,
      status: "redeemed", createdAt: now - (200 - i * 20) * MIN, redeemedAt: now - (150 - i * 20) * MIN,
    });
  });

  const ticker: TickerEvent[] = [
    { id: "t1", ts: now - 8 * MIN, kind: "flash", public: true, text: "⚡ FLASH QUEST LIVE la Stage B: primele 50 de TikTok-uri primesc 2x puncte + băutură gratuită!" },
    { id: "t2", ts: now - 6 * MIN, kind: "viral", public: true, text: "🔥 @ioana.wav a trecut de 200k vizualizări și a deblocat Upgrade VIP!" },
    { id: "t3", ts: now - 4 * MIN, kind: "viral", public: true, text: "🚀 @radu.drops urcă rapid: 31k vizualizări de la Stage B" },
    { id: "t4", ts: now - 2 * MIN, kind: "info", public: true, text: "🌅 Sunset POV la Food Court: limonadă gratuită pentru fiecare clip aprobat" },
  ];

  return { users, quests, submissions, vouchers, ticker };
}
