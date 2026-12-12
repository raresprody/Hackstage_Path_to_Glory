"use client";
// Adaptor spre backend-ul echipei (ai/, FastAPI + WebSocket), după docs/CONTRACTS.md (T31, T22).
// Când NEXT_PUBLIC_PULSE_API e setată, ecranele citesc de acolo în loc de store-ul demo din lib/store.ts.
// Formele de mai jos copiază modelele Pydantic din ai/pulse/models.py. Dacă se schimbă contractul, se schimbă și aici.
import { useEffect, useRef, useState } from "react";
import { PAID_CPM_RON, TIERS, ZONES } from "./config";
import { parseTikTokUrl } from "./tiktok";
import type { Metrics, PublicState, Quest, Submission, TickerEvent, User, Voucher, ZoneId } from "./types";

export const API = (process.env.NEXT_PUBLIC_PULSE_API ?? "").replace(/\/$/, "");
const ADMIN_TOKEN = process.env.NEXT_PUBLIC_PULSE_ADMIN_TOKEN ?? ""; // doar local; pe Railway adminul nu stă în browser
export const BACKEND_ZONES: ZoneId[] = ["mainstage", "south_bar", "sponsor_arena", "underground"]; // D1

// ---------- formele din contract ----------

type BReward = "softdrink" | "merch" | "credits";

export interface BQuest {
  quest_id: string; kind: "flash" | "daily"; zone: ZoneId; relieves: ZoneId | null; linked_offer_id: string | null;
  title: string; prompt: string; hashtag: string; reward_type: BReward; reward_label: string; reward_ron: number;
  slots: number; slots_used: number; starts_at: number; ends_at: number; active: boolean; auto: boolean;
  visits: number; clips: number; views: number;
}

export interface BClip {
  clip_id: string; quest_id: string; zone: ZoneId; creator: string; device_id: string | null; simulated: boolean;
  status: "pending" | "approved" | "rejected"; views: number; likes: number; views_prev: number; public: boolean;
  flag: string | null; created_at: number;
}

export interface BWalletItem {
  source: "offer" | "quest"; id: string; title: string; redeem_at: ZoneId; voucher: string;
  status: "ready" | "redeemed" | "revoked";
}

interface BKpi { id: string; label: string; value: number; unit: string }
interface BState { now: number; sim_time: string; kpis: BKpi[]; quests: BQuest[] }

interface Raw {
  state: BState | null;
  quests: BQuest[];
  clips: BClip[];
  wallet: BWalletItem[];
  ticker: TickerEvent[];
}

// ---------- identitatea telefonului ----------

export function deviceId(): string {
  if (typeof window === "undefined") return "00000000";
  let id = localStorage.getItem("pulse-device");
  if (!id || !/^[a-z0-9]{8}$/.test(id)) {
    id = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");
    localStorage.setItem("pulse-device", id);
  }
  return id;
}

const ME = "me";

async function http<T>(path: string, init?: RequestInit & { admin?: boolean }): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (init?.admin && ADMIN_TOKEN) headers["X-Pulse-Admin"] = ADMIN_TOKEN;
  const r = await fetch(API + path, { ...init, headers, cache: "no-store" });
  const data = await r.json().catch(() => null);
  if (!r.ok) {
    const detail = (data as { detail?: unknown } | null)?.detail;
    throw new Error(typeof detail === "string" ? detail : `Eroare ${r.status}`);
  }
  return data as T;
}

// ---------- maparea pe forma folosită de ecrane ----------

const EMOJI: Record<BReward, string> = { softdrink: "🥤", merch: "👕", credits: "🪙" };

function mapQuest(q: BQuest): Quest {
  return {
    id: q.quest_id, kind: q.kind, audience: "festival", emoji: q.kind === "flash" ? "⚡" : EMOJI[q.reward_type],
    title: q.title, prompt: q.prompt + (q.hashtag ? ` Pune #${q.hashtag} în descriere.` : ""), zone: q.zone,
    reward: q.reward_label, rewardRon: q.reward_ron, instant: true, multiplier: q.kind === "flash" ? 2 : 1,
    slots: q.slots, slotsUsed: q.slots_used, startsAt: q.starts_at * 1000, endsAt: q.ends_at * 1000, active: q.active,
  };
}

function mapClip(c: BClip, me: string): Submission {
  return {
    id: c.clip_id, userId: c.device_id === me ? ME : "c:" + c.creator, questId: c.quest_id, url: "", videoId: c.clip_id,
    caption: c.simulated ? "vizualizări simulate" : "trimis din /app", views: c.views, likes: c.likes,
    viewsHourAgo: c.views_prev, status: c.status, isPublic: c.public,
    botFlag: !!c.flag && c.public, botReason: c.flag ?? undefined, source: "demo", createdAt: c.created_at * 1000,
  };
}

function kpi(s: BState | null, id: string) {
  return s?.kpis.find((k) => k.id === id)?.value ?? 0;
}

export function toPublicState(raw: Raw, me: string, myHandle: string): PublicState {
  const subs = raw.clips.map((c) => mapClip(c, me));
  myHandle = raw.clips.filter((c) => c.device_id === me).sort((a, b) => b.created_at - a.created_at)[0]?.creator ?? myHandle;
  const users = new Map<string, User>();
  users.set(ME, {
    id: ME, mode: "festival", handle: myHandle || "tu", name: "Tu", followers: 0, avatar: "🌊",
    banned: raw.clips.some((c) => c.device_id === me && !c.public && c.status === "rejected"),
    banReason: "Post & Delete: clipul a fost șters sau făcut privat",
  });
  for (const c of raw.clips) {
    const id = c.device_id === me ? ME : "c:" + c.creator;
    if (!users.has(id)) {
      users.set(id, {
        id, mode: "festival", handle: c.creator, name: c.creator, followers: 0, avatar: c.simulated ? "🎬" : "📱",
        banned: !c.public && c.status === "rejected",
        banReason: !c.public ? "Post & Delete: clip șters după premiu" : undefined,
      });
    }
  }
  const vouchers: Voucher[] = raw.wallet.map((w) => ({
    id: w.id, userId: ME, submissionId: "", kind: "quest", title: w.title, where: ZONES[w.redeem_at]?.name ?? w.redeem_at,
    valueRon: 0, ticket: false, status: w.status, createdAt: Date.now(), token: w.voucher,
    revokedReason: w.status === "revoked" ? "Anulat de anti-fraudă" : undefined,
  }));
  const views = kpi(raw.state, "ugc_views");
  const cpm = kpi(raw.state, "ugc_cpm");
  const metrics: Metrics = {
    organicViews: views, ugcVideos: kpi(raw.state, "ugc_clips"), vouchersRedeemed: kpi(raw.state, "claims"),
    vouchersIssued: kpi(raw.state, "claims"), rewardCostRon: (cpm * views) / 1000, cpmRon: cpm, paidCpmRon: PAID_CPM_RON,
    savingsRon: Math.max(0, (views / 1000) * (PAID_CPM_RON - cpm)), homeCreators: 0, ticketsWon: 0, ticketsConverted: 0,
  };
  return {
    now: Date.now(), version: 0, hashtag: "#" + (raw.quests[0]?.hashtag ?? "NibiruPulse"), appUserId: ME, homeUserId: ME,
    source: "backend", simTime: raw.state?.sim_time, tiers: TIERS, users: [...users.values()],
    quests: raw.quests.map(mapQuest), submissions: subs, vouchers, ticker: raw.ticker, metrics,
  };
}

// ---------- sincronizare: WebSocket /ws + reîncărcare la 3 s ----------

export function useBackendLive() {
  const [raw, setRaw] = useState<Raw>({ state: null, quests: [], clips: [], wallet: [], ticker: [] });
  const [mode, setMode] = useState<"sse" | "poll" | "connecting">("connecting");
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const dev = deviceId();
    let alive = true;
    const refresh = async () => {
      try {
        const [state, quests, clips, wallet] = await Promise.all([
          http<BState>("/state"),
          http<BQuest[]>("/quests"),
          http<BClip[]>("/clips?status=all&limit=100"),
          http<BWalletItem[]>("/wallet/" + dev),
        ]);
        if (alive) setRaw((r) => ({ ...r, state, quests, clips, wallet }));
      } catch {
        if (alive) setMode("poll");
      }
    };
    const soon = () => {
      if (pending.current) return;
      pending.current = setTimeout(() => {
        pending.current = null;
        refresh();
      }, 400);
    };
    const pushTick = (text: string, kind: TickerEvent["kind"], isPublic = true) =>
      setRaw((r) => ({
        ...r,
        ticker: [{ id: Math.random().toString(36).slice(2), ts: Date.now(), kind, text, public: isPublic }, ...r.ticker].slice(0, 40),
      }));

    refresh();
    const poll = setInterval(refresh, 3000);
    let ws: WebSocket | null = null;
    try {
      ws = new WebSocket(API.replace(/^http/, "ws") + "/ws");
      ws.onopen = () => setMode("sse");
      ws.onclose = () => setMode("poll");
      ws.onmessage = (e) => {
        const msg = JSON.parse(e.data) as { type: string; data: Record<string, unknown> };
        if (msg.type === "state") setRaw((r) => ({ ...r, state: msg.data as unknown as BState }));
        const d = msg.data as Partial<BClip & BQuest>;
        if (msg.type === "clip.approved") pushTick(`🎬 @${d.creator} a intrat pe ecranul mare`, "viral");
        if (msg.type === "clip.flagged") pushTick(`🛡️ Anti-fraudă: clipul lui @${d.creator} a fost scos (${d.flag ?? "respins"})`, "bot", false);
        if (msg.type === "quest.created") pushTick(`⚡ FLASH QUEST LIVE la ${ZONES[d.zone as ZoneId]?.short ?? d.zone}: ${d.title}!`, "flash");
        if (msg.type === "wallet.reward" && (msg.data as { device_id?: string }).device_id === dev) pushTick("🎁 Premiu nou în wallet", "tier", false);
        if (msg.type.startsWith("clip") || msg.type.startsWith("quest") || msg.type.startsWith("wallet") || msg.type === "sim.reset") soon();
      };
    } catch {
      setMode("poll");
    }
    return () => {
      alive = false;
      clearInterval(poll);
      ws?.close();
    };
  }, []);

  const [handle, setHandle] = useState("");
  useEffect(() => setHandle(localStorage.getItem("pulse-handle") ?? ""), [raw.clips.length]);
  const state = raw.state ? toPublicState(raw, deviceId(), handle) : null;
  return { state, mode };
}

// ---------- acțiunile ecranelor, traduse în endpoint-uri ----------

type Result = { ok: boolean; result?: unknown; error?: string; checks?: Record<string, boolean> };

export async function actBackend(name: string, b: Record<string, unknown>): Promise<Result> {
  const s = (k: string) => String(b[k] ?? "");
  try {
    switch (name) {
      case "submit": {
        const parsed = parseTikTokUrl(s("url"));
        if (!parsed) return { ok: false, error: "Link invalid. Formatul e tiktok.com/@cont/video/123…", checks: { format: false } };
        localStorage.setItem("pulse-handle", parsed.handle);
        const clip = await http<BClip>(`/quests/${s("questId")}/clips`, {
          method: "POST", body: JSON.stringify({ device_id: deviceId(), handle: parsed.handle, url: s("url") }),
        });
        return { ok: true, result: { submission: clip } };
      }
      case "activate": {
        // backend-ul nu are încă activare „just in time”; verificăm starea curentă din wallet
        const w = await http<BWalletItem[]>("/wallet/" + deviceId());
        const item = w.find((x) => x.id === s("voucherId"));
        if (!item) return { ok: false, error: "Voucher inexistent" };
        if (item.status !== "ready") return { ok: true, result: { ok: false, reason: "Voucherul a fost anulat sau folosit." } };
        return { ok: true, result: { ok: true } };
      }
      case "redeem": {
        // V1.<device>.P1.<offer>.<shown_at>.<redeem_at>... → zona e al șaselea câmp
        const zone = s("zone") || s("token").split(".")[5] || "south_bar";
        const res = await http<{ outcome: string; detail: string }[]>("/validations", {
          method: "POST",
          body: JSON.stringify({
            items: [{ voucher: s("token"), scanner_id: "admin-desk", zone, scanned_at: Math.floor(Date.now() / 1000), local_outcome: "valid" }],
          }),
        });
        const r = res[0];
        return r?.outcome === "valid" ? { ok: true, result: r } : { ok: false, error: r?.detail ?? "Respins" };
      }
      case "moderate":
        return { ok: true, result: await http(`/clips/${s("submissionId")}/${b.approve ? "approve" : "reject"}`, { method: "POST", admin: true }) };
      case "sim-spike":
      case "sim-bot":
      case "sim-post-delete": {
        const kind = name === "sim-spike" ? "viral" : name === "sim-bot" ? "bots" : "deleted";
        const id = s("submissionId");
        if (!id) return { ok: false, error: "Alege un clip" };
        return { ok: true, result: await http(`/clips/${id}/demo`, { method: "POST", admin: true, body: JSON.stringify({ kind }) }) };
      }
      case "flash":
        return {
          ok: true,
          result: await http("/quests", { method: "POST", admin: true, body: JSON.stringify({ zone: s("zone"), minutes: 30, slots: Number(b.slots ?? 50) }) }),
        };
      case "reset":
        return { ok: true, result: await http("/sim/reset", { method: "POST", admin: true }) };
      default:
        return { ok: false, error: "Funcția asta merge doar pe datele demo (nu există încă în backend)." };
    }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Eroare de rețea" };
  }
}
