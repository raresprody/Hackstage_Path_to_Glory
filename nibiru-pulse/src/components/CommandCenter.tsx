"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  Activity, BarChart3, Bot, BrainCircuit, Cpu, Gauge, Music2, Radio, Sparkles, TrendingUp, Users, Video, Wallet, Zap,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { usePulse, useNow, useUi } from "@/lib/store";
import { activeDrops, applyScenario, kpis, lowestSector, queueFor, triggerDrop, DROP_THRESHOLD } from "@/lib/engine";
import { SCENARIOS } from "@/lib/data";
import type { PulseState, SectorId } from "@/lib/types";
import { cx, densityLevel, fmtClock, fmtCountdown, fmtInt, timeAgo } from "@/lib/util";
import { FestivalMap } from "./FestivalMap";
import { AnimatedNumber, Glass, Pill, SectionTitle } from "./ui";

export function CommandCenter({ compact = false }: { compact?: boolean }) {
  const { state, update } = usePulse();
  const now = useNow(1000);
  const k = kpis(state);
  return (
    <div className={cx("mx-auto w-full space-y-4", compact ? "p-3" : "max-w-[1680px] p-4 lg:p-6")}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs text-cyan-300">
            <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" /> Live din Costinești, Nibiru 2027 <span className="font-mono text-white/50">{fmtClock(now)}</span>
          </div>
          <h1 className={cx("font-display", compact ? "text-2xl" : "text-3xl lg:text-[40px]")}>Organizer Command Center</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Toggle
            on={state.autopilot}
            label="AI Autopilot"
            onClick={() =>
              update((d) => {
                d.autopilot = !d.autopilot;
              })
            }
          />
          <Toggle
            on={state.liveSim}
            label="Crowd simulation"
            onClick={() =>
              update((d) => {
                d.liveSim = !d.liveSim;
              })
            }
          />
        </div>
      </div>

      <div className={cx("grid overflow-hidden rounded-3xl border border-[#242424] bg-[#111111]", compact ? "grid-cols-2 [&>*:nth-child(-n+2)]:border-b [&>*:nth-child(odd)]:border-r" : "grid-cols-2 xl:grid-cols-4 xl:divide-x [&>*]:border-[#242424] xl:[&>*]:border-b-0")} data-spot="cc-kpis">
        <Kpi icon={<Wallet size={16} />} label="Recovered Dead-Zone Revenue" accent="from-amber-400 to-amber-600" value={<AnimatedNumber value={k.revenue} />} unit="RON" foot={`+${fmtInt(k.liveRevenue)} RON în această sesiune`} />
        <Kpi icon={<Gauge size={16} />} label="Crowd Balance Score" accent="from-emerald-400 to-cyan-400" value={<AnimatedNumber value={k.balance} suffix="%" />} unit={k.balance >= 80 ? "Optimal" : k.balance >= 65 ? "Watch" : "Imbalanced"} foot="deviație față de densitatea ideală 55%" />
        <Kpi icon={<Video size={16} />} label="Organic TikTok Reach (Quests)" accent="from-plasma to-magenta" value={<AnimatedNumber value={k.views} />} unit="Views" foot={`across ${fmtInt(k.videos)} Verified Videos`} />
        <Kpi icon={<Radio size={16} />} label="Network Payload Efficiency" accent="from-cyan-400 to-plasma" value={<AnimatedNumber value={k.payloadKb} decimals={2} />} unit="KB / alert" foot="Edge-Ready, merge și pe 2G aglomerat" />
      </div>

      <div className={cx("grid gap-4", compact ? "grid-cols-1" : "grid-cols-1 xl:grid-cols-12")}>
        <div className={cx("space-y-4", !compact && "xl:col-span-7")}>
          <Glass className="p-4" data-spot="cc-twin">
            <SectionTitle icon={<Activity size={16} className="text-cyan-300" />} right={<Pill className="border-cyan-400/30 text-cyan-300">Digital Twin</Pill>}>
              Interactive Crowd Simulator
            </SectionTitle>
            <div className={cx("grid gap-4", compact ? "grid-cols-1 sm:grid-cols-[1.1fr_1fr]" : "md:grid-cols-[1.15fr_1fr]")}>
              <div className={cx("w-full", compact && "mx-auto max-w-[540px]")}>
                <FestivalMap sectors={state.sectors} drops={activeDrops(state, now)} />
              </div>
              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-2">
                  {Object.entries(SCENARIOS).map(([key, sc], i) => (
                    <button
                      key={key}
                      onClick={() => update((d) => applyScenario(d, key))}
                      className={cx(
                        "flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition",
                        state.scenario === key ? "border-cyan-400/60 bg-cyan-500/10" : "border-white/10 hover:bg-white/5",
                      )}
                    >
                      <span>
                        <span className="font-mono text-white/40">Preset {i + 1}</span> <span className="font-semibold">{sc.label}</span>
                        <div className="text-[10px] text-white/45">{sc.hint}</div>
                      </span>
                      {state.scenario === key && <span className="h-2 w-2 rounded-full bg-cyan-400 shadow-[0_0_8px_#BCE7FF]" />}
                    </button>
                  ))}
                </div>
                <div className="space-y-2.5 rounded-xl border border-white/5 bg-black/20 p-3">
                  {state.sectors.map((s) => (
                    <SectorSlider key={s.id} id={s.id} name={s.name} value={s.density} />
                  ))}
                </div>
              </div>
            </div>
          </Glass>
          <AgentBox />
        </div>
        <div className={cx(!compact && "xl:col-span-5")}>
          <Analytics state={state} />
        </div>
      </div>
    </div>
  );
}

function Toggle({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className={cx("flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs", on ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-200" : "border-white/10 text-white/50")}>
      <span className={cx("relative h-4 w-7 rounded-full transition", on ? "bg-emerald-500" : "bg-white/15")}>
        <span className={cx("absolute top-0.5 h-3 w-3 rounded-full bg-white transition-all", on ? "left-3.5" : "left-0.5")} />
      </span>
      {label}
    </button>
  );
}

function Kpi({ icon, label, value, unit, foot, accent }: { icon: React.ReactNode; label: string; value: React.ReactNode; unit: string; foot: string; accent: string }) {
  const tone: Record<string, string> = {
    "from-amber-400 to-amber-600": "text-amber-400",
    "from-emerald-400 to-cyan-400": "text-emerald-400",
    "from-plasma to-magenta": "text-magenta",
    "from-cyan-400 to-plasma": "text-cyan-400",
  };
  return (
    <div className="min-w-0 overflow-hidden border-[#242424] px-5 py-4" style={{ containerType: "inline-size" }}>
      <div className="flex min-w-0 items-center gap-2 text-xs text-white/60">
        <span className={cx("shrink-0", tone[accent])}>{icon}</span>
        <span className="kpi-label">{label}</span>
      </div>
      {/* all cells share one width, so .kpi-row picks the same layout for each: unit beside the value when it fits, under it in narrow cells. Never a per-cell wrap. */}
      <div className="kpi-row mt-2">
        <span className="font-mono font-semibold leading-none tabular-nums tracking-tight" style={{ fontSize: "clamp(1.5rem, 11cqi, 2.6rem)" }}>
          {value}
        </span>
        <span className={cx("truncate whitespace-nowrap text-sm leading-5", tone[accent])}>{unit}</span>
      </div>
      <div className="mt-2 truncate text-[11px] text-white/40">{foot}</div>
    </div>
  );
}

function SectorSlider({ id, name, value }: { id: SectorId; name: string; value: number }) {
  const { update } = usePulse();
  const lvl = densityLevel(value);
  return (
    <label className="block">
      <div className="mb-1 flex justify-between text-[11px]">
        <span className="text-white/70">{name}</span>
        <span className="font-mono" style={{ color: lvl.color }}>
          {Math.round(value)}% {value < DROP_THRESHOLD && "• DEAD-ZONE"}
        </span>
      </div>
      <input
        type="range"
        min={3}
        max={99}
        value={Math.round(value)}
        onChange={(e) => {
          const v = Number(e.target.value);
          update((d) => {
            d.targets[id] = v;
            d.scenario = "custom";
            const s = d.sectors.find((x) => x.id === id)!;
            s.density = v;
            s.queueMin = queueFor(v, id);
          });
        }}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/10 accent-cyan-400"
        style={{ background: `linear-gradient(90deg, ${lvl.color} ${value}%, rgba(255,255,255,0.1) ${value}%)` }}
      />
    </label>
  );
}

function AgentBox() {
  const { state, update, sendUi } = usePulse();
  const now = useNow(1000);
  const drops = activeDrops(state, now);
  const logs = state.agentLog.slice(-14);
  const logBox = useRef<HTMLDivElement>(null);
  useEffect(() => {
    logBox.current?.scrollTo({ top: logBox.current.scrollHeight, behavior: "smooth" });
  }, [logs.length, logs[logs.length - 1]?.id]);
  return (
    <Glass className="relative overflow-hidden p-4" data-spot="cc-agent">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(193,165,252,0.18),transparent_60%)]" />
      <div className="relative">
        <SectionTitle
          icon={<BrainCircuit size={16} className="text-magenta" />}
          right={
            <button
              onClick={() => {
                update((d) => {
                  const drop = triggerDrop(d, lowestSector(d), "manual");
                  sendUi({ target: "all", cmd: "toast", text: `Flash Drop trimis: ${drop.title}`, tone: "warn" });
                });
              }}
              className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-600 px-3 py-1.5 text-xs font-bold text-black shadow-[0_0_20px_rgba(255,106,106,0.45)] active:scale-95"
            >
              <Zap size={14} /> Force AI Flash Drop
            </button>
          }
        >
          Autonomous AI Yield Agent
        </SectionTitle>
        <div className="mb-3 flex flex-wrap gap-2 text-[11px]">
          <Pill className="border-white/10 text-white/60">
            <Cpu size={11} /> trigger &lt; {DROP_THRESHOLD}% densitate
          </Pill>
          <Pill className="border-white/10 text-white/60">marjă minimă 38%</Pill>
          <Pill className="border-white/10 text-white/60">durată 15:00</Pill>
          <Pill className={state.autopilot ? "border-emerald-400/40 text-emerald-300" : "border-white/10 text-white/40"}>
            <Bot size={11} /> {state.autopilot ? "autopilot ON" : "autopilot OFF"}
          </Pill>
        </div>
        {drops.length > 0 && (
          <div className="mb-3 grid gap-2 sm:grid-cols-2">
            {drops.map((d) => (
              <div key={d.id} className="rounded-xl border border-amber-400/40 bg-amber-500/10 p-2.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-amber-300">⚡ {d.mechanic}</span>
                  <span className="font-mono text-amber-200">{fmtCountdown(d.expiresAt - now)}</span>
                </div>
                <div className="truncate text-xs font-semibold">{d.title}</div>
                <div className="font-mono text-[10px] text-white/50">
                  {d.stockLeft}/{d.stockTotal} pass-uri, {d.ronPerRedemption} RON/redeem
                </div>
              </div>
            ))}
          </div>
        )}
        <div ref={logBox} className="max-h-56 space-y-1 overflow-y-auto rounded-xl border border-white/5 bg-black/40 p-3 font-code text-[11px] leading-relaxed">
          <AnimatePresence initial={false}>
            {logs.map((l) => (
              <motion.div key={l.id} layout initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} className="flex gap-2">
                <span className="shrink-0 text-white/30">{fmtClock(l.at)}</span>
                <span className={cx(l.level === "think" && "text-cyan-200/80", l.level === "action" && "text-amber-300", l.level === "warn" && "text-magenta", l.level === "info" && "text-white/50")}>
                  {l.level === "think" ? "› " : l.level === "action" ? "⚡ " : l.level === "warn" ? "◆ " : "· "}
                  {l.text}
                </span>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>
    </Glass>
  );
}

function Analytics({ state }: { state: PulseState }) {
  const [tab, setTab] = useState<"roi" | "viral">("roi");
  useUi((c) => {
    if (c.target === "cc" && c.cmd === "tab") setTab(c.tab);
  });
  return (
    <Glass className="h-full p-4" data-spot="cc-analytics">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-display text-sm font-semibold">
          <BarChart3 size={16} className="text-plasma" /> Dual Ecosystem Analytics
        </h3>
        <div className="flex rounded-full border border-white/10 p-0.5 text-[11px]">
          <button onClick={() => setTab("roi")} className={cx("rounded-full px-3 py-1", tab === "roi" ? "bg-white/10 text-white" : "text-white/50")}>
            Venue &amp; Sponsor ROI
          </button>
          <button onClick={() => setTab("viral")} className={cx("rounded-full px-3 py-1", tab === "viral" ? "bg-white/10 text-white" : "text-white/50")}>
            TikTok Viral Engine
          </button>
        </div>
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
          {tab === "roi" ? <RoiPanel state={state} /> : <ViralPanel state={state} />}
        </motion.div>
      </AnimatePresence>
    </Glass>
  );
}

function RoiPanel({ state }: { state: PulseState }) {
  const k = kpis(state);
  const now = useNow(5000);
  const max = Math.max(...Object.values(k.bySector));
  const names: Record<SectorId, string> = { mainstage: "Mainstage Orbit", southbar: "South Bar Sector", sponsor: "Sponsor Arena", underground: "Underground Stage" };
  const colors: Record<SectorId, string> = { mainstage: "#C1A5FC", southbar: "#FFA0D1", sponsor: "#BCE7FF", underground: "#DDBB63" };
  // cumulative revenue in last 20 min, 40 buckets
  const series = useMemo(() => {
    const start = now - 20 * 60_000;
    const buckets = new Array(40).fill(0);
    let acc = state.baseline.revenue;
    for (const r of state.redemptions) {
      if (r.at < start) acc += r.ron;
      else buckets[Math.min(39, Math.floor((r.at - start) / 30_000))] += r.ron;
    }
    return buckets.map((b) => (acc += b));
  }, [state.redemptions, state.baseline.revenue, now]);
  const lo = Math.min(...series) - 50;
  const hi = Math.max(...series) + 50;
  const pts = series.map((v, i) => `${(i / 39) * 100},${38 - ((v - lo) / (hi - lo)) * 34}`).join(" ");
  const recent = state.redemptions.filter((r) => r.passId !== "crowd").slice(-5).reverse();
  const ids = Object.keys(k.bySector) as SectorId[];
  const top = ids.reduce((a, b) => (k.bySector[b] > k.bySector[a] ? b : a));
  const hot = new Set<SectorId>([top, ...activeDrops(state, now).map((d) => d.sectorId)]);
  const topShare = Math.round((k.bySector[top] / Math.max(1, k.totalRedemptions)) * 100);
  const gained = series[series.length - 1] - series[0];
  return (
    <div className="space-y-5">
      <div>
        <div className="mb-2 flex justify-between text-xs text-white/60">
          <span className="text-sm font-medium text-white/85">
            {names[top]} aduce {topShare}% din redemptions
          </span>
          <span className="font-mono text-white/45">{fmtInt(k.totalRedemptions)} total</span>
        </div>
        <div className="space-y-2">
          {ids.map((id) => (
            <div key={id} className="grid grid-cols-[120px_1fr_44px] items-center gap-2 text-xs">
              <span className={cx("truncate", hot.has(id) ? "text-white" : "text-white/50")}>{names[id]}</span>
              <div className="h-5 overflow-hidden rounded-md bg-white/[0.04]">
                {/* only the leading sector and sectors with a live Flash Drop get colour; the rest stay neutral */}
                <motion.div className="h-full rounded-md" style={{ background: hot.has(id) ? colors[id] : "rgba(255,255,255,0.16)" }} animate={{ width: `${(k.bySector[id] / max) * 100}%` }} transition={{ type: "spring", stiffness: 80 }} />
              </div>
              <span className={cx("text-right font-mono", hot.has(id) ? "text-white" : "text-white/50")}>{k.bySector[id]}</span>
            </div>
          ))}
        </div>
      </div>
      <div>
        <div className="mb-1 flex justify-between text-xs text-white/60">
          <span className="flex items-center gap-1">
            <TrendingUp size={12} /> {gained > 0 ? `+${fmtInt(gained)} RON recuperați în ultimele 20 min` : "Venit recuperat, ultimele 20 min"}
          </span>
          <span className="font-mono text-amber-300">{fmtInt(k.revenue)} RON</span>
        </div>
        <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="h-24 w-full">
          <defs>
            <linearGradient id="rev" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#FFA0D1" stopOpacity="0.45" />
              <stop offset="1" stopColor="#FFA0D1" stopOpacity="0" />
            </linearGradient>
          </defs>
          <polygon points={`0,40 ${pts} 100,40`} fill="url(#rev)" />
          <polyline points={pts} fill="none" stroke="#FFA0D1" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        </svg>
        <div className="mt-1 flex justify-between text-[11px] text-white/35">
          <span>acum 20 min</span>
          <span>acum</span>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Mini label="Queue reduction Mainstage" value={`-${k.queueReduction} min`} tone="text-emerald-300" />
        <Mini label="Sponsor foot-traffic conv." value={`${k.sponsorConversion.toFixed(1)}%`} tone="text-cyan-300" />
        <Mini label="Validări offline" value={`${k.offlineShare}%`} tone="text-magenta" />
      </div>
      <div>
        <div className="mb-1.5 text-xs text-white/60">Ultimele validări la bar</div>
        {recent.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/10 p-3 text-center text-[11px] text-white/40">Așteaptă primul pass scanat în /scanner</div>
        ) : (
          <div className="space-y-1">
            {recent.map((r) => (
              <motion.div key={r.id} initial={{ opacity: 0, backgroundColor: "rgba(116,202,59,0.25)" }} animate={{ opacity: 1, backgroundColor: "rgba(255,255,255,0.02)" }} transition={{ duration: 1.2 }} className="flex items-center justify-between rounded-lg px-2.5 py-1.5 text-[11px]">
                <span className="truncate">{r.title}</span>
                <span className="flex shrink-0 items-center gap-2 font-mono">
                  {r.offline && <span className="text-magenta">OFFLINE→SYNC</span>}
                  <span className="text-emerald-300">+{r.ron} RON</span>
                </span>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Mini({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className="rounded-xl border border-white/5 bg-black/20 p-2.5">
      <div className={cx("font-mono text-lg font-bold", tone)}>{value}</div>
      <div className="text-[10px] leading-tight text-white/45">{label}</div>
    </div>
  );
}

function ViralPanel({ state }: { state: PulseState }) {
  const now = useNow(5000);
  const feed = [...state.submissions].sort((a, b) => b.at - a.at).slice(0, 7);
  const creators = useMemo(() => {
    const m = new Map<string, { views: number; videos: number }>();
    for (const s of state.submissions) {
      const c = m.get(s.handle) ?? { views: 0, videos: 0 };
      c.views += s.views;
      c.videos += 1;
      m.set(s.handle, c);
    }
    return [...m.entries()].sort((a, b) => b[1].views - a[1].views).slice(0, 5);
  }, [state.submissions]);
  const sounds = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of state.submissions) m.set(s.sound, (m.get(s.sound) ?? 0) + 1);
    const total = state.submissions.length || 1;
    return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ k, v, pct: Math.round((v / total) * 100) }));
  }, [state.submissions]);
  return (
    <div className="space-y-5">
      <div>
        <div className="mb-1.5 flex items-center gap-1 text-xs text-white/60">
          <Sparkles size={12} /> Live feed quest-uri verificate
        </div>
        <div className="space-y-1">
          <AnimatePresence initial={false}>
            {feed.map((s) => (
              <motion.div key={s.id} layout initial={{ opacity: 0, x: 20, backgroundColor: "rgba(255,160,209,0.25)" }} animate={{ opacity: 1, x: 0, backgroundColor: "rgba(255,255,255,0.02)" }} transition={{ duration: 0.8 }} className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-[11px]">
                <span className="min-w-0 truncate">
                  <span className="font-semibold text-magenta">{s.handle}</span> <span className="text-white/50">• {s.questTitle}</span>
                </span>
                <span className="shrink-0 font-mono text-white/60">
                  {fmtInt(s.views)} <span className="text-white/30">{timeAgo(s.at, now)}</span>
                </span>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <div className="mb-1.5 flex items-center gap-1 text-xs text-white/60">
            <Users size={12} /> Top viral creators
          </div>
          <div className="space-y-1">
            {creators.map(([h, c], i) => (
              <div key={h} className="flex items-center justify-between rounded-lg bg-white/[0.02] px-2.5 py-1.5 text-[11px]">
                <span className="truncate">
                  <span className="font-mono text-white/30">#{i + 1}</span> {h}
                </span>
                <span className="font-mono text-cyan-300">{fmtInt(c.views)}</span>
              </div>
            ))}
          </div>
        </div>
        <div>
          <div className="mb-1.5 flex items-center gap-1 text-xs text-white/60">
            <Music2 size={12} /> {sounds[0] ? `${sounds[0].k} e în ${sounds[0].pct}% din video-uri` : "Sunete Global Records folosite"}
          </div>
          <div className="space-y-2">
            {sounds.map((s) => (
              <div key={s.k} className="text-[11px]">
                <div className="mb-0.5 flex justify-between">
                  <span className="truncate text-white/70">{s.k}</span>
                  <span className="font-mono text-white/50">{s.v} vid, {s.pct}%</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-white/5">
                  <motion.div className={cx("h-full rounded-full", s.k === sounds[0]?.k ? "bg-magenta" : "bg-white/20")} animate={{ width: `${s.pct}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ======================================================================
 * Stage version: the same live data, edited down for a narrow middle column
 * on one projector screen. One idea per card, findings as titles, no raw logs.
 * ==================================================================== */

const SECTOR_NAME: Record<SectorId, string> = { mainstage: "Mainstage Orbit", southbar: "South Bar Sector", sponsor: "Sponsor Arena", underground: "Underground Stage" };
const SECTOR_COLOR: Record<SectorId, string> = { mainstage: "#C1A5FC", southbar: "#FFA0D1", sponsor: "#BCE7FF", underground: "#DDBB63" };

export function StageCommandCenter() {
  const { state, update } = usePulse();
  const now = useNow(1000);
  const k = kpis(state);
  const drops = activeDrops(state, now);
  const [tab, setTab] = useState<"roi" | "viral">("roi");
  useUi((c) => {
    if (c.target === "cc" && c.cmd === "tab") setTab(c.tab);
  });
  const decision = [...state.agentLog].reverse().find((l) => l.text.startsWith("Decizie:"));
  const ids = Object.keys(k.bySector) as SectorId[];
  const top = ids.reduce((a, b) => (k.bySector[b] > k.bySector[a] ? b : a));
  const max = Math.max(...Object.values(k.bySector));
  const hot = new Set<SectorId>([top, ...drops.map((d) => d.sectorId)]);
  const sounds = (() => {
    const m = new Map<string, number>();
    for (const s of state.submissions) m.set(s.sound, (m.get(s.sound) ?? 0) + 1);
    const total = state.submissions.length || 1;
    return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([s, v]) => ({ s, pct: Math.round((v / total) * 100) }));
  })();
  const feed = [...state.submissions].sort((a, b) => b.at - a.at).slice(0, 4);

  return (
    <div className="space-y-4 p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs text-cyan-300">
            <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" /> Live din Costinești <span className="font-mono text-white/45">{fmtClock(now)}</span>
          </div>
          <h2 className="font-display text-2xl">Command Center</h2>
        </div>
        <Toggle on={state.autopilot} label="AI Autopilot" onClick={() => update((d) => void (d.autopilot = !d.autopilot))} />
      </div>

      <div className="grid grid-cols-2 overflow-hidden rounded-3xl border border-[#242424] bg-[#111111] [&>*:nth-child(-n+2)]:border-b [&>*:nth-child(odd)]:border-r" data-spot="cc-kpis">
        <Kpi icon={<Wallet size={16} />} label="Venit recuperat" accent="from-amber-400 to-amber-600" value={<AnimatedNumber value={k.revenue} />} unit="RON" foot={`+${fmtInt(k.liveRevenue)} RON în demo`} />
        <Kpi icon={<Gauge size={16} />} label="Echilibru mulțime" accent="from-emerald-400 to-cyan-400" value={<AnimatedNumber value={k.balance} suffix="%" />} unit={k.balance >= 80 ? "optim" : k.balance >= 65 ? "atenție" : "dezechilibrat"} foot="cât de uniform e distribuită lumea" />
        <Kpi icon={<Video size={16} />} label="Reach TikTok organic" accent="from-plasma to-magenta" value={<AnimatedNumber value={k.views} />} unit="views" foot={`din ${fmtInt(k.videos)} video-uri verificate`} />
        <Kpi icon={<Radio size={16} />} label="Mărime alertă" accent="from-cyan-400 to-plasma" value={<AnimatedNumber value={k.payloadKb} decimals={2} />} unit="KB" foot="merge și pe rețea aglomerată" />
      </div>

      <Glass className="p-4" data-spot="cc-twin">
        <h3 className="font-display text-base font-semibold">Unde e lumea acum</h3>
        <p className="mb-3 text-sm text-white/50">Alege un scenariu ca să simulezi mișcarea mulțimii.</p>
        <div className="mx-auto w-full max-w-[560px]">
          <FestivalMap sectors={state.sectors} drops={drops} />
        </div>
        <div className="mx-auto mt-3 grid w-full max-w-[560px] grid-cols-3 gap-2">
          {Object.entries(SCENARIOS).map(([key, sc]) => (
            <button
              key={key}
              onClick={() => update((d) => applyScenario(d, key))}
              className={cx("min-h-[44px] rounded-full border px-2 text-xs font-semibold", state.scenario === key ? "border-magenta bg-magenta text-black" : "border-white/10 text-white/60 hover:bg-white/5")}
            >
              {sc.label}
            </button>
          ))}
        </div>
      </Glass>

      <Glass className="p-4" data-spot="cc-agent">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 font-display text-base font-semibold">
              <BrainCircuit size={16} className="text-magenta" /> Ce a decis AI-ul
            </h3>
          </div>
          <button
            onClick={() => update((d) => void triggerDrop(d, lowestSector(d), "manual"))}
            className="flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-600 px-3 text-xs font-bold text-black"
          >
            <Zap size={14} /> Force AI Flash Drop
          </button>
        </div>
        {drops.length > 0 ? (
          <div className="mt-3 space-y-3">
            {drops.slice(0, 2).map((d) => (
              <div key={d.id} className="rounded-xl border border-amber-400/40 bg-amber-500/10 p-3">
                <div className="text-[15px] font-semibold leading-snug">
                  A lansat {d.mechanic === "FREE+NC" ? "Red Bull gratis" : d.mechanic} la {SECTOR_NAME[d.sectorId]}
                </div>
                <div className="mt-1 text-sm text-white/60">
                  Sectorul era la {d.crowdAtTrigger}%. Rămân <span className="font-mono text-white">{fmtCountdown(d.expiresAt - now)}</span> și {d.stockLeft} oferte.
                </div>
              </div>
            ))}
            {decision && <p className="text-sm leading-relaxed text-white/70">{decision.text.replace("Decizie: ", "De ce: ")}</p>}
          </div>
        ) : (
          <p className="mt-3 text-sm text-white/55">Toate sectoarele sunt peste 30%. Agentul urmărește densitatea și intervine singur când apare o zonă goală.</p>
        )}
      </Glass>

      <Glass className="p-4" data-spot="cc-analytics">
        <div className="mb-3 flex rounded-full border border-white/10 p-0.5 text-xs">
          <button onClick={() => setTab("roi")} className={cx("min-h-[36px] flex-1 rounded-full", tab === "roi" ? "bg-white/10 text-white" : "text-white/50")}>
            Venit și sponsori
          </button>
          <button onClick={() => setTab("viral")} className={cx("min-h-[36px] flex-1 rounded-full", tab === "viral" ? "bg-white/10 text-white" : "text-white/50")}>
            TikTok
          </button>
        </div>
        {tab === "roi" ? (
          <div>
            <h3 className="text-[15px] font-semibold">{SECTOR_NAME[top]} aduce {Math.round((k.bySector[top] / Math.max(1, k.totalRedemptions)) * 100)}% din vouchere</h3>
            <div className="mt-3 space-y-2">
              {ids.map((id) => (
                <div key={id} className="grid grid-cols-[110px_1fr_36px] items-center gap-2 text-xs">
                  <span className={hot.has(id) ? "text-white" : "text-white/45"}>{SECTOR_NAME[id]}</span>
                  <div className="h-4 overflow-hidden rounded bg-white/[0.04]">
                    <motion.div className="h-full rounded" style={{ background: hot.has(id) ? SECTOR_COLOR[id] : "rgba(255,255,255,0.16)" }} animate={{ width: `${(k.bySector[id] / max) * 100}%` }} />
                  </div>
                  <span className="text-right font-mono text-white/70">{k.bySector[id]}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2">
              <Mini label="coadă Mainstage" value={`-${k.queueReduction} min`} tone="text-emerald-300" />
              <Mini label="conversie sponsor" value={`${k.sponsorConversion.toFixed(0)}%`} tone="text-cyan-300" />
              <Mini label="validate offline" value={`${k.offlineShare}%`} tone="text-magenta" />
            </div>
          </div>
        ) : (
          <div>
            <h3 className="text-[15px] font-semibold">{sounds[0] ? `„${sounds[0].s}” e în ${sounds[0].pct}% din video-uri` : "Video-uri verificate"}</h3>
            <div className="mt-3 space-y-1.5">
              {feed.map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-2 rounded-lg bg-white/[0.03] px-3 py-2 text-xs">
                  <span className="truncate">
                    <span className="font-semibold text-magenta">{s.handle}</span> <span className="text-white/50">{s.questTitle}</span>
                  </span>
                  <span className="shrink-0 font-mono text-white/60">{fmtInt(s.views)} views</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </Glass>
    </div>
  );
}
