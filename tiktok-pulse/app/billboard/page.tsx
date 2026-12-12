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
  if (!state) return <div className="flex h-screen items-center justify-center text-3xl text-white/25">Se conectează…</div>;

  const { allTime, rising, spotlight } = leaderboards(state);
  const flash = state.quests.find((q) => q.kind === "flash" && q.active && (q.endsAt ?? 0) > now);
  const events = state.ticker.filter((t) => t.public).slice(0, 12);
  const clock = new Date(now).toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit" });

  return (
    <main className="relative flex h-screen w-screen flex-col gap-[1.2vw] overflow-hidden bg-ink p-[1.6vw]">
      <div className="pointer-events-none absolute inset-0 grid-bg opacity-60" />
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[140vh] w-[140vh] -translate-x-1/2 -translate-y-1/2 rounded-full speed-lines opacity-70" />
      {/* bara de sus */}
      <header className="relative flex items-center gap-[1.5vw]">
        <h1 className="h-display text-[2.6vw] leading-none">
          Nibiru <span className="grad-text">Pulse</span>
        </h1>
        <span className="rounded-[0.6vw] border border-primary/20 bg-primary/10 px-[1vw] py-[0.45vw] text-[1vw] font-black uppercase tracking-widest text-white/80">
          Postează cu <b className="text-primary">{state.hashtag}</b> și urcă pe ecran
        </span>
        <div className="flex-1" />
        {flash && (
          <div className="flex items-center gap-[0.8vw] rounded-[0.7vw] bg-gold px-[1.2vw] py-[0.5vw] text-[1.15vw] font-black uppercase tracking-wider text-black shadow-[0_0_40px_rgba(250,204,21,.5)]">
            <Zap className="h-[1.4vw] w-[1.4vw]" />
            Flash Quest · {ZONES[flash.zone].short} · 2x
            <span className="font-mono">{mmss((flash.endsAt ?? 0) - now)}</span>
          </div>
        )}
        <span className="font-mono text-[1.6vw] font-bold text-white/50">{clock}</span>
        <span className={`h-[0.7vw] w-[0.7vw] rounded-full ${mode === "sse" ? "bg-lime" : "bg-gold"} animate-pulse`} title={mode} />
      </header>

      {/* corpul */}
      <section className="relative grid min-h-0 flex-1 grid-cols-[1fr_1.25fr_1fr] gap-[1.2vw]">
        <Board title="Top 5 All-Time" icon={<Crown className="h-[1.6vw] w-[1.6vw] text-gold" />} rows={allTime} accent="text-gold" />

        <div className="relative flex min-h-0 flex-col items-center justify-center gap-[1vw] overflow-hidden rounded-[1.4vw] border border-primary/40 bg-black/60 p-[1.5vw] backdrop-blur-xl neon-border">
          <div className="pointer-events-none absolute -top-[10vw] left-1/2 h-[20vw] w-[30vw] -translate-x-1/2 rounded-full bg-accent/25 blur-[6vw]" />
          <div className="pointer-events-none absolute -bottom-[10vw] left-1/2 h-[18vw] w-[30vw] -translate-x-1/2 rounded-full bg-primary/20 blur-[6vw]" />
          <span className="relative flex items-center gap-[0.5vw] rounded-[0.5vw] bg-primary/10 px-[0.8vw] py-[0.3vw] text-[1.1vw] font-black uppercase tracking-[0.25em] text-primary">
            <Sparkles className="h-[1.4vw] w-[1.4vw]" /> Viral of the Hour
          </span>
          {spotlight ? (
            <>
              <div className="flex max-w-full items-center gap-[1vw] px-[1vw]">
                <span className="text-[3vw]">{spotlight.user.avatar}</span>
                <span
                  className="h-display truncate leading-none"
                  style={{ fontSize: `${Math.min(3.2, 30 / (spotlight.user.handle.length + 1))}vw` }}
                >
                  @{spotlight.user.handle}
                </span>
              </div>
              {spotlight.user.mode === "home" && (
                <span className="rounded-[0.5vw] bg-accent/20 px-[0.8vw] py-[0.25vw] text-[1vw] font-black uppercase tracking-widest text-lav">
                  🏠 Filmat de acasă
                </span>
              )}
              <div className="flex gap-[3vw]">
                <div className="flex flex-col items-center">
                  <Counter value={spotlight.sub.views} className="font-mono text-[4.4vw] font-black leading-none text-sky glow-sky" />
                  <span className="flex items-center gap-[0.3vw] text-[1vw] uppercase tracking-widest text-white/50">
                    <Eye className="h-[1vw] w-[1vw]" /> vizualizări
                  </span>
                </div>
                <div className="flex flex-col items-center">
                  <Counter value={spotlight.sub.likes} className="font-mono text-[4.4vw] font-black leading-none text-pink glow-pink" />
                  <span className="flex items-center gap-[0.3vw] text-[1vw] uppercase tracking-widest text-white/50">
                    <Heart className="h-[1vw] w-[1vw]" /> like-uri
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-[1.5vw]">
                <div className="rounded-[1.2vw] bg-white p-[0.8vw] shadow-glow">
                  <QRCodeSVG
                    value={`https://www.tiktok.com/@${spotlight.user.handle}`}
                    size={512}
                    level="M"
                    style={{ width: "11vw", height: "11vw" }}
                  />
                </div>
                <div className="flex max-w-[14vw] flex-col gap-[0.4vw]">
                  <span className="text-[1.6vw] font-black uppercase leading-tight">Scanează și dă follow</span>
                  <span className="text-[1vw] text-white/50">
                    +{short(spotlight.sub.views - spotlight.sub.viewsHourAgo)} vizualizări {state.source === "backend" ? "în ultimul minut de festival" : "în ultima oră"}
                  </span>
                </div>
              </div>
            </>
          ) : (
            <span className="text-[2vw] text-white/35">Primul clip aprobat apare aici.</span>
          )}
        </div>

        <Board
          title="Rising Stars"
          subtitle={state.source === "backend" ? "creatori noi" : "sub 5.000 de urmăritori"}
          icon={<TrendingUp className="h-[1.6vw] w-[1.6vw] text-lime" />}
          rows={rising}
          accent="text-lime"
          showFollowers
        />
      </section>

      {/* ticker */}
      <footer className="relative flex h-[4.2vw] items-center overflow-hidden rounded-[1vw] border border-white/10 bg-black/70 backdrop-blur-xl">
        <span className="z-10 flex h-full items-center gap-[0.5vw] bg-primary px-[1.5vw] text-[1.1vw] font-black uppercase tracking-widest text-black shadow-glow"><span className="h-[0.6vw] w-[0.6vw] animate-pulse rounded-full bg-black" />Live</span>
        <div className="flex min-w-0 flex-1 overflow-hidden">
          <div key={events[0]?.id} className="flex shrink-0 animate-ticker gap-[4vw] whitespace-nowrap pl-[2vw] text-[1.5vw] font-semibold">
            {[...events, ...events].map((e, i) => (
              <span key={e.id + i} className={e.kind === "flash" ? "text-gold" : e.kind === "tier" ? "text-sky" : e.kind === "ticket" ? "text-lav" : "text-white"}>
                {e.text}
              </span>
            ))}
          </div>
        </div>
      </footer>
      <span className="absolute bottom-[0.3vw] right-[1.6vw] text-[0.6vw] text-white/20">
        Concept HACKSTAGE · creatori fictivi · vizualizări simulate · doar clipuri aprobate de moderare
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
    <div className="flex min-h-0 flex-col gap-[0.8vw] rounded-[1.4vw] border border-white/[0.08] bg-black/55 p-[1.4vw] backdrop-blur-xl">
      <div className="flex items-baseline gap-[0.6vw]">
        {icon}
        <h2 className="h-display text-[1.8vw]">{title}</h2>
        {subtitle && <span className="text-[0.9vw] text-white/35">{subtitle}</span>}
      </div>
      <ol className="flex flex-1 flex-col justify-around gap-[0.5vw]">
        {rows.map((r, i) => (
          <li key={r.sub.id} className={`flex items-center gap-[0.9vw] rounded-[0.9vw] border px-[0.9vw] py-[0.6vw] ${i === 0 ? "border-primary/25 bg-primary/[0.07]" : "border-white/5 bg-white/[0.03]"}`}>
            <span className={`w-[2vw] font-mono text-[2vw] font-black ${i === 0 ? accent : "text-white/35"}`}>{i + 1}</span>
            <span className="text-[1.8vw]">{r.user.avatar}</span>
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="flex items-center gap-[0.4vw] truncate text-[1.35vw] font-bold">
                @{r.user.handle}
                {r.user.mode === "home" && (
                  <span className="rounded-[0.3vw] bg-accent/20 px-[0.35vw] text-[0.75vw] font-black uppercase text-lav">acasă</span>
                )}
              </span>
              <span className="text-[0.85vw] text-white/35">
                {showFollowers && r.user.followers > 0 ? `${fmt(r.user.followers)} urmăritori` : `${short(r.sub.likes)} like-uri`}
              </span>
            </div>
            <Counter value={r.sub.views} className="font-mono text-[1.5vw] font-bold text-sky" />
          </li>
        ))}
        {rows.length === 0 && <li className="text-[1.2vw] text-white/25">Încă nimeni. Fii primul!</li>}
      </ol>
    </div>
  );
}
