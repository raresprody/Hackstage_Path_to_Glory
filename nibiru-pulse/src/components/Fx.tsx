"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { SECTOR_META } from "@/lib/data";
import { armAudio, buzz, emitFx, isMuted, play, setMuted, type FxEvent, type FxKind } from "@/lib/fx";
import { usePulse } from "@/lib/store";

/* ------------------------------------------------------------------ */
/* Subscribe to visual fx from anywhere                                 */
/* ------------------------------------------------------------------ */
export function useFx(handler: (e: FxEvent) => void, kinds?: FxKind[]) {
  const ref = useRef(handler);
  ref.current = handler;
  const key = kinds?.join(",") ?? "";
  useEffect(() => {
    const on = (ev: Event) => {
      const e = (ev as CustomEvent<FxEvent>).detail;
      if (!kinds || kinds.includes(e.kind)) ref.current(e);
    };
    window.addEventListener("pulse:fx", on);
    return () => window.removeEventListener("pulse:fx", on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}

/** Returns a counter that bumps on each matching fx: use it as an animation key. */
export function useFxPulse(kinds: FxKind[]) {
  const [n, setN] = useState(0);
  useFx(() => setN((x) => x + 1), kinds);
  return n;
}

/* ------------------------------------------------------------------ */
/* Watches the synced state and turns changes into sound + light.       */
/* Works across tabs because it reacts to state, not to button clicks.  */
/* ------------------------------------------------------------------ */
export function FxDirector() {
  const { state } = usePulse();
  const prev = useRef<null | { drops: Set<string>; passes: Set<string>; quests: number; scans: string | null; redeems: number; bonus?: number }>(null);

  useEffect(() => armAudio(), []);

  useEffect(() => {
    const snap = {
      drops: new Set(state.drops.map((d) => d.id)),
      passes: new Set(state.passes.map((p) => p.id)),
      quests: state.quests.filter((q) => q.status === "done").length,
      scans: state.scanner.history[0]?.id ?? null,
      redeems: state.redemptions.filter((r) => r.passId !== "crowd").length,
      bonus: state.user.bonusAt,
    };
    const p = prev.current;
    prev.current = snap;
    if (!p) return; // first paint: no fireworks for existing data

    const fire = (e: Omit<FxEvent, "at">) => {
      play(e.kind);
      buzz(e.kind);
      emitFx(e);
    };

    const newDrop = state.drops.find((d) => !p.drops.has(d.id));
    if (newDrop) {
      const sector = state.sectors.find((s) => s.id === newDrop.sectorId);
      fire({ kind: "drop", title: newDrop.title, sub: sector?.name, color: SECTOR_META[newDrop.sectorId].color, sectorId: newDrop.sectorId });
    }
    const newPass = state.passes.find((x) => !p.passes.has(x.id));
    if (newPass) fire({ kind: "claim", title: newPass.title });
    if (snap.quests > p.quests) fire({ kind: "quest" });
    if (snap.scans && snap.scans !== p.scans) {
      const r = state.scanner.history[0];
      fire({ kind: r.verdict === "valid" ? "scan-ok" : "scan-bad", title: r.title, sub: r.verdict });
    }
    if (snap.redeems > p.redeems) fire({ kind: "redeem" });
    if (snap.bonus && snap.bonus !== p.bonus) fire({ kind: "bonus" });
  }, [state]);

  return (
    <>
      <DropCinematic />
      <Confetti />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* The Flash Drop moment: flash, shockwave, kinetic headline            */
/* ------------------------------------------------------------------ */
function DropCinematic() {
  const [ev, setEv] = useState<FxEvent | null>(null);
  useFx((e) => {
    setEv(e);
    window.setTimeout(() => setEv((cur) => (cur?.at === e.at ? null : cur)), 2300);
  }, ["drop"]);

  return (
    <AnimatePresence>
      {ev && (
        <motion.div key={ev.at} className="pointer-events-none fixed inset-0 z-[70] overflow-hidden" initial={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.45 } }}>
          {/* white-pink flash */}
          <motion.div className="absolute inset-0" style={{ background: `radial-gradient(circle at 50% 50%, ${ev.color ?? "#FFA0D1"}cc, #FFA0D155 35%, transparent 70%)` }} initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0.25] }} transition={{ duration: 0.9, times: [0, 0.15, 1] }} />
          {/* shockwave rings */}
          {[0, 0.12, 0.26].map((d, i) => (
            <motion.div
              key={i}
              className="absolute left-1/2 top-1/2 rounded-full border-2"
              style={{ borderColor: ev.color ?? "#FFA0D1", width: 40, height: 40, marginLeft: -20, marginTop: -20 }}
              initial={{ scale: 0, opacity: 0.9 }}
              animate={{ scale: 60, opacity: 0 }}
              transition={{ duration: 1.5, delay: d, ease: [0.16, 1, 0.3, 1] }}
            />
          ))}
          {/* scanlines for a broadcast feel */}
          <div className="absolute inset-0 opacity-[0.08] [background:repeating-linear-gradient(0deg,#fff_0_1px,transparent_1px_4px)]" />
          {/* kinetic headline */}
          <div className="absolute inset-0 grid place-items-center px-6">
            <div className="text-center">
              <motion.div
                className="font-display text-[clamp(3rem,12vw,11rem)] font-black uppercase leading-[0.85] tracking-[-0.04em] text-white [text-shadow:0_0_40px_rgba(255,160,209,0.9),0_0_120px_rgba(193,165,252,0.6)]"
                initial={{ scale: 2.4, opacity: 0, filter: "blur(18px)" }}
                animate={{ scale: [2.4, 0.94, 1], opacity: 1, filter: "blur(0px)" }}
                transition={{ duration: 0.55, ease: [0.2, 1.4, 0.4, 1] }}
              >
                <motion.span className="inline-block" animate={{ x: [0, -6, 5, -3, 0] }} transition={{ delay: 0.5, duration: 0.3 }}>
                  Flash Drop
                </motion.span>
              </motion.div>
              <motion.div
                className="mx-auto mt-4 inline-flex items-center gap-3 rounded-full bg-black/80 px-5 py-2.5 text-lg font-bold text-white ring-1 ring-white/20 backdrop-blur-md sm:text-2xl"
                initial={{ y: 40, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.35, type: "spring", stiffness: 260, damping: 18 }}
              >
                <span className="h-3 w-3 animate-ping rounded-full" style={{ background: ev.color }} />
                {ev.title}
                {ev.sub && !ev.title?.includes(ev.sub) && <span className="font-normal text-white/60">{ev.sub}</span>}
              </motion.div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ------------------------------------------------------------------ */
/* Canvas confetti in the Nibiru palette (no library)                   */
/* ------------------------------------------------------------------ */
const CONFETTI_COLORS = ["#FFA0D1", "#C1A5FC", "#BCE7FF", "#DDBB63", "#74CA3B", "#ffffff"];

function Confetti() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const parts = useRef<Array<{ x: number; y: number; vx: number; vy: number; r: number; c: string; rot: number; vr: number; life: number; shape: number }>>([]);
  const raf = useRef<number | null>(null);

  const loop = () => {
    const cv = canvas.current;
    if (!cv) return;
    const g = cv.getContext("2d");
    if (!g) return;
    const dpr = window.devicePixelRatio || 1;
    if (cv.width !== innerWidth * dpr) {
      cv.width = innerWidth * dpr;
      cv.height = innerHeight * dpr;
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, innerWidth, innerHeight);
    parts.current = parts.current.filter((p) => p.life > 0 && p.y < innerHeight + 40);
    for (const p of parts.current) {
      p.vy += 0.16;
      p.vx *= 0.985;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      p.life -= 1;
      g.save();
      g.translate(p.x, p.y);
      g.rotate(p.rot);
      g.globalAlpha = Math.min(1, p.life / 40);
      g.fillStyle = p.c;
      if (p.shape === 0) g.fillRect(-p.r, -p.r / 2, p.r * 2, p.r);
      else {
        g.beginPath();
        g.arc(0, 0, p.r * 0.7, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    }
    raf.current = parts.current.length ? requestAnimationFrame(loop) : null;
  };

  useFx(
    (e) => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const n = e.kind === "drop" ? 160 : e.kind === "quest" ? 140 : e.kind === "bonus" ? 50 : 90;
      const ox = innerWidth / 2;
      const oy = e.kind === "drop" ? innerHeight / 2 : innerHeight * 0.4;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 4 + Math.random() * (e.kind === "drop" ? 14 : 10);
        parts.current.push({
          x: ox,
          y: oy,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 6,
          r: 3 + Math.random() * 5,
          c: CONFETTI_COLORS[(Math.random() * CONFETTI_COLORS.length) | 0],
          rot: Math.random() * 6,
          vr: (Math.random() - 0.5) * 0.4,
          life: 120 + Math.random() * 60,
          shape: Math.random() < 0.7 ? 0 : 1,
        });
      }
      if (raf.current == null) raf.current = requestAnimationFrame(loop);
    },
    ["drop", "claim", "quest", "bonus"],
  );

  useEffect(() => () => void (raf.current && cancelAnimationFrame(raf.current)), []);
  return <canvas ref={canvas} aria-hidden className="pointer-events-none fixed inset-0 z-[71] h-full w-full" />;
}

/* ------------------------------------------------------------------ */
/* Mute toggle for the top bar                                          */
/* ------------------------------------------------------------------ */
export function SoundToggle() {
  const [muted, setM] = useState(false);
  useEffect(() => {
    setM(isMuted());
    const on = () => setM(isMuted());
    window.addEventListener("pulse:mute", on);
    return () => window.removeEventListener("pulse:mute", on);
  }, []);
  return (
    <button
      onClick={() => {
        setMuted(!muted);
        if (muted) play("tap");
      }}
      title={muted ? "Pornește sunetul" : "Oprește sunetul"}
      aria-label={muted ? "Pornește sunetul" : "Oprește sunetul"}
      className="grid h-7 w-7 place-items-center rounded-full border border-white/10 text-white/60 transition hover:text-white"
    >
      {muted ? <VolumeX size={13} /> : <Volume2 size={13} />}
    </button>
  );
}
