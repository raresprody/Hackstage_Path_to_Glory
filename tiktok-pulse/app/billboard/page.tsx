"use client";
import { useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Crown, Eye, Heart, Sparkles, TrendingUp, Zap } from "lucide-react";
import { ZONES } from "@/lib/config";
import { fmt, leaderboards, mmss, short, useLive, useNow, type Row } from "@/lib/live";

/** Număr care urcă lin spre valoarea nouă (pentru LED). */
function Counter({ value, className }: { value: number; className?: string }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = performance.now();
    const a = from.current;
    const dur = Math.abs(value - a) > 10_000 ? 1800 : 900;
    let raf = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - start) / dur);
      const e = 1 - Math.pow(1 - p, 3);
      setShown(a + (value - a) * e);
      if (p < 1) raf = requestAnimationFrame(step);
      else from.current = value;
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      from.current = value;
    };
  }, [value]);
  return <span className={className}>{fmt(shown)}</span>;
}

export default function Billboard() {
  const { state, mode } = useLive();
  const now = useNow();
  if (!state) return <div className="flex h-screen items-center justify-center text-3xl text-zinc-600">Se conectează…</div>;

  const { allTime, rising, spotlight } = leaderboards(state);
  const flash = state.quests.find((q) => q.kind === "flash" && q.active && (q.endsAt ?? 0) > now);
  const events = state.ticker.filter((t) => t.public).slice(0, 12);
  const clock = new Date(now).toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit" });

  return (
    <main className="relative flex h-screen w-screen flex-col gap-[1.2vw] overflow-hidden p-[1.6vw]">
      {/* bara de sus */}
      <header className="flex items-center gap-[1.5vw]">
        <h1 className="h-display text-[2.6vw] leading-none">
          Nibiru <span className="text-pink glow-pink">Pulse</span>
        </h1>
        <span className="rounded-full border border-line bg-white/5 px-[1vw] py-[0.4vw] text-[1.1vw] font-semibold text-zinc-300">
          Postează cu <b className="text-pink">{state.hashtag}</b> și urcă pe ecran
        </span>
        <div className="flex-1" />
        {flash && (
          <div className="flex items-center gap-[0.8vw] rounded-full bg-gold px-[1.2vw] py-[0.5vw] text-[1.2vw] font-black uppercase text-black shadow-[0_0_40px_rgba(221,187,99,.55)]">
            <Zap className="h-[1.4vw] w-[1.4vw]" />
            Flash Quest · {ZONES[flash.zone].short} · 2x
            <span className="font-mono">{mmss((flash.endsAt ?? 0) - now)}</span>
          </div>
        )}
        <span className="font-mono text-[1.6vw] font-bold text-zinc-400">{clock}</span>
        <span className={`h-[0.7vw] w-[0.7vw] rounded-full ${mode === "sse" ? "bg-lime" : "bg-gold"} animate-pulse`} title={mode} />
      </header>

      {/* corpul */}
      <section className="grid min-h-0 flex-1 grid-cols-[1fr_1.25fr_1fr] gap-[1.2vw]">
        <Board title="Top 5 All-Time" icon={<Crown className="h-[1.6vw] w-[1.6vw] text-gold" />} rows={allTime} accent="text-gold" />

        <div className="card relative flex min-h-0 flex-col items-center justify-center gap-[1vw] overflow-hidden border-pink/50 p-[1.5vw] neon-border">
          <div className="pointer-events-none absolute -top-[10vw] left-1/2 h-[20vw] w-[30vw] -translate-x-1/2 rounded-full bg-pink/20 blur-[6vw]" />
          <span className="flex items-center gap-[0.5vw] text-[1.3vw] font-black uppercase tracking-[0.2em] text-pink">
            <Sparkles className="h-[1.4vw] w-[1.4vw]" /> Viral of the Hour
          </span>
          {spotlight ? (
            <>
              <div className="flex max-w-full items-center gap-[1vw] px-[1vw]">
                <span className="text-[3vw]">{spotlight.user.avatar}</span>
                <span
                  className="h-display truncate leading-none"
                  style={{ fontSize: `${Math.min(3.4, 40 / (spotlight.user.handle.length + 1))}vw` }}
                >
                  @{spotlight.user.handle}
                </span>
              </div>
              <div className="flex gap-[3vw]">
                <div className="flex flex-col items-center">
                  <Counter value={spotlight.sub.views} className="font-mono text-[4.4vw] font-black leading-none text-sky glow-sky" />
                  <span className="flex items-center gap-[0.3vw] text-[1vw] uppercase tracking-widest text-zinc-400">
                    <Eye className="h-[1vw] w-[1vw]" /> vizualizări
                  </span>
                </div>
                <div className="flex flex-col items-center">
                  <Counter value={spotlight.sub.likes} className="font-mono text-[4.4vw] font-black leading-none text-pink glow-pink" />
                  <span className="flex items-center gap-[0.3vw] text-[1vw] uppercase tracking-widest text-zinc-400">
                    <Heart className="h-[1vw] w-[1vw]" /> like-uri
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-[1.5vw]">
                <div className="rounded-[1.2vw] bg-white p-[0.8vw]">
                  <QRCodeSVG
                    value={`https://www.tiktok.com/@${spotlight.user.handle}`}
                    size={512}
                    level="M"
                    style={{ width: "11vw", height: "11vw" }}
                  />
                </div>
                <div className="flex max-w-[14vw] flex-col gap-[0.4vw]">
                  <span className="text-[1.6vw] font-black uppercase leading-tight">Scanează și dă follow</span>
                  <span className="text-[1vw] text-zinc-400">
                    +{short(spotlight.sub.views - spotlight.sub.viewsHourAgo)} vizualizări în ultima oră
                  </span>
                </div>
              </div>
            </>
          ) : (
            <span className="text-[2vw] text-zinc-500">Primul clip aprobat apare aici.</span>
          )}
        </div>

        <Board
          title="Rising Stars"
          subtitle="sub 5.000 de urmăritori"
          icon={<TrendingUp className="h-[1.6vw] w-[1.6vw] text-lime" />}
          rows={rising}
          accent="text-lime"
          showFollowers
        />
      </section>

      {/* ticker */}
      <footer className="relative flex h-[4.2vw] items-center overflow-hidden rounded-full border border-line bg-black/70">
        <span className="z-10 flex h-full items-center bg-pink px-[1.5vw] text-[1.2vw] font-black uppercase text-black">Live</span>
        <div className="flex min-w-0 flex-1 overflow-hidden">
          <div key={events[0]?.id} className="flex shrink-0 animate-ticker gap-[4vw] whitespace-nowrap pl-[2vw] text-[1.5vw] font-semibold">
            {[...events, ...events].map((e, i) => (
              <span key={e.id + i} className={e.kind === "flash" ? "text-gold" : e.kind === "tier" ? "text-sky" : "text-white"}>
                {e.text}
              </span>
            ))}
          </div>
        </div>
      </footer>
      <span className="absolute bottom-[0.3vw] right-[1.6vw] text-[0.6vw] text-zinc-700">
        Concept HACKSTAGE · creatori fictivi · doar clipuri aprobate de moderare
      </span>
    </main>
  );
}

function Board({
  title, subtitle, icon, rows, accent, showFollowers,
}: {
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  rows: Row[];
  accent: string;
  showFollowers?: boolean;
}) {
  return (
    <div className="card flex min-h-0 flex-col gap-[0.8vw] p-[1.4vw]">
      <div className="flex items-baseline gap-[0.6vw]">
        {icon}
        <h2 className="h-display text-[1.8vw]">{title}</h2>
        {subtitle && <span className="text-[0.9vw] text-zinc-500">{subtitle}</span>}
      </div>
      <ol className="flex flex-1 flex-col justify-around gap-[0.5vw]">
        {rows.map((r, i) => (
          <li key={r.sub.id} className="flex items-center gap-[0.9vw] rounded-[1vw] bg-white/[0.04] px-[0.9vw] py-[0.6vw]">
            <span className={`w-[2vw] font-mono text-[2vw] font-black ${i === 0 ? accent : "text-zinc-500"}`}>{i + 1}</span>
            <span className="text-[1.8vw]">{r.user.avatar}</span>
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-[1.35vw] font-bold">@{r.user.handle}</span>
              <span className="text-[0.85vw] text-zinc-500">
                {showFollowers ? `${fmt(r.user.followers)} urmăritori` : `${short(r.sub.likes)} like-uri`}
              </span>
            </div>
            <Counter value={r.sub.views} className="font-mono text-[1.5vw] font-bold text-sky" />
          </li>
        ))}
        {rows.length === 0 && <li className="text-[1.2vw] text-zinc-600">Încă nimeni. Fii primul!</li>}
      </ol>
    </div>
  );
}
