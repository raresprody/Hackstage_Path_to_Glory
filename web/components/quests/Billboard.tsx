"use client";

// Ecranul LED din food court. Datele vin din web/lib: usePulse() ține clipurile aprobate la zi din WebSocket
// (sau din scenariul demo), cu numărătoare animată, badge Flash Quest live și marcaj pentru clipurile filmate de acasă.
import { QRCodeSVG } from "qrcode.react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getClips, kpi, usePulse, usePulseMessages, type Clip, type PulseMessage } from "@/lib";
import { compact, profileUrl, zoneName } from "./format";

function Counter({ value, prefix = "" }: { value: number; prefix?: string }) {
  const [shown, setShown] = useState(value);
  const fromRef = useRef(value);
  useEffect(() => {
    const start = performance.now();
    const a = fromRef.current;
    if (a === value) return;
    const dur = Math.abs(value - a) >= 10_000 ? 1100 : 650;
    let raf = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(a + (value - a) * eased);
      if (p < 1) raf = requestAnimationFrame(step);
      else fromRef.current = value;
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      fromRef.current = value;
    };
  }, [value]);
  return (
    <>
      {prefix}
      {compact(Math.max(0, shown))}
    </>
  );
}

export function Billboard() {
  const view = usePulse();
  const [feed, setFeed] = useState<string[]>([]);
  const [freshClips, setFreshClips] = useState<Clip[] | null>(null);

  const pullClips = useCallback(async () => {
    if (view.source !== "live") return;
    try {
      setFreshClips(await getClips({ status: "approved", limit: 40 }));
    } catch {
      // rămân cele din WS
    }
  }, [view.source]);

  useEffect(() => {
    if (view.source !== "live") return;
    const first = setTimeout(() => void pullClips(), 0);
    const t = setInterval(() => void pullClips(), 2500);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, [view.source, pullClips]);

  const onMessage = useCallback(
    (m: PulseMessage) => {
      let text = "";
      if (m.type === "clip.approved") text = `@${m.data.creator} a intrat pe ecranul mare`;
      if (m.type === "quest.created") text = `Flash Quest la ${zoneName(m.data.zone)}: ${m.data.title}`;
      if (m.type === "clip.flagged" && m.data.was_on_screens) text = `@${m.data.creator} scos de pe ecran (anti-fraudă)`;
      if (text) setFeed((f) => [text, ...f].slice(0, 12));
      if (m.type.startsWith("clip") || m.type === "sim.reset") void pullClips();
    },
    [pullClips],
  );
  usePulseMessages(onMessage);

  const homeQuests = useMemo(
    () => new Set((view.state?.quests ?? []).filter((q) => q.mode === "home" || q.area === "home").map((q) => q.quest_id)),
    [view.state],
  );

  // Combinăm clipurile din WS cu refresh-ul REST rapid (pentru boost-uri din command center).
  const onAir = useMemo(() => {
    const base = freshClips && view.source === "live" ? freshClips : view.clips;
    return base.filter((c) => c.status === "approved" && c.public && !c.flag);
  }, [freshClips, view.clips, view.source]);

  const top = useMemo(() => [...onAir].sort((a, b) => b.views - a.views).slice(0, 5), [onAir]);
  const rising = useMemo(
    () => [...onAir].sort((a, b) => b.views - b.views_prev || Number(!b.simulated) - Number(!a.simulated) || b.views - a.views).slice(0, 5),
    [onAir],
  );
  const star = useMemo(
    () => top.find((c) => !c.simulated && c.views >= 5_000) ?? onAir.find((c) => !c.simulated) ?? rising[0] ?? top[0],
    [top, onAir, rising],
  );
  const quests = useMemo(() => view.state?.quests?.filter((q) => q.active && q.kind !== "daily") ?? [], [view.state]);
  const flash = quests[0];

  const ticker = useMemo(() => {
    const items = [...feed];
    for (const q of quests) items.push(`Flash Quest la ${zoneName(q.zone)}: ${q.title} · ${q.reward_label}`);
    for (const c of top.slice(0, 3)) items.push(`@${c.creator} a ajuns la ${compact(c.views)} vizualizări`);
    if (!items.length) items.push("Filmează un challenge cu #NibiruPulse și urcă pe ecranul mare");
    return items;
  }, [feed, quests, top]);

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-base">
      <header className="flex items-end justify-between gap-6 border-b border-line px-10 pb-5 pt-7">
        <div className="flex items-center gap-6">
          <p className="pulse-display text-[clamp(2.8rem,5.2vw,6.2rem)]">
            Nibiru <span className="pulse-accent">pulse</span>
          </p>
          {flash && (
            <span className="pulse-chamfer pulse-chamfer--crowd">
              Flash Live · {zoneName(flash.zone)} · {flash.slots - flash.slots_used} locuri
            </span>
          )}
        </div>
        <div className="flex items-end gap-px bg-line">
          <Stat label="Vizualizări din challenge-uri" value={compact(kpi(view, "ugc_views")?.value ?? 0)} />
          <Stat label="Clipuri pe ecran" value={String(onAir.length)} />
          <Stat label={view.source === "demo" ? "Ora festivalului · demo" : "Ora festivalului"} value={view.state?.sim_time ?? "--:--"} live={view.connected} />
        </div>
      </header>

      <main className="grid min-h-0 flex-1 grid-cols-[1.18fr_1fr_1fr] gap-px bg-line">
        <section className="flex flex-col bg-base p-8">
          <div className="flex flex-wrap items-center gap-3">
            <span className="pulse-chamfer pulse-chamfer--free">Viral acum</span>
            {star && homeQuests.has(star.quest_id) && <span className="pulse-chamfer pulse-chamfer--crowd">Filmat de acasă</span>}
            {star && !star.simulated && !homeQuests.has(star.quest_id) && (
              <span className="pulse-chamfer pulse-chamfer--fg">{zoneName(star.zone)}</span>
            )}
          </div>
          {star ? (
            <>
              <p className="pulse-display mt-5 truncate text-[clamp(2rem,3.3vw,4.4rem)] text-free">@{star.creator}</p>
              <div className="mt-5 flex flex-wrap gap-4">
                <span className="pulse-frame text-5xl">
                  <Counter value={star.views} />
                </span>
                <span className="pulse-frame text-5xl text-crowd">
                  <Counter value={star.likes} />
                </span>
              </div>
              <p className="mt-2 text-lg text-fg-2">
                vizualizări · like-uri
                {star.views - star.views_prev > 0 ? ` · +${compact(star.views - star.views_prev)} în ultimul minut` : " · verificat anti-boți"}
              </p>
              <div className="mt-auto flex items-end gap-6 pt-4">
                <div className="rounded-soft bg-paper p-4">
                  <QRCodeSVG value={profileUrl(star.creator)} size={200} bgColor="transparent" fgColor="currentColor" className="text-on-color" />
                </div>
                <p className="pulse-display max-w-[12ch] text-4xl">
                  Scanează și <span className="pulse-accent">intră în joc</span>
                </p>
              </div>
            </>
          ) : (
            <p className="pulse-display mt-6 text-5xl text-fg-2">Primul clip aprobat apare aici</p>
          )}
        </section>

        <Board title="Top 5 all-time" clips={top} homeQuests={homeQuests} renderValue={(c) => <Counter value={c.views} />} />
        <Board
          title="În creștere acum"
          clips={rising}
          homeQuests={homeQuests}
          renderValue={(c) => <Counter value={Math.max(c.views - c.views_prev, c.simulated ? 0 : c.views)} prefix="+" />}
          tone="text-free"
        />
      </main>

      <div className="py-4">
        <div className="pulse-ticker py-3">
          <div className="pulse-ticker__track">
            {[0, 1].map((k) => (
              <span key={k} className="flex shrink-0">
                {ticker.map((t, i) => (
                  <span key={i} className="pulse-display px-8 text-3xl">
                    {t} <span className="pl-8">■</span>
                  </span>
                ))}
              </span>
            ))}
          </div>
        </div>
      </div>

      <p className="px-10 pb-3 text-sm text-fg-2">Doar clipuri aprobate de organizatori · vizualizările și creatorii marcați sunt simulați</p>
    </div>
  );
}

function Stat({ label, value, live }: { label: string; value: string; live?: boolean }) {
  return (
    <div className="bg-surface px-5 py-3 text-right">
      <p className="flex items-center justify-end gap-2 text-sm text-fg-2">
        {live && <span className="pulse-live-dot" />}
        {label}
      </p>
      <p className="font-display pulse-num text-5xl font-bold tracking-tight">{value}</p>
    </div>
  );
}

function Board({
  title,
  clips,
  homeQuests,
  renderValue,
  tone = "",
}: {
  title: string;
  clips: Clip[];
  homeQuests: Set<string>;
  renderValue: (c: Clip) => React.ReactNode;
  tone?: string;
}) {
  return (
    <section className="flex flex-col bg-base p-8">
      <p className="text-lg text-fg-2">{title}</p>
      <ol className="mt-4 flex flex-1 flex-col">
        {clips.map((c, i) => (
          <li key={c.clip_id} className="flex flex-1 items-center gap-5 border-t border-line">
            <span className={`font-display pulse-num w-10 text-4xl font-bold ${i === 0 ? "text-free" : "text-fg-2"}`}>{i + 1}</span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2 truncate text-2xl font-semibold">
                <span className="truncate">@{c.creator}</span>
                {homeQuests.has(c.quest_id) && <span className="pulse-chamfer pulse-chamfer--crowd text-xs">Acasă</span>}
              </span>
              <span className="text-sm text-fg-2">
                {homeQuests.has(c.quest_id) ? "Filmat de acasă" : zoneName(c.zone)}
                {c.simulated ? " · simulat" : " · verificat"}
              </span>
            </span>
            <span className={`font-display pulse-num text-4xl font-bold ${tone}`}>{renderValue(c)}</span>
          </li>
        ))}
        {!clips.length && <li className="text-xl text-fg-2">Încă nimic aprobat.</li>}
      </ol>
    </section>
  );
}
