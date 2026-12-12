"use client";
// Client pentru quest-urile TikTok, pe backend-ul echipei (ai/, FastAPI + WebSocket).
// Contract: docs/CONTRACTS.md, „Quest-uri și clipuri”. Formele copiază modelele din ai/pulse/models.py.
// Adus din tiktok-pulse/lib/backend.ts (testat cap-coadă pe backend), fără store-ul demo.
import { useCallback, useEffect, useRef, useState } from "react";
import type { ZoneId } from "./config";

export const API = (process.env.NEXT_PUBLIC_PULSE_API ?? "http://localhost:8000").replace(/\/$/, "");
// Doar local / pe laptopul de demo. Pe un deploy public, adminul nu stă în browser.
const ADMIN_TOKEN = process.env.NEXT_PUBLIC_PULSE_ADMIN_TOKEN ?? "";

export type QuestReward = "softdrink" | "merch" | "credits";

export interface Quest {
  quest_id: string;
  kind: "flash" | "daily";
  zone: ZoneId;
  relieves: ZoneId | null;
  linked_offer_id: string | null;
  title: string;
  prompt: string;
  hashtag: string;
  reward_type: QuestReward;
  reward_label: string;
  reward_ron: number;
  slots: number;
  slots_used: number;
  starts_at: number;
  ends_at: number;
  active: boolean;
  auto: boolean;
  visits: number;
  clips: number;
  views: number;
}

export interface Clip {
  clip_id: string;
  quest_id: string;
  zone: ZoneId;
  creator: string;
  device_id: string | null;
  simulated: boolean;
  status: "pending" | "approved" | "rejected";
  views: number;
  likes: number;
  views_prev: number;
  public: boolean;
  flag: string | null;
  created_at: number;
}

export interface WalletItem {
  source: "offer" | "quest";
  id: string;
  title: string;
  redeem_at: ZoneId;
  voucher: string;
  status: "ready" | "redeemed" | "revoked";
}

export interface Kpi {
  id: string;
  label: string;
  value: number;
  unit: string;
}

export interface PulseState {
  now: number;
  sim_time: string;
  speed: number;
  kpis: Kpi[];
  quests: Quest[];
}

export interface TickerItem {
  id: string;
  ts: number;
  tone: "free" | "crowd" | "pop" | "fg";
  text: string;
  public: boolean;
}

export function kpi(s: PulseState | null, id: string) {
  return s?.kpis.find((k) => k.id === id)?.value ?? 0;
}

// ---------- identitatea telefonului ----------

export function deviceId(): string {
  if (typeof window === "undefined") return "00000000";
  let id = localStorage.getItem("pulse-device");
  if (!id || !/^[a-z0-9]{8}$/.test(id)) {
    const abc = "abcdefghijklmnopqrstuvwxyz0123456789";
    id = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => abc[b % 36]).join("");
    localStorage.setItem("pulse-device", id);
  }
  return id;
}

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

// ---------- sincronizare: WebSocket /ws + reîncărcare la 3 s ----------

export function useQuestsLive() {
  const [state, setState] = useState<PulseState | null>(null);
  const [quests, setQuests] = useState<Quest[]>([]);
  const [clips, setClips] = useState<Clip[]>([]);
  const [wallet, setWallet] = useState<WalletItem[]>([]);
  const [ticker, setTicker] = useState<TickerItem[]>([]);
  const [link, setLink] = useState<"live" | "poll" | "offline">("poll");
  // Pe server rămâne "00000000"; pe client e id-ul din localStorage. Nu schimbă HTML-ul inițial (listele pornesc goale).
  const [device] = useState(() => (typeof window === "undefined" ? "00000000" : deviceId()));
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refreshRef = useRef<() => Promise<void>>(async () => {});

  useEffect(() => {
    const dev = deviceId();
    let alive = true;

    const refresh = async () => {
      try {
        const [s, q, c, w] = await Promise.all([
          http<PulseState>("/state"),
          http<Quest[]>("/quests"),
          http<Clip[]>("/clips?status=all&limit=200"),
          http<WalletItem[]>("/wallet/" + dev),
        ]);
        if (!alive) return;
        setState(s);
        setQuests(q);
        setClips(c);
        setWallet(w);
        setLink((m) => (m === "offline" ? "poll" : m));
      } catch {
        if (alive) setLink("offline");
      }
    };
    refreshRef.current = refresh;
    const soon = () => {
      if (pending.current) return;
      pending.current = setTimeout(() => {
        pending.current = null;
        refresh();
      }, 300);
    };
    const push = (text: string, tone: TickerItem["tone"], isPublic = true) =>
      setTicker((t) => [{ id: Math.random().toString(36).slice(2), ts: Date.now(), tone, text, public: isPublic }, ...t].slice(0, 30));

    refresh();
    const poll = setInterval(refresh, 3000);
    let ws: WebSocket | null = null;
    try {
      ws = new WebSocket(API.replace(/^http/, "ws") + "/ws");
      ws.onopen = () => setLink("live");
      ws.onclose = () => alive && setLink("poll");
      ws.onmessage = (e) => {
        const msg = JSON.parse(e.data) as { type: string; data: Record<string, unknown> };
        const d = msg.data as Partial<Clip & Quest> & { device_id?: string; was_on_screens?: boolean };
        if (msg.type === "state") setState(msg.data as unknown as PulseState);
        if (msg.type === "clip.approved") push(`@${d.creator} a intrat pe ecranul mare`, "free");
        if (msg.type === "clip.flagged") push(`Anti-fraudă: clipul lui @${d.creator} a fost scos (${d.flag ?? "respins"})`, "crowd", false);
        if (msg.type === "quest.created") push(`Flash quest live la ${d.zone ? zoneShort(d.zone) : ""}: ${d.title}`, "pop");
        if (msg.type === "wallet.reward" && d.device_id === dev) push("Premiu nou în wallet", "free", false);
        if (msg.type.startsWith("clip") || msg.type.startsWith("quest") || msg.type.startsWith("wallet") || msg.type === "sim.reset") soon();
      };
    } catch {
      // fără WebSocket rămânem pe reîncărcarea la 3 s (link pornește ca "poll")
    }
    return () => {
      alive = false;
      clearInterval(poll);
      ws?.close();
    };
  }, []);

  const refresh = useCallback(() => refreshRef.current(), []);
  return { state, quests, clips, wallet, ticker, link, device, refresh };
}

const SHORT: Record<string, string> = { mainstage: "Arena", underground: "Central Stage", south_bar: "HYPE", sponsor_arena: "Parteneri" };
function zoneShort(z: string) {
  return SHORT[z] ?? z;
}

// ---------- acțiuni ----------

export const actions = {
  submit: (questId: string, handle: string, url: string) =>
    http<Clip>(`/quests/${questId}/clips`, { method: "POST", body: JSON.stringify({ device_id: deviceId(), handle, url }) }),
  /** Verificarea înainte de a arăta QR-ul: premiul mai e valabil (clipul n-a fost șters)? */
  checkVoucher: async (id: string) => {
    const w = await http<WalletItem[]>("/wallet/" + deviceId());
    return w.find((x) => x.id === id) ?? null;
  },
  approve: (clipId: string) => http<Clip>(`/clips/${clipId}/approve`, { method: "POST", admin: true }),
  reject: (clipId: string) => http<Clip>(`/clips/${clipId}/reject`, { method: "POST", admin: true }),
  demo: (clipId: string, kind: "viral" | "bots" | "deleted") =>
    http<Clip>(`/clips/${clipId}/demo`, { method: "POST", admin: true, body: JSON.stringify({ kind }) }),
  flash: (zone: ZoneId, slots: number, reward_type?: QuestReward) =>
    http<Quest>("/quests", { method: "POST", admin: true, body: JSON.stringify({ zone, minutes: 30, slots, reward_type }) }),
  stopQuest: (questId: string) => http<Quest>(`/quests/${questId}`, { method: "DELETE", admin: true }),
  reset: () => http("/sim/reset", { method: "POST", admin: true }),
  /** Validare la bar, ca la scanner: zona e câmpul 6 din V1.<device>.P1.<offer>.<shown_at>.<redeem_at>... */
  validate: async (voucher: string) => {
    const zone = voucher.split(".")[5] ?? "south_bar";
    const res = await http<{ outcome: string; detail: string }[]>("/validations", {
      method: "POST",
      body: JSON.stringify({
        items: [{ voucher, scanner_id: "cc-desk", zone, scanned_at: Math.floor(Date.now() / 1000), local_outcome: "valid" }],
      }),
    });
    return res[0];
  },
};
