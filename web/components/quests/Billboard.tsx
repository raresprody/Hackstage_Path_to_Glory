"use client";

import { QRCodeSVG } from "qrcode.react";
import { useMemo } from "react";
import { type Clip, kpi, useQuestsLive } from "@/lib/quests/api";
import { ZONES, type ZoneId } from "@/lib/quests/config";
import { compact, profileUrl } from "@/lib/quests/tiktok";

// Ecranul LED din food court: doar clipuri aprobate și curate (fără flag, încă publice).
export function Billboard() {
  const live = useQuestsLive();

  const onAir = useMemo(() => live.clips.filter((c) => c.status === "approved" && c.public && !c.flag), [live.clips]);
  const top = useMemo(() => [...onAir].sort((a, b) => b.views - a.views).slice(0, 5), [onAir]);
  const rising = useMemo(
    () => [...onAir].sort((a, b) => b.views - b.views_prev - (a.views - a.views_prev)).slice(0, 5),
    [onAir],
  );
  const star = rising[0] ?? top[0];

  const tickerItems = useMemo(() => {
    const items = live.ticker.filter((t) => t.public).map((t) => t.text);
    for (const q of live.quests.filter((q) => q.active && q.kind === "flash"))
      items.push(`Flash quest live la ${ZONES[q.zone as ZoneId]?.short ?? q.zone}: ${q.title}, ${q.reward_label}`);
    for (const c of top.slice(0, 3)) items.push(`@${c.creator} a ajuns la ${compact(c.views)} de vizualizări`);
    if (!items.length) items.push("Filmează un quest, pune #NibiruPulse și apari aici");
    return items;
  }, [live.ticker, live.quests, top]);

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-base-deep">
      <header className="flex items-end justify-between gap-8 border-b border-line px-10 pb-5 pt-8">
        <p className="pulse-display text-[clamp(3rem,6vw,7rem)]">
          Nibiru <span className="pulse-accent">pulse</span>
        </p>
        <div className="flex items-end gap-8">
          <Stat label="Vizualizări din quest-uri" value={compact(kpi(live.state, "ugc_views"))} />
          <Stat label="Clipuri pe ecran" value={String(onAir.length)} />
          <Stat label="Ora festivalului" value={live.state?.sim_time ?? "--:--"} live />
        </div>
      </header>

      <main className="grid min-h-0 flex-1 grid-cols-[1.15fr_1fr_1fr] gap-px bg-line">
        <section className="flex flex-col bg-base-deep p-8">
          <p className="pulse-meta text-base">Viral acum</p>
          {star ? (
            <>
              <p className="pulse-display mt-4 break-all text-[clamp(2.5rem,4.6vw,6rem)] text-free">@{star.creator}</p>
              <div className="mt-6 flex gap-4">
                <span className="pulse-frame text-5xl">{compact(star.views)}</span>
                <span className="pulse-frame text-5xl text-fg-2">{compact(star.likes)}</span>
              </div>
              <p className="pulse-meta mt-2 text-base">vizualizări · like-uri · +{compact(star.views - star.views_prev)} în ultimul minut</p>
              <div className="mt-auto flex items-end gap-6">
                <div className="bg-fg p-4">
                  <QRCodeSVG value={profileUrl(star.creator)} size={220} bgColor="transparent" fgColor="currentColor" className="text-on-color" />
                </div>
                <p className="pulse-display max-w-[12ch] text-4xl">
                  Scanează și <span className="pulse-accent">urmărește</span>
                </p>
              </div>
            </>
          ) : (
            <p className="pulse-display mt-6 text-5xl text-fg-2">Primul clip aprobat apare aici</p>
          )}
        </section>

        <Board title="Top 5 all-time" clips={top} value={(c) => compact(c.views)} />
        <Board title="În creștere acum" clips={rising} value={(c) => "+" + compact(c.views - c.views_prev)} tone="text-free" />
      </main>

      <div className="relative py-4">
        <div className="pulse-ticker py-3">
          <div className="pulse-ticker__track">
            {[0, 1].map((k) => (
              <span key={k} className="flex shrink-0">
                {tickerItems.map((t, i) => (
                  <span key={i} className="pulse-display px-8 text-3xl">
                    {t} <span className="pl-8">■</span>
                  </span>
                ))}
              </span>
            ))}
          </div>
        </div>
      </div>

      <p className="pulse-meta px-10 pb-3">
        Doar clipuri aprobate de organizatori · vizualizările și creatorii marcați sunt simulați
      </p>
    </div>
  );
}

function Stat({ label, value, live }: { label: string; value: string; live?: boolean }) {
  return (
    <div className="text-right">
      <p className="pulse-meta flex items-center justify-end gap-2 text-sm">
        {live && <span className="pulse-live-dot" />}
        {label}
      </p>
      <p className="font-display pulse-num text-5xl font-extrabold">{value}</p>
    </div>
  );
}

function Board({ title, clips, value, tone = "" }: { title: string; clips: Clip[]; value: (c: Clip) => string; tone?: string }) {
  return (
    <section className="flex flex-col bg-base-deep p-8">
      <p className="pulse-meta text-base">{title}</p>
      <ol className="mt-4 flex flex-1 flex-col">
        {clips.map((c, i) => (
          <li key={c.clip_id} className="flex flex-1 items-center gap-5 border-t border-line">
            <span className="font-display pulse-num w-10 text-4xl font-extrabold text-fg-3">{i + 1}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-2xl font-semibold">@{c.creator}</span>
              <span className="pulse-meta text-sm">
                {ZONES[c.zone as ZoneId]?.short ?? c.zone}
                {c.simulated ? " · simulat" : ""}
              </span>
            </span>
            <span className={`font-display pulse-num text-4xl font-extrabold ${tone}`}>{value(c)}</span>
          </li>
        ))}
        {!clips.length && <li className="text-xl text-fg-2">Încă nimic aprobat.</li>}
      </ol>
    </section>
  );
}
