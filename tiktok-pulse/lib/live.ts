"use client";
import { useEffect, useRef, useState } from "react";
import { API, actBackend, useBackendLive } from "./backend";
import { RISING_MAX_FOLLOWERS } from "./config";
import type { PublicState, Submission, User } from "./types";

/** Starea live din store-ul demo: SSE, iar dacă pică, polling la 2 secunde. */
function useDemoLive() {
  const [state, setState] = useState<PublicState | null>(null);
  const [mode, setMode] = useState<"sse" | "poll" | "connecting">("connecting");
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    let es: EventSource | null = null;
    let closed = false;
    const poll = async () => {
      try {
        const r = await fetch("/api/state", { cache: "no-store" });
        if (r.ok) setState(await r.json());
      } catch {
        /* încercăm din nou */
      }
    };
    const startPolling = () => {
      if (pollRef.current) return;
      setMode("poll");
      poll();
      pollRef.current = setInterval(poll, 2000);
    };
    try {
      es = new EventSource("/api/stream");
      es.onmessage = (e) => {
        setState(JSON.parse(e.data));
        setMode("sse");
        if (pollRef.current) {
          clearInterval(pollRef.current);
          pollRef.current = null;
        }
      };
      es.onerror = () => {
        if (!closed) startPolling(); // EventSource se reconectează singur; între timp facem polling
      };
    } catch {
      startPolling();
    }
    return () => {
      closed = true;
      es?.close();
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, []);

  return { state, mode };
}

/** Sursa se alege la build: NEXT_PUBLIC_PULSE_API setată = backend-ul echipei (ai/), altfel datele demo. */
export const useLive = API ? useBackendLive : useDemoLive;
export const IS_BACKEND = !!API;

export function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

export async function act<T = unknown>(name: string, body: Record<string, unknown> = {}) {
  if (API) return (await actBackend(name, body)) as { ok: boolean; result?: T; error?: string; checks?: Record<string, boolean> };
  const r = await fetch("/api/action/" + name, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await r.json()) as { ok: boolean; result?: T; error?: string; checks?: Record<string, boolean> };
  return data;
}

export const fmt = (n: number) => Math.round(n).toLocaleString("ro-RO");
export const short = (n: number) =>
  n >= 1_000_000 ? (n / 1_000_000).toFixed(1).replace(".0", "") + "M"
  : n >= 1000 ? (n / 1000).toFixed(n >= 100_000 ? 0 : 1).replace(".0", "") + "k"
  : String(n);

export function mmss(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export interface Row {
  sub: Submission;
  user: User;
}

/** Doar clipurile aprobate, publice, fără boți, de la conturi nesuspendate ajung pe billboard. */
export function billboardRows(s: PublicState): Row[] {
  const users = new Map(s.users.map((u) => [u.id, u]));
  return s.submissions
    .filter((x) => x.status === "approved" && x.isPublic && !x.botFlag && !users.get(x.userId)?.banned)
    .map((sub) => ({ sub, user: users.get(sub.userId)! }))
    .sort((a, b) => b.sub.views - a.sub.views);
}

export function leaderboards(s: PublicState) {
  const rows = billboardRows(s);
  const allTime = rows.slice(0, 5);
  const rising = rows.filter((r) => r.user.followers < RISING_MAX_FOLLOWERS).slice(0, 5);
  const spotlight = [...rows].sort((a, b) => b.sub.views - b.sub.viewsHourAgo - (a.sub.views - a.sub.viewsHourAgo))[0];
  return { allTime, rising, spotlight };
}
