"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { PulseState, UiCommand } from "./types";
import { createInitialState } from "./data";
import { uid } from "./util";
import { liveTick } from "./engine";

/**
 * NIBIRU PULSE real-time sync engine
 * ----------------------------------
 * 1. React Context holds the state for this tab.
 * 2. Every mutation is persisted to LocalStorage (offline-first, survives reloads).
 * 3. The full snapshot is broadcast over BroadcastChannel, so /app, /command-center
 *    and /scanner open in other tabs/windows of the same browser update instantly.
 *    (`storage` events are a fallback for browsers without BroadcastChannel.)
 * 4. Optional: set ?sync=http://<laptop-ip>:8000 once to relay through the FastAPI
 *    backend (backend/main.py) so phones on the same Wi-Fi join the demo.
 * 5. One tab is elected "leader" and runs the simulation clock + AI Yield Agent.
 */

const STORAGE_KEY = "nibiru-pulse:state:v3";
const LEADER_KEY = "nibiru-pulse:leader";
const SYNC_URL_KEY = "nibiru-pulse:sync-url";
const CHANNEL = "nibiru-pulse";

type Mutator = (draft: PulseState) => void;
type UiListener = (cmd: UiCommand) => void;

interface PulseCtx {
  state: PulseState;
  hydrated: boolean;
  isLeader: boolean;
  syncUrl: string | null;
  update: (m: Mutator) => void;
  getState: () => PulseState;
  sendUi: (cmd: UiCommand) => void;
  onUi: (l: UiListener) => () => void;
  reset: () => void;
}

const Ctx = createContext<PulseCtx | null>(null);

const memoryStore = new Map<string, string>();
const storage = {
  get(k: string): string | null {
    try {
      return window.localStorage.getItem(k);
    } catch {
      return memoryStore.get(k) ?? null;
    }
  },
  set(k: string, v: string) {
    try {
      window.localStorage.setItem(k, v);
    } catch {
      memoryStore.set(k, v);
    }
  },
  del(k: string) {
    try {
      window.localStorage.removeItem(k);
    } catch {
      memoryStore.delete(k);
    }
  },
};

function load(): PulseState | null {
  const raw = storage.get(STORAGE_KEY);
  if (!raw) return null;
  try {
    const s = JSON.parse(raw) as PulseState;
    if (s && s.v === 3) return s;
  } catch {
    /* ignore */
  }
  return null;
}

export function PulseProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PulseState>(() => createInitialState());
  const [hydrated, setHydrated] = useState(false);
  const [isLeader, setIsLeader] = useState(false);
  const [syncUrl, setSyncUrl] = useState<string | null>(null);
  const ref = useRef(state);
  const chan = useRef<BroadcastChannel | null>(null);
  const tabId = useRef(uid("tab"));
  const uiListeners = useRef(new Set<UiListener>());
  const syncRef = useRef<string | null>(null);

  const commit = useCallback((next: PulseState, origin: "local" | "remote") => {
    ref.current = next;
    setState(next);
    if (origin === "local") {
      const raw = JSON.stringify(next);
      storage.set(STORAGE_KEY, raw);
      chan.current?.postMessage({ type: "state", from: tabId.current, state: next });
      if (syncRef.current) {
        fetch(`${syncRef.current}/state`, { method: "POST", headers: { "Content-Type": "application/json" }, body: raw }).catch(() => {});
      }
    }
  }, []);

  const update = useCallback(
    (m: Mutator) => {
      const draft = structuredClone(ref.current);
      m(draft);
      draft.rev = ref.current.rev + 1;
      commit(draft, "local");
    },
    [commit],
  );

  const adoptRemote = useCallback(
    (incoming: PulseState) => {
      if (!incoming || incoming.v !== 3) return;
      if (incoming.rev < ref.current.rev) return;
      commit(incoming, "remote");
    },
    [commit],
  );

  const emitUiLocal = useCallback((cmd: UiCommand) => {
    uiListeners.current.forEach((l) => l(cmd));
  }, []);

  const sendUi = useCallback(
    (cmd: UiCommand) => {
      emitUiLocal(cmd);
      chan.current?.postMessage({ type: "ui", from: tabId.current, cmd });
    },
    [emitUiLocal],
  );

  const onUi = useCallback((l: UiListener) => {
    uiListeners.current.add(l);
    return () => {
      uiListeners.current.delete(l);
    };
  }, []);

  const reset = useCallback(() => {
    storage.del("nibiru-pulse:onboarded");
    const fresh = createInitialState();
    fresh.rev = ref.current.rev + 1;
    commit(fresh, "local");
    if (syncRef.current) fetch(`${syncRef.current}/reset`, { method: "POST" }).catch(() => {});
  }, [commit]);

  // Hydrate + subscribe
  useEffect(() => {
    const saved = load();
    if (saved) {
      ref.current = saved;
      setState(saved);
    } else {
      storage.set(STORAGE_KEY, JSON.stringify(ref.current));
    }
    setHydrated(true);

    // optional LAN relay
    try {
      const q = new URLSearchParams(window.location.search).get("sync");
      if (q !== null) {
        if (q === "off" || q === "") storage.del(SYNC_URL_KEY);
        else storage.set(SYNC_URL_KEY, q.replace(/\/$/, ""));
      }
    } catch {
      /* ignore */
    }
    syncRef.current = storage.get(SYNC_URL_KEY);
    setSyncUrl(syncRef.current);

    if (typeof BroadcastChannel !== "undefined") {
      const bc = new BroadcastChannel(CHANNEL);
      chan.current = bc;
      bc.onmessage = (ev: MessageEvent) => {
        const msg = ev.data as { type: string; from: string; state?: PulseState; cmd?: UiCommand };
        if (msg.from === tabId.current) return;
        if (msg.type === "state" && msg.state) adoptRemote(msg.state);
        if (msg.type === "ui" && msg.cmd) emitUiLocal(msg.cmd);
      };
    }
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          adoptRemote(JSON.parse(e.newValue));
        } catch {
          /* ignore */
        }
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("storage", onStorage);
      chan.current?.close();
      chan.current = null;
    };
  }, [adoptRemote, emitUiLocal]);

  // LAN relay polling
  useEffect(() => {
    if (!syncUrl) return;
    let alive = true;
    const poll = async () => {
      try {
        const r = await fetch(`${syncUrl}/state?since=${ref.current.rev}`);
        if (r.ok) {
          const body = await r.json();
          if (alive && body && body.state) adoptRemote(body.state as PulseState);
        }
      } catch {
        /* backend offline: keep working locally */
      }
    };
    const t = window.setInterval(poll, 1000);
    poll();
    return () => {
      alive = false;
      window.clearInterval(t);
    };
  }, [syncUrl, adoptRemote]);

  // Leader election + simulation clock
  useEffect(() => {
    if (!hydrated) return;
    const claim = () => {
      const now = Date.now();
      let cur: { id: string; ts: number } | null = null;
      try {
        cur = JSON.parse(storage.get(LEADER_KEY) || "null");
      } catch {
        cur = null;
      }
      const mine = !cur || cur.id === tabId.current || now - cur.ts > 4500;
      if (mine) storage.set(LEADER_KEY, JSON.stringify({ id: tabId.current, ts: now }));
      setIsLeader(mine);
      return mine;
    };
    claim();
    const t = window.setInterval(() => {
      if (claim()) update((d) => liveTick(d, Date.now()));
    }, 2500);
    const release = () => {
      try {
        const cur = JSON.parse(storage.get(LEADER_KEY) || "null");
        if (cur && cur.id === tabId.current) storage.del(LEADER_KEY);
      } catch {
        /* ignore */
      }
    };
    window.addEventListener("beforeunload", release);
    return () => {
      window.clearInterval(t);
      window.removeEventListener("beforeunload", release);
      release();
    };
  }, [hydrated, update]);

  const value = useMemo<PulseCtx>(
    () => ({ state, hydrated, isLeader, syncUrl, update, getState: () => ref.current, sendUi, onUi, reset }),
    [state, hydrated, isLeader, syncUrl, update, sendUi, onUi, reset],
  );

  return (
    <Ctx.Provider value={value}>
      {hydrated ? (
        children
      ) : (
        <div className="grid min-h-[100dvh] place-items-center bg-obsidian font-mono text-xs text-white/40">NIBIRU PULSE • sync…</div>
      )}
    </Ctx.Provider>
  );
}

export function usePulse(): PulseCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error("usePulse must be used inside <PulseProvider>");
  return c;
}

export function useUi(listener: UiListener) {
  const { onUi } = usePulse();
  const ref = useRef(listener);
  ref.current = listener;
  useEffect(() => onUi((c) => ref.current(c)), [onUi]);
}

/** Re-render every `ms` (for countdowns). */
export function useNow(ms = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), ms);
    return () => window.clearInterval(t);
  }, [ms]);
  return now;
}
