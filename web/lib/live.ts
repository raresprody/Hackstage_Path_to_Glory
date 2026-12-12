/**
 * Sursa unică de date live pentru toate ecranele.
 * - live: WebSocket /ws de la backend, cu reconectare;
 * - demo: reluarea serii din scenario.json (D9), cu ceasul comun tuturor tab-urilor din browser;
 * - auto (implicit): live, iar dacă backend-ul nu răspunde, trece pe demo și revine singur când apare.
 * Ecranele citesc doar PulseView (reducer.ts) și apelează `controls`, care merg la fel în ambele moduri.
 */
import { claimOffer, getClips, getDecisions, getHealth, getKeys, simJump, simReset, simSpeed } from "./client";
import { SCENARIO_URL, WS_URL, configuredMode, type Mode } from "./config";
import { emptyView, reduce, type PulseView } from "./reducer";
import { frameIndex, messagesBetween, seekMessages, type Scenario } from "./scenario";
import type { ClaimResponse, Offer, PulseMessage } from "./types";
import { makeVoucher } from "./voucher";

const JUMPS = { start: 0, headliner: 285, underground_peak: 380 } as const;
export type JumpTarget = keyof typeof JUMPS | number;

const DEMO_KEY = "pulse:demo-clock";
const KEY_CACHE = "pulse:public-key";
/** Telefonul a văzut backend-ul cel puțin o dată: fără semnal rămânem pe datele reale, nu trecem pe demo. */
const SEEN_LIVE = "pulse:seen-live";
const LAST_STATE = "pulse:last-state";
const BUS = "pulse-demo";
const DEFAULT_DEMO = { startMinute: JUMPS.headliner, speed: 10 };

interface DemoClock { epoch: number; startMinute: number; speed: number }

class PulseLive {
  view: PulseView = emptyView();
  private listeners = new Set<() => void>();
  private msgListeners = new Set<(m: PulseMessage) => void>();
  private mode: Mode = "auto";
  private started = false;
  private ws: WebSocket | null = null;
  private retry = 0;
  private everLive = false;
  private timers: ReturnType<typeof setTimeout>[] = [];
  private probe: ReturnType<typeof setInterval> | null = null;
  private scenario: Scenario | null = null;
  private demoTimer: ReturnType<typeof setInterval> | null = null;
  private demoIndex = -1;
  private bus: BroadcastChannel | null = null;
  private lastSaved = 0;

  /* ---------- abonare (useSyncExternalStore) ---------- */
  subscribe = (fn: () => void) => {
    this.start();
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  };
  getSnapshot = () => this.view;
  /** Mesajele brute, pentru efecte (vibrație la ofertă nouă, Vault la wallet.reward). */
  onMessage(fn: (m: PulseMessage) => void) {
    this.start();
    this.msgListeners.add(fn);
    return () => void this.msgListeners.delete(fn);
  }

  private set(v: PulseView) {
    this.view = v;
    this.listeners.forEach((f) => f());
  }
  private apply(m: PulseMessage) {
    this.set(reduce(this.view, m));
    this.msgListeners.forEach((f) => f(m));
    // ultima stare reală, ca aplicația să arate zonele și fără semnal (o dată la 5 s)
    if (this.view.source === "live" && this.view.state && Date.now() - this.lastSaved > 5000) {
      this.lastSaved = Date.now();
      try {
        localStorage.setItem(LAST_STATE, JSON.stringify(this.view.state));
      } catch {
        /* plin sau privat */
      }
    }
  }
  /**
   * Telefonul fanului (/app) și scanner-ul rămân pe datele reale când pică semnalul: demo-ul ar arăta
   * oferte inventate, iar pe scanner ar schimba cheia publică și ar respinge voucherele reale.
   * Command center-ul și ecranele de display trec în continuare pe seara demo (D9) dacă pică backend-ul.
   */
  private stayLiveOffline() {
    if (this.mode !== "auto" || localStorage.getItem(SEEN_LIVE) !== "1") return false;
    return navigator.onLine === false || /^\/(app|scanner)(\/|$)/.test(window.location.pathname);
  }

  start() {
    if (this.started || typeof window === "undefined") return;
    this.started = true;
    this.mode = configuredMode();
    this.bus = "BroadcastChannel" in window ? new BroadcastChannel(BUS) : null;
    this.bus?.addEventListener("message", (e: MessageEvent<PulseMessage>) => {
      if (this.view.source === "demo") this.apply(e.data);
    });
    window.addEventListener("storage", (e) => {
      if (e.key === DEMO_KEY && this.view.source === "demo") this.seekDemo();
    });
    const cached = localStorage.getItem(KEY_CACHE);
    if (cached) this.set({ ...this.view, publicKey: cached });
    if (this.mode !== "demo" && this.stayLiveOffline()) {
      try {
        const last = JSON.parse(localStorage.getItem(LAST_STATE) ?? "null");
        if (last) this.set({ ...this.view, source: "live", connected: false, state: last });
      } catch {
        /* stricat */
      }
    }
    window.addEventListener("online", () => {
      if (!this.ws && this.view.source === "live") this.connect();
    });
    if (this.mode === "demo") void this.startDemo();
    else this.connect();
  }

  /* ---------- live ---------- */
  private connect() {
    if (this.ws) return;
    let opened = false;
    const ws = new WebSocket(WS_URL);
    this.ws = ws;
    const giveUp = setTimeout(() => {
      if (!opened && this.mode === "auto" && !this.everLive) ws.close();
    }, 5000);
    ws.onopen = () => {
      opened = true;
      clearTimeout(giveUp);
      this.retry = 0;
      this.everLive = true;
      localStorage.setItem(SEEN_LIVE, "1");
      this.stopDemo();
      this.set({ ...this.view, source: "live", connected: true });
      void this.seedLive();
    };
    ws.onmessage = (e) => {
      try {
        this.apply(JSON.parse(e.data) as PulseMessage);
      } catch {
        /* mesaj necunoscut */
      }
    };
    ws.onclose = () => {
      clearTimeout(giveUp);
      this.ws = null;
      if (this.view.source === "live") this.set({ ...this.view, connected: false });
      this.retry += 1;
      if (this.stayLiveOffline()) {
        // la festival: fără semnal arătăm ultima stare reală și reîncercăm; demo-ul ar da vouchere false
        if (this.view.source !== "live") this.set({ ...this.view, source: "live", connected: false });
        this.timers.push(setTimeout(() => this.connect(), Math.min(15_000, 1000 * 2 ** Math.min(this.retry, 4))));
        return;
      }
      if (this.mode === "auto" && (!this.everLive || this.retry >= 3)) {
        if (this.view.source !== "demo") void this.startDemo();
        this.probeLive();
        return;
      }
      this.timers.push(setTimeout(() => this.connect(), Math.min(10_000, 1000 * 2 ** Math.min(this.retry, 4))));
    };
  }

  private async seedLive() {
    try {
      const [decisions, clips, keys] = await Promise.all([getDecisions(), getClips({ limit: 60 }), getKeys()]);
      localStorage.setItem(KEY_CACHE, keys.public_key);
      this.set({ ...this.view, decisions, clips, publicKey: keys.public_key });
    } catch {
      /* rămân doar mesajele WS */
    }
  }

  /** În modul auto, pe demo: verifică la 15 s dacă backend-ul a revenit. */
  private probeLive() {
    if (this.probe) return;
    this.probe = setInterval(async () => {
      try {
        await getHealth();
        clearInterval(this.probe!);
        this.probe = null;
        this.retry = 0;
        this.everLive = false;
        this.connect();
      } catch {
        /* încă offline */
      }
    }, 15_000);
  }

  /* ---------- demo offline ---------- */
  private clock(): DemoClock {
    try {
      const c = JSON.parse(localStorage.getItem(DEMO_KEY) ?? "null") as DemoClock | null;
      if (c && c.epoch) return c;
    } catch {
      /* stricat */
    }
    return this.saveClock({ epoch: Date.now(), ...DEFAULT_DEMO });
  }
  private saveClock(c: DemoClock) {
    localStorage.setItem(DEMO_KEY, JSON.stringify(c));
    return c;
  }
  private demoMinuteNow(c = this.clock()) {
    const sc = this.scenario!;
    const last = sc.frames[sc.frames.length - 1].m;
    const elapsed = Math.floor(((Date.now() - c.epoch) / 60_000) * c.speed);
    return c.startMinute + (elapsed % Math.max(1, last - c.startMinute + 1));
  }

  private async startDemo() {
    if (!this.scenario) {
      try {
        this.scenario = (await (await fetch(SCENARIO_URL)).json()) as Scenario;
      } catch {
        return;
      }
    }
    if (this.view.source === "live" && this.view.connected) return;
    this.set({ ...emptyView("demo"), connected: true, publicKey: this.scenario.public_key_b64u });
    this.seekDemo();
    if (this.demoTimer) clearInterval(this.demoTimer);
    this.demoTimer = setInterval(() => this.tickDemo(), 1000);
  }
  private seekDemo() {
    const sc = this.scenario;
    if (!sc) return;
    const c = this.clock();
    this.demoIndex = frameIndex(sc, this.demoMinuteNow(c));
    const now = Math.floor(Date.now() / 1000);
    for (const m of seekMessages(sc, this.demoIndex, now, c.speed)) this.apply(m);
  }
  private tickDemo() {
    const sc = this.scenario;
    if (!sc || this.view.source !== "demo") return;
    const c = this.clock();
    const i = frameIndex(sc, this.demoMinuteNow(c));
    if (i === this.demoIndex) return;
    if (i < this.demoIndex) return this.seekDemo(); // a luat-o de la capăt
    const now = Math.floor(Date.now() / 1000);
    for (const m of messagesBetween(sc, this.demoIndex, i, now, c.speed)) this.apply(m);
    this.demoIndex = i;
  }
  private stopDemo() {
    if (this.demoTimer) clearInterval(this.demoTimer);
    this.demoTimer = null;
  }

  /** În demo, mesajele locale (validări, revendicări) ajung și în celelalte tab-uri. */
  broadcastDemo(m: PulseMessage) {
    if (this.view.source !== "demo") return;
    this.apply(m);
    this.bus?.postMessage(m);
  }

  /* ---------- comenzi, la fel pe live și pe demo ---------- */
  controls = {
    jump: async (to: JumpTarget) => {
      if (this.view.source === "live") return void (await simJump(to));
      const minute = typeof to === "number" ? to : JUMPS[to];
      const c = this.clock();
      this.saveClock({ ...c, epoch: Date.now(), startMinute: minute });
      this.seekDemo();
    },
    reset: async () => {
      if (this.view.source === "live") return void (await simReset());
      this.saveClock({ ...this.clock(), epoch: Date.now(), startMinute: 0 });
      this.seekDemo();
    },
    speed: async (speed: number) => {
      if (this.view.source === "live") return void (await simSpeed(speed));
      const minute = this.demoMinuteNow();
      this.saveClock({ epoch: Date.now(), startMinute: minute, speed });
    },
    /** Revendicare: pe live prin backend (stoc real); pe demo voucherul se face local din payload-ul semnat. */
    claim: async (offer: Offer, deviceId: string): Promise<ClaimResponse> => {
      if (this.view.source === "live") return claimOffer(offer.offer_id, deviceId);
      return { voucher: makeVoucher(deviceId, offer.payload), offer };
    },
  };
}

let instance: PulseLive | null = null;
export function pulse(): PulseLive {
  instance ??= new PulseLive();
  return instance;
}
export type { PulseLive };
