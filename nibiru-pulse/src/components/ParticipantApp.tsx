"use client";

import { AnimatePresence, motion, useDragControls, useSpring, type PanInfo } from "framer-motion";
import { Check, ChevronRight, Copy, Gift, HelpCircle, Home, Loader2, Music2, ShieldCheck, Video, Wallet, WifiOff, X, Zap } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useMemo, useRef, useState } from "react";
import { usePulse, useNow, useUi } from "@/lib/store";
import { activeDrops, buyReward, claimDrop, completeQuest, demoTikTokUrl } from "@/lib/engine";
import { STORE_ITEMS } from "@/lib/data";
import type { AppTab, FlashDrop, Pass, Quest, Sector } from "@/lib/types";
import { cx } from "@/lib/util";
import { AnimatedNumber } from "./ui";

/*
 * Participant app: one screen, one clear action.
 * No hashes, byte counts or telemetry here. Those live in /command-center and /scanner.
 */

const CARD = "lg rounded-3xl";

export function ParticipantApp() {
  const { state, update } = usePulse();
  const [tab, setTab] = useState<AppTab>("radar");
  const [questSheet, setQuestSheet] = useState<{ id: string; auto: number } | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [qrPass, setQrPass] = useState<Pass | null>(null);
  const scroller = useRef<HTMLDivElement>(null);

  useUi((c) => {
    if (c.target === "app" && c.cmd === "tab") {
      setQuestSheet(null);
      setTab(c.tab);
    }
    if (c.target === "app" && c.cmd === "verifyQuest") {
      setTab("quests");
      setQuestSheet({ id: c.questId, auto: Date.now() });
    }
  });
  useEffect(() => {
    scroller.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, [tab]);

  const showOnboarding = !state.user.onboarded || helpOpen;
  const closeOnboarding = () => {
    setHelpOpen(false);
    if (!state.user.onboarded)
      update((d) => {
        d.user.onboarded = true;
      });
  };

  return (
    <div className="relative mx-auto flex h-full w-full max-w-[430px] flex-col overflow-hidden bg-[#000000] text-white">
      <div aria-hidden className="aurora pointer-events-none absolute inset-0 overflow-hidden">
        <span className="a1" />
        <span className="a2" />
        <span className="a3" />
      </div>
      {/* overlays live outside the scroller; while one is open the page behind it cannot scroll */}
      <div ref={scroller} className={cx("relative flex-1 pb-32 [scrollbar-width:none]", qrPass || questSheet || showOnboarding ? "overflow-hidden" : "overflow-y-auto")}>
        <RetentionHeader onHelp={() => setHelpOpen(true)} />
        <AnimatePresence mode="wait">
          <motion.div key={tab} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} className="px-6">
            {tab === "radar" && <HomeTab onGoVault={() => setTab("vault")} />}
            {tab === "quests" && <QuestsTab onOpen={(id) => setQuestSheet({ id, auto: 0 })} />}
            {tab === "vault" && <VaultTab onOpen={setQrPass} />}
          </motion.div>
        </AnimatePresence>
      </div>
      <BottomNav tab={tab} setTab={setTab} />
      <AnimatePresence>{questSheet && <QuestSheet key={questSheet.id} questId={questSheet.id} auto={questSheet.auto} onClose={() => setQuestSheet(null)} />}</AnimatePresence>
      <AnimatePresence>{qrPass && <QrModal pass={qrPass} onClose={() => setQrPass(null)} />}</AnimatePresence>
      <AnimatePresence>{showOnboarding && <Onboarding onDone={closeOnboarding} />}</AnimatePresence>
    </div>
  );
}

/* ------------------------------ Header ------------------------------ */

const REWARD_LABEL: Record<string, string> = { drink: "o Băutură Gratis 🍹", merch: "Merch Global Records 👕", vip: "intrare VIP Fast-Track ✨" };

function RetentionHeader({ onHelp }: { onHelp: () => void }) {
  const { state, update } = usePulse();
  const [pop, setPop] = useState(0);
  const next = [...STORE_ITEMS].sort((a, b) => a.cost - b.cost).find((i) => i.cost > state.user.balance);
  const pct = next ? Math.min(100, (state.user.balance / next.cost) * 100) : 100;
  const bonusTaken = !!state.user.bonusAt && new Date(state.user.bonusAt).toDateString() === new Date().toDateString();
  return (
    <div className="px-6 pb-6 pt-6">
      <div className="flex items-start justify-between">
        <div>
          <div className="text-[15px] text-white/60">
            Salut, {state.user.nickname}{" "}
            <motion.span className="inline-block origin-[70%_70%]" animate={{ rotate: [0, 18, -8, 18, 0] }} transition={{ duration: 1.6, repeat: Infinity, repeatDelay: 4 }}>
              👋
            </motion.span>
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-display text-5xl font-bold tracking-tight">
              <AnimatedNumber value={state.user.balance} />
            </span>
            <span className="text-lg text-white/45">Credite</span>
          </div>
        </div>
        <button onClick={onHelp} aria-label="Cum funcționează" className="lg grid h-11 w-11 place-items-center rounded-full text-white/70 hover:text-white">
          <HelpCircle size={20} />
        </button>
      </div>

      <NowPlaying />

      <div className="mt-5" data-spot="app-goal">
        <div className="lg h-3 overflow-hidden rounded-full p-[2px]">
          <motion.div className="h-full rounded-full bg-gradient-to-r from-plasma to-magenta" initial={false} animate={{ width: `${pct}%` }} transition={{ type: "spring", stiffness: 60, damping: 16 }} />
        </div>
        <div className="mt-2.5 text-sm text-white/60">
          {next ? (
            <>
              Mai ai nevoie de <span className="font-semibold text-white">{next.cost - state.user.balance} Credite</span> pentru {REWARD_LABEL[next.id]}
            </>
          ) : (
            <>Poți lua orice recompensă din Vault 🎉</>
          )}
        </div>
      </div>

      <div className="relative mt-4 inline-block">
        <motion.button
          whileTap={{ scale: 0.94 }}
          disabled={bonusTaken}
          onClick={() => {
            update((d) => {
              d.user.balance += 25;
              d.user.bonusAt = Date.now();
            });
            setPop(Date.now());
          }}
          className={cx("min-h-[44px] rounded-full px-5 text-sm font-semibold transition", bonusTaken ? "lg text-white/45" : "lg text-amber-100 !border-amber-200/40 shadow-[0_0_24px_-6px_rgba(255,160,209,0.6)]")}
        >
          {bonusTaken ? "Bonus zilnic luat ✓ Revino mâine" : "🎁 Bonus Zilnic (+25)"}
        </motion.button>
        <AnimatePresence>
          {pop > 0 && (
            <motion.span
              key={pop}
              initial={{ opacity: 1, y: 0 }}
              animate={{ opacity: 0, y: -36 }}
              transition={{ duration: 1.1 }}
              onAnimationComplete={() => setPop(0)}
              className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 font-display text-xl font-bold text-amber-300"
            >
              +25
            </motion.span>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

const LINEUP = [
  { stage: "Mainstage", track: "Nibiru Nights (Remix)" },
  { stage: "Underground", track: "Litoral 3AM" },
  { stage: "Sponsor Arena", track: "Cosmic Costinești" },
];

/** Small festival heartbeat: what is playing right now, rotating like a radio ticker. */
function NowPlaying() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((x) => (x + 1) % LINEUP.length), 5200);
    return () => clearInterval(t);
  }, []);
  const it = LINEUP[i];
  return (
    <div className="lg mt-4 inline-flex min-h-[40px] max-w-full items-center gap-2.5 rounded-full py-1.5 pl-3 pr-4 text-sm">
      <span className="eq flex items-end gap-[2px] text-magenta" aria-hidden>
        <i />
        <i />
        <i />
        <i />
      </span>
      <AnimatePresence mode="wait">
        <motion.span key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="truncate text-white/80">
          Acum la {it.stage}: <span className="font-semibold text-white">{it.track}</span>
        </motion.span>
      </AnimatePresence>
    </div>
  );
}

/* ------------------------------ Bottom nav ------------------------------ */

function BottomNav({ tab, setTab }: { tab: AppTab; setTab: (t: AppTab) => void }) {
  const { state } = usePulse();
  const now = useNow(3000);
  const items: Array<{ k: AppTab; label: string; icon: React.ReactNode; dot: boolean }> = [
    { k: "radar", label: "Acasă", icon: <Home size={22} />, dot: activeDrops(state, now).length > 0 },
    { k: "quests", label: "Quest-uri", icon: <Video size={22} />, dot: state.quests.some((q) => q.status === "open") },
    { k: "vault", label: "Vault", icon: <Wallet size={22} />, dot: state.passes.some((p) => p.status === "active") },
  ];
  return (
    <div className="absolute inset-x-0 bottom-0 px-5 pb-5">
      <div className="lg lg-strong grid grid-cols-3 rounded-full px-2 py-1">
        {items.map((it) => (
          <button key={it.k} onClick={() => setTab(it.k)} className={cx("relative flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-full text-xs transition [&>*]:relative [&>*]:z-10", tab === it.k ? "text-white" : "text-white/35")}>
            <span className="relative">
              {it.icon}
              {it.dot && <span className={cx("absolute -right-1 -top-0.5 h-2 w-2 rounded-full", it.k === "radar" ? "bg-amber-400" : "bg-magenta")} />}
            </span>
            {it.label}
            {tab === it.k && <motion.span layoutId="navbar" className="absolute inset-1 -z-0 rounded-full bg-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]" />}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------ Acasă ------------------------------ */

function zoneStatus(s: Sector) {
  if (s.density < 40) return { label: "Liber", emoji: "🟢", tone: "text-emerald-300" };
  if (s.density <= 75) return { label: "Moderat", emoji: "🟡", tone: "text-amber-200" };
  return { label: "Plin", emoji: "🔴", tone: "text-red-300" };
}

const SHORT: Record<string, string> = { mainstage: "Mainstage", southbar: "South Bar", sponsor: "Sponsor Arena", underground: "Underground" };

function offerHeadline(d: { mechanic: string; sectorId: string }) {
  const where = SHORT[d.sectorId] ?? "";
  if (d.mechanic === "1+1") return `1+1 Gratis la ${where}`;
  if (d.mechanic === "FREE+NC") return `Red Bull gratis la ${where}`;
  return `${d.mechanic} la ${where}`;
}

function HomeTab({ onGoVault }: { onGoVault: () => void }) {
  const { state } = usePulse();
  const now = useNow(1000);
  const drop = activeDrops(state, now)[0];
  return (
    <div className="space-y-8">
      {drop ? <HeroOffer drop={drop} now={now} onGoVault={onGoVault} /> : <CalmHero />}
      <section data-spot="app-map">
        <h2 className="mb-4 font-display text-lg font-semibold">Cum e lumea acum</h2>
        <div className="grid grid-cols-2 gap-3">
          {state.sectors.map((s) => {
            const st = zoneStatus(s);
            return (
              <div key={s.id} className={cx(CARD, "flex min-h-[76px] flex-col justify-center px-5 py-4")}>
                <div className="text-[15px] font-medium">{SHORT[s.id]}</div>
                <div className={cx("mt-1 text-sm", st.tone)}>
                  {st.emoji} {st.label}
                </div>
              </div>
            );
          })}
        </div>
      </section>
      <SocialTicker drop={drop} />
    </div>
  );
}

function HeroOffer({ drop, now, onGoVault }: { drop: FlashDrop; now: number; onGoVault: () => void }) {
  const ctx = usePulse();
  const [busy, setBusy] = useState(false);
  const claimed = ctx.state.passes.some((p) => p.kind === "flash" && p.title === drop.title && p.claimedAt >= drop.createdAt);
  const mins = Math.max(1, Math.ceil((drop.expiresAt - now) / 60000));
  return (
    <motion.section
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      data-spot="app-drops"
      className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-amber-400 via-amber-500 to-amber-600 p-6 text-black shadow-[0_20px_60px_-20px_rgba(255,160,209,0.6)]"
    >
      <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-white/25 blur-2xl" />
      {/* a light sweep every few seconds says "this is live, act now" */}
      <motion.span aria-hidden className="pointer-events-none absolute inset-y-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/40 to-transparent" initial={{ left: "-50%" }} animate={{ left: ["-50%", "150%"] }} transition={{ duration: 1.1, repeat: Infinity, repeatDelay: 2.4, ease: "easeInOut" }} />
      <span aria-hidden className="pointer-events-none absolute inset-0 rounded-3xl shadow-[inset_0_1px_0_rgba(255,255,255,0.55),inset_0_-12px_30px_rgba(0,0,0,0.12)]" />
      <div className="relative">
        <div className="text-sm font-semibold text-black/60">⚡ Ofertă flash, doar acum</div>
        <h2 className="mt-2 font-display text-[28px] font-bold leading-[1.1] tracking-tight">{offerHeadline(drop)}</h2>
        <div className="mt-2 text-[15px] text-black/70">
          {mins} min rămase, {drop.stockLeft} oferte disponibile
        </div>
        {claimed ? (
          <button onClick={onGoVault} className="mt-6 flex min-h-[56px] w-full items-center justify-center gap-2 rounded-full bg-black/85 text-base font-semibold text-white">
            <Check size={18} /> E în Vault. Arată-l la bar <ChevronRight size={18} />
          </button>
        ) : (
          <motion.button
            whileTap={{ scale: 0.97 }}
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              const p = await claimDrop(ctx, drop.id);
              setBusy(false);
              if (p) ctx.sendUi({ target: "all", cmd: "toast", text: "Oferta e în Vault. Merge și fără semnal.", tone: "success" });
            }}
            className="mt-6 flex min-h-[56px] w-full items-center justify-center gap-2 rounded-full bg-black/80 text-base font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] backdrop-blur-md"
          >
            {busy ? <Loader2 size={18} className="animate-spin" /> : null} Vreau Oferta
          </motion.button>
        )}
      </div>
    </motion.section>
  );
}

function CalmHero() {
  return (
    <section data-spot="app-drops" className={cx(CARD, "p-6")}>
      <div className="text-3xl">🌊</div>
      <h2 className="mt-3 font-display text-xl font-semibold">Nicio ofertă flash acum</h2>
      <p className="mt-2 text-[15px] leading-relaxed text-white/55">Când o zonă se eliberează, oferta apare aici. Între timp, fă un quest și strânge Credite.</p>
    </section>
  );
}

const NAMES = ["Andrei", "Ioana", "Mihai", "Bianca", "Vlad", "Raluca", "Darius", "Ela", "Tudor", "Sabina"];

function SocialTicker({ drop }: { drop?: FlashDrop }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((x) => x + 1), 3800);
    return () => clearInterval(t);
  }, []);
  const line = useMemo(() => {
    const lines = [
      `${NAMES[i % NAMES.length]} tocmai a terminat quest-ul Outfit Transition`,
      `${NAMES[(i + 3) % NAMES.length]} a luat o Băutură Gratis cu Credite`,
      `${NAMES[(i + 5) % NAMES.length]} a primit bonus pentru views pe TikTok`,
    ];
    if (drop) lines.unshift(`${NAMES[(i + 1) % NAMES.length]} tocmai a revendicat ${offerHeadline(drop)}`);
    return lines[i % lines.length];
  }, [i, drop]);
  return (
    <div className="lg flex min-h-[52px] items-center gap-3 overflow-hidden rounded-full px-5 text-sm text-white/70">
      <span>🔥</span>
      <AnimatePresence mode="wait">
        <motion.span key={line} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.3 }} className="truncate">
          {line}
        </motion.span>
      </AnimatePresence>
    </div>
  );
}

/* ------------------------------ Quest-uri ------------------------------ */

const QUEST_EMOJI: Record<string, string> = { "q-outfit": "👗", "q-energy": "🎥", "q-squad": "👯" };

function QuestsTab({ onOpen }: { onOpen: (id: string) => void }) {
  const { state } = usePulse();
  const done = state.quests.filter((q) => q.status === "done").length;
  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-semibold">Quest-urile zilei</h2>
        <p className="mt-1 text-[15px] text-white/50">
          {done === state.quests.length ? "Le-ai făcut pe toate azi. Revino mâine." : `Ai făcut ${done} din ${state.quests.length}. Postează pe TikTok și primești Credite.`}
        </p>
      </div>
      <div className="space-y-4">
        {state.quests.map((q) => (
          <motion.button
            key={q.id}
            whileTap={{ scale: 0.98 }}
            onClick={() => q.status === "open" && onOpen(q.id)}
            data-spot={q.id === "q-outfit" ? "app-quest" : undefined}
            className={cx(CARD, "flex w-full items-center gap-4 p-5 text-left", q.status === "done" && "opacity-60")}
          >
            <div className="lg grid h-14 w-14 shrink-0 place-items-center rounded-2xl text-2xl">{q.status === "done" ? "✅" : QUEST_EMOJI[q.id] ?? "🎬"}</div>
            <div className="min-w-0 flex-1">
              <div className="text-base font-semibold">{q.title}</div>
              <div className="mt-0.5 text-sm text-white/45">{q.status === "done" ? "Verificat" : `+${q.reward} Credite`}</div>
            </div>
            {q.status === "open" && <ChevronRight size={20} className="text-white/30" />}
          </motion.button>
        ))}
      </div>
    </div>
  );
}

const VERIFY = ["Verificăm video-ul", "Verificăm sunetul și hashtag-ul", "Aproape gata"];

function QuestSheet({ questId, auto, onClose }: { questId: string; auto: number; onClose: () => void }) {
  const { state, update, sendUi } = usePulse();
  const quest = state.quests.find((q) => q.id === questId) as Quest | undefined;
  const [url, setUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const [step, setStep] = useState(-1);
  const [won, setWon] = useState<number | null>(null);
  const running = step >= 0 && won === null;
  const dragCtl = useDragControls();

  const submit = async (u: string) => {
    if (!quest || running || quest.status === "done") return;
    const link = u || demoTikTokUrl(state.user.nickname);
    setUrl(link);
    for (let i = 0; i < VERIFY.length; i++) {
      setStep(i);
      await new Promise((r) => setTimeout(r, 500));
    }
    let res = { reward: 0, views: 0, bonus: 0 };
    update((d) => {
      res = completeQuest(d, quest.id, link);
    });
    setWon(res.reward + res.bonus);
    sendUi({ target: "all", cmd: "toast", text: `Video verificat. Ai primit +${res.reward + res.bonus} Credite.`, tone: "success" });
  };

  useEffect(() => {
    if (auto && Date.now() - auto < 4000) {
      const t = setTimeout(() => submit(""), 600);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto]);

  if (!quest) return null;
  const valid = /^https?:\/\/(www\.|vm\.)?tiktok\.com\/.+/i.test(url);
  const onDrag = (_: unknown, info: PanInfo) => {
    if (info.offset.y > 120 && !running) onClose();
  };

  return (
    <>
      <motion.div className="absolute inset-0 z-30 bg-black/60" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => !running && onClose()} />
      <motion.div
        role="dialog"
        aria-label={quest.title}
        data-spot="app-sheet"
        // never taller than the phone: the body scrolls, the CTA stays pinned at the bottom
        className="lg lg-strong absolute inset-x-0 bottom-0 z-40 flex max-h-[calc(100%-8px)] flex-col rounded-t-[32px]"
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", damping: 30, stiffness: 300 }}
        drag="y"
        dragListener={false}
        dragControls={dragCtl}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.6 }}
        onDragEnd={onDrag}
      >
        <div className="shrink-0 cursor-grab touch-none px-6 pb-3 pt-3 active:cursor-grabbing" onPointerDown={(e) => dragCtl.start(e)}>
          <div className="mx-auto h-1.5 w-10 rounded-full bg-white/20" />
        </div>
        {won !== null ? (
          <div className="overflow-y-auto px-6 pb-8 [scrollbar-width:none]">
            <SuccessBurst amount={won} onClose={onClose} />
          </div>
        ) : (
          <>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 [scrollbar-width:none]">
            <div className="text-4xl">{QUEST_EMOJI[quest.id] ?? "🎬"}</div>
            <h3 className="mt-3 font-display text-2xl font-semibold">{quest.title}</h3>
            <p className="mt-2 text-[15px] leading-relaxed text-white/55">{quest.description}</p>
            <div className="mt-2 text-sm font-semibold text-magenta">+{quest.reward} Credite</div>

            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(`${quest.hashtag} | sunet: ${quest.sound ?? ""} (Global Records)`);
                } catch {
                  /* clipboard blocked in some frames: confirmation still shows what to use */
                }
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              }}
              className="lg mt-6 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl text-[15px] font-medium"
            >
              {copied ? <Check size={18} className="text-emerald-400" /> : <Copy size={18} />}
              {copied ? `Copiat: ${quest.hashtag}` : "Copiază Hashtag & Sunet"}
            </button>
            <div className="mt-2 flex items-center justify-center gap-1.5 text-xs text-white/40">
              <Music2 size={12} /> {quest.sound}
            </div>

            <div className="mt-6 flex gap-2">
              <input
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                inputMode="url"
                aria-label="Link TikTok"
                placeholder="Lipește link-ul TikTok"
                className="min-h-[52px] min-w-0 flex-1 rounded-2xl border border-white/10 bg-black/40 px-4 text-base text-white outline-none placeholder:text-white/30 focus:border-plasma/60"
              />
              <button onClick={() => setUrl(demoTikTokUrl(state.user.nickname))} className="lg min-h-[52px] shrink-0 rounded-2xl px-4 text-sm text-white/80">
                Link Demo
              </button>
            </div>
            {url.length > 0 && !valid && <div className="mt-2 text-sm text-amber-300">Link-ul trebuie să înceapă cu https://www.tiktok.com/ sau apasă Link Demo</div>}
            <div className="h-4" />
          </div>
          <div className="shrink-0 border-t border-white/[0.06] px-6 pb-6 pt-3">
            <motion.button
              whileTap={{ scale: 0.97 }}
              disabled={running || (!valid && url.length > 0)}
              onClick={() => submit(url)}
              className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-full bg-magenta text-base font-semibold disabled:opacity-40 text-black font-bold"
            >
              {running ? (
                <>
                  <Loader2 size={18} className="animate-spin" /> {VERIFY[step]}
                </>
              ) : (
                "Trimite la Verificare"
              )}
            </motion.button>
            {running && (
              <div className="mt-3 h-1 overflow-hidden rounded-full bg-white/10">
                <motion.div className="h-full bg-white/70" initial={{ width: "0%" }} animate={{ width: "100%" }} transition={{ duration: 1.5, ease: "easeInOut" }} />
              </div>
            )}
          </div>
          </>
        )}
      </motion.div>
    </>
  );
}

function SuccessBurst({ amount, onClose }: { amount: number; onClose: () => void }) {
  const bits = useMemo(
    () => Array.from({ length: 24 }, (_, i) => ({ i, x: (Math.random() - 0.5) * 300, y: -40 - Math.random() * 160, c: ["#C1A5FC", "#FFA0D1", "#BCE7FF", "#FFA0D1", "#74CA3B"][i % 5] })),
    [],
  );
  return (
    <div className="relative py-6 text-center">
      {bits.map((b) => (
        <motion.span key={b.i} className="absolute left-1/2 top-16 h-2.5 w-1.5 rounded-sm" style={{ background: b.c }} initial={{ x: 0, y: 0, opacity: 1 }} animate={{ x: b.x, y: b.y, opacity: 0, rotate: 300 }} transition={{ duration: 1.3, ease: "easeOut" }} />
      ))}
      <motion.div initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 220, damping: 14 }} className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-emerald-500/15 text-emerald-300">
        <Check size={40} />
      </motion.div>
      <div className="mt-5 font-display text-4xl font-bold">+{amount} Credite</div>
      <p className="mt-2 text-[15px] text-white/55">Video-ul tău e verificat. Creditele sunt deja în cont.</p>
      <button onClick={onClose} className="mt-7 min-h-[56px] w-full rounded-full bg-white text-base font-semibold text-black">
        Super
      </button>
    </div>
  );
}

/* ------------------------------ Vault ------------------------------ */

/** Wallet card with 3D tilt + holographic foil that follows the finger / cursor. */
function HoloPass({ p, i, onOpen }: { p: Pass; i: number; onOpen: (p: Pass) => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  const rx = useSpring(0, { stiffness: 220, damping: 18 });
  const ry = useSpring(0, { stiffness: 220, damping: 18 });
  const setFoil = (mx: number, my: number) => {
    ref.current?.style.setProperty("--mx", String(mx));
    ref.current?.style.setProperty("--my", String(my));
  };
  // idle shimmer so the foil is alive even before anyone touches it
  useEffect(() => {
    let t = i * 0.9;
    let id = 0;
    const tick = () => {
      t += 0.012;
      if (!ref.current?.matches(":hover")) setFoil(50 + Math.sin(t) * 40, 50 + Math.cos(t * 0.8) * 30);
      id = requestAnimationFrame(tick);
    };
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [i]);
  return (
    <motion.button
      ref={ref}
      layout
      onClick={() => onOpen(p)}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        ry.set((px - 0.5) * 18);
        rx.set(-(py - 0.5) * 14);
        setFoil(px * 100, py * 100);
      }}
      onPointerLeave={() => {
        rx.set(0);
        ry.set(0);
      }}
      initial={{ opacity: 0, y: 60, rotateX: 40 }}
      animate={{ opacity: 1, y: 0, rotateX: 0 }}
      transition={{ type: "spring", stiffness: 180, damping: 16 }}
      whileTap={{ scale: 0.97 }}
      className={cx("absolute inset-x-0 h-[150px] overflow-hidden rounded-3xl bg-gradient-to-br p-5 text-left shadow-[0_-8px_30px_rgba(0,0,0,0.45),0_20px_50px_-20px_rgba(255,160,209,0.45)] [transform-style:preserve-3d]", passStyle(p))}
      style={{ top: i * 64, zIndex: i, rotateX: rx, rotateY: ry, transformPerspective: 700 }}
    >
      <span aria-hidden className="holo pointer-events-none absolute inset-0 rounded-3xl" />
      <span aria-hidden className="holo-glare pointer-events-none absolute inset-0 rounded-3xl" />
      <span aria-hidden className="pointer-events-none absolute inset-0 rounded-3xl bg-[linear-gradient(115deg,rgba(255,255,255,0.45)_0%,rgba(255,255,255,0.08)_28%,transparent_45%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]" />
      <div className="relative flex items-start justify-between">
        <div className="text-sm font-medium opacity-70">{p.kind === "flash" ? "Ofertă flash" : "Recompensă"}</div>
        {p.kind === "flash" ? <Zap size={20} /> : <Gift size={20} />}
      </div>
      <div className="relative mt-1 font-display text-xl font-semibold leading-tight">{passTitle(p)}</div>
      <div className="absolute bottom-5 left-5 text-sm opacity-70">Atinge ca să arăți codul</div>
      <div className="absolute bottom-4 right-5 font-mono text-[10px] tracking-widest opacity-50">NIBIRU · 2027</div>
    </motion.button>
  );
}

const WALLET_STYLE: Record<string, string> = {
  flash: "from-amber-400 via-amber-500 to-amber-600 text-black",
  drink: "from-cyan-400 to-blue-600 text-white",
  merch: "from-fuchsia-500 to-purple-700 text-white",
  vip: "from-zinc-200 to-zinc-400 text-black",
};

function passStyle(p: Pass) {
  if (p.kind === "flash") return WALLET_STYLE.flash;
  const item = STORE_ITEMS.find((i) => i.title === p.title);
  return WALLET_STYLE[item?.id ?? "drink"];
}

function passTitle(p: Pass) {
  if (p.kind !== "flash") return p.title;
  const d = /^1\+1/.test(p.title) ? "1+1" : /^Free Red Bull/.test(p.title) ? "FREE+NC" : (p.title.match(/^-\d+%/)?.[0] ?? p.title);
  return offerHeadline({ mechanic: d, sectorId: p.sectorId as string });
}

function VaultTab({ onOpen }: { onOpen: (p: Pass) => void }) {
  const ctx = usePulse();
  const { state } = ctx;
  const [busy, setBusy] = useState<string | null>(null);
  const active = state.passes.filter((p) => p.status === "active");
  const used = state.passes.filter((p) => p.status === "redeemed");
  return (
    <div className="space-y-8">
      <section data-spot="app-passes">
        <h2 className="mb-4 font-display text-2xl font-semibold">Voucherele tale</h2>
        {active.length === 0 ? (
          <div className={cx(CARD, "p-6 text-center")}>
            <div className="text-3xl">🎟️</div>
            <p className="mt-3 text-[15px] text-white/55">Încă nu ai vouchere. Prinde o ofertă din Acasă sau folosește-ți Creditele mai jos.</p>
          </div>
        ) : (
          <div className="relative" style={{ height: 150 + (active.length - 1) * 64 }}>
            {active.map((p, i) => (
              <HoloPass key={p.id} p={p} i={i} onOpen={onOpen} />
            ))}
          </div>
        )}
      </section>

      <section data-spot="app-store">
        <h2 className="mb-4 font-display text-lg font-semibold">Folosește-ți Creditele</h2>
        <div className="space-y-3">
          {STORE_ITEMS.map((it) => {
            const can = state.user.balance >= it.cost;
            return (
              <div key={it.id} className={cx(CARD, "flex items-center gap-4 p-4 pl-5")}>
                <div className="text-2xl">{it.id === "drink" ? "🍹" : it.id === "vip" ? "✨" : "👕"}</div>
                <div className="min-w-0 flex-1">
                  <div className="text-[15px] font-semibold">{it.title}</div>
                  <div className="text-sm text-white/45">{it.cost} Credite</div>
                </div>
                <motion.button
                  whileTap={{ scale: 0.95 }}
                  disabled={!can || busy === it.id}
                  onClick={async () => {
                    setBusy(it.id);
                    const p = await buyReward(ctx, it.id);
                    setBusy(null);
                    if (p) ctx.sendUi({ target: "all", cmd: "toast", text: `${it.title} e în Vault, gata de scanat.`, tone: "success" });
                  }}
                  className={cx("min-h-[48px] min-w-[88px] rounded-2xl px-4 text-sm font-semibold", can ? "bg-white text-black" : "bg-white/[0.05] text-white/30")}
                >
                  {busy === it.id ? <Loader2 size={16} className="mx-auto animate-spin" /> : can ? "Ia-l" : `${it.cost - state.user.balance} lipsă`}
                </motion.button>
              </div>
            );
          })}
        </div>
      </section>

      {used.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm text-white/40">Folosite</h2>
          <div className="space-y-2">
            {used.map((p) => (
              <div key={p.id} className="flex min-h-[52px] items-center justify-between rounded-2xl bg-white/[0.025] px-5 text-sm text-white/45">
                <span className="truncate">{passTitle(p)}</span>
                <span className="text-emerald-400/80">Folosit ✓</span>
              </div>
            ))}
          </div>
        </section>
      )}

    </div>
  );
}

function QrModal({ pass, onClose }: { pass: Pass; onClose: () => void }) {
  const { state } = usePulse();
  const redeemed = state.passes.find((p) => p.id === pass.id)?.status === "redeemed";
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <motion.div className="absolute inset-0 z-50 flex touch-none items-center justify-center overscroll-none bg-black/75 backdrop-blur-sm" onWheel={(e) => e.stopPropagation()} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div
        role="dialog"
        aria-label={passTitle(pass)}
        onClick={(e) => e.stopPropagation()}
        initial={{ y: 40, scale: 0.96, opacity: 0 }}
        animate={{ y: 0, scale: 1, opacity: 1 }}
        exit={{ y: 40, opacity: 0 }}
        className="aura mx-5 w-full max-w-[370px] rounded-[32px]"
      >
        <div className="lg lg-strong rounded-[32px] p-6 text-center">
        <div className="flex justify-end">
          <button onClick={onClose} aria-label="Închide" className="grid h-11 w-11 place-items-center rounded-full bg-white/[0.06] text-white/60">
            <X size={20} />
          </button>
        </div>
        <h3 className="-mt-3 font-display text-xl font-semibold">{passTitle(pass)}</h3>
        <div className="mx-auto mt-5 w-fit rounded-3xl bg-white p-4">
          <QRCodeSVG value={JSON.stringify(pass.token)} size={230} level="M" />
        </div>
        {redeemed ? (
          <div className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white/[0.06] px-5 text-sm text-white/60">
            <Check size={16} /> Folosit la bar
          </div>
        ) : (
          <div className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-emerald-500/15 px-5 text-sm font-semibold text-emerald-300">
            <ShieldCheck size={16} /> Gata de scanat (Merge și Offline)
          </div>
        )}
        <p className="mt-3 text-sm text-white/45">Arată codul barmanului. Dă luminozitatea la maxim.</p>
        </div>
      </motion.div>
    </motion.div>
  );
}

/* ------------------------------ Onboarding ------------------------------ */

const SLIDES = [
  { icon: <Video size={44} />, color: "from-plasma to-magenta", title: "Fă TikTok-uri, strânge Credite", text: "Postează provocările zilnice și primești puncte instant." },
  { icon: <Zap size={44} />, color: "from-amber-400 to-amber-600", title: "Prinde ofertele Flash din festival", text: "Când o zonă e liberă, primești reduceri 1+1 sau VIP." },
  { icon: <WifiOff size={44} />, color: "from-emerald-400 to-cyan-500", title: "Scanează și fără internet", text: "Voucherele tale stau în Vault și merg și fără semnal." },
];

function Onboarding({ onDone }: { onDone: () => void }) {
  const [i, setI] = useState(0);
  const last = i === SLIDES.length - 1;
  const go = (n: number) => setI(Math.max(0, Math.min(SLIDES.length - 1, n)));
  return (
    <motion.div
      role="dialog"
      aria-label="Cum funcționează Nibiru Pulse"
      className="absolute inset-0 z-50 flex flex-col bg-[#000000]/55 backdrop-blur-2xl backdrop-saturate-150"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      data-spot="app-onboarding"
    >
      <div className="flex justify-end p-5">
        <button onClick={onDone} className="min-h-[44px] rounded-full px-4 text-sm text-white/50">
          Sari peste
        </button>
      </div>
      <div className="relative flex-1 overflow-hidden">
        <AnimatePresence initial={false} mode="popLayout">
          <motion.div
            key={i}
            className="absolute inset-0 flex cursor-grab flex-col items-center justify-center px-8 text-center active:cursor-grabbing"
            initial={{ opacity: 0, x: 60 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -60 }}
            transition={{ type: "spring", stiffness: 260, damping: 28 }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.5}
            onDragEnd={(_, info) => {
              if (info.offset.x < -60) go(i + 1);
              else if (info.offset.x > 60) go(i - 1);
            }}
          >
            <motion.div
              animate={{ y: [0, -8, 0], rotate: [0, -3, 0] }}
              transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
              className={cx("relative grid h-28 w-28 place-items-center rounded-[36px] bg-gradient-to-br text-white shadow-[0_20px_60px_-15px_rgba(193,165,252,0.7)]", SLIDES[i].color)}
            >
              <span aria-hidden className="pointer-events-none absolute inset-0 rounded-[36px] bg-[linear-gradient(135deg,rgba(255,255,255,0.5),transparent_50%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.7)]" />
              <span className="relative">{SLIDES[i].icon}</span>
            </motion.div>
            <h2 className="mt-10 font-display text-[28px] font-bold leading-[1.15] tracking-tight">{SLIDES[i].title}</h2>
            <p className="mt-4 max-w-[280px] text-[17px] leading-relaxed text-white/60">{SLIDES[i].text}</p>
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="px-6 pb-8">
        <div className="mb-6 flex justify-center gap-2">
          {SLIDES.map((s, n) => (
            <button key={s.title} onClick={() => go(n)} aria-label={`Pasul ${n + 1}`} className={cx("h-2 rounded-full transition-all", n === i ? "w-7 bg-white" : "w-2 bg-white/25")} />
          ))}
        </div>
        <motion.button
          whileTap={{ scale: 0.97 }}
          onClick={() => (last ? onDone() : go(i + 1))}
          className={cx("min-h-[56px] w-full rounded-full text-base font-semibold", last ? "bg-magenta text-black font-bold" : "bg-white text-black")}
        >
          {last ? "Intră în Nibiru" : "Continuă"}
        </motion.button>
      </div>
    </motion.div>
  );
}
