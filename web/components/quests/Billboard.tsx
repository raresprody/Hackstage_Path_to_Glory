"use client";

// Ecranul LED din food court. Datele vin din web/lib: usePulse() ține clipurile aprobate la zi din WebSocket
// (sau din scenariul demo), iar ticker-ul se construiește din mesajele live.
import { QRCodeSVG } from "qrcode.react";
import { useCallback, useMemo, useState } from "react";
import { kpi, usePulse, usePulseMessages, type Clip, type PulseMessage } from "@/lib";
import { compact, profileUrl, zoneName } from "./format";

export function Billboard() {
  const view = usePulse();
  const [feed, setFeed] = useState<string[]>([]);

  const onMessage = useCallback((m: PulseMessage) => {
    let text = "";
    if (m.type === "clip.approved") text = `@${m.data.creator} a intrat pe ecranul mare`;
    if (m.type === "quest.created") text = `Challenge nou la ${zoneName(m.data.zone)}: ${m.data.title}`;
    if (text) setFeed((f) => [text, ...f].slice(0, 12));
  }, []);
  usePulseMessages(onMessage);

  // Doar clipuri aprobate și curate (reducer-ul scoate deja clipurile marcate de anti-fraudă).
  const onAir = useMemo(() => view.clips.filter((c) => c.status === "approved" && c.public && !c.flag), [view.clips]);
  const top = useMemo(() => [...onAir].sort((a, b) => b.views - a.views).slice(0, 5), [onAir]);
  const rising = useMemo(() => [...onAir].sort((a, b) => b.views - b.views_prev - (a.views - a.views_prev)).slice(0, 5), [onAir]);
  const star = rising[0] ?? top[0];
  const quests = useMemo(() => view.state?.quests?.filter((q) => q.active && q.kind !== "daily") ?? [], [view.state]);

  const ticker = useMemo(() => {
    const items = [...feed];
    for (const q of quests) items.push(`Challenge la ${zoneName(q.zone)}: ${q.title}, ${q.reward_label}`);
    for (const c of top.slice(0, 3)) items.push(`@${c.creator} a ajuns la ${compact(c.views)} de vizualizări`);
    if (!items.length) items.push("Filmează un challenge, pune #NibiruPulse și apari aici");
    return items;
  }, [feed, quests, top]);

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-base">
      <header className="flex items-end justify-between gap-8 border-b border-line px-10 pb-5 pt-8">
        <p className="pulse-display text-[clamp(3rem,6vw,7rem)]">
          Nibiru <span className="pulse-accent">pulse</span>
        </p>
        <div className="flex items-end gap-px bg-line">
          <Stat label="Vizualizări din challenge-uri" value={compact(kpi(view, "ugc_views")?.value ?? 0)} />
          <Stat label="Clipuri pe ecran" value={String(onAir.length)} />
          <Stat label={view.source === "demo" ? "Ora festivalului · demo" : "Ora festivalului"} value={view.state?.sim_time ?? "--:--"} live={view.connected} />
        </div>
      </header>

      <main className="grid min-h-0 flex-1 grid-cols-[1.15fr_1fr_1fr] gap-px bg-line">
        <section className="flex flex-col bg-base p-8">
          <p className="text-lg text-fg-2">Viral acum</p>
          {star ? (
            <>
              <p className="pulse-display mt-4 break-all text-[clamp(2.5rem,4.6vw,6rem)] text-free">@{star.creator}</p>
              <div className="mt-6 flex gap-4">
                <span className="pulse-frame text-5xl">{compact(star.views)}</span>
                <span className="pulse-frame text-5xl text-fg-2">{compact(star.likes)}</span>
              </div>
              <p className="mt-2 text-lg text-fg-2">vizualizări · like-uri · +{compact(star.views - star.views_prev)} în ultimul minut</p>
              <div className="mt-auto flex items-end gap-6">
                <div className="rounded-soft bg-paper p-4">
                  <QRCodeSVG value={profileUrl(star.creator)} size={220} bgColor="transparent" fgColor="currentColor" className="text-on-color" />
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

        <Board title="Top 5 all-time" clips={top} value={(c) => compact(c.views)} />
        <Board title="În creștere acum" clips={rising} value={(c) => "+" + compact(c.views - c.views_prev)} tone="text-free" />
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

function Board({ title, clips, value, tone = "" }: { title: string; clips: Clip[]; value: (c: Clip) => string; tone?: string }) {
  return (
    <section className="flex flex-col bg-base p-8">
      <p className="text-lg text-fg-2">{title}</p>
      <ol className="mt-4 flex flex-1 flex-col">
        {clips.map((c, i) => (
          <li key={c.clip_id} className="flex flex-1 items-center gap-5 border-t border-line">
            <span className="font-display pulse-num w-10 text-4xl font-bold text-fg-2">{i + 1}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-2xl font-semibold">@{c.creator}</span>
              <span className="text-sm text-fg-2">
                {zoneName(c.zone)}
                {c.simulated ? " · simulat" : ""}
              </span>
            </span>
            <span className={`font-display pulse-num text-4xl font-bold ${tone}`}>{value(c)}</span>
          </li>
        ))}
        {!clips.length && <li className="text-xl text-fg-2">Încă nimic aprobat.</li>}
      </ol>
    </section>
  );
}
