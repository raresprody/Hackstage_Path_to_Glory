"use client";

/**
 * FX engine: synthesized sound (Web Audio, no asset files), haptics and a tiny
 * window event bus for visual effects. Everything is optional sugar: if audio is
 * blocked or the device has no vibration motor, the demo works exactly the same.
 */

export type FxKind = "drop" | "claim" | "quest" | "redeem" | "scan-ok" | "scan-bad" | "bonus" | "tap";

export interface FxEvent {
  kind: FxKind;
  /** free-form payload, e.g. sector id or headline */
  title?: string;
  sub?: string;
  color?: string;
  sectorId?: string;
  at: number;
}

const MUTE_KEY = "nibiru-pulse:muted";
let ctx: AudioContext | null = null;
let master: GainNode | null = null;

export function isMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setMuted(m: boolean) {
  try {
    localStorage.setItem(MUTE_KEY, m ? "1" : "0");
  } catch {}
  window.dispatchEvent(new Event("pulse:mute"));
}

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.32;
    // gentle glue so stacked notes never clip
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp).connect(ctx.destination);
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

/** Browsers only allow audio after a gesture: unlock on the first tap/click/key. */
export function armAudio() {
  if (typeof window === "undefined") return;
  const unlock = () => {
    audio();
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
  };
  window.addEventListener("pointerdown", unlock);
  window.addEventListener("keydown", unlock);
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = "sine", gain = 0.5, glideTo?: number) {
  const a = audio();
  if (!a || !master) return;
  const t0 = a.currentTime + start;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(master);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

function noise(start: number, dur: number, gain = 0.25, hp = 1200) {
  const a = audio();
  if (!a || !master) return;
  const len = Math.floor(a.sampleRate * dur);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const ch = buf.getChannelData(0);
  for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = "highpass";
  f.frequency.value = hp;
  const g = a.createGain();
  g.gain.value = gain;
  src.connect(f).connect(g).connect(master);
  src.start(a.currentTime + start);
}

const SOUNDS: Record<FxKind, () => void> = {
  // riser + sub drop + bright chord: the "festival drop" moment
  drop: () => {
    noise(0, 0.55, 0.12, 2500);
    tone(220, 0, 0.5, "sawtooth", 0.08, 880);
    tone(55, 0.5, 0.7, "sine", 0.9, 38);
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.5 + i * 0.03, 0.9, "triangle", 0.18));
  },
  claim: () => [880, 1174.66, 1567.98, 2093].forEach((f, i) => tone(f, i * 0.06, 0.35, "sine", 0.22)),
  quest: () => {
    [659.25, 783.99, 987.77, 1318.5].forEach((f, i) => tone(f, i * 0.08, 0.4, "triangle", 0.22));
    noise(0.3, 0.25, 0.06, 6000);
  },
  redeem: () => {
    tone(1318.5, 0, 0.12, "square", 0.08);
    tone(1760, 0.09, 0.5, "sine", 0.25);
    noise(0.05, 0.18, 0.08, 5000);
  },
  "scan-ok": () => {
    tone(880, 0, 0.12, "sine", 0.3);
    tone(1318.5, 0.1, 0.3, "sine", 0.3);
  },
  "scan-bad": () => {
    tone(140, 0, 0.18, "square", 0.18, 110);
    tone(140, 0.22, 0.28, "square", 0.18, 90);
  },
  bonus: () => [1046.5, 1318.5, 1567.98].forEach((f, i) => tone(f, i * 0.05, 0.3, "sine", 0.2)),
  tap: () => tone(1400, 0, 0.05, "sine", 0.06),
};

const HAPTICS: Partial<Record<FxKind, number | number[]>> = {
  drop: [40, 60, 40, 60, 120],
  claim: [20, 40, 30],
  quest: [30, 50, 30, 50, 60],
  redeem: 50,
  "scan-ok": 40,
  "scan-bad": [80, 60, 80],
  bonus: 25,
};

/** Only the window the presenter is looking at makes noise; other synced tabs stay silent. */
function isAudibleTab() {
  return typeof document !== "undefined" && document.visibilityState === "visible" && document.hasFocus();
}

export function play(kind: FxKind) {
  if (isMuted() || !isAudibleTab()) return;
  try {
    SOUNDS[kind]();
  } catch {}
}

export function buzz(kind: FxKind) {
  const p = HAPTICS[kind];
  if (!p || typeof navigator === "undefined" || !("vibrate" in navigator)) return;
  try {
    navigator.vibrate(p);
  } catch {}
}

/** Visual effect bus: components subscribe with useFx(). */
export function emitFx(e: Omit<FxEvent, "at">) {
  window.dispatchEvent(new CustomEvent<FxEvent>("pulse:fx", { detail: { ...e, at: Date.now() } }));
}
