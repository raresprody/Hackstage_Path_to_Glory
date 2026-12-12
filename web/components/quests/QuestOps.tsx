"use client";

// Challenge-urile video în command center: moderare, anti-fraudă, challenge flash, ROI și butoanele de demo.
// Totul prin web/lib: usePulse() pentru stare și quest-uri, client.ts pentru clipuri și rutele de admin.
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ApiError, approveClip, createQuest, demoClip, getAdminToken, getClips, kpi, rejectClip, setAdminToken, simReset, stopQuest,
  usePulse, usePulseMessages, type Clip, type PulseMessage,
} from "@/lib";
import { AREAS, areaOf, type AreaId } from "@/components/pulse/zoneCatalog";
import { compact, PAID_CPM_RON, zoneName } from "./format";

type Note = { text: string; bad?: boolean } | null;
type Run = (label: string, fn: () => Promise<unknown>) => Promise<void>;

export function QuestOps() {
  const view = usePulse();
  const [clips, setClips] = useState<Clip[]>([]);
  const [offline, setOffline] = useState(false);
  const [note, setNote] = useState<Note>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setClips(await getClips({ status: "all", limit: 200 }));
      setOffline(false);
    } catch {
      setOffline(true);
    }
  }, []);

  useEffect(() => {
    const first = setTimeout(refresh, 0);
    const t = setInterval(refresh, 3000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, [refresh]);
  const onMessage = useCallback((m: PulseMessage) => {
    if (m.type.startsWith("clip") || m.type === "sim.reset") void refresh();
  }, [refresh]);
  usePulseMessages(onMessage);

  const run: Run = async (label, fn) => {
    setBusy(true);
    try {
      await fn();
      setNote({ text: label });
    } catch (e) {
      const msg = e instanceof ApiError && e.status === 401 ? "Token de admin greșit sau lipsă." : e instanceof Error ? e.message : "Eroare";
      setNote({ text: msg, bad: true });
    } finally {
      setBusy(false);
      void refresh();
    }
  };

  const pending = clips.filter((c) => c.status === "pending").sort((a, b) => b.created_at - a.created_at);
  const flagged = clips.filter((c) => c.flag || !c.public).sort((a, b) => b.created_at - a.created_at);
  const offenders = [...new Set(clips.filter((c) => !c.public && c.status === "rejected").map((c) => c.creator))];
  const all = view.state?.quests?.filter((q) => q.active) ?? [];
  const quests = all.filter((q) => q.kind !== "daily");
  const daily = all.length - quests.length;
  const views = kpi(view, "ugc_views")?.value ?? 0;
  const cpm = kpi(view, "ugc_cpm")?.value ?? 0;

  const kpis = [
    { label: "Vizualizări organice (simulate)", value: compact(views), tone: "" },
    { label: "Clipuri aprobate", value: String(kpi(view, "ugc_clips")?.value ?? 0), tone: "" },
    { label: "CPM challenge-uri vs reclame", value: `${cpm.toFixed(2)} / ${PAID_CPM_RON} RON`, tone: "text-free" },
    { label: "Oameni aduși din cozi", value: compact(kpi(view, "quest_visits")?.value ?? 0), tone: "" },
  ];

  return (
    <div className="cc" style={{ height: "auto", minHeight: "100dvh", ["--pulse-pop" as string]: "var(--pulse-crowd)" }}>
      <header className="cc-head">
        <div className="cc-title">
          <h1>
            Nibiru Pulse <span className="pulse-accent">challenge-uri video</span>
          </h1>
          <span className={`pulse-chamfer ${offline ? "pulse-chamfer--crowd" : view.source === "live" ? "pulse-chamfer--free" : "pulse-chamfer--fg"}`}>
            {offline ? "Backend oprit" : view.source === "live" ? `Live · ${view.state?.sim_time ?? ""}` : "Demo"}
          </span>
        </div>
        <div className="cc-kpis">
          {kpis.map((k) => (
            <div key={k.label} className="cc-kpi">
              <span>{k.label}</span>
              <b className={k.tone}>{k.value}</b>
            </div>
          ))}
        </div>
        <div className="cc-seg">
          <Link href="/command-center" className="cc-btn">
            Hartă
          </Link>
          <a href="/billboard" target="_blank" className="cc-btn">
            Billboard
          </a>
          <a href="/app" target="_blank" className="cc-btn">
            /app
          </a>
        </div>
      </header>

      {note && <p className={`cc-row border-b border-line px-5 py-2 ${note.bad ? "text-crowd" : "text-free"}`}>{note.text}</p>}
      {offline && (
        <p className="cc-row border-b border-line px-5 py-2 text-crowd">
          Backend-ul nu răspunde. Moderarea și butoanele de demo merg doar pe backend-ul live (ai/, port 8000).
        </p>
      )}

      <main className="grid flex-1 grid-cols-1 gap-px bg-line xl:grid-cols-3">
        <section className="cc-sec bg-base">
          <h2 className="cc-h2">
            Moderare <span className="cc-mono text-base text-fg-2">{pending.length} în așteptare</span>
          </h2>
          {!pending.length && <p className="cc-muted">Nimic de aprobat. Clipurile trimise din /app apar aici.</p>}
          <ul className="cc-log" style={{ flex: "none" }}>
            {pending.map((c) => (
              <li key={c.clip_id} style={{ gridTemplateColumns: "minmax(0,1fr) auto auto" }}>
                <ClipLine c={c} />
                <button type="button" disabled={busy} className="cc-btn cc-btn--go" onClick={() => run(`@${c.creator} aprobat, intră pe billboard`, () => approveClip(c.clip_id))}>
                  Aprobă
                </button>
                <button type="button" disabled={busy} className="cc-btn" onClick={() => run(`@${c.creator} respins`, () => rejectClip(c.clip_id))}>
                  Respinge
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="cc-sec bg-base">
          <h2 className="cc-h2">Anti-fraudă</h2>
          <p className="cc-muted">Boți: peste 5.000 de vizualizări cu like-uri sub 0,3% sau salt de 20x într-un minut. Clip șters după premiu: cont blocat.</p>
          {!flagged.length && <p className="cc-muted">Niciun clip suspect.</p>}
          <ul className="cc-log" style={{ flex: "none" }}>
            {flagged.slice(0, 12).map((c) => (
              <li key={c.clip_id} style={{ gridTemplateColumns: "minmax(0,1fr) auto" }}>
                <ClipLine c={c} />
                <span className="max-w-[16ch] text-right text-crowd">{!c.public ? "șters după premiu" : c.flag}</span>
              </li>
            ))}
          </ul>
          <h3 className="cc-label">Conturi blocate</h3>
          {offenders.length ? (
            <div className="cc-drawer__tags">
              {offenders.map((h) => (
                <span key={h} className="pulse-chamfer pulse-chamfer--crowd">
                  @{h}
                </span>
              ))}
            </div>
          ) : (
            <p className="cc-muted">Niciunul.</p>
          )}
        </section>

        <div className="flex flex-col gap-px">
          <FlashLauncher busy={busy} run={run} />
          <section className="cc-sec bg-base">
            <h2 className="cc-h2">Challenge-uri active</h2>
            {!quests.length && <p className="cc-muted">Niciun challenge flash activ.</p>}
            {daily > 0 && <p className="cc-muted">Plus {daily} quest-uri zilnice pe zonele din /app, active toată seara.</p>}
            <ul className="cc-log" style={{ flex: "none" }}>
              {quests.map((q) => (
                <li key={q.quest_id} style={{ gridTemplateColumns: "minmax(0,1fr) auto" }}>
                  <div className="min-w-0">
                    <p className="truncate text-fg">{q.title}</p>
                    <p className="cc-mono text-xs">
                      {areaOf(q.area)?.name ?? zoneName(q.zone)} · {q.slots_used}/{q.slots} premii · {q.clips} clipuri · {q.auto ? "autopilot" : "operator"}
                    </p>
                  </div>
                  <button type="button" disabled={busy} className="cc-btn" onClick={() => run("Challenge oprit", () => stopQuest(q.quest_id))}>
                    Oprește
                  </button>
                </li>
              ))}
            </ul>
          </section>
          <DemoSimulator clips={clips} busy={busy} run={run} titles={Object.fromEntries(all.map((q) => [q.quest_id, q.title]))} />
          <AdminToken />
        </div>
      </main>
    </div>
  );
}

function ClipLine({ c }: { c: Clip }) {
  return (
    <div className="min-w-0">
      <p className="truncate text-fg">
        @{c.creator} <span className="text-fg-2">{c.simulated ? "· simulat" : "· din /app"}</span>
      </p>
      <p className="cc-mono text-xs">
        {zoneName(c.zone)} · {compact(c.views)} viz. · {compact(c.likes)} like · {c.views ? ((c.likes / c.views) * 100).toFixed(1) : "0"}%
      </p>
    </div>
  );
}

const REWARDS = [
  { type: "softdrink", label: "Răcoritoare" },
  { type: "merch", label: "Merch" },
  { type: "credits", label: "Credite" },
] as const;

function FlashLauncher({ busy, run }: { busy: boolean; run: Run }) {
  const [area, setArea] = useState<Exclude<AreaId, "home">>("stage-b");
  const zone = areaOf(area)!.wire;
  const [slots, setSlots] = useState(50);
  const [reward, setReward] = useState<(typeof REWARDS)[number]["type"] | null>(null);
  return (
    <section className="cc-sec bg-base">
      <h2 className="cc-h2">Challenge flash · 30 min</h2>
      <label className="cc-label" htmlFor="flash-area">
        Zona din /app
      </label>
      <select id="flash-area" className="cc-input" value={area} onChange={(e) => setArea(e.target.value as Exclude<AreaId, "home">)}>
        {AREAS.map((a) => (
          <option key={a.id} value={a.id}>
            {a.name} · {a.nick} ({zoneName(a.wire)})
          </option>
        ))}
      </select>
      <div className="cc-limits">
        Premii
        {[25, 50, 100].map((n) => (
          <button key={n} type="button" aria-pressed={slots === n} className="cc-btn" onClick={() => setSlots(n)}>
            {n}
          </button>
        ))}
      </div>
      <div className="cc-limits">
        <button type="button" aria-pressed={reward === null} className="cc-btn" onClick={() => setReward(null)}>
          Automat
        </button>
        {REWARDS.map((r) => (
          <button key={r.type} type="button" aria-pressed={reward === r.type} className="cc-btn" onClick={() => setReward(r.type)}>
            {r.label}
          </button>
        ))}
      </div>
      <button
        type="button"
        disabled={busy}
        className="cc-btn cc-btn--go cc-btn--wide"
        onClick={() => run(`Challenge lansat la ${areaOf(area)!.name}`, () => createQuest({ zone, area, minutes: 30, slots, reward_type: reward ?? undefined }))}
      >
        Trimite pe toate telefoanele și pe billboard
      </button>
    </section>
  );
}

function DemoSimulator({ clips, busy, run, titles }: { clips: Clip[]; busy: boolean; run: Run; titles: Record<string, string> }) {
  const options = useMemo(
    // ordine stabilă (clipurile noi intră la final), ca alegerea implicită să nu sară între clic-uri
    () => clips.filter((c) => c.public).sort((a, b) => Number(!!b.device_id) - Number(!!a.device_id) || a.created_at - b.created_at),
    [clips],
  );
  const [pick, setPick] = useState("");
  const id = options.some((c) => c.clip_id === pick) ? pick : (options[0]?.clip_id ?? "");
  const chosen = options.find((c) => c.clip_id === id);

  return (
    <section className="cc-sec bg-base-deep">
      <h2 className="cc-h2">Demo pentru juriu</h2>
      <Boosts clips={clips} busy={busy} run={run} titles={titles} />
      <select value={id} onChange={(e) => setPick(e.target.value)} className="cc-input">
        {!options.length && <option value="">niciun clip încă</option>}
        {options.map((c) => (
          <option key={c.clip_id} value={c.clip_id}>
            @{c.creator} · {c.device_id ? "din /app" : "simulat"} · {c.status} · {compact(c.views)} viz.
          </option>
        ))}
      </select>
      <div className="cc-choices" style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
        <button type="button" disabled={busy || !chosen} className="cc-btn cc-btn--go" onClick={() => run(`Viral spike pe @${chosen?.creator}`, () => demoClip(id, "viral"))}>
          Viral spike
        </button>
        <button type="button" disabled={busy || !chosen} className="cc-btn text-crowd" onClick={() => run(`Atac de boți pe @${chosen?.creator}`, () => demoClip(id, "bots"))}>
          Atac de boți
        </button>
        <button type="button" disabled={busy || !chosen} className="cc-btn text-crowd" onClick={() => run(`@${chosen?.creator} a șters clipul după premiu`, () => demoClip(id, "deleted"))}>
          Post &amp; delete
        </button>
      </div>
      <p className="cc-muted">
        Atacul de boți se prinde pe un clip mic (sub ~10k vizualizări): +40.000 de vizualizări cu 35 de like-uri. Pe un clip deja viral, raportul rămâne normal.
      </p>
      <button type="button" disabled={busy} className="cc-btn" onClick={() => run("Seara a pornit de la capăt", () => simReset())}>
        Resetează simularea
      </button>
    </section>
  );
}

const BOOSTS = [5_000, 25_000, 100_000];

/** Scara de premii: boost de vizualizări (cu 5% like-uri) pe clipurile trimise din /app, ca juriul să vadă treptele. */
function Boosts({ clips, busy, run, titles }: { clips: Clip[]; busy: boolean; run: Run; titles: Record<string, string> }) {
  const mine = clips.filter((c) => c.device_id && c.public && c.status !== "rejected").sort((a, b) => b.created_at - a.created_at);
  if (!mine.length) return <p className="cc-muted">Când cineva trimite un clip din /app, aici apar butoanele de boost pentru scara de premii.</p>;
  return (
    <ul className="cc-log" style={{ flex: "none" }}>
      {mine.map((c) => (
        <li key={c.clip_id} style={{ gridTemplateColumns: "minmax(0,1fr) auto" }}>
          <div className="min-w-0">
            <p className="truncate text-fg">
              @{c.creator} · {titles[c.quest_id] ?? "challenge"}
            </p>
            <p className="cc-mono text-xs">
              {c.status} · {compact(c.views)} viz. · {compact(c.likes)} like · {c.unlocked?.length ? `trepte ${c.unlocked.length}/4` : "scara pornește la aprobare"}
            </p>
          </div>
          <div className="flex gap-1">
            {BOOSTS.map((v) => (
              <button key={v} type="button" disabled={busy} className="cc-btn" onClick={() => run(`+${compact(v)} vizualizări pe @${c.creator}`, () => demoClip(c.clip_id, "boost", v))}>
                +{compact(v)}
              </button>
            ))}
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Pe Railway, rutele de admin cer token. Stă doar în localStorage pe laptopul operatorului (web/lib). */
function AdminToken() {
  const [value, setValue] = useState("");
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSaved(!!getAdminToken()), 0);
    return () => clearTimeout(t);
  }, []);
  return (
    <section className="cc-sec bg-base">
      <label className="cc-label">
        Token de admin {saved ? "· salvat" : "· local nu e nevoie"}
      </label>
      <div className="flex gap-2">
        <input type="password" value={value} onChange={(e) => setValue(e.target.value)} className="cc-input" autoComplete="off" />
        <button
          type="button"
          className="cc-btn"
          onClick={() => {
            setAdminToken(value || null);
            setSaved(!!value);
            setValue("");
          }}
        >
          {value ? "Salvează" : "Șterge"}
        </button>
      </div>
    </section>
  );
}
