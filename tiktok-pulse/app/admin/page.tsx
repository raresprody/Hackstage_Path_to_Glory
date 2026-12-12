"use client";
import { useEffect, useMemo, useState } from "react";
import {
  Activity, AlertTriangle, Home, LayoutGrid, Ban, Bot, Check, ChevronDown, ExternalLink, Eye, FlaskConical, Megaphone, RotateCcw,
  ScanLine, ShieldAlert, Ticket, Trash2, TrendingUp, Video, X, Zap,
} from "lucide-react";
import { ZONES } from "@/lib/config";
import { BACKEND_ZONES } from "@/lib/backend";
import { IS_BACKEND, act, fmt, mmss, short, useLive, useNow } from "@/lib/live";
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

  if (!state) return <div className="p-10 text-white/35">Se conectează…</div>;

  const run = async (name: string, body: Record<string, unknown>, okText: string) => {
    const r = await act(name, body);
    setFlashMsg(r.ok ? { text: okText, ok: true } : { text: r.error ?? "Eroare", ok: false });
    return r;
  };

  const pending = state.submissions.filter((x) => x.status === "pending").length;
  const flags = state.submissions.filter((x) => x.botFlag).length + state.users.filter((u) => u.banned).length;
  const nav = [
    { id: "simulator", label: "Simulator", icon: FlaskConical },
    { id: "roi", label: "ROI", icon: TrendingUp },
    { id: "moderare", label: "Moderare", icon: Check, badge: pending },
    { id: "bar", label: "Bar", icon: ScanLine },
    { id: "fraud", label: "Fraudă", icon: ShieldAlert, badge: flags },
    { id: "flash", label: "Flash", icon: Zap },
    { id: "jurnal", label: "Jurnal", icon: Activity },
  ];

  return (
    <div className="flex min-h-screen">
      {/* sidebar de studio */}
      <aside className="sticky top-0 hidden h-screen w-[88px] shrink-0 flex-col items-center gap-2 border-r border-white/[0.06] bg-panel/80 py-5 backdrop-blur-xl md:flex">
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-accent text-lg font-black text-black shadow-glow">
          P
        </div>
        {nav.map((n) => (
          <a
            key={n.id}
            href={"#" + n.id}
            className="group relative flex w-16 flex-col items-center gap-1 rounded-xl py-2.5 text-[9px] font-black uppercase tracking-wider text-white/40 transition-all hover:bg-white/5 hover:text-white"
          >
            <n.icon className="h-5 w-5 group-hover:text-primary" />
            {n.label}
            {!!n.badge && (
              <span className="absolute right-2 top-1 rounded-md bg-primary px-1 text-[9px] text-black">{n.badge}</span>
            )}
          </a>
        ))}
        <div className="flex-1" />
        <a href="/" className="flex w-16 flex-col items-center gap-1 rounded-xl py-2.5 text-[9px] font-black uppercase tracking-wider text-white/30 hover:text-white">
          <LayoutGrid className="h-5 w-5" /> Launcher
        </a>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex flex-wrap items-center gap-3 border-b border-white/[0.06] bg-ink/80 px-6 py-4 backdrop-blur-xl">
          <div className="flex flex-col">
            <span className="label">Nibiru Pulse</span>
            <h1 className="text-xl font-black tracking-tight">Control Center</h1>
          </div>
          <span className={`chip ${mode === "sse" ? "bg-lime/10 text-lime" : "bg-gold/10 text-gold"}`}>
            <span className={`h-1.5 w-1.5 animate-pulse rounded-full ${mode === "sse" ? "bg-lime" : "bg-gold"}`} />
            {mode === "sse" ? (IS_BACKEND ? "Live · WebSocket" : "Live · SSE") : mode === "poll" ? "Live · polling" : "conectare…"}
          </span>
          <span className={`chip ${IS_BACKEND ? "bg-primary/10 text-primary" : "bg-white/5 text-white/50"}`}>
            {IS_BACKEND ? `Backend ai/ · ${state.simTime ?? ""}` : "Date demo"}
          </span>
          <div className="flex-1" />
          <a href="/app" target="_blank" className="pill-ghost px-4 py-2">/app <ExternalLink className="h-3.5 w-3.5" /></a>
          <a href="/billboard" target="_blank" className="pill-ghost px-4 py-2">/billboard <ExternalLink className="h-3.5 w-3.5" /></a>
          <button className="btn-soft px-4 py-2" onClick={() => run("reset", {}, "Demo resetat la datele inițiale.")}>
            <RotateCcw className="h-3.5 w-3.5" /> Reset demo
          </button>
        </header>

        <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-5 p-6">
          <Simulator state={state} run={run} />
          <Kpis state={state} />
          <div className="grid gap-5 xl:grid-cols-2">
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
        </div>
      </main>

      {flashMsg && (
        <div
          className={`fixed bottom-6 left-1/2 z-50 -translate-x-1/2 animate-rise rounded-xl px-5 py-3 text-sm font-black uppercase tracking-wider text-black shadow-3xl ${
            flashMsg.ok ? "bg-primary" : "bg-danger"
          }`}
        >
          {flashMsg.text}
        </div>
      )}
    </div>
  );
}

type Run = (name: string, body: Record<string, unknown>, okText: string) => Promise<{ ok: boolean }>;

function Panel({ id, title, icon, children, right, className = "" }: {
  id?: string; title: string; icon: React.ReactNode; children: React.ReactNode; right?: React.ReactNode; className?: string;
}) {
  return (
    <section id={id} className={`card flex scroll-mt-24 flex-col gap-4 p-5 ${className}`}>
      <div className="flex items-center gap-3">
        <span className="tile h-9 w-9 rounded-xl">{icon}</span>
        <h2 className="text-[13px] font-black uppercase tracking-widest">{title}</h2>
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
  const [homeId, setHomeId] = useState("");
  const homeSubs = subs.filter((s) => state.users.find((u) => u.id === s.userId)?.mode === "home");
  const homeSel = homeId || homeSubs.find((s) => s.userId === state.homeUserId)?.id || homeSubs[0]?.id || "";
  const spikeSel = spikeId || appBest;
  const botSel = botId || subs.find((s) => s.userId === "u4" && !s.botFlag)?.id || subs[0]?.id || "";
  const delSel = delUser || state.appUserId;

  const label = (id: string) => {
    const s = state.submissions.find((x) => x.id === id)!;
    return `@${handleOf(state, s.userId)} · ${short(s.views)} viz · ${short(s.likes)} like${s.botFlag ? " · BOT" : ""}${s.status === "pending" ? " · în așteptare" : ""}`;
  };

  return (
    <section id="simulator" className="card relative scroll-mt-24 overflow-hidden border-accent/30">
      <div className="pointer-events-none absolute -right-20 -top-20 h-60 w-60 rounded-full bg-accent/15 blur-3xl" />
      <button onClick={() => setOpen(!open)} className="relative flex w-full items-center gap-3 p-5 text-left">
        <span className="tile h-9 w-9 rounded-xl text-accent"><FlaskConical className="h-5 w-5" /></span>
        <h2 className="text-[13px] font-black uppercase tracking-widest">Demo Simulator</h2>
        <span className="text-xs text-white/35">pentru pitch: virale, ștergeri și boți la un click</span>
        <div className="flex-1" />
        <ChevronDown className={`h-5 w-5 transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="relative grid gap-4 border-t border-white/[0.06] p-5 md:grid-cols-2 2xl:grid-cols-4">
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
          {!IS_BACKEND && <SimCard
            n={2} color="text-lav" icon={<Home className="h-5 w-5" />} title="Simulate Home Ticket Win"
            desc="Duce un clip filmat acasă la 16.000 vizualizări / 1.100 like-uri. Bilet gratuit cu QR în /app (modul Acasă) și anunț pe billboard."
          >
            <select className="input" value={homeSel} onChange={(e) => setHomeId(e.target.value)}>
              {homeSubs.map((s) => <option key={s.id} value={s.id}>{label(s.id)}</option>)}
            </select>
            <button className="pill w-full bg-accent text-white shadow-glow-accent" onClick={() => run("sim-home-win", { submissionId: homeSel }, "Bilet câștigat de acasă!")}>
              <Home className="h-4 w-4" /> Home Ticket Win
            </button>
          </SimCard>}
          <SimCard
            n={3} color="text-danger" icon={<Trash2 className="h-5 w-5" />} title={`Simulate „Post & Delete”`}
            desc="Clipurile contului devin private pe TikTok. La „Activează la bar” verificarea pică: QR refuzat, cont suspendat."
          >
            <select className="input" value={delSel} onChange={(e) => setDelUser(e.target.value)}>
              {state.users.filter((u) => !u.banned).map((u) => (
                <option key={u.id} value={u.id}>
                  @{u.handle}
                  {u.id === state.appUserId ? " (telefon demo · festival)" : u.id === state.homeUserId ? " (telefon demo · acasă)" : ""}
                </option>
              ))}
            </select>
            <button className="pill w-full bg-danger text-black" onClick={() => run("sim-post-delete", { userId: delSel, submissionId: state.submissions.filter((x) => x.userId === delSel).sort((a, b) => b.createdAt - a.createdAt)[0]?.id ?? "" }, "Clipuri șterse. Acum încearcă activarea în /app.")}>
              <Trash2 className="h-4 w-4" /> Post &amp; Delete
            </button>
          </SimCard>
          <SimCard
            n={4} color="text-gold" icon={<Bot className="h-5 w-5" />} title="Simulate Bot Attack"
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
    <div className="flex flex-col gap-3 rounded-xl border border-white/5 bg-black/50 p-4">
      <div className={`flex items-center gap-2 font-bold ${color}`}>
        <span className="font-mono text-xs text-white/35">{n}</span>
        {icon}
        {title}
      </div>
      <p className="text-xs text-white/50">{desc}</p>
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
    {
      label: "Bilete Acasă → Festival",
      value: `${fmt(m.ticketsConverted)} / ${fmt(m.ticketsWon)}`,
      sub: `revendicate la poartă / câștigate · ${m.homeCreators} creatori de acasă`,
      icon: Home, color: "text-lav",
    },
  ];
  return (
    <section id="roi" className="grid scroll-mt-24 gap-4 md:grid-cols-3 2xl:grid-cols-5">
      {cards.map((c) => (
        <div key={c.label} className="card relative flex flex-col gap-1 overflow-hidden p-5">
          <span className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.18em] text-white/40">
            <c.icon className={`h-4 w-4 ${c.color}`} /> {c.label}
          </span>
          <span className={`font-mono text-3xl font-black ${c.color}`}>{c.value}</span>
          <span className="text-xs text-white/35">{c.sub}</span>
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
      id="moderare"
      title="Coada de moderare"
      icon={<Check className="h-4 w-4 text-lime" />}
      right={<span className="chip bg-white/10 text-white/70">{pending.length} de verificat</span>}
    >
      {pending.length === 0 && <p className="text-sm text-white/35">Nimic în așteptare. Clipurile noi din /app apar aici.</p>}
      {pending.map((s) => {
        const u = state.users.find((x) => x.id === s.userId)!;
        const q = state.quests.find((x) => x.id === s.questId);
        return (
          <div key={s.id} className="flex items-center gap-3 rounded-xl border border-white/5 bg-black/40 p-3">
            <span className="text-2xl">{u.avatar}</span>
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="font-semibold">
                @{u.handle} <span className="text-xs font-normal text-white/35">· {fmt(u.followers)} urmăritori</span>
                {u.mode === "home" && <span className="chip ml-2 bg-accent/15 text-lav">acasă</span>}
                {s.partnerHandle && <span className="chip ml-2 bg-white/5 text-white/60">cu @{s.partnerHandle}</span>}
              </span>
              <span className="truncate text-xs text-white/50">
                {q?.emoji} {q?.title} · „{s.caption}”
              </span>
              <span className="text-[11px] text-white/25">
                {s.source === "tiktok-oembed" ? "verificat prin TikTok oEmbed" : "metadate demo"} ·{" "}
                <a href={s.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 hover:text-white/70">
                  link <ExternalLink className="h-3 w-3" />
                </a>
              </span>
            </div>
            <button className="pill bg-lime px-4 py-2 text-black" onClick={() => run("moderate", { submissionId: s.id, approve: true }, `@${u.handle} aprobat, apare pe billboard.`)}>
              <Check className="h-4 w-4" /> Aprobă
            </button>
            <button className="pill border border-white/10 px-3 py-2" onClick={() => run("moderate", { submissionId: s.id, approve: false }, `Clipul lui @${u.handle} a fost respins.`)}>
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
  const active = IS_BACKEND
    ? state.vouchers.filter((v) => v.status === "ready" && v.token)
    : state.vouchers.filter((v) => v.status === "active" && (v.activeUntil ?? 0) > now);
  return (
    <Panel id="bar" title="Validare la bar" icon={<ScanLine className="h-4 w-4 text-sky" />}>
      <p className="text-xs text-white/35">
        Barmanul scanează QR-ul din /app. Verificăm semnătura, expirarea de 5 minute, folosirea dublă și dacă clipul mai e public.
      </p>
      <div className="flex gap-2">
        <input className="input font-mono" placeholder="NP1.v….….…" value={token} onChange={(e) => setToken(e.target.value)} />
        <button className="pill-pink py-2" disabled={!token} onClick={async () => { const r = await run("redeem", { token }, "Voucher validat!"); if (r.ok) setToken(""); }}>
          Validează
        </button>
      </div>
      {active.map((v) => (
        <div key={v.id} className="flex items-center gap-3 rounded-xl border border-white/5 bg-black/40 p-3 text-sm">
          <Ticket className="h-4 w-4 text-pink" />
          <span className="flex-1">
            <b>@{handleOf(state, v.userId)}</b> · {v.title}
          </span>
          <span className="font-mono text-sky">{mmss((v.activeUntil ?? 0) - now)}</span>
          <button className="btn-primary px-4 py-1.5" onClick={() => run("redeem", { token: v.token }, `Validat: ${v.title}`)}>
            Scanează
          </button>
        </div>
      ))}
      {active.length === 0 && <p className="text-sm text-white/25">Niciun QR activ acum.</p>}
    </Panel>
  );
}

// ---------------- Anti-fraudă ----------------

function Integrity({ state, run }: { state: PublicState; run: Run }) {
  const bots = state.submissions.filter((s) => s.botFlag);
  const banned = state.users.filter((u) => u.banned);
  const ghosts = state.submissions.filter((s) => !s.isPublic && !state.users.find((u) => u.id === s.userId)?.banned);
  return (
    <Panel id="fraud" title="Anti-fraudă & integritate" icon={<ShieldAlert className="h-4 w-4 text-danger" />}>
      <div className="flex flex-col gap-2">
        <span className="flex items-center gap-2 text-xs font-semibold uppercase text-gold">
          <Bot className="h-3.5 w-3.5" /> Vizualizări de boți (like-uri sub 2% din vizualizări)
        </span>
        {bots.length === 0 && <p className="text-sm text-white/25">Nimic suspect.</p>}
        {bots.map((s) => (
          <div key={s.id} className="flex items-center gap-3 rounded-xl border border-gold/30 bg-gold/5 p-3 text-sm">
            <AlertTriangle className="h-4 w-4 shrink-0 text-gold" />
            <span className="flex-1">
              <b>@{handleOf(state, s.userId)}</b> <span className="text-white/50">· {s.botReason}</span>
              <span className="block text-xs text-white/35">blocat de pe billboard și de la premiile sponsorilor</span>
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
        {banned.length === 0 && <p className="text-sm text-white/25">Niciun cont suspendat.</p>}
        {banned.map((u) => (
          <div key={u.id} className="flex items-center gap-3 rounded-xl border border-danger/30 bg-danger/5 p-3 text-sm">
            <span className="text-xl">{u.avatar}</span>
            <span className="flex-1">
              <b>@{u.handle}</b>
              <span className="block text-xs text-white/50">{u.banReason}</span>
            </span>
            <button className="pill-ghost px-3 py-1.5 text-xs" onClick={() => run("unban", { userId: u.id }, `@${u.handle} reactivat.`)}>
              Ridică
            </button>
          </div>
        ))}
        {ghosts.length > 0 && (
          <p className="text-xs text-white/35">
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
    <Panel id="flash" title="Lansează Flash Quest (30 min)" icon={<Zap className="h-4 w-4 text-gold" />}>
      <div className="grid gap-2 md:grid-cols-2">
        <input className="input md:col-span-2" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Titlu" />
        <select className="input" value={zone} onChange={(e) => setZone(e.target.value as ZoneId)}>
          {Object.entries(ZONES).filter(([id]) => (IS_BACKEND ? BACKEND_ZONES.includes(id as ZoneId) : id !== "home")).map(([id, z]) => <option key={id} value={id}>{z.name}</option>)}
        </select>
        <input className="input" type="number" min={1} value={slots} onChange={(e) => setSlots(Number(e.target.value))} />
        <input className="input md:col-span-2" value={reward} onChange={(e) => setReward(e.target.value)} placeholder="Recompensă" />
      </div>
      <button className="pill w-full bg-gold text-black" onClick={() => run("flash", { title, zone, reward, slots }, "Flash Quest trimis pe telefoane și pe billboard!")}>
        <Megaphone className="h-4 w-4" /> Trimite acum pe telefoane și billboard
      </button>
      {live.map((q) => (
        <div key={q.id} className="flex items-center gap-3 rounded-xl border border-white/5 bg-black/40 p-3 text-sm">
          <Zap className="h-4 w-4 text-gold" />
          <span className="flex-1">{q.title} · {ZONES[q.zone].short}</span>
          <span className="text-xs text-white/35">{q.slotsUsed}/{q.slots}</span>
          <span className="font-mono text-gold">{mmss((q.endsAt ?? 0) - now)}</span>
        </div>
      ))}
    </Panel>
  );
}

function EventLog({ state }: { state: PublicState }) {
  return (
    <Panel id="jurnal" title="Jurnal live" icon={<Activity className="h-4 w-4 text-lav" />}>
      <ul className="flex max-h-64 flex-col gap-1.5 overflow-auto text-sm no-scrollbar">
        {state.ticker.map((t) => (
          <li key={t.id} className="flex gap-3">
            <span className="font-mono text-xs text-white/25">
              {new Date(t.ts).toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
            </span>
            <span className={t.public ? "text-white/85" : "text-white/35"}>{t.text}</span>
            {t.public && <span className="chip ml-auto shrink-0 bg-white/5 text-[10px] text-white/35">billboard</span>}
          </li>
        ))}
      </ul>
    </Panel>
  );
}
