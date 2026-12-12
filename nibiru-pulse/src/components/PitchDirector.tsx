"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Expand, Eye, EyeOff, Pause, Play, Timer, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePulse } from "@/lib/store";
import { activeDrops, applyScenario, buyReward, claimDrop, forgeToken, kpis, scanRaw, setAirplane, triggerDrop } from "@/lib/engine";
import { cx, fmtInt } from "@/lib/util";

type Ctx = ReturnType<typeof usePulse>;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface Step {
  title: string;
  caption: string;
  notes: string;
  spots: string[];
  hold: number; // ms in autoplay after run finishes
  card?: "intro" | "outro";
  run: (c: Ctx) => Promise<void>;
}

const STEPS: Step[] = [
  {
    title: "Festivalul e live",
    caption: "Fanul deschide aplicația și vede un tutorial de 3 pași. Command Center vede tot în timp real: densitate, cozi, venituri, reach.",
    notes: "Problema: la headliner, barurile sunt goale și pierdem bani. Restul serii, cozile sunt uriașe.",
    spots: ["cc-kpis"],
    hold: 6000,
    card: "intro",
    run: async (c) => {
      c.update((d) => {
        applyScenario(d, "normal");
        d.autopilot = false;
      });
      c.sendUi({ target: "app", cmd: "tab", tab: "radar" });
      c.sendUi({ target: "cc", cmd: "tab", tab: "roi" });
    },
  },
  {
    title: "Headliner Rush",
    caption: "Începe headlinerul: Mainstage urcă la 92%, South Bar cade la 14%. Un dead-zone care pierde venit în fiecare minut.",
    notes: "Apăs Preset 2. Harta digital twin se colorează live, iar pe telefon fanul vede aceeași hartă.",
    spots: ["cc-twin", "app-map"],
    hold: 6000,
    run: async (c) => {
      c.update((d) => {
        d.user.onboarded = true;
        applyScenario(d, "rush");
      });
    },
  },
  {
    title: "AI Yield Agent decide singur",
    caption: "Agentul detectează sectorul sub 30%, compară -25% cu 1+1, alege oferta care protejează marja și lansează un Flash Drop de 15 minute.",
    notes: "Citesc din log: de ce 1+1 și nu -25%. Marja rămâne peste 38%, volumul crește de 2x.",
    spots: ["cc-agent"],
    hold: 7000,
    run: async (c) => {
      c.update((d) => {
        d.autopilot = true;
        if (!activeDrops(d).some((x) => x.sectorId === "southbar")) triggerDrop(d, "southbar", "agent");
      });
    },
  },
  {
    title: "Fanul primește oferta",
    caption: "Pe telefon apare o singură ofertă mare: „1+1 Gratis la South Bar”. Un tap pe „Vreau Oferta” și voucherul e în Vault, valabil și offline.",
    notes: "FOMO real: stocul scade live pentru că și alți fani revendică.",
    spots: ["app-drops"],
    hold: 6500,
    run: async (c) => {
      c.sendUi({ target: "app", cmd: "tab", tab: "radar" });
      await wait(1400);
      const drop = activeDrops(c.getState()).find((d) => d.sectorId === "southbar") ?? activeDrops(c.getState())[0];
      if (drop) await claimDrop(c, drop.id);
      c.sendUi({ target: "all", cmd: "toast", text: "Pass salvat în Vault. Merge și fără internet.", tone: "success" });
      await wait(1300);
      c.sendUi({ target: "app", cmd: "tab", tab: "vault" });
    },
  },
  {
    title: "Viral Quest pe TikTok",
    caption: "Fanul postează pe sunetul Global Records. Pulse AI verifică link-ul, sunetul și hashtag-ul, apoi dă +250 NC. Reach-ul urcă în dashboard.",
    notes: "Selly Media și Global Records văd live câte video-uri și views generează festivalul.",
    spots: ["app-sheet", "cc-analytics"],
    hold: 6500,
    run: async (c) => {
      c.sendUi({ target: "cc", cmd: "tab", tab: "viral" });
      const q = c.getState().quests.find((x) => x.status === "open");
      if (q) c.sendUi({ target: "app", cmd: "verifyQuest", questId: q.id });
      await wait(2600);
    },
  },
  {
    title: "Creditele devin recompense",
    caption: "Cu NC câștigate din quest-uri, fanul ia un Free Drink Voucher. Și acesta e un pass offline, semnat.",
    notes: "Loop complet: conținut organic → credite → consum la bar.",
    spots: ["app-store"],
    hold: 5000,
    run: async (c) => {
      c.sendUi({ target: "app", cmd: "tab", tab: "vault" });
      await wait(1000);
      const p = await buyReward(c, "drink");
      if (p) c.sendUi({ target: "all", cmd: "toast", text: "Free Drink Voucher e în Vault, gata de scanat.", tone: "success" });
    },
  },
  {
    title: "Barul rămâne fără internet",
    caption: "Rețeaua cade la 40.000 de oameni. Barmanul trece în Airplane Mode și validează pass-ul doar cu cheia locală.",
    notes: "Semnătura HMAC + expirarea + nonce, totul verificat pe dispozitiv, fără server.",
    spots: ["scan-toggle", "scan-area"],
    hold: 6000,
    run: async (c) => {
      c.update((d) => {
        setAirplane(d, true);
      });
      await wait(1300);
      const s = c.getState();
      const pass = s.passes.find((p) => p.status === "active" && p.kind === "flash" && !s.scanner.redeemedNonces.includes(p.token.nonce)) ?? s.passes.find((p) => p.status === "active" && !s.scanner.redeemedNonces.includes(p.token.nonce));
      if (pass) await scanRaw(c, JSON.stringify(pass.token));
    },
  },
  {
    title: "Fără fraudă, fără double-spend",
    caption: "Același QR scanat a doua oară e blocat. Un token modificat (450 RON în loc de 45) e respins de semnătură.",
    notes: "Asta e partea care convinge barurile: zero pierderi din vouchere copiate.",
    spots: ["scan-area"],
    hold: 5000,
    run: async (c) => {
      const s = c.getState();
      const used = s.passes.find((p) => s.scanner.redeemedNonces.includes(p.token.nonce));
      if (used) await scanRaw(c, JSON.stringify(used.token));
      await wait(3000);
      const any = c.getState().passes[0];
      if (any) await scanRaw(c, forgeToken(any.token));
    },
  },
  {
    title: "Revine semnalul: sync instant",
    caption: "Airplane Mode off. Coada offline se golește în Command Center: venitul recuperat crește, graficul de redemptions se actualizează.",
    notes: "Sub 1 KB per tranzacție. Merge și pe 2G aglomerat.",
    spots: ["scan-queue", "cc-analytics", "cc-kpis"],
    hold: 6000,
    run: async (c) => {
      c.sendUi({ target: "cc", cmd: "tab", tab: "roi" });
      await wait(1500);
      let n = 0;
      c.update((d) => {
        n = setAirplane(d, false);
      });
      if (n) c.sendUi({ target: "all", cmd: "toast", text: `Offline Sync Queue: ${n} tranzacții sincronizate`, tone: "success" });
    },
  },
  {
    title: "Impactul",
    caption: "Mai puțină aglomerație, venit recuperat din dead-zones, reach organic pentru artiști și date clare pentru sponsori.",
    notes: "Închid cu cifrele din KPI ribbon și cu ce am cere: pilot într-o seară la Nibiru.",
    spots: ["cc-kpis"],
    hold: 9000,
    card: "outro",
    run: async () => {},
  },
];

export function PitchDirector({ defaultOpen = false }: { defaultOpen?: boolean }) {
  const ctx = usePulse();
  const ctxRef = useRef(ctx);
  ctxRef.current = ctx;
  const [open, setOpen] = useState(defaultOpen);
  const [idx, setIdx] = useState(-1);
  const [busy, setBusy] = useState(false);
  const [auto, setAuto] = useState(false);
  const [spotOn, setSpotOn] = useState(true);
  const [card, setCard] = useState<"intro" | "outro" | null>(null);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [tick, setTick] = useState(0);
  const autoRef = useRef(auto);
  autoRef.current = auto;
  const runId = useRef(0);

  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 1000);
    const openIt = () => setOpen((o) => !o);
    window.addEventListener("pulse:open-pitch", openIt);
    return () => {
      clearInterval(t);
      window.removeEventListener("pulse:open-pitch", openIt);
    };
  }, []);

  const go = useCallback(async (i: number) => {
    if (i < 0 || i >= STEPS.length) return;
    const my = ++runId.current;
    setIdx(i);
    setBusy(true);
    setCard(STEPS[i].card ?? null);
    setStartedAt((s) => s ?? Date.now());
    try {
      await STEPS[i].run(ctxRef.current);
    } finally {
      if (my === runId.current) setBusy(false);
    }
    if (autoRef.current && my === runId.current) {
      await wait(STEPS[i].hold);
      if (autoRef.current && my === runId.current) {
        if (i + 1 < STEPS.length) go(i + 1);
        else setAuto(false);
      }
    }
  }, []);

  // spotlight
  useEffect(() => {
    document.querySelectorAll(".spotlight").forEach((el) => el.classList.remove("spotlight"));
    if (!spotOn || idx < 0 || card) return;
    const els: Element[] = [];
    for (const id of STEPS[idx].spots) document.querySelectorAll(`[data-spot="${id}"]`).forEach((el) => els.push(el));
    els.forEach((el) => el.classList.add("spotlight"));
    const t = setTimeout(() => els[0]?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 350);
    return () => {
      clearTimeout(t);
      els.forEach((el) => el.classList.remove("spotlight"));
    };
  }, [idx, spotOn, card, busy]);

  // keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === "ArrowRight" || e.key === "PageDown") {
        e.preventDefault();
        setOpen(true);
        go(Math.min(STEPS.length - 1, idx + 1));
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        go(Math.max(0, idx - 1));
      } else if (e.key.toLowerCase() === "p") {
        setOpen(true);
        toggleAuto();
      } else if (e.key.toLowerCase() === "f") {
        fullscreen();
      } else if (e.key === "Escape") {
        setCard(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const toggleAuto = () => {
    const next = !autoRef.current;
    setAuto(next);
    autoRef.current = next;
    if (next) go(idx < 0 || idx >= STEPS.length - 1 ? 0 : idx + 1);
  };

  const fullscreen = () => {
    try {
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen();
    } catch {
      /* not allowed in this frame */
    }
  };

  void tick;
  const elapsed = startedAt ? Math.floor((Date.now() - startedAt) / 1000) : 0;
  const mm = `${String(Math.floor(elapsed / 60)).padStart(2, "0")}:${String(elapsed % 60).padStart(2, "0")}`;
  const step = idx >= 0 ? STEPS[idx] : null;

  if (!open) return null;

  return (
    <>
      <AnimatePresence>{card && <StoryCard kind={card} onClose={() => setCard(null)} />}</AnimatePresence>
      <motion.div initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-[1180px] rounded-2xl border border-magenta/30 bg-[#0A0A0A]/92 shadow-[0_10px_60px_rgba(0,0,0,0.6),0_0_40px_rgba(255,160,209,0.18)] backdrop-blur-2xl">
        <div className="flex flex-wrap items-center gap-3 px-4 py-3">
          <div className="flex items-center gap-1">
            <button onClick={() => go(Math.max(0, idx - 1))} className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 text-white/70 hover:bg-white/5" title="Pas anterior (←)">
              <ChevronLeft size={18} />
            </button>
            <button onClick={toggleAuto} className={cx("flex h-9 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold", auto ? "bg-white/10 text-white" : "bg-magenta text-black font-bold rounded-full")} title="Auto-play (P)">
              {auto ? <Pause size={16} /> : <Play size={16} />} {auto ? "Pauză" : idx < 0 ? "Start demo" : "Auto-play"}
            </button>
            <button onClick={() => go(Math.min(STEPS.length - 1, idx + 1))} className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 text-white/70 hover:bg-white/5" title="Pasul următor (→)">
              <ChevronRight size={18} />
            </button>
          </div>
          <div className="min-w-[240px] flex-1">
            {step ? (
              <>
                <div className="flex items-center gap-2 text-sm font-bold">
                  <span className="font-mono text-magenta">{idx + 1}/{STEPS.length}</span> {step.title}
                  {busy && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-cyan-400" />}
                </div>
                <div className="text-[13px] leading-snug text-white/75">{step.caption}</div>
                <div className="mt-0.5 text-[11px] italic text-white/40">Speaker note: {step.notes}</div>
              </>
            ) : (
              <div className="text-sm text-white/70">
                <span className="font-semibold text-white">Pitch Mode.</span> Rulează scenariul de 3 minute pas cu pas (→) sau automat (P). Toate cele 3 ecrane reacționează live.
              </div>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <div className="hidden gap-1 lg:flex">
              {STEPS.map((s, i) => (
                <button key={s.title} onClick={() => go(i)} title={s.title} className={cx("h-2 rounded-full transition-all", i === idx ? "w-6 bg-magenta" : i < idx ? "w-2 bg-magenta/50" : "w-2 bg-white/15")} />
              ))}
            </div>
            <span className={cx("ml-2 flex items-center gap-1 font-mono text-xs", elapsed > 180 ? "text-red-400" : "text-white/50")} title="Cronometru pitch (țintă 3:00)">
              <Timer size={13} /> {mm}
            </span>
            <button onClick={() => setSpotOn(!spotOn)} className="grid h-8 w-8 place-items-center rounded-lg text-white/50 hover:text-white" title="Spotlight on/off">
              {spotOn ? <Eye size={15} /> : <EyeOff size={15} />}
            </button>
            <button onClick={fullscreen} className="grid h-8 w-8 place-items-center rounded-lg text-white/50 hover:text-white" title="Fullscreen (F)">
              <Expand size={15} />
            </button>
            <button
              onClick={() => {
                setOpen(false);
                setAuto(false);
                setCard(null);
                runId.current++;
              }}
              className="grid h-8 w-8 place-items-center rounded-lg text-white/50 hover:text-white"
              title="Închide Pitch Mode"
            >
              <X size={15} />
            </button>
          </div>
        </div>
      </motion.div>
    </>
  );
}

function StoryCard({ kind, onClose }: { kind: "intro" | "outro"; onClose: () => void }) {
  const { state } = usePulse();
  const k = kpis(state);
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 z-40 grid cursor-pointer place-items-center bg-obsidian/80 p-6 backdrop-blur-md">
      <motion.div initial={{ scale: 0.92, y: 20 }} animate={{ scale: 1, y: 0 }} className="w-full max-w-3xl text-center">
        <div className="mx-auto mb-6 grid h-20 w-20 place-items-center rounded-full bg-magenta shadow-[0_0_80px_rgba(255,160,209,0.5)]">
          <div className="h-7 w-7 rounded-full bg-black" />
        </div>
        {kind === "intro" ? (
          <>
            <h1 className="font-display text-5xl md:text-6xl"><span className="text-magenta">Nibiru Pulse</span><br />mulțimea, ofertele și voucherele, live</h1>
            <p className="mx-auto mt-4 max-w-xl text-lg text-white/70">
              Motorul care mută mulțimea acolo unde festivalul pierde bani, transformă fanii în creatori și funcționează chiar și fără internet.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3 text-sm">
              {["Pulse Radar + Flash Drops", "Viral Quests TikTok", "Offline Crypto Vouchers", "AI Yield Agent"].map((t) => (
                <span key={t} className="rounded-full bg-[#111] px-4 py-1.5 font-semibold text-white/85 ring-1 ring-[#242424]">{t}</span>
              ))}
            </div>
          </>
        ) : (
          <>
            <h2 className="font-display text-4xl font-bold">Ce a produs demo-ul, live</h2>
            <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-4">
              {[
                [`${fmtInt(k.revenue)} RON`, "venit recuperat din dead-zones"],
                [`${k.balance}%`, "crowd balance score"],
                [fmtInt(k.views), `views TikTok din ${fmtInt(k.videos)} video`],
                [`-${k.queueReduction} min`, "coadă la Mainstage"],
              ].map(([v, l]) => (
                <div key={l} className="rounded-2xl border border-white/10 bg-white/5 p-4">
                  <div className="font-mono text-2xl font-bold text-white">{v}</div>
                  <div className="mt-1 text-xs text-white/55">{l}</div>
                </div>
              ))}
            </div>
            <p className="mt-8 text-lg text-white/70">Propunere: pilot de o seară la Nibiru, pe South Bar și Sponsor Arena.</p>
          </>
        )}
        <div className="mt-8 text-xs text-white/35">Click sau Esc pentru a continua. Concept HACKSTAGE, nu produs oficial al festivalului.</div>
      </motion.div>
    </motion.div>
  );
}
