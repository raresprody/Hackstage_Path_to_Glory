"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { actions, type Clip, kpi, type QuestReward, useQuestsLive } from "@/lib/quests/api";
import { PAID_CPM_RON, REWARD_LABEL, ZONE_IDS, ZONES, type ZoneId, zoneName } from "@/lib/quests/config";
import { compact } from "@/lib/quests/tiktok";

// Panoul de quest-uri TikTok din command center: moderare, anti-fraudă, Flash Quest, ROI și butoanele de demo.
export function QuestOps() {
  const live = useQuestsLive();
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(label: string, fn: () => Promise<unknown>) {
    setBusy(true);
    try {
      await fn();
      setNote({ text: label });
    } catch (e) {
      setNote({ text: e instanceof Error ? e.message : "Eroare", bad: true });
    } finally {
      setBusy(false);
      live.refresh();
    }
  }

  const pending = live.clips.filter((c) => c.status === "pending").sort((a, b) => b.created_at - a.created_at);
  const flagged = live.clips.filter((c) => c.flag || !c.public).sort((a, b) => b.created_at - a.created_at);
  const offenders = [...new Set(live.clips.filter((c) => !c.public && c.status === "rejected").map((c) => c.creator))];
  const views = kpi(live.state, "ugc_views");
  const cpm = kpi(live.state, "ugc_cpm");

  const metrics = [
    { label: "Vizualizări organice (simulate)", value: compact(views), tone: "" },
    { label: "Clipuri UGC aprobate", value: String(kpi(live.state, "ugc_clips")), tone: "" },
    { label: "CPM quest-uri vs reclame", value: `${cpm.toFixed(2)} / ${PAID_CPM_RON} RON`, tone: "text-free" },
    { label: "Economie față de reclame", value: `${compact(Math.max(0, (views / 1000) * (PAID_CPM_RON - cpm)))} RON`, tone: "text-free" },
    { label: "Oameni aduși de quest-uri", value: compact(kpi(live.state, "quest_visits")), tone: "" },
  ];

  return (
    <div className="flex min-h-dvh flex-col bg-base">
      <header className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-line px-5 py-3">
        <div>
          <p className="pulse-display text-2xl">
            Nibiru Pulse <span className="pulse-accent">quest-uri TikTok</span>
          </p>
          <p className="pulse-meta flex items-center gap-2">
            {live.link === "offline" ? (
              <span className="text-crowd">Backend-ul nu răspunde ({process.env.NEXT_PUBLIC_PULSE_API ?? "http://localhost:8000"})</span>
            ) : (
              <>
                <span className="pulse-live-dot" /> {live.state?.sim_time ?? "--:--"} · {live.link === "live" ? "WebSocket" : "reîncărcare la 3 s"}
              </>
            )}
          </p>
        </div>
        <nav className="ml-auto flex gap-2 text-sm">
          <Link href="/command-center" className="border border-line px-3 py-1.5 text-fg-2 hover:bg-raise">
            Hartă
          </Link>
          <a href="/billboard" target="_blank" className="border border-line px-3 py-1.5 text-fg-2 hover:bg-raise">
            Billboard
          </a>
          <a href="/app" target="_blank" className="border border-line px-3 py-1.5 text-fg-2 hover:bg-raise">
            /app
          </a>
        </nav>
      </header>

      <div className="pulse-grid-1px grid-cols-2 border-x-0 border-t-0 md:grid-cols-5">
        {metrics.map((m) => (
          <div key={m.label} className="px-5 py-3">
            <p className="pulse-meta">{m.label}</p>
            <p className={`font-display pulse-num text-3xl font-extrabold ${m.tone}`}>{m.value}</p>
          </div>
        ))}
      </div>

      {note && (
        <p className={`border-b border-line px-5 py-2 text-sm ${note.bad ? "text-crowd" : "text-free"}`}>{note.text}</p>
      )}

      <main className="grid flex-1 grid-cols-1 gap-px bg-line xl:grid-cols-3">
        <Panel title={`Moderare · ${pending.length} în așteptare`}>
          {!pending.length && <Empty>Nimic de aprobat. Clipurile trimise din /app apar aici.</Empty>}
          <ul>
            {pending.map((c) => (
              <li key={c.clip_id} className="flex items-center gap-3 border-t border-line py-3">
                <ClipLine c={c} />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => run(`@${c.creator} aprobat, intră pe billboard`, () => actions.approve(c.clip_id))}
                  className="border border-free px-3 py-1.5 text-sm text-free hover:bg-free hover:text-on-color"
                >
                  Aprobă
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => run(`@${c.creator} respins`, () => actions.reject(c.clip_id))}
                  className="border border-crowd px-3 py-1.5 text-sm text-crowd hover:bg-crowd hover:text-on-color"
                >
                  Respinge
                </button>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Anti-fraudă">
          <p className="pulse-meta">Boți: peste 5.000 de vizualizări cu like-uri sub 0,3% sau salt de 20x într-un minut. Post &amp; delete: blocare.</p>
          {!flagged.length && <Empty>Niciun clip suspect.</Empty>}
          <ul className="mt-2">
            {flagged.slice(0, 12).map((c) => (
              <li key={c.clip_id} className="flex items-center gap-3 border-t border-line py-3">
                <ClipLine c={c} />
                <span className="pulse-meta max-w-[14ch] text-right text-crowd">{!c.public ? "șters după premiu" : c.flag}</span>
              </li>
            ))}
          </ul>
          <p className="pulse-meta mt-4">Conturi blocate (post &amp; delete)</p>
          {offenders.length ? (
            <ul className="mt-1 flex flex-wrap gap-2">
              {offenders.map((h) => (
                <li key={h} className="border border-crowd px-2 py-1 font-mono text-xs text-crowd">
                  @{h}
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Niciunul.</Empty>
          )}
        </Panel>

        <div className="flex flex-col gap-px">
          <FlashLauncher busy={busy} run={run} />
          <Panel title="Quest-uri active">
            {!live.quests.filter((q) => q.active).length && <Empty>Niciun quest activ.</Empty>}
            <ul>
              {live.quests
                .filter((q) => q.active)
                .map((q) => (
                  <li key={q.quest_id} className="flex items-center gap-3 border-t border-line py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm">{q.title}</p>
                      <p className="pulse-meta">
                        {zoneName(q.zone)} · {q.slots_used}/{q.slots} premii · {q.clips} clipuri · {q.auto ? "autopilot" : "operator"}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => run("Quest oprit", () => actions.stopQuest(q.quest_id))}
                      className="border border-line px-3 py-1.5 text-sm text-fg-2 hover:bg-raise"
                    >
                      Oprește
                    </button>
                  </li>
                ))}
            </ul>
          </Panel>
          <DemoSimulator clips={live.clips} busy={busy} run={run} />
        </div>
      </main>
    </div>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="bg-base p-5">
      <p className="pulse-meta mb-3 text-fg-2">{title}</p>
      {children}
    </section>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-2 text-sm text-fg-3">{children}</p>;
}

function ClipLine({ c }: { c: Clip }) {
  return (
    <div className="min-w-0 flex-1">
      <p className="truncate text-sm">
        @{c.creator} <span className="text-fg-3">{c.simulated ? "· simulat" : "· din /app"}</span>
      </p>
      <p className="pulse-meta pulse-num">
        {ZONES[c.zone as ZoneId]?.short ?? c.zone} · {compact(c.views)} viz. · {compact(c.likes)} like ·{" "}
        {c.views ? ((c.likes / c.views) * 100).toFixed(1) : "0"}%
      </p>
    </div>
  );
}

type Run = (label: string, fn: () => Promise<unknown>) => Promise<void>;

function FlashLauncher({ busy, run }: { busy: boolean; run: Run }) {
  const [zone, setZone] = useState<ZoneId>("underground");
  const [slots, setSlots] = useState(50);
  const [reward, setReward] = useState<QuestReward | "">("");
  const field = "border border-line bg-raise px-2 py-1.5 text-sm text-fg";
  return (
    <Panel title="Flash Quest · 30 de minute">
      <div className="grid grid-cols-2 gap-2">
        <label className="col-span-2">
          <span className="pulse-meta">Zona goală</span>
          <select value={zone} onChange={(e) => setZone(e.target.value as ZoneId)} className={`${field} mt-1 w-full`}>
            {ZONE_IDS.map((z) => (
              <option key={z} value={z}>
                {ZONES[z].name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="pulse-meta">Premii</span>
          <input type="number" min={1} max={500} value={slots} onChange={(e) => setSlots(Number(e.target.value))} className={`${field} mt-1 w-full`} />
        </label>
        <label>
          <span className="pulse-meta">Recompensă</span>
          <select value={reward} onChange={(e) => setReward(e.target.value as QuestReward | "")} className={`${field} mt-1 w-full`}>
            <option value="">automat</option>
            {Object.entries(REWARD_LABEL).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
      </div>
      <button
        type="button"
        disabled={busy}
        onClick={() => run(`Flash quest lansat la ${ZONES[zone].short}`, () => actions.flash(zone, slots, reward || undefined))}
        className="mt-3 w-full bg-free py-2 text-sm font-semibold text-on-color disabled:opacity-60"
      >
        Lansează pe toate telefoanele și pe billboard
      </button>
    </Panel>
  );
}

function DemoSimulator({ clips, busy, run }: { clips: Clip[]; busy: boolean; run: Run }) {
  const [open, setOpen] = useState(true);
  const options = useMemo(
    () => [...clips].filter((c) => c.public).sort((a, b) => Number(!!b.device_id) - Number(!!a.device_id) || b.created_at - a.created_at),
    [clips],
  );
  const [pick, setPick] = useState("");
  const id = options.some((c) => c.clip_id === pick) ? pick : (options[0]?.clip_id ?? "");
  const chosen = options.find((c) => c.clip_id === id);

  return (
    <section className="bg-base-deep p-5">
      <button type="button" onClick={() => setOpen((o) => !o)} className="flex w-full items-center justify-between">
        <span className="pulse-meta text-fg-2">Demo simulator · pentru juriu</span>
        <span className="pulse-meta">{open ? "ascunde" : "arată"}</span>
      </button>
      {open && (
        <div className="mt-3 space-y-2">
          <select value={id} onChange={(e) => setPick(e.target.value)} className="w-full border border-line bg-raise px-2 py-1.5 text-sm text-fg">
            {!options.length && <option value="">niciun clip încă</option>}
            {options.map((c) => (
              <option key={c.clip_id} value={c.clip_id}>
                @{c.creator} · {c.device_id ? "din /app" : "simulat"} · {c.status} · {compact(c.views)} viz.
              </option>
            ))}
          </select>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 xl:grid-cols-1 2xl:grid-cols-3">
            <button
              type="button"
              disabled={busy || !chosen}
              onClick={() => run(`Viral spike pe @${chosen?.creator}`, () => actions.demo(id, "viral"))}
              className="border border-free px-3 py-2 text-sm text-free hover:bg-free hover:text-on-color disabled:opacity-50"
            >
              Viral spike
            </button>
            <button
              type="button"
              disabled={busy || !chosen}
              onClick={() => run(`Atac de boți pe @${chosen?.creator}`, () => actions.demo(id, "bots"))}
              className="border border-crowd px-3 py-2 text-sm text-crowd hover:bg-crowd hover:text-on-color disabled:opacity-50"
            >
              Atac de boți
            </button>
            <button
              type="button"
              disabled={busy || !chosen}
              onClick={() => run(`@${chosen?.creator} a șters clipul după premiu`, () => actions.demo(id, "deleted"))}
              className="border border-crowd px-3 py-2 text-sm text-crowd hover:bg-crowd hover:text-on-color disabled:opacity-50"
            >
              Post &amp; delete
            </button>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => run("Seara a pornit de la capăt", () => actions.reset())}
            className="pulse-meta underline"
          >
            Resetează simularea
          </button>
        </div>
      )}
    </section>
  );
}
