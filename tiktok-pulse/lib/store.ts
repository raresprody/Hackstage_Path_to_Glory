// Store în memorie, unic pe proces (supraviețuiește hot-reload-ului prin globalThis).
// Toate rutele API scriu aici, iar /api/stream trimite starea prin SSE la fiecare schimbare.
import crypto from "node:crypto";
import {
  BOT_LIKE_RATIO, BOT_MIN_VIEWS, FLASH_DURATION_MS, HASHTAG, PAID_CPM_RON, QR_TTL_MS, TICKET_GATE, TIERS, ZONES,
} from "./config";
import { APP_USER_ID, HOME_USER_ID, buildSeed, type SeedData } from "./seed";
import { fetchMeta, parseTikTokUrl, stillPublic } from "./tiktok";
import type {
  Metrics, PublicState, Quest, Submission, TickerEvent, TickerKind, Voucher, VoucherKind, ZoneId,
} from "./types";

type Listener = () => void;

interface Store extends SeedData {
  version: number;
  listeners: Set<Listener>;
  secret: Buffer;
  seen: Record<string, { v: number; l: number }>; // ultimele valori văzute, pentru salturi bruște
  timer?: ReturnType<typeof setInterval>;
}

const g = globalThis as unknown as { __pulse?: Store };

function store(): Store {
  if (!g.__pulse) {
    const seed = buildSeed();
    g.__pulse = {
      ...seed,
      version: 1,
      listeners: new Set(),
      seen: {},
      secret: process.env.PULSE_QR_SECRET ? Buffer.from(process.env.PULSE_QR_SECRET) : crypto.randomBytes(32),
    };
    evaluateAll(true);
    startOrganicGrowth();
  }
  return g.__pulse;
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const uid = (p: string) => p + crypto.randomBytes(4).toString("hex");
const fmt = (n: number) => n.toLocaleString("ro-RO");
const short = (n: number) => (n >= 1000 ? (n / 1000).toFixed(n >= 100_000 ? 0 : 1).replace(".0", "") + "k" : String(n));

function emit() {
  const s = store();
  s.version += 1;
  for (const l of s.listeners) {
    try {
      l();
    } catch {
      /* clientul s-a deconectat */
    }
  }
}

export function subscribe(l: Listener): () => void {
  const s = store();
  s.listeners.add(l);
  return () => s.listeners.delete(l);
}

function tick(kind: TickerKind, text: string, isPublic = true) {
  const s = store();
  const ev: TickerEvent = { id: uid("t"), ts: Date.now(), kind, text, public: isPublic };
  s.ticker = [ev, ...s.ticker].slice(0, 40);
}

const userOf = (id: string) => {
  const u = store().users.find((x) => x.id === id);
  if (!u) throw new ApiError(404, "Utilizator inexistent");
  return u;
};
const subOf = (id: string) => {
  const x = store().submissions.find((s) => s.id === id);
  if (!x) throw new ApiError(404, "Clip inexistent");
  return x;
};

// ---------- reguli ----------

/** Raport like/vizualizări sub 2% la un volum mare = trafic de boți. */
function checkBot(sub: Submission): boolean {
  if (sub.botFlag) return false;
  const seen = store().seen;
  const prev = seen[sub.id] ?? { v: sub.views, l: sub.likes };
  seen[sub.id] = { v: sub.views, l: sub.likes };
  const dv = sub.views - prev.v;
  const dl = sub.likes - prev.l;
  const pct = (l: number, v: number) => ((l / v) * 100).toFixed(2).replace(".", ",") + "%";
  // 1) raportul total e prea mic; 2) un salt brusc de vizualizări fără like-uri
  const totalBad = sub.views >= BOT_MIN_VIEWS && sub.likes / sub.views < BOT_LIKE_RATIO;
  const burstBad = dv >= BOT_MIN_VIEWS && dl / dv < BOT_LIKE_RATIO;
  if (totalBad || burstBad) {
    sub.botFlag = true;
    sub.botReason = burstBad && !totalBad
      ? `salt de +${fmt(dv)} vizualizări cu doar +${fmt(dl)} like-uri (${pct(dl, dv)})`
      : `${fmt(sub.views)} vizualizări, doar ${fmt(sub.likes)} like-uri (${pct(sub.likes, sub.views)})`;
    // premiile sponsorilor legate de clip se blochează
    for (const v of store().vouchers) {
      if (v.submissionId === sub.id && v.kind !== "quest" && (v.status === "ready" || v.status === "active")) {
        v.status = "revoked";
        v.revokedReason = "Vizualizări suspecte (boți)";
        v.token = undefined;
      }
    }
    return true;
  }
  return false;
}

export const eligible = (sub: Submission) => {
  const u = store().users.find((x) => x.id === sub.userId);
  return sub.status === "approved" && sub.isPublic && !sub.botFlag && !!u && !u.banned;
};

/** Verifică boții și pragurile duble (vizualizări ȘI like-uri) pentru fiecare utilizator. */
function evaluateAll(silent = false) {
  const s = store();
  for (const sub of s.submissions) {
    if (checkBot(sub) && !silent) {
      const u = userOf(sub.userId);
      tick("bot", `🛡️ Anti-fraudă: clipul lui @${u.handle} a fost blocat (${sub.botReason})`, false);
    }
  }
  for (const u of s.users) {
    if (u.banned) continue;
    const best = s.submissions
      .filter((x) => x.userId === u.id && eligible(x))
      .sort((a, b) => b.views - a.views)[0];
    if (!best) continue;
    for (const t of TIERS) {
      const kind = ("tier" + t.level) as VoucherKind;
      const has = s.vouchers.some((v) => v.userId === u.id && v.kind === kind && v.status !== "revoked");
      const reached = s.submissions.some(
        (x) => x.userId === u.id && eligible(x) && x.views >= t.views && x.likes >= t.likes,
      );
      if (reached && !has) {
        const sub = s.submissions
          .filter((x) => x.userId === u.id && eligible(x) && x.views >= t.views && x.likes >= t.likes)
          .sort((a, b) => b.views - a.views)[0];
        const home = u.mode === "home";
        const title = home ? t.rewardHome : t.reward;
        s.vouchers.push({
          id: uid("v"), userId: u.id, submissionId: sub.id, kind, title, ticket: home,
          where: home ? TICKET_GATE : t.level === 1 ? "Orice bar sau Food Court" : t.level === 2 ? "Standul de merch" : "Info Point VIP",
          valueRon: home ? t.valueRonHome : t.valueRon, status: "ready", createdAt: Date.now(),
        });
        if (!silent) {
          const icon = home ? "🎟️" : t.level === 3 ? "👑" : t.level === 2 ? "🔥" : "🍔";
          tick(home ? "ticket" : "tier", `${icon} @${u.handle} a trecut de ${short(sub.views)} vizualizări și a deblocat ${title}${home ? " din sufragerie" : ""}!`);
        }
      }
    }
  }
  evaluateQuestRewards(silent);
}

const hasKey = (key: string) => store().vouchers.some((v) => v.key === key && v.status !== "revoked");

/** Premii pe praguri ale quest-urilor (Living Room Rave) și colaborarea „Send Me to Nibiru”. */
function evaluateQuestRewards(silent: boolean) {
  const s = store();
  for (const sub of s.submissions) {
    if (!eligible(sub)) continue;
    const q = s.quests.find((x) => x.id === sub.questId);
    if (!q) continue;
    const owner = userOf(sub.userId);
    q.milestones?.forEach((m, i) => {
      const key = `m:${sub.id}:${i}`;
      if (sub.views < m.views || hasKey(key)) return;
      s.vouchers.push({
        id: uid("v"), userId: owner.id, submissionId: sub.id, kind: "milestone", key, title: m.reward,
        where: m.ticket ? TICKET_GATE : ZONES.south_bar.name, valueRon: m.valueRon, ticket: m.ticket,
        status: "ready", createdAt: Date.now(),
      });
      if (!silent) {
        const free = m.reward.toLowerCase().includes("gratuit");
        tick(
          "ticket",
          free
            ? `🎟️ @${owner.handle} tocmai a câștigat un BILET GRATUIT din sufragerie!`
            : `🪩 @${owner.handle} a trecut de ${short(m.views)} vizualizări de acasă: ${m.reward}!`,
        );
      }
    });
    if (q.crossViews && sub.views >= q.crossViews) {
      const partner = sub.partnerHandle ? s.users.find((u) => u.handle === sub.partnerHandle) : undefined;
      for (const u of [owner, partner]) {
        if (!u || u.banned) continue;
        const key = `x:${sub.id}:${u.id}`;
        if (hasKey(key)) continue;
        const home = u.mode === "home";
        s.vouchers.push({
          id: uid("v"), userId: u.id, submissionId: sub.id, kind: "cross", key, ticket: home,
          title: home ? "Bilet gratuit" : "Upgrade VIP sau voucher 50 RON la bar",
          where: home ? TICKET_GATE : "Info Point VIP sau orice bar", valueRon: home ? 300 : 50,
          status: "ready", createdAt: Date.now(),
        });
        if (!silent && home) tick("ticket", `💌 @${u.handle} a câștigat un BILET GRATUIT cu „Send Me to Nibiru”!`);
      }
    }
  }
}

function refreshQuests() {
  const now = Date.now();
  for (const q of store().quests) {
    if (q.kind === "flash" && q.active && q.endsAt && q.endsAt < now) q.active = false;
  }
  for (const v of store().vouchers) {
    if (v.status === "active" && v.activeUntil && v.activeUntil < now) {
      v.status = "ready"; // QR-ul expiră, voucherul rămâne și se poate reactiva
      v.token = undefined;
      v.activeUntil = undefined;
    }
  }
}

function metrics(): Metrics {
  const s = store();
  const counted = s.submissions.filter((x) => x.status !== "rejected" && !x.botFlag && x.isPublic);
  const organicViews = counted.reduce((a, x) => a + x.views, 0);
  const issued = s.vouchers.filter((v) => v.status !== "revoked");
  const rewardCostRon = issued.reduce((a, v) => a + v.valueRon, 0);
  const cpmRon = organicViews ? (rewardCostRon / organicViews) * 1000 : 0;
  return {
    organicViews,
    ugcVideos: counted.length,
    vouchersRedeemed: s.vouchers.filter((v) => v.status === "redeemed").length,
    vouchersIssued: issued.length,
    rewardCostRon,
    cpmRon,
    paidCpmRon: PAID_CPM_RON,
    savingsRon: Math.max(0, (organicViews / 1000) * PAID_CPM_RON - rewardCostRon),
    homeCreators: s.users.filter((u) => u.mode === "home" && !u.banned).length,
    ticketsWon: issued.filter((v) => v.ticket).length,
    ticketsConverted: s.vouchers.filter((v) => v.ticket && v.status === "redeemed").length,
  };
}

export function getState(): PublicState {
  const s = store();
  refreshQuests();
  return {
    now: Date.now(),
    version: s.version,
    hashtag: HASHTAG,
    appUserId: APP_USER_ID,
    homeUserId: HOME_USER_ID,
    tiers: TIERS,
    users: s.users,
    quests: s.quests,
    submissions: s.submissions,
    vouchers: s.vouchers.map((v) => ({ ...v })),
    ticker: s.ticker,
    metrics: metrics(),
  };
}

// ---------- creștere organică (ca billboard-ul să pară viu) ----------

function startOrganicGrowth() {
  const s = g.__pulse!;
  if (s.timer) clearInterval(s.timer);
  s.timer = setInterval(() => {
    const st = store();
    let changed = false;
    for (const sub of st.submissions) {
      // contul folosit în demo crește doar din simulator, ca pitch-ul să fie previzibil
      if (sub.userId === APP_USER_ID || sub.userId === HOME_USER_ID || !eligible(sub)) continue;
      const add = Math.round(10 + Math.random() * (sub.views > 100_000 ? 110 : 50));
      sub.views += add;
      sub.likes += Math.round(add * (0.05 + Math.random() * 0.04));
      changed = true;
    }
    refreshQuests();
    if (changed) {
      evaluateAll();
      emit();
    }
  }, 4000);
  s.timer.unref?.();
}

// ---------- participant ----------

export async function submitVideo(input: { userId: string; questId: string; url: string; partner?: string }) {
  const s = store();
  const u = userOf(input.userId);
  if (u.banned) throw new ApiError(403, "Contul tău e suspendat din quest-uri.");
  const q = s.quests.find((x) => x.id === input.questId);
  if (!q || !q.active) throw new ApiError(400, "Quest-ul nu mai e activ.");
  if (q.slots && q.slotsUsed >= q.slots) throw new ApiError(400, "Toate locurile din acest Flash Quest s-au ocupat.");
  if (q.audience === "festival" && u.mode === "home") throw new ApiError(400, "Quest-ul ăsta se face doar la festival.");
  if (q.audience === "home" && u.mode === "festival") throw new ApiError(400, "Quest-ul ăsta e pentru cei de acasă.");
  const partner = (input.partner ?? "").trim().replace(/^@/, "").toLowerCase();
  if (q.crossViews && !partner) throw new ApiError(400, "Etichetează prietenul cu care ai filmat.");
  if (partner && partner === u.handle) throw new ApiError(400, "Etichetează pe altcineva, nu pe tine.");
  const parsed = parseTikTokUrl(input.url);
  if (!parsed) throw new ApiError(400, "Link invalid. Formatul e tiktok.com/@cont/video/123…");
  if (s.submissions.some((x) => x.videoId === parsed.videoId)) throw new ApiError(409, "Clipul a fost deja trimis.");

  const meta = await fetchMeta(input.url, `${q.title} 🌊 ${HASHTAG} #BeachPlease`);
  const checks = {
    format: true,
    public: meta.ok,
    hashtag: meta.caption.toLowerCase().includes(HASHTAG.toLowerCase()),
  };
  if (!checks.public) throw Object.assign(new ApiError(400, meta.note ?? "Clipul nu e public."), { checks });
  if (!checks.hashtag) throw Object.assign(new ApiError(400, `Lipsește ${HASHTAG} din descriere.`), { checks });

  const sub: Submission = {
    id: uid("s"), userId: u.id, questId: q.id, url: input.url.trim(), videoId: parsed.videoId,
    caption: meta.caption, partnerHandle: partner || undefined, views: 0, likes: 0, viewsHourAgo: 0, status: "pending", isPublic: true,
    botFlag: false, source: meta.source, createdAt: Date.now(),
  };
  s.submissions.push(sub);
  q.slotsUsed += 1;
  // recompensa mică vine imediat, aprobarea contează doar pentru billboard
  let v: Voucher | null = null;
  if (q.instant) {
    v = {
      id: uid("v"), userId: u.id, submissionId: sub.id, kind: "quest", title: q.reward, ticket: false,
      where: ZONES[q.zone === "home" ? "south_bar" : q.zone].name, valueRon: q.rewardRon, status: "ready", createdAt: Date.now(),
    };
    s.vouchers.push(v);
  }
  tick("submit", `🎬 @${u.handle} a trimis un clip pentru „${q.title}”`, false);
  emit();
  return { submission: sub, voucher: v, checks, note: meta.note };
}

function sign(payload: string) {
  return crypto.createHmac("sha256", store().secret).update(payload).digest("base64url").slice(0, 22);
}

function banUser(userId: string, reason: string) {
  const s = store();
  const u = userOf(userId);
  if (u.banned) return;
  u.banned = true;
  u.banReason = reason;
  u.bannedAt = Date.now();
  for (const v of s.vouchers) {
    if (v.userId === userId && (v.status === "ready" || v.status === "active")) {
      v.status = "revoked";
      v.revokedReason = reason;
      v.token = undefined;
      v.activeUntil = undefined;
    }
  }
  tick("ban", `🚫 @${u.handle} a fost suspendat: ${reason}`, false);
}

/** Verificarea „just in time”: clipul trebuie să fie încă public când omul cere QR-ul. */
async function jitCheck(sub: Submission): Promise<boolean> {
  if (!sub.isPublic) return false;
  if (sub.source === "tiktok-oembed") {
    const live = await stillPublic(sub.url);
    if (live === false) {
      sub.isPublic = false;
      return false;
    }
  }
  return true;
}

export async function activateVoucher(voucherId: string) {
  const s = store();
  refreshQuests();
  const v = s.vouchers.find((x) => x.id === voucherId);
  if (!v) throw new ApiError(404, "Voucher inexistent");
  const u = userOf(v.userId);
  if (u.banned || v.status === "revoked") throw new ApiError(403, "Voucher anulat.");
  if (v.status === "redeemed") throw new ApiError(400, "Voucherul a fost deja folosit.");
  const sub = subOf(v.submissionId);
  const ok = await jitCheck(sub);
  if (!ok) {
    banUser(u.id, "Post & Delete: clipul a fost șters sau făcut privat");
    emit();
    return { ok: false as const, reason: "Clipul tău nu mai e public pe TikTok. Voucherul a fost anulat." };
  }
  const exp = Date.now() + QR_TTL_MS;
  const payload = `NP1.${v.id}.${Math.floor(exp / 1000)}`;
  v.token = `${payload}.${sign(payload)}`;
  v.activeUntil = exp;
  v.status = "active";
  emit();
  return { ok: true as const, voucher: { ...v } };
}

/** Barul scanează QR-ul: semnătură, expirare, folosire dublă și încă o verificare a clipului. */
export async function redeemToken(token: string) {
  const s = store();
  const parts = token.trim().split(".");
  if (parts.length !== 4 || parts[0] !== "NP1") throw new ApiError(400, "QR necunoscut");
  const payload = parts.slice(0, 3).join(".");
  const expected = sign(payload);
  if (parts[3].length !== expected.length || !crypto.timingSafeEqual(Buffer.from(parts[3]), Buffer.from(expected))) {
    throw new ApiError(400, "Semnătură invalidă: QR fals");
  }
  if (Number(parts[2]) * 1000 < Date.now()) throw new ApiError(400, "QR expirat (mai vechi de 5 minute)");
  const v = s.vouchers.find((x) => x.id === parts[1]);
  if (!v) throw new ApiError(404, "Voucher inexistent");
  if (v.status === "redeemed") throw new ApiError(409, "Deja folosit");
  if (v.status !== "active" || v.token !== token) throw new ApiError(400, "Voucher anulat sau QR înlocuit");
  const sub = subOf(v.submissionId);
  if (!(await jitCheck(sub))) {
    banUser(v.userId, "Post & Delete: clipul a fost șters sau făcut privat");
    emit();
    throw new ApiError(403, "Clip șters: voucher anulat, cont suspendat");
  }
  v.status = "redeemed";
  v.redeemedAt = Date.now();
  v.token = undefined;
  const u = userOf(v.userId);
  tick("redeem", `✅ @${u.handle} a folosit „${v.title}”`, v.kind !== "quest");
  emit();
  return { voucher: { ...v }, user: u };
}

// ---------- admin ----------

export function moderate(submissionId: string, approve: boolean) {
  const sub = subOf(submissionId);
  sub.status = approve ? "approved" : "rejected";
  const u = userOf(sub.userId);
  if (approve) {
    tick("info", `✅ Clip nou pe billboard: @${u.handle}`, false);
    evaluateAll();
  } else {
    tick("info", `❌ Clip respins: @${u.handle}`, false);
  }
  emit();
  return sub;
}

export function launchFlash(input: { title: string; zone: ZoneId; reward: string; slots: number; prompt?: string }) {
  const s = store();
  if (!input.title?.trim()) throw new ApiError(400, "Titlul lipsește");
  if (!ZONES[input.zone] || input.zone === "home") throw new ApiError(400, "Zonă necunoscută");
  const now = Date.now();
  const q: Quest = {
    id: uid("q"), kind: "flash", audience: "festival", emoji: "⚡", instant: true, title: input.title.trim(),
    prompt: input.prompt?.trim() || `Filmează la ${ZONES[input.zone].name} în următoarele 30 de minute.`,
    zone: input.zone, reward: input.reward.trim() || "2x puncte + băutură gratuită", rewardRon: 12, multiplier: 2,
    slots: Math.max(1, Math.min(500, Number(input.slots) || 50)), slotsUsed: 0,
    startsAt: now, endsAt: now + FLASH_DURATION_MS, active: true,
  };
  s.quests.unshift(q);
  tick("flash", `⚡ FLASH QUEST LIVE la ${ZONES[q.zone].short}: ${q.title} (${q.reward})!`);
  emit();
  return q;
}

export function clearBotFlag(submissionId: string) {
  const sub = subOf(submissionId);
  sub.botFlag = false;
  sub.botReason = undefined;
  sub.likes = Math.max(sub.likes, Math.round(sub.views * 0.05));
  store().seen[sub.id] = { v: sub.views, l: sub.likes };
  emit();
  return sub;
}

export function unban(userId: string) {
  const u = userOf(userId);
  u.banned = false;
  u.banReason = undefined;
  emit();
  return u;
}

// ---------- simulatorul pentru juriu ----------

export function simViralSpike(submissionId: string) {
  const sub = subOf(submissionId);
  if (sub.status === "pending") sub.status = "approved";
  sub.views = Math.max(sub.views, 55_000);
  sub.likes = Math.max(sub.likes, 3_200);
  const u = userOf(sub.userId);
  tick("viral", `🔥 @${u.handle} tocmai a ajuns la ${short(sub.views)} vizualizări!`);
  evaluateAll();
  emit();
  return sub;
}

export function simHomeTicketWin(submissionId: string) {
  const sub = subOf(submissionId);
  const u = userOf(sub.userId);
  if (u.mode !== "home") throw new ApiError(400, "Alege un clip al cuiva care e acasă.");
  if (sub.status === "pending") sub.status = "approved";
  sub.views = Math.max(sub.views, 16_000);
  sub.likes = Math.max(sub.likes, 1_100);
  tick("viral", `🛋️ @${u.handle} a ajuns la ${short(sub.views)} vizualizări din sufragerie!`);
  evaluateAll();
  emit();
  return sub;
}

export function simPostDelete(userId: string) {
  const s = store();
  const u = userOf(userId);
  let n = 0;
  for (const sub of s.submissions) {
    if (sub.userId === userId && sub.isPublic) {
      sub.isPublic = false;
      n += 1;
    }
  }
  // fără ban încă: se descoperă la următoarea verificare „just in time”
  tick("info", `🕵️ (simulare) @${u.handle} și-a șters ${n} clip(uri) de pe TikTok`, false);
  emit();
  return { user: u, hidden: n };
}

export function simBotAttack(submissionId: string) {
  const sub = subOf(submissionId);
  sub.views += 40_000;
  sub.likes += 35;
  evaluateAll();
  emit();
  return sub;
}

export function resetDemo() {
  const s = store();
  const seed = buildSeed();
  Object.assign(s, seed, { seen: {} });
  evaluateAll(true);
  emit();
}
