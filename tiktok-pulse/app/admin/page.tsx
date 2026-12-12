"use client";
import { useEffect, useMemo, useState } from "react";
import {
  Activity, AlertTriangle, Ban, Bot, Check, ChevronDown, ExternalLink, Eye, FlaskConical, Megaphone, RotateCcw,
  ScanLine, ShieldAlert, Ticket, Trash2, TrendingUp, Video, X, Zap,
} from "lucide-react";
import { ZONES } from "@/lib/config";
import { act, fmt, mmss, short, useLive, useNow } from "@/lib/live";
import type { PublicState, ZoneId } from "@/lib/types";

export default function Admin() {
  const { state, mode } = useLive();
  const now = useNow();
  const [flashMsg, setFlashMsg] = useState<{ text: string; ok: boolean } | null>(null);

  useEffect(() => {
    if (!flashMsg) return;
    const t = setTimeout(() => setFlashMsg(null), 4500);
    return () => clearTimeout(t);
  }, [flashMsg]);

  if (!state) return <div className="p-10 text-zinc-500">Se conectează…</div>;

  const run = async (name: string, body: Record<string, unknown>, okText: string) => {
    const r = await act(name, body);
    setFlashMsg(r.ok ? { text: okText, ok: true } : { text: r.error ?? "Eroare", ok: false });
    return r;
  };

  return (
    <main className="mx-auto flex max-w-[1500px] flex-col gap-5 p-6">
      <header className="flex flex-wrap items-center gap-4">
        <h1 className="h-display text-3xl">
          Nibiru <span className="text-pink">Pulse</span> <span className="text-zinc-500">· Control Center</span>
        </h1>
        <span className={`chip ${mode === "sse" ? "bg-lime/15 text-lime" : "bg-gold/15 text-gold"}`}>
          <Activity className="h-3.5 w-3.5" /> {mode === "sse" ? "Live (SSE)" : mode === "poll" ? "Live (polling 2s)" : "conectare…"}
        </span>
        <div className="flex-1" />
        <a href="/app" target="_blank" className="pill-ghost py-2 text-sm">/app ↗</a>
        <a href="/billboard" target="_blank" className="pill-ghost py-2 text-sm">/billboard ↗</a>
        <button
          className="pill-ghost py-2 text-sm"
          onClick={() => run("reset", {}, "Demo resetat la datele inițiale.")}
        >
          <RotateCcw className="h-4 w-4" /> Reset demo
        </button>
      </header>

      <Simulator state={state} run={run} />
      <Kpis state={state} />

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="flex flex-col gap-5">
          <Moderation state={state} run={run} />
          <BarValidator state={state} now={now} run={run} />
        </div>
        <div className="flex flex-col gap-5">
          <Integrity state={state} run={run} />
          <FlashLauncher state={state} now={now} run={run} />
          <EventLog state={state} />
        </div>
      </div>

      {flashMsg && (
        <div
          className={`fixed bottom-6 left-1/2 z-50 -translate-x-1/2 animate-pop rounded-2xl px-5 py-3 font-semibold text-black shadow-2xl ${
            flashMsg.ok ? "bg-lime" : "bg-danger"
          }`}
        >
          {flashMsg.text}
        </div>
      )}
    </main>
  );
}

type Run = (name: string, body: Record<string, unknown>, okText: string) => Promise<{ ok: boolean }>;

function Panel({ title, icon, children, right, className = "" }: {
  title: string; icon: React.ReactNode; children: React.ReactNode; right?: React.ReactNode; className?: string;
}) {
  return (
    <section className={`card flex flex-col gap-4 p-5 ${className}`}>
      <div className="flex items-center gap-2">
        {icon}
        <h2 className="text-sm font-bold uppercase tracking-wider">{title}</h2>
        <div className="flex-1" />
        {right}
      </div>
      {children}
    </section>
  );
}

const handleOf = (s: PublicState, userId: string) => s.users.find((u) => u.id === userId)?.handle ?? "?";

// ---------------- Demo Simulator ----------------

function Simulator({ state, run }: { state: PublicState; run: Run }) {
  const [open, setOpen] = useState(true);
  const subs = state.submissions.filter((s) => s.status !== "rejected");
  const appBest = useMemo(
    () => state.submissions.filter((s) => s.userId === state.appUserId).sort((a, b) => b.views - a.views)[0]?.id ?? "",
    [state.submissions, state.appUserId],
  );
  const [spikeId, setSpikeId] = useState("");
  const [botId, setBotId] = useState("");
  const [delUser, setDelUser] = useState("");
  const spikeSel = spikeId || appBest;
  const botSel = botId || subs.find((s) => s.userId === "u4" && !s.botFlag)?.id || subs[0]?.id || "";
  const delSel = delUser || state.appUserId;

  const label = (id: string) => {
    const s = state.submissions.find((x) => x.id === id)!;
    return `@${handleOf(state, s.userId)} · ${short(s.views)} viz · ${short(s.likes)} like${s.botFlag ? " · BOT" : ""}${s.status === "pending" ? " · în așteptare" : ""}`;
  };

  return (
    <section className="card overflow-hidden border-lav/50">
      <button onClick={() => setOpen(!open)} className="flex w-full items-center gap-2 p-5 text-left">
        <FlaskConical className="h-5 w-5 text-lav" />
        <h2 className="text-sm font-bold uppercase tracking-wider">Demo Simulator</h2>
        <span className="text-xs text-zinc-500">pentru pitch: virale, ștergeri și boți la un click</span>
        <div className="flex-1" />
        <ChevronDown className={`h-5 w-5 transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="grid gap-4 border-t border-line p-5 md:grid-cols-3">
          <SimCard
            n={1} color="text-sky" icon={<TrendingUp className="h-5 w-5" />} title="Simulate Viral Spike"
            desc="Duce clipul la 55.000 vizualizări / 3.200 like-uri. Billboard + ticker + Tier 2 Merch în /app."
          >
            <select className="input" value={spikeSel} onChange={(e) => setSpikeId(e.target.value)}>
              {subs.map((s) => <option key={s.id} value={s.id}>{label(s.id)}</option>)}
            </select>
            <button className="pill w-full bg-sky text-black" onClick={() => run("sim-spike", { submissionId: spikeSel }, "Viral spike trimis!")}>
              <TrendingUp className="h-4 w-4" /> Viral Spike
            </button>
          </SimCard>
          <SimCard
            n={2} color="text-danger" icon={<Trash2 className="h-5 w-5" />} title={`Simulate „Post & Delete”`}
            desc="Clipurile contului devin private pe TikTok. La „Activează la bar” verificarea pică: QR refuzat, cont suspendat."
          >
            <select className="input" value={delSel} onChange={(e) => setDelUser(e.target.value)}>
              {state.users.filter((u) => !u.banned).map((u) => (
                <option key={u.id} value={u.id}>@{u.handle}{u.id === state.appUserId ? " (telefonul din demo)" : ""}</option>
              ))}
            </select>
            <button className="pill w-full bg-danger text-black" onClick={() => run("sim-post-delete", { userId: delSel }, "Clipuri șterse. Acum încearcă activarea în /app.")}>
              <Trash2 className="h-4 w-4" /> Post &amp; Delete
            </button>
          </SimCard>
          <SimCard
            n={3} color="text-gold" icon={<Bot className="h-5 w-5" />} title="Simulate Bot Attack"
            desc="+40.000 vizualizări cu doar 35 de like-uri. Anti-fraudă blochează clipul de pe billboard și de la premii."
          >
            <select className="input" value={botSel} onChange={(e) => setBotId(e.target.value)}>
              {subs.map((s) => <option key={s.id} value={s.id}>{label(s.id)}</option>)}
            </select>
            <button className="pill w-full bg-gold text-black" onClick={() => run("sim-bot", { submissionId: botSel }, "Atac de boți injectat.")}>
              <Bot className="h-4 w-4" /> Bot Attack
            </button>
          </SimCard>
        </div>
      )}
    </section>
  );
}

function SimCard({ n, color, icon, title, desc, children }: {
  n: number; color: string; icon: React.ReactNode; title: string; desc: string; children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-black/40 p-4">
      <div className={`flex items-center gap-2 font-bold ${color}`}>
        <span className="font-mono text-xs text-zinc-500">{n}</span>
        {icon}
        {title}
      </div>
      <p className="text-xs text-zinc-400">{desc}</p>
      <div className="mt-auto flex flex-col gap-2">{children}</div>
    </div>
  );
}

// ---------------- KPI ----------------

function Kpis({ state }: { state: PublicState }) {
  const m = state.metrics;
  const cards = [
    { label: "Vizualizări organice", value: fmt(m.organicViews), sub: "doar clipuri publice, fără boți", icon: Eye, color: "text-sky" },
    { label: "Clipuri UGC", value: fmt(m.ugcVideos), sub: `${state.submissions.filter((s) => s.status === "pending").length} în moderare`, icon: Video, color: "text-pink" },
    { label: "Vouchere folosite", value: fmt(m.vouchersRedeemed), sub: `${m.vouchersIssued} emise · ${fmt(m.rewardCostRon)} RON cost`, icon: Ticket, color: "text-lime" },
    {
      label: "CPM estimat",
      value: `${m.cpmRon.toFixed(2).replace(".", ",")} RON`,
      sub: `vs ~${m.paidCpmRon} RON reclame plătite · economie ~${fmt(m.savingsRon)} RON`,
      icon: TrendingUp, color: "text-gold",
    },
  ];
  return (
    <section className="grid gap-4 md:grid-cols-4">
      {cards.map((c) => (
        <div key={c.label} className="card flex flex-col gap-1 p-5">
          <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
            <c.icon className={`h-4 w-4 ${c.color}`} /> {c.label}
          </span>
          <span className={`font-mono text-3xl font-black ${c.color}`}>{c.value}</span>
          <span className="text-xs text-zinc-500">{c.sub}</span>
        </div>
      ))}
    </section>
  );
}

// ---------------- Moderare ----------------

function Moderation({ state, run }: { state: PublicState; run: Run }) {
  const pending = state.submissions.filter((s) => s.status === "pending").sort((a, b) => a.createdAt - b.createdAt);
  return (
    <Panel
      title="Coada de moderare"
      icon={<Check className="h-4 w-4 text-lime" />}
      right={<span className="chip bg-white/10 text-zinc-300">{pending.length} de verificat</span>}
    >
      {pending.length === 0 && <p className="text-sm text-zinc-500">Nimic în așteptare. Clipurile noi din /app apar aici.</p>}
      {pending.map((s) => {
        const u = state.users.find((x) => x.id === s.userId)!;
        const q = state.quests.find((x) => x.id === s.questId);
        return (
          <div key={s.id} className="flex items-center gap-3 rounded-2xl bg-black/40 p-3">
            <span className="text-2xl">{u.avatar}</span>
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="font-semibold">
                @{u.handle} <span className="text-xs font-normal text-zinc-500">· {fmt(u.followers)} urmăritori</span>
              </span>
              <span className="truncate text-xs text-zinc-400">
                {q?.kind === "flash" ? "⚡ " : ""}{q?.title} · „{s.caption}”
              </span>
              <span className="text-[11px] text-zinc-600">
                {s.source === "tiktok-oembed" ? "verificat prin TikTok oEmbed" : "metadate demo"} ·{" "}
                <a href={s.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 hover:text-zinc-300">
                  link <ExternalLink className="h-3 w-3" />
                </a>
              </span>
            </div>
            <button className="pill bg-lime px-4 py-2 text-sm text-black" onClick={() => run("moderate", { submissionId: s.id, approve: true }, `@${u.handle} aprobat, apare pe billboard.`)}>
              <Check className="h-4 w-4" /> Aprobă
            </button>
            <button className="pill border border-line px-4 py-2 text-sm" onClick={() => run("moderate", { submissionId: s.id, approve: false }, `Clipul lui @${u.handle} a fost respins.`)}>
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </Panel>
  );
}

// ---------------- Validare la bar ----------------

function BarValidator({ state, now, run }: { state: PublicState; now: number; run: Run }) {
  const [token, setToken] = useState("");
  const active = state.vouchers.filter((v) => v.status === "active" && (v.activeUntil ?? 0) > now);
  return (
    <Panel title="Validare la bar" icon={<ScanLine className="h-4 w-4 text-sky" />}>
      <p className="text-xs text-zinc-500">
        Barmanul scanează QR-ul din /app. Verificăm semnătura, expirarea de 5 minute, folosirea dublă și dacă clipul mai e public.
      </p>
      <div className="flex gap-2">
        <input className="input font-mono" placeholder="NP1.v….….…" value={token} onChange={(e) => setToken(e.target.value)} />
        <button className="pill-pink py-2" disabled={!token} onClick={async () => { const r = await run("redeem", { token }, "Voucher validat!"); if (r.ok) setToken(""); }}>
          Validează
        </button>
      </div>
      {active.map((v) => (
        <div key={v.id} className="flex items-center gap-3 rounded-2xl bg-black/40 p-3 text-sm">
          <Ticket className="h-4 w-4 text-pink" />
          <span className="flex-1">
            <b>@{handleOf(state, v.userId)}</b> · {v.title}
          </span>
          <span className="font-mono text-sky">{mmss((v.activeUntil ?? 0) - now)}</span>
          <button className="pill bg-sky px-4 py-1.5 text-sm text-black" onClick={() => run("redeem", { token: v.token }, `Validat: ${v.title}`)}>
            Scanează
          </button>
        </div>
      ))}
      {active.length === 0 && <p className="text-sm text-zinc-600">Niciun QR activ acum.</p>}
    </Panel>
  );
}

// ---------------- Anti-fraudă ----------------

function Integrity({ state, run }: { state: PublicState; run: Run }) {
  const bots = state.submissions.filter((s) => s.botFlag);
  const banned = state.users.filter((u) => u.banned);
  const ghosts = state.submissions.filter((s) => !s.isPublic && !state.users.find((u) => u.id === s.userId)?.banned);
  return (
    <Panel title="Anti-fraudă & integritate" icon={<ShieldAlert className="h-4 w-4 text-danger" />}>
      <div className="flex flex-col gap-2">
        <span className="flex items-center gap-2 text-xs font-semibold uppercase text-gold">
          <Bot className="h-3.5 w-3.5" /> Vizualizări de boți (like-uri sub 2% din vizualizări)
        </span>
        {bots.length === 0 && <p className="text-sm text-zinc-600">Nimic suspect.</p>}
        {bots.map((s) => (
          <div key={s.id} className="flex items-center gap-3 rounded-2xl border border-gold/30 bg-gold/5 p-3 text-sm">
            <AlertTriangle className="h-4 w-4 shrink-0 text-gold" />
            <span className="flex-1">
              <b>@{handleOf(state, s.userId)}</b> <span className="text-zinc-400">· {s.botReason}</span>
              <span className="block text-xs text-zinc-500">blocat de pe billboard și de la premiile sponsorilor</span>
            </span>
            <button className="pill-ghost px-3 py-1.5 text-xs" onClick={() => run("clear-bot", { submissionId: s.id }, "Marcat ca legitim.")}>
              E legitim
            </button>
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-2">
        <span className="flex items-center gap-2 text-xs font-semibold uppercase text-danger">
          <Ban className="h-3.5 w-3.5" /> „Post & Delete”, suspendați automat
        </span>
        {banned.length === 0 && <p className="text-sm text-zinc-600">Niciun cont suspendat.</p>}
        {banned.map((u) => (
          <div key={u.id} className="flex items-center gap-3 rounded-2xl border border-danger/30 bg-danger/5 p-3 text-sm">
            <span className="text-xl">{u.avatar}</span>
            <span className="flex-1">
              <b>@{u.handle}</b>
              <span className="block text-xs text-zinc-400">{u.banReason}</span>
            </span>
            <button className="pill-ghost px-3 py-1.5 text-xs" onClick={() => run("unban", { userId: u.id }, `@${u.handle} reactivat.`)}>
              Ridică
            </button>
          </div>
        ))}
        {ghosts.length > 0 && (
          <p className="text-xs text-zinc-500">
            {ghosts.length} clip(uri) șters(e) încă nedetectat(e): se prind la următoarea activare de voucher.
          </p>
        )}
      </div>
    </Panel>
  );
}

// ---------------- Flash Quest ----------------

function FlashLauncher({ state, now, run }: { state: PublicState; now: number; run: Run }) {
  const [title, setTitle] = useState("Primele 50 de TikTok-uri la Sponsor Arena");
  const [zone, setZone] = useState<ZoneId>("sponsor_arena");
  const [reward, setReward] = useState("2x puncte + băutură răcoritoare gratuită");
  const [slots, setSlots] = useState(50);
  const live = state.quests.filter((q) => q.kind === "flash" && q.active && (q.endsAt ?? 0) > now);
  return (
    <Panel title="Lansează Flash Quest (30 min)" icon={<Zap className="h-4 w-4 text-gold" />}>
      <div className="grid gap-2 md:grid-cols-2">
        <input className="input md:col-span-2" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Titlu" />
        <select className="input" value={zone} onChange={(e) => setZone(e.target.value as ZoneId)}>
          {Object.entries(ZONES).map(([id, z]) => <option key={id} value={id}>{z.name}</option>)}
        </select>
        <input className="input" type="number" min={1} value={slots} onChange={(e) => setSlots(Number(e.target.value))} />
        <input className="input md:col-span-2" value={reward} onChange={(e) => setReward(e.target.value)} placeholder="Recompensă" />
      </div>
      <button className="pill w-full bg-gold text-black" onClick={() => run("flash", { title, zone, reward, slots }, "Flash Quest trimis pe telefoane și pe billboard!")}>
        <Megaphone className="h-4 w-4" /> Trimite acum pe telefoane și billboard
      </button>
      {live.map((q) => (
        <div key={q.id} className="flex items-center gap-3 rounded-2xl bg-black/40 p-3 text-sm">
          <Zap className="h-4 w-4 text-gold" />
          <span className="flex-1">{q.title} · {ZONES[q.zone].short}</span>
          <span className="text-xs text-zinc-500">{q.slotsUsed}/{q.slots}</span>
          <span className="font-mono text-gold">{mmss((q.endsAt ?? 0) - now)}</span>
        </div>
      ))}
    </Panel>
  );
}

function EventLog({ state }: { state: PublicState }) {
  return (
    <Panel title="Jurnal live" icon={<Activity className="h-4 w-4 text-lav" />}>
      <ul className="flex max-h-64 flex-col gap-1.5 overflow-auto text-sm no-scrollbar">
        {state.ticker.map((t) => (
          <li key={t.id} className="flex gap-3">
            <span className="font-mono text-xs text-zinc-600">
              {new Date(t.ts).toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
            </span>
            <span className={t.public ? "text-zinc-200" : "text-zinc-500"}>{t.text}</span>
            {t.public && <span className="chip ml-auto shrink-0 bg-white/5 text-[10px] text-zinc-500">billboard</span>}
          </li>
        ))}
      </ul>
    </Panel>
  );
}
