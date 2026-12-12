import type { AgentLogEntry, DropMechanic, FlashDrop, Pass, PulseState, ScanResult, SectorId, SignedToken } from "./types";
import { CREATORS, GR_TRACKS, SCENARIOS, STORE_ITEMS } from "./data";
import { clamp, uid } from "./util";
import { parseToken, signToken, tokenBytes, verifySignature } from "./crypto";

export const DROP_THRESHOLD = 30;
export const DROP_DURATION_MS = 15 * 60_000;
export const MIN_MARGIN = 38;

const SECTOR_IDS: SectorId[] = ["mainstage", "southbar", "sponsor", "underground"];

/* --------------------------------- Derived KPIs --------------------------------- */

export function crowdBalanceScore(s: PulseState): number {
  const dev = s.sectors.reduce((a, x) => a + Math.abs(x.density - 55), 0) / s.sectors.length;
  return clamp(Math.round(100 - dev * 1.1), 0, 100);
}

export function kpis(s: PulseState) {
  const liveRevenue = s.redemptions.reduce((a, r) => a + r.ron, 0);
  const fresh = s.submissions.filter((x) => !x.seed);
  const views = s.baseline.views + fresh.reduce((a, x) => a + x.views, 0);
  const videos = s.baseline.videos + fresh.length;
  const bySector = { ...s.baseline.redemptionsBySector };
  for (const r of s.redemptions) if (r.sectorId !== "any") bySector[r.sectorId] += 1;
  const recent = s.drops.slice(-6);
  const payloadKb = recent.length
    ? recent.reduce((a, d) => a + new TextEncoder().encode(JSON.stringify(d)).length, 0) / recent.length / 1024 + 0.42 // + push envelope/headers
    : 0.84;
  const totalRedemptions = Object.values(bySector).reduce((a, b) => a + b, 0);
  const mainstage = s.sectors.find((x) => x.id === "mainstage");
  const queueReduction = Math.round(14 + Math.min(10, s.redemptions.length * 0.8) + (mainstage && mainstage.density < 80 ? 2 : 0));
  const sponsorConversion = Math.min(64, 31.4 + s.redemptions.filter((r) => r.sectorId === "sponsor").length * 1.7);
  return {
    revenue: s.baseline.revenue + liveRevenue,
    liveRevenue,
    balance: crowdBalanceScore(s),
    views,
    videos,
    payloadKb,
    bySector,
    totalRedemptions,
    queueReduction,
    sponsorConversion,
    offlineShare: s.redemptions.length ? Math.round((s.redemptions.filter((r) => r.offline).length / s.redemptions.length) * 100) : 62,
  };
}

export function activeDrops(s: PulseState, now = Date.now()): FlashDrop[] {
  return s.drops.filter((d) => d.expiresAt > now && d.stockLeft > 0);
}

/* ------------------------------- AI Yield Agent ------------------------------- */

interface Plan {
  mechanic: DropMechanic;
  title: string;
  offer: string;
  ron: number;
  stock: number;
  reasoning: string[];
}

export function planDrop(s: PulseState, sectorId: SectorId): Plan {
  const sec = s.sectors.find((x) => x.id === sectorId)!;
  const hot = [...s.sectors].sort((a, b) => b.density - a.density)[0];
  const redirect = Math.round(((hot.density - 70) / 100) * hot.capacity * 0.35);
  const lines: string[] = [];
  lines.push(`${sec.name} la ${Math.round(sec.density)}% (prag ${DROP_THRESHOLD}%) • coadă ${sec.queueMin} min.`);
  if (hot.id !== sectorId && hot.density > 70) {
    lines.push(`${hot.name} la ${Math.round(hot.density)}% → pot redirecționa ~${Math.max(300, redirect).toLocaleString("ro-RO")} persoane.`);
  }
  switch (sectorId) {
    case "southbar": {
      // price 28 RON / unit cost 8 RON
      const mA = Math.round(((21 - 8) / 21) * 100);
      const mB = Math.round(((28 - 16) / 28) * 100);
      lines.push(`Opțiunea A: -25% → marjă ${mA}%, uplift estimat +31% volum.`);
      lines.push(`Opțiunea B: 1+1 → marjă ${mB}% (≥ ${MIN_MARGIN}% minim), uplift estimat +118% volum.`);
      const pick = sec.density < 22;
      lines.push(
        pick
          ? `Decizie: 1+1. Sectorul e aproape gol, volumul contează mai mult decât marja per unitate și rămânem peste pragul de ${MIN_MARGIN}%.`
          : `Decizie: -25%. Densitatea nu justifică 1+1; protejez marja la ${mA}%.`,
      );
      return pick
        ? { mechanic: "1+1", title: "1+1 Any Drink", offer: "Orice băutură, a doua gratis", ron: 45, stock: 50, reasoning: lines }
        : { mechanic: "-25%", title: "-25% Any Drink", offer: "25% reducere la orice băutură", ron: 32, stock: 60, reasoning: lines };
    }
    case "sponsor":
      lines.push("Costul ofertei e acoperit de sponsor (CPA). Marja barului nu e afectată.");
      lines.push("Opțiune: Red Bull gratuit + 50 NC check-in → foot-traffic măsurabil pentru BCR / Red Bull.");
      lines.push("Decizie: FREE+NC. Maximizez conversia de foot-traffic pentru raportul sponsorului.");
      return { mechanic: "FREE+NC", title: "Free Red Bull + 50 NC", offer: "Sample gratuit + 50 NC la check-in", ron: 25, stock: 80, reasoning: lines };
    case "underground":
      lines.push(`Opțiunea A: 1+1 shot → marjă 36% (< ${MIN_MARGIN}%), respinsă.`);
      lines.push("Opțiunea B: -30% shots + Listening Booth fast-pass → marjă 54%.");
      lines.push("Decizie: -30%. Rămâne în marjă și promovează artiștii emergenți Global Records.");
      return { mechanic: "-30%", title: "-30% Shots + Booth Pass", offer: "Shots -30% + acces Listening Booth", ron: 38, stock: 40, reasoning: lines };
    default:
      lines.push("Mainstage rar sub prag: ofertă moderată ca să nu creez aglomerație nouă.");
      lines.push("Decizie: -25% la barurile Mainstage.");
      return { mechanic: "-25%", title: "-25% Mainstage Bars", offer: "25% reducere la barurile Mainstage", ron: 30, stock: 50, reasoning: lines };
  }
}

function log(d: PulseState, level: AgentLogEntry["level"], text: string, at = Date.now()) {
  d.agentLog.push({ id: uid("log"), at, level, text });
  if (d.agentLog.length > 60) d.agentLog.splice(0, d.agentLog.length - 60);
}

export function triggerDrop(d: PulseState, sectorId: SectorId, source: "agent" | "manual", now = Date.now()): FlashDrop {
  const sec = d.sectors.find((x) => x.id === sectorId)!;
  const plan = planDrop(d, sectorId);
  log(d, "warn", `${source === "agent" ? "Autopilot" : "Comandă manuală"}: dead-zone detectat la ${sec.name}.`, now);
  plan.reasoning.forEach((r, i) => log(d, "think", r, now + i + 1));
  const drop: FlashDrop = {
    id: uid("drop"),
    sectorId,
    title: `${plan.title} @ ${sec.name}`,
    copy: `⚡ FLASH DROP: ${plan.title} la ${sec.name}. Crowd la ${Math.round(sec.density)}%, fără coadă. Doar 15 minute!`,
    mechanic: plan.mechanic,
    stockTotal: plan.stock,
    stockLeft: plan.stock - Math.floor(Math.random() * 4) - 2,
    createdAt: now,
    expiresAt: now + DROP_DURATION_MS,
    crowdAtTrigger: Math.round(sec.density),
    ronPerRedemption: plan.ron,
    source,
  };
  d.drops.push(drop);
  if (d.drops.length > 12) d.drops.splice(0, d.drops.length - 12);
  d.lastDropAt[sectorId] = now;
  const kb = (new TextEncoder().encode(JSON.stringify(drop)).length / 1024).toFixed(2);
  log(d, "action", `Flash Drop LIVE 15:00 • ${drop.stockTotal} pass-uri • push ${kb} KB către ~${Math.round(sec.capacity * 2.4).toLocaleString("ro-RO")} telefoane.`, now + 10);
  return drop;
}

export function lowestSector(d: PulseState): SectorId {
  return [...d.sectors].sort((a, b) => a.density - b.density)[0].id;
}

/* ------------------------------- Simulation tick ------------------------------- */

export function applyScenario(d: PulseState, key: string) {
  const sc = SCENARIOS[key];
  if (!sc) return;
  d.scenario = key;
  d.targets = { ...sc.density };
  d.boost = { mainstage: 0, southbar: 0, sponsor: 0, underground: 0 };
  // snap visibly (most of the way) so the stage audience sees it immediately
  for (const s of d.sectors) {
    s.density = Math.round(s.density + (sc.density[s.id] - s.density) * 0.85);
    s.queueMin = queueFor(s.density, s.id);
  }
  log(d, "info", `Scenariu activ: ${sc.label} (${sc.hint}).`);
}

export function queueFor(density: number, id: SectorId): number {
  const base = id === "southbar" ? 0.28 : id === "mainstage" ? 0.24 : 0.12;
  return Math.max(0, Math.round(Math.max(0, density - 25) * base));
}

export function liveTick(d: PulseState, now: number) {
  const active = activeDrops(d, now);
  // drops pull crowd toward dead zones (this is the product working)
  for (const id of SECTOR_IDS) {
    const has = active.some((x) => x.sectorId === id);
    d.boost[id] = has ? Math.min(30, d.boost[id] + 2.2) : Math.max(0, d.boost[id] - 0.6);
  }
  const pulled = SECTOR_IDS.reduce((a, id) => a + d.boost[id], 0);
  for (const s of d.sectors) {
    let target = d.targets[s.id] + d.boost[s.id];
    if (s.id === "mainstage") target -= pulled * 0.45;
    const noise = (Math.random() - 0.5) * 2.4;
    s.density = clamp(Math.round((s.density + (target - s.density) * 0.22 + noise) * 10) / 10, 3, 99);
    s.queueMin = queueFor(s.density, s.id);
  }

  // FOMO: other festival-goers claim passes
  for (const drop of active) {
    if (Math.random() < 0.45) drop.stockLeft = Math.max(1, drop.stockLeft - (1 + Math.floor(Math.random() * 2)));
    if (d.liveSim && Math.random() < 0.18) {
      d.redemptions.push({ id: uid("rd"), passId: "crowd", title: drop.title, sectorId: drop.sectorId, ron: drop.ronPerRedemption, at: now, offline: Math.random() < 0.6 });
    }
  }
  if (d.redemptions.length > 400) d.redemptions.splice(0, d.redemptions.length - 400);

  // viral engine: organic quest submissions from the crowd
  if (d.liveSim && Math.random() < 0.16) {
    const handle = CREATORS[Math.floor(Math.random() * CREATORS.length)];
    const qi = Math.floor(Math.random() * 3);
    const titles = ["Nibiru Outfit Transition", "Crowd Energy Check", "Squad Roll Call"];
    d.submissions.push({
      id: uid("sub"),
      handle,
      questTitle: titles[qi],
      views: 800 + Math.floor(Math.random() * 14000),
      url: `https://www.tiktok.com/${handle}/video/7392${Math.floor(Math.random() * 1e9)}`,
      at: now,
      sound: GR_TRACKS[qi],
    });
    if (d.submissions.length > 80) d.submissions.splice(0, d.submissions.length - 80);
  }

  // autonomous agent
  if (d.autopilot) {
    for (const s of d.sectors) {
      const hasActive = active.some((x) => x.sectorId === s.id);
      if (s.density < DROP_THRESHOLD && !hasActive && now - (d.lastDropAt[s.id] || 0) > 60_000) {
        triggerDrop(d, s.id, "agent", now);
        break;
      }
    }
  }
}

/* ------------------------------- User actions ------------------------------- */

type Ctx = { getState: () => PulseState; update: (m: (d: PulseState) => void) => void };

export async function claimDrop(ctx: Ctx, dropId: string): Promise<Pass | null> {
  const drop = ctx.getState().drops.find((x) => x.id === dropId);
  if (!drop || drop.stockLeft <= 0 || drop.expiresAt < Date.now()) return null;
  const sec = ctx.getState().sectors.find((x) => x.id === drop.sectorId)!;
  const passId = uid("pass");
  const token = await signToken({ id: passId, title: drop.title, sector: sec.name, exp: drop.expiresAt, v: drop.ronPerRedemption });
  const pass: Pass = {
    id: passId,
    kind: "flash",
    title: drop.title,
    subtitle: drop.copy,
    sectorId: drop.sectorId,
    token,
    claimedAt: Date.now(),
    status: "active",
  };
  ctx.update((d) => {
    const dd = d.drops.find((x) => x.id === dropId);
    if (dd) dd.stockLeft = Math.max(0, dd.stockLeft - 1);
    d.passes.unshift(pass);
  });
  return pass;
}

export async function buyReward(ctx: Ctx, itemId: string): Promise<Pass | null> {
  const item = STORE_ITEMS.find((x) => x.id === itemId);
  if (!item || ctx.getState().user.balance < item.cost) return null;
  const passId = uid("pass");
  const exp = Date.now() + 6 * 3600_000;
  const token = await signToken({ id: passId, title: item.title, sector: "Orice sector", exp, v: item.ron });
  const pass: Pass = { id: passId, kind: "reward", title: item.title, subtitle: item.subtitle, sectorId: item.sectorId, token, claimedAt: Date.now(), status: "active" };
  ctx.update((d) => {
    d.user.balance -= item.cost;
    d.passes.unshift(pass);
  });
  return pass;
}

export function completeQuest(d: PulseState, questId: string, url: string): { reward: number; views: number; bonus: number } {
  const q = d.quests.find((x) => x.id === questId);
  if (!q || q.status === "done") return { reward: 0, views: 0, bonus: 0 };
  const views = 1200 + Math.floor(Math.random() * 2600);
  const bonus = Math.floor(views / 1000) * 50;
  q.status = "done";
  q.verifiedViews = views;
  q.url = url;
  d.user.balance += q.reward + bonus;
  const handle = `@${d.user.nickname.toLowerCase().replace(/[^a-z0-9._]/g, "") || "alex"}.nibiru`;
  d.submissions.push({ id: uid("sub"), handle, questTitle: q.title, views, url, at: Date.now(), sound: q.sound ?? GR_TRACKS[0] });
  return { reward: q.reward, views, bonus };
}

export function demoTikTokUrl(nick: string): string {
  const h = nick.toLowerCase().replace(/[^a-z0-9._]/g, "") || "alex";
  return `https://www.tiktok.com/@${h}.nibiru/video/7392${Math.floor(1e8 + Math.random() * 9e8)}`;
}

/* ------------------------------- Scanner ------------------------------- */

export async function scanRaw(ctx: Ctx, raw: string): Promise<ScanResult> {
  const now = Date.now();
  const s = ctx.getState();
  const offline = s.scanner.airplane;
  const token: SignedToken | null = parseToken(raw);
  let result: ScanResult;
  if (!token) {
    result = { id: uid("scan"), at: now, verdict: "malformed", title: "Cod necunoscut", ron: 0, offline, detail: "Payload-ul nu e un token Nibiru Pulse." };
  } else {
    const sigOk = await verifySignature(token);
    const used = s.scanner.redeemedNonces.includes(token.nonce) || s.passes.some((p) => p.token.nonce === token.nonce && p.status === "redeemed");
    if (!sigOk) {
      result = { id: uid("scan"), at: now, verdict: "forged", title: token.title || "Token", ron: 0, offline, detail: "Semnătura HMAC-SHA256 nu corespunde. Token modificat sau fals." };
    } else if (token.exp < now) {
      result = { id: uid("scan"), at: now, verdict: "expired", title: token.title, ron: 0, offline, detail: "Semnătură validă, dar pass-ul a expirat." };
    } else if (used) {
      result = { id: uid("scan"), at: now, verdict: "double", title: token.title, ron: 0, offline, detail: `Nonce ${token.nonce} deja în redeemed_nonces. Double-spend blocat.` };
    } else {
      result = { id: uid("scan"), at: now, verdict: "valid", title: token.title, ron: token.v, offline, detail: `HMAC-SHA256 ✓ • exp ✓ • nonce ${token.nonce} nou • ${tokenBytes(token)} B` };
    }
  }
  ctx.update((d) => {
    d.scanner.lastResult = result;
    d.scanner.history.unshift(result);
    if (d.scanner.history.length > 25) d.scanner.history.length = 25;
    if (result.verdict !== "valid" || !token) return;
    d.scanner.redeemedNonces.push(token.nonce);
    const pass = d.passes.find((p) => p.token.nonce === token.nonce);
    const sectorId = pass ? pass.sectorId : "any";
    if (offline) {
      d.scanner.queue.push({ id: uid("tx"), passId: token.id, title: token.title, sectorId, ron: token.v, at: now });
    } else {
      if (pass) pass.status = "redeemed";
      d.redemptions.push({ id: uid("rd"), passId: token.id, title: token.title, sectorId, ron: token.v, at: now, offline: false });
    }
  });
  return result;
}

export function setAirplane(d: PulseState, on: boolean): number {
  d.scanner.airplane = on;
  if (on) return 0;
  const n = d.scanner.queue.length;
  for (const tx of d.scanner.queue) {
    const pass = d.passes.find((p) => p.id === tx.passId);
    if (pass) pass.status = "redeemed";
    d.redemptions.push({ id: uid("rd"), passId: tx.passId, title: tx.title, sectorId: tx.sectorId, ron: tx.ron, at: Date.now(), offline: true });
  }
  d.scanner.queue = [];
  return n;
}

export function forgeToken(t: SignedToken): string {
  // attacker bumps value 45 -> 450 RON and keeps the old signature
  return JSON.stringify({ ...t, v: t.v * 10 });
}
