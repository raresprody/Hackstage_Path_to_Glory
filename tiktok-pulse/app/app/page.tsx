"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  Ban, Check, CheckCircle2, ChevronRight, Clock, Flame, Gift, Link2, Loader2, Lock, Ticket, Trophy, Wallet, X, Zap,
} from "lucide-react";
import { ZONES } from "@/lib/config";
import { act, fmt, mmss, short, useLive, useNow } from "@/lib/live";
import type { PublicState, Quest, Voucher } from "@/lib/types";

type Tab = "quests" | "tiers" | "wallet";

export default function ParticipantApp() {
  const { state } = useLive();
  const now = useNow();
  const [tab, setTab] = useState<Tab>("quests");
  const [userId, setUserId] = useState<string | null>(null);
  const [submitFor, setSubmitFor] = useState<Quest | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: "ok" | "bad" | "info" } | null>(null);
  const [qrFor, setQrFor] = useState<string | null>(null);
  const seenTicker = useRef<string | null>(null);

  useEffect(() => {
    const u = new URLSearchParams(window.location.search).get("u");
    if (u) setUserId(u);
  }, []);

  const uid = userId ?? state?.appUserId ?? "u1";
  const me = state?.users.find((u) => u.id === uid);

  // notificări pentru evenimentele noi care mă privesc (tier deblocat, flash quest nou)
  useEffect(() => {
    if (!state || !me) return;
    const latest = state.ticker[0];
    if (!latest) return;
    if (seenTicker.current === null) {
      seenTicker.current = latest.id;
      return;
    }
    if (latest.id === seenTicker.current) return;
    const fresh = [];
    for (const t of state.ticker) {
      if (t.id === seenTicker.current) break;
      fresh.push(t);
    }
    seenTicker.current = latest.id;
    const mine = fresh.find((t) => t.kind === "tier" && t.text.includes("@" + me.handle));
    const flash = fresh.find((t) => t.kind === "flash");
    if (mine) {
      setToast({ text: "Ai deblocat o recompensă nouă! Uite-o în Wallet.", tone: "ok" });
    } else if (flash) setToast({ text: flash.text, tone: "info" });
  }, [state, me]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  if (!state || !me) {
    return (
      <Shell>
        <div className="flex h-[60vh] items-center justify-center text-zinc-500">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      </Shell>
    );
  }

  const myVouchers = state.vouchers.filter((v) => v.userId === me.id);
  const readyCount = myVouchers.filter((v) => v.status === "ready" || v.status === "active").length;

  return (
    <Shell>
      <Header state={state} meId={me.id} />

      {me.banned && (
        <div className="card flex gap-3 border-danger/60 bg-danger/10 p-5 text-sm">
          <Ban className="h-5 w-5 shrink-0 text-danger" />
          <div className="flex flex-col gap-1">
            <b className="text-danger">Cont suspendat din quest-uri</b>
            <span className="text-zinc-300">{me.banReason}. Voucherele tale au fost anulate și nu mai apari pe ecranul mare.</span>
          </div>
        </div>
      )}

      {tab === "quests" && <QuestsTab state={state} now={now} banned={me.banned} onSubmit={setSubmitFor} />}
      {tab === "tiers" && <TiersTab state={state} meId={me.id} />}
      {tab === "wallet" && (
        <WalletTab
          vouchers={myVouchers}
          now={now}
          onShow={setQrFor}
          onResult={(text, tone) => setToast({ text, tone })}
        />
      )}

      <nav className="fixed bottom-0 left-1/2 z-30 flex w-full max-w-[430px] -translate-x-1/2 gap-2 border-t border-line bg-black/85 p-3 backdrop-blur">
        {([
          ["quests", "Quest-uri", Flame, 0],
          ["tiers", "Viral", Trophy, 0],
          ["wallet", "Wallet", Wallet, readyCount],
        ] as const).map(([id, label, Icon, badge]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`relative flex flex-1 flex-col items-center gap-1 rounded-2xl py-2 text-xs font-semibold transition ${
              tab === id ? "bg-pink text-black" : "text-zinc-400"
            }`}
          >
            <Icon className="h-5 w-5" />
            {label}
            {badge > 0 && (
              <span className="absolute right-6 top-1 rounded-full bg-lime px-1.5 text-[10px] text-black">{badge}</span>
            )}
          </button>
        ))}
      </nav>

      {submitFor && (
        <SubmitModal
          quest={submitFor}
          state={state}
          userId={me.id}
          handle={me.handle}
          onClose={() => setSubmitFor(null)}
          onDone={() => {
            setSubmitFor(null);
            setToast({ text: "Clip trimis! Recompensa e în Wallet, iar clipul așteaptă aprobarea pentru ecranul mare.", tone: "ok" });
          }}
        />
      )}
      {qrFor && <QrModal voucher={myVouchers.find((v) => v.id === qrFor)} now={now} onClose={() => setQrFor(null)} />}

      {toast && (
        <div
          className={`fixed left-1/2 top-4 z-50 w-[calc(100%-2rem)] max-w-[400px] -translate-x-1/2 animate-pop rounded-2xl px-4 py-3 text-sm font-semibold shadow-2xl ${
            toast.tone === "ok" ? "bg-lime text-black" : toast.tone === "bad" ? "bg-danger text-black" : "bg-sky text-black"
          }`}
        >
          {toast.text}
        </div>
      )}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto flex min-h-screen max-w-[430px] flex-col gap-5 p-5 pb-28">{children}</main>;
}

function Header({ state, meId }: { state: PublicState; meId: string }) {
  const me = state.users.find((u) => u.id === meId)!;
  const best = state.submissions
    .filter((s) => s.userId === me.id && s.status === "approved" && s.isPublic && !s.botFlag)
    .sort((a, b) => b.views - a.views)[0];
  const tier = [...state.tiers].reverse().find((t) => best && best.views >= t.views && best.likes >= t.likes);
  const tierName = me.banned ? "Suspendat" : tier ? `Tier ${tier.level}` : "Creator";
  return (
    <header className="flex items-center gap-4 pt-2">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-pink to-lav text-2xl">
        {me.avatar}
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-lg font-bold">@{me.handle}</span>
        <span className="text-sm text-zinc-400">{fmt(me.followers)} urmăritori</span>
      </div>
      <span
        className={`chip ${me.banned ? "bg-danger/20 text-danger" : tier ? "bg-gold/20 text-gold" : "bg-white/10 text-zinc-300"}`}
      >
        {me.banned ? <Ban className="h-3.5 w-3.5" /> : <Trophy className="h-3.5 w-3.5" />}
        {tierName}
      </span>
    </header>
  );
}

// ---------------- Quest-uri ----------------

function QuestsTab({
  state, now, banned, onSubmit,
}: { state: PublicState; now: number; banned: boolean; onSubmit: (q: Quest) => void }) {
  const flash = state.quests.filter((q) => q.kind === "flash" && q.active && (q.endsAt ?? 0) > now);
  const daily = state.quests.filter((q) => q.kind === "daily" && q.active);
  return (
    <>
      {flash.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-gold">
            <Zap className="h-4 w-4" /> Flash Quests
          </h2>
          {flash.map((q) => {
            const left = (q.endsAt ?? 0) - now;
            const full = q.slots ? q.slotsUsed >= q.slots : false;
            return (
              <article key={q.id} className="card relative overflow-hidden border-gold/50 p-5">
                <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-gold/20 blur-3xl" />
                <div className="flex items-center justify-between">
                  <span className="chip bg-gold text-black">
                    <Zap className="h-3.5 w-3.5" /> {q.multiplier}x puncte
                  </span>
                  <span className="flex items-center gap-1 font-mono text-lg font-bold text-gold">
                    <Clock className="h-4 w-4" /> {mmss(left)}
                  </span>
                </div>
                <h3 className="mt-3 text-xl font-bold">{q.title}</h3>
                <p className="mt-1 text-sm text-zinc-400">{q.prompt}</p>
                <div className="mt-3 flex items-center justify-between text-sm">
                  <span className="text-zinc-300">
                    📍 {ZONES[q.zone].short} · <b className="text-white">{q.reward}</b>
                  </span>
                </div>
                {q.slots && (
                  <div className="mt-3 flex flex-col gap-1">
                    <div className="h-2 overflow-hidden rounded-full bg-white/10">
                      <div className="h-full bg-gold" style={{ width: `${(q.slotsUsed / q.slots) * 100}%` }} />
                    </div>
                    <span className="text-xs text-zinc-500">
                      {q.slotsUsed} / {q.slots} locuri ocupate
                    </span>
                  </div>
                )}
                <button className="pill-pink mt-4 w-full" disabled={banned || full} onClick={() => onSubmit(q)}>
                  {banned ? <Lock className="h-4 w-4" /> : <Link2 className="h-4 w-4" />}
                  {full ? "Locuri epuizate" : "Trimite TikTok-ul"}
                </button>
              </article>
            );
          })}
        </section>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-400">Quest-urile zilei</h2>
        {daily.map((q) => (
          <button
            key={q.id}
            disabled={banned}
            onClick={() => onSubmit(q)}
            className="card flex items-center gap-4 p-5 text-left transition hover:border-pink/60 disabled:opacity-50"
          >
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-pink/15 text-pink">
              <Gift className="h-6 w-6" />
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <b>{q.title}</b>
              <span className="text-sm text-zinc-400">15–30 s · {ZONES[q.zone].short}</span>
              <span className="text-sm font-semibold text-lime">🎁 {q.reward}</span>
            </div>
            {banned ? <Lock className="h-5 w-5 text-zinc-500" /> : <ChevronRight className="h-5 w-5 text-zinc-500" />}
          </button>
        ))}
      </section>

      <p className="text-center text-xs text-zinc-600">
        Pune {state.hashtag} în descriere și lasă clipul public. Îl verificăm din nou când folosești voucherul.
      </p>
    </>
  );
}

// ---------------- Tier-uri virale ----------------

function TiersTab({ state, meId }: { state: PublicState; meId: string }) {
  const mine = state.submissions.filter((s) => s.userId === meId);
  const best = mine
    .filter((s) => s.status === "approved" && s.isPublic && !s.botFlag)
    .sort((a, b) => b.views - a.views)[0];
  const views = best?.views ?? 0;
  const likes = best?.likes ?? 0;
  return (
    <>
      <section className="card flex flex-col gap-2 p-6">
        <span className="text-sm text-zinc-400">Cel mai bun clip al tău</span>
        <div className="flex items-end gap-6">
          <div>
            <div className="font-mono text-4xl font-black text-sky glow-sky">{short(views)}</div>
            <div className="text-xs uppercase tracking-wider text-zinc-500">vizualizări</div>
          </div>
          <div>
            <div className="font-mono text-4xl font-black text-pink glow-pink">{short(likes)}</div>
            <div className="text-xs uppercase tracking-wider text-zinc-500">like-uri</div>
          </div>
        </div>
        <p className="text-xs text-zinc-500">
          Premiile cer ambele praguri: vizualizări și like-uri. Așa nu contează vizualizările cumpărate.
        </p>
      </section>

      {state.tiers.map((t) => {
        const pv = Math.min(1, views / t.views);
        const pl = Math.min(1, likes / t.likes);
        const done = pv >= 1 && pl >= 1;
        return (
          <article key={t.level} className={`card flex flex-col gap-4 p-5 ${done ? "border-lime/60" : ""}`}>
            <div className="flex items-center justify-between">
              <span className={`chip ${done ? "bg-lime text-black" : "bg-white/10 text-zinc-300"}`}>
                {done ? <Check className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />} Tier {t.level}
              </span>
              <span className="text-sm font-semibold text-gold">{t.reward}</span>
            </div>
            <Bar label="Vizualizări" value={views} target={t.views} pct={pv} color="bg-sky" />
            <Bar label="Like-uri" value={likes} target={t.likes} pct={pl} color="bg-pink" />
          </article>
        );
      })}

      {mine.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-400">Clipurile tale</h2>
          {mine.map((s) => (
            <div key={s.id} className="card flex items-center justify-between p-4 text-sm">
              <span className="truncate text-zinc-300">{state.quests.find((q) => q.id === s.questId)?.title}</span>
              <span
                className={`chip ${
                  !s.isPublic ? "bg-danger/20 text-danger"
                  : s.botFlag ? "bg-danger/20 text-danger"
                  : s.status === "approved" ? "bg-lime/20 text-lime"
                  : s.status === "rejected" ? "bg-white/10 text-zinc-400"
                  : "bg-gold/20 text-gold"
                }`}
              >
                {!s.isPublic ? "șters" : s.botFlag ? "blocat" : s.status === "approved" ? "pe ecranul mare" : s.status === "rejected" ? "respins" : "în verificare"}
              </span>
            </div>
          ))}
        </section>
      )}
    </>
  );
}

function Bar({ label, value, target, pct, color }: { label: string; value: number; target: number; pct: number; color: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex justify-between text-xs text-zinc-400">
        <span>{label}</span>
        <span className="font-mono">
          {fmt(Math.min(value, target))} / {fmt(target)}
        </span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
        <div className={`h-full ${color} transition-all duration-700`} style={{ width: `${pct * 100}%` }} />
      </div>
    </div>
  );
}

// ---------------- Wallet ----------------

function WalletTab({
  vouchers, now, onShow, onResult,
}: {
  vouchers: Voucher[];
  now: number;
  onShow: (id: string) => void;
  onResult: (text: string, tone: "ok" | "bad" | "info") => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const sorted = useMemo(() => {
    const order = { active: 0, ready: 1, redeemed: 2, expired: 3, revoked: 4 } as const;
    return [...vouchers].sort((a, b) => order[a.status] - order[b.status] || b.createdAt - a.createdAt);
  }, [vouchers]);

  const activate = async (v: Voucher) => {
    setBusy(v.id);
    const [r] = await Promise.all([
      act<{ ok: boolean; reason?: string }>("activate", { voucherId: v.id }),
      new Promise((res) => setTimeout(res, 1200)), // timp să se vadă verificarea
    ]);
    setBusy(null);
    if (r.ok && r.result?.ok) onShow(v.id);
    else onResult(r.result?.reason ?? r.error ?? "Nu am putut activa voucherul.", "bad");
  };

  if (sorted.length === 0) {
    return (
      <div className="card flex flex-col items-center gap-3 p-10 text-center text-zinc-400">
        <Ticket className="h-10 w-10" />
        Trimite primul TikTok și recompensa apare aici.
      </div>
    );
  }

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-400">Voucherele tale</h2>
      {sorted.map((v) => {
        const isTier = v.kind !== "quest";
        const dead = v.status === "revoked" || v.status === "redeemed";
        return (
          <article
            key={v.id}
            className={`card relative flex flex-col gap-4 overflow-hidden p-5 ${dead ? "opacity-60" : ""} ${
              isTier && !dead ? "border-gold/60" : ""
            }`}
          >
            {isTier && !dead && <div className="pointer-events-none absolute -left-10 -top-10 h-32 w-32 rounded-full bg-gold/25 blur-3xl" />}
            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-col gap-1">
                <span className={`text-xs font-bold uppercase tracking-wider ${isTier ? "text-gold" : "text-pink"}`}>
                  {isTier ? `Premiu Tier ${v.kind.slice(-1)}` : "Recompensă quest"}
                </span>
                <b className="text-lg">{v.title}</b>
                <span className="text-sm text-zinc-400">📍 {v.where}</span>
              </div>
              {v.status === "redeemed" && <span className="chip bg-lime/20 text-lime">Folosit</span>}
              {v.status === "revoked" && <span className="chip bg-danger/20 text-danger">Anulat</span>}
              {v.status === "active" && (
                <span className="chip bg-sky/20 font-mono text-sky">{mmss((v.activeUntil ?? 0) - now)}</span>
              )}
            </div>
            {v.status === "revoked" && <p className="text-sm text-danger">{v.revokedReason}</p>}
            {v.status === "ready" && (
              <button className="pill-pink w-full" disabled={busy !== null} onClick={() => activate(v)}>
                {busy === v.id ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Verificăm clipul pe TikTok…
                  </>
                ) : (
                  <>
                    <Ticket className="h-4 w-4" /> Activează la bar
                  </>
                )}
              </button>
            )}
            {v.status === "active" && (
              <button className="pill-ghost w-full" onClick={() => onShow(v.id)}>
                Arată QR-ul
              </button>
            )}
          </article>
        );
      })}
      <p className="text-center text-xs text-zinc-600">
        QR-ul apare doar la activare și e valid 5 minute. Dacă ștergi clipul, voucherul se anulează.
      </p>
    </section>
  );
}

function QrModal({ voucher, now, onClose }: { voucher?: Voucher; now: number; onClose: () => void }) {
  if (!voucher) return null;
  const left = (voucher.activeUntil ?? 0) - now;
  const live = voucher.status === "active" && voucher.token && left > 0;
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/80 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <div
        className="flex w-full max-w-[430px] animate-pop flex-col items-center gap-5 rounded-t-[2rem] border border-line bg-card p-6 pb-10 sm:rounded-[2rem]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex w-full items-center justify-between">
          <b className="text-lg">{voucher.title}</b>
          <button onClick={onClose} className="rounded-full bg-white/10 p-2" aria-label="Închide">
            <X className="h-4 w-4" />
          </button>
        </div>
        {live ? (
          <>
            <div className="rounded-3xl bg-white p-5 neon-border">
              <QRCodeSVG value={voucher.token!} size={230} level="M" />
            </div>
            <div className="flex flex-col items-center gap-1">
              <span className="font-mono text-4xl font-black text-sky glow-sky">{mmss(left)}</span>
              <span className="text-sm text-zinc-400">Arată codul barmanului. Expiră automat.</span>
            </div>
            <span className="chip bg-lime/15 text-lime">
              <CheckCircle2 className="h-3.5 w-3.5" /> Clip verificat acum pe TikTok
            </span>
          </>
        ) : voucher.status === "redeemed" ? (
          <div className="flex flex-col items-center gap-3 py-8 text-lime">
            <CheckCircle2 className="h-16 w-16" />
            <b className="text-xl">Folosit. Distracție plăcută!</b>
          </div>
        ) : (
          <div className="py-8 text-center text-zinc-400">Codul a expirat. Activează-l din nou din Wallet.</div>
        )}
      </div>
    </div>
  );
}

// ---------------- Trimite TikTok ----------------

function SubmitModal({
  quest, state, userId, handle, onClose, onDone,
}: {
  quest: Quest;
  state: PublicState;
  userId: string;
  handle: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const quests = state.quests.filter((q) => q.active && (q.kind === "daily" || (q.endsAt ?? 0) > Date.now()));
  const [questId, setQuestId] = useState(quest.id);
  const [url, setUrl] = useState("");
  const [step, setStep] = useState<"form" | "checking" | "error">("form");
  const [error, setError] = useState("");
  const [checks, setChecks] = useState<Record<string, boolean | undefined>>({});

  const demoLink = () => {
    const id = "7512" + String(Math.floor(Math.random() * 1e15)).padStart(15, "0");
    setUrl(`https://www.tiktok.com/@${handle}/video/${id}`);
  };

  const submit = async () => {
    setStep("checking");
    setChecks({});
    const r = await act<unknown>("submit", { userId, questId, url });
    // afișăm pașii unul câte unul, ca juriul să vadă ce verificăm
    const final = r.ok ? { format: true, public: true, hashtag: true } : (r.checks ?? { format: false });
    for (const k of ["format", "public", "hashtag"] as const) {
      await new Promise((res) => setTimeout(res, 450));
      setChecks((c) => ({ ...c, [k]: final[k] }));
      if (final[k] === false) break;
    }
    await new Promise((res) => setTimeout(res, 400));
    if (r.ok) onDone();
    else {
      setError(r.error ?? "Nu a mers.");
      setStep("error");
    }
  };

  const rows: [string, string][] = [
    ["format", "Link TikTok valid"],
    ["public", "Clip public"],
    ["hashtag", `Conține ${state.hashtag}`],
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/80 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <div
        className="flex w-full max-w-[430px] animate-pop flex-col gap-5 rounded-t-[2rem] border border-line bg-card p-6 pb-10 sm:rounded-[2rem]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <b className="text-lg">Trimite TikTok-ul</b>
          <button onClick={onClose} className="rounded-full bg-white/10 p-2" aria-label="Închide">
            <X className="h-4 w-4" />
          </button>
        </div>

        <label className="flex flex-col gap-2 text-sm">
          <span className="text-zinc-400">Quest</span>
          <select className="input" value={questId} onChange={(e) => setQuestId(e.target.value)} disabled={step === "checking"}>
            {quests.map((q) => (
              <option key={q.id} value={q.id}>
                {q.kind === "flash" ? "⚡ " : ""}
                {q.title}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-2 text-sm">
          <span className="text-zinc-400">Link-ul clipului</span>
          <input
            className="input font-mono"
            placeholder="https://www.tiktok.com/@cont/video/…"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            disabled={step === "checking"}
          />
          <button type="button" onClick={demoLink} className="w-fit text-xs font-semibold text-pink underline-offset-2 hover:underline">
            Folosește un link demo
          </button>
        </label>

        {step !== "form" && (
          <ul className="flex flex-col gap-2 rounded-2xl bg-black/40 p-4 text-sm">
            {rows.map(([k, label]) => (
              <li key={k} className="flex items-center gap-2">
                {checks[k] === undefined ? (
                  step === "checking" ? <Loader2 className="h-4 w-4 animate-spin text-zinc-500" /> : <span className="h-4 w-4" />
                ) : checks[k] ? (
                  <CheckCircle2 className="h-4 w-4 text-lime" />
                ) : (
                  <X className="h-4 w-4 text-danger" />
                )}
                <span className={checks[k] === false ? "text-danger" : "text-zinc-300"}>{label}</span>
              </li>
            ))}
          </ul>
        )}
        {step === "error" && <p className="text-sm font-semibold text-danger">{error}</p>}

        <button className="pill-pink w-full" disabled={!url || step === "checking"} onClick={submit}>
          {step === "checking" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />}
          {step === "checking" ? "Verificăm…" : step === "error" ? "Încearcă din nou" : "Trimite"}
        </button>
      </div>
    </div>
  );
}
