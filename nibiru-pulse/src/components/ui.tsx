"use client";

import { AnimatePresence, animate, motion, useMotionValue, useTransform } from "framer-motion";
import { CheckCircle2, Info, Presentation, RotateCcw, TriangleAlert } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { usePulse, useUi } from "@/lib/store";
import { cx } from "@/lib/util";

export type ViewKey = "stage" | "app" | "command-center" | "scanner";

export function CosmicBackground() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-obsidian">
      {/* nibiru.net: flat black, one soft pink haze like the night clouds in its hero */}
      <div className="absolute left-1/2 top-[-320px] h-[640px] w-[1100px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse,rgba(255,160,209,0.13),transparent_65%)] blur-2xl" />
    </div>
  );
}

export function Glass({ className, children, ...rest }: { className?: string; children: ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div {...rest} className={cx("rounded-3xl border border-[#242424] bg-[#111111]", className)}>
      {children}
    </div>
  );
}

export function Pill({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cx("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium", className)}>{children}</span>;
}

export function AnimatedNumber({ value, decimals = 0, className, suffix = "" }: { value: number; decimals?: number; className?: string; suffix?: string }) {
  const mv = useMotionValue(value);
  const text = useTransform(mv, (v) =>
    v.toLocaleString("ro-RO", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + suffix,
  );
  useEffect(() => {
    const c = animate(mv, value, { duration: 0.9, ease: "easeOut" });
    return () => c.stop();
  }, [value, mv]);
  return <motion.span className={className}>{text}</motion.span>;
}

const NAV: Array<{ key: ViewKey; label: string; short: string }> = [
  { key: "stage", label: "Stage (toate)", short: "Stage" },
  { key: "app", label: "Mobile App", short: "App" },
  { key: "command-center", label: "Command Center", short: "Center" },
  { key: "scanner", label: "Bar Scanner", short: "Scanner" },
];

export function TopNav({ current, hrefFor, right }: { current: ViewKey; hrefFor: (k: ViewKey) => string; right?: ReactNode }) {
  const { isLeader, syncUrl } = usePulse();
  return (
    <div className="sticky top-0 z-40 flex h-[52px] items-center justify-between gap-2 border-b border-[#242424] bg-black/85 px-2 backdrop-blur-xl sm:px-3">
      <div className="flex items-center gap-2">
        <div className="relative grid h-7 w-7 place-items-center rounded-full bg-magenta">
          <div className="h-2.5 w-2.5 rounded-full bg-black" />
        </div>
        <span className="hidden font-display text-[15px] font-extrabold uppercase tracking-tight text-white md:inline">Nibiru Pulse</span>
        <span className="hidden text-[11px] text-white/40 xl:inline">HACKSTAGE prototip</span>
      </div>
      <nav className="flex items-center gap-0.5 rounded-full border border-[#242424] bg-[#111] p-1 sm:gap-1">
        {NAV.map((n) => (
          <a
            key={n.key}
            href={hrefFor(n.key)}
            className={cx(
              "whitespace-nowrap rounded-full px-2 py-1 text-[11px] font-medium transition sm:px-3 sm:text-xs",
              current === n.key ? "bg-magenta font-bold text-black" : "text-white/60 hover:text-white",
            )}
          >
            <span className="hidden lg:inline">{n.label}</span>
            <span className="lg:hidden">{n.short}</span>
          </a>
        ))}
      </nav>
      <div className="flex items-center gap-2">
        <span title={isLeader ? "Acest tab rulează simularea și AI Agent-ul" : "Sincronizat cu tab-ul care rulează simularea"} className="hidden items-center gap-1.5 text-[11px] text-white/45 md:flex">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> {syncUrl ? "Sincronizat pe Wi-Fi" : "Sincronizat între taburi"}
        </span>
        {right}
        <button
          onClick={() => window.dispatchEvent(new Event("pulse:open-pitch"))}
          title="Pitch Mode (→ / P)"
          className="inline-flex items-center gap-1 rounded-full bg-magenta px-3 py-1 text-[12px] font-bold text-black"
        >
          <Presentation size={12} /> <span className="hidden sm:inline">Pitch</span>
        </button>
        <ResetButton />
      </div>
    </div>
  );
}

export function ResetButton() {
  const { reset } = usePulse();
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = window.setTimeout(() => setArmed(false), 2500);
    return () => window.clearTimeout(t);
  }, [armed]);
  return (
    <button
      onClick={() => {
        if (armed) {
          reset();
          setArmed(false);
        } else setArmed(true);
      }}
      className={cx(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] transition",
        armed ? "border-red-400/60 bg-red-500/20 text-red-200" : "border-white/10 text-white/50 hover:text-white",
      )}
      title="Resetează demo-ul și tutorialul"
    >
      <RotateCcw size={12} /> <span className={armed ? "" : "hidden sm:inline"}>{armed ? "Confirmă reset" : "Reset Demo"}</span>
    </button>
  );
}

interface Toast {
  id: number;
  text: string;
  tone: "info" | "success" | "warn";
}

export function Toaster() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  useUi((c) => {
    if (c.cmd !== "toast") return;
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, text: c.text, tone: c.tone ?? "info" }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3800);
  });
  return (
    <div className="pointer-events-none fixed inset-x-4 bottom-28 z-[60] flex flex-col gap-2 sm:inset-x-auto sm:bottom-auto sm:right-4 sm:top-16 sm:w-80">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 40 }}
            className={cx(
              "flex items-start gap-2 rounded-xl border px-3 py-2 text-sm backdrop-blur-xl",
              t.tone === "success" && "border-emerald-400/40 bg-emerald-500/15 text-emerald-100",
              t.tone === "warn" && "border-amber-400/40 bg-amber-500/15 text-amber-100",
              t.tone === "info" && "border-cyan-400/30 bg-cyan-500/10 text-cyan-50",
            )}
          >
            {t.tone === "success" ? <CheckCircle2 size={16} className="mt-0.5 shrink-0" /> : t.tone === "warn" ? <TriangleAlert size={16} className="mt-0.5 shrink-0" /> : <Info size={16} className="mt-0.5 shrink-0" />}
            <span>{t.text}</span>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

export function SectionTitle({ icon, children, right }: { icon?: ReactNode; children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-white/90">
        {icon}
        {children}
      </h3>
      {right}
    </div>
  );
}
