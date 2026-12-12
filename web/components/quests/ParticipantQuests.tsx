"use client";

import { QRCodeSVG } from "qrcode.react";
import { useEffect, useMemo, useState } from "react";
import { actions, type Clip, type Quest, type WalletItem, useQuestsLive } from "@/lib/quests/api";
import { TIERS, zoneName } from "@/lib/quests/config";
import { compact, demoUrl, parseTikTokUrl } from "@/lib/quests/tiktok";

type Tab = "quests" | "clips" | "vault";
const QR_TTL = 5 * 60; // secunde

function useNow(ms = 1000) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const t = setInterval(tick, ms);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, [ms]);
  return now;
}

function mmss(sec: number) {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export function ParticipantQuests() {
  const live = useQuestsLive();
  const [tab, setTab] = useState<Tab>("quests");
  const [submitFor, setSubmitFor] = useState<Quest | null>(null);
  const [picked, setHandle] = useState("");

  const mine = useMemo(() => live.clips.filter((c) => c.device_id === live.device), [live.clips, live.device]);
  const handle = picked || [...mine].sort((a, b) => b.created_at - a.created_at)[0]?.creator || "";
  const banned = mine.some((c) => !c.public && c.status === "rejected");
  const ready = live.wallet.filter((w) => w.status === "ready").length;

  return (
    <div className="mx-auto flex h-dvh max-w-md flex-col bg-base">
      <header className="border-b border-line px-4 pb-3 pt-4">
        <div className="flex items-center justify-between">
          <p className="pulse-display text-3xl">
            Pulse <span className="pulse-accent">quests</span>
          </p>
          <span className="pulse-meta flex items-center gap-2">
            {live.link === "offline" ? (
              <span className="text-crowd">fără conexiune</span>
            ) : (
              <>
                <span className="pulse-live-dot" /> {live.state?.sim_time ?? "--:--"}
              </>
            )}
          </span>
        </div>
        <div className="mt-3 flex items-center justify-between gap-3">
          <p className="text-sm text-fg-2">
            {handle ? <span className="text-fg">@{handle}</span> : "Contul tău apare după primul clip"}
          </p>
          {banned ? (
            <span className="pulse-chamfer pulse-chamfer--crowd px-3 py-1 text-xs font-semibold text-crowd">Cont blocat</span>
          ) : (
            <span className="pulse-meta">{mine.length} clipuri · {ready} premii</span>
          )}
        </div>
        {banned && (
          <p className="mt-2 border border-crowd px-3 py-2 text-sm text-crowd">
            Un clip premiat a fost șters sau făcut privat. Premiile au fost anulate și nu mai poți participa la quest-uri.
          </p>
        )}
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto pb-4">
        {tab === "quests" && <QuestsTab quests={live.quests} speed={live.state?.speed ?? 10} banned={banned} onSubmit={setSubmitFor} />}
        {tab === "clips" && <ClipsTab clips={mine} />}
        {tab === "vault" && <VaultTab wallet={live.wallet} refresh={live.refresh} />}
      </main>

      <nav
        className="grid grid-cols-3 border-t border-line bg-base-deep"
        style={{ height: "calc(var(--pulse-tabbar-h) + var(--pulse-safe-b))", paddingBottom: "var(--pulse-safe-b)" }}
      >
        {(
          [
            ["quests", "Quest-uri", live.quests.filter((q) => q.active).length],
            ["clips", "Clipurile mele", mine.length],
            ["vault", "Vault", ready],
          ] as const
        ).map(([id, label, n]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`flex flex-col items-center justify-center gap-0.5 text-sm ${tab === id ? "text-free" : "text-fg-2"}`}
            style={{ minHeight: "var(--pulse-touch)" }}
          >
            <span className={tab === id ? "font-semibold" : ""}>{label}</span>
            <span className="pulse-num font-mono text-[11px] text-fg-3">{n}</span>
          </button>
        ))}
      </nav>

      {submitFor && (
        <SubmitSheet
          quest={submitFor}
          handle={handle}
          onHandle={setHandle}
          onClose={() => setSubmitFor(null)}
          onDone={() => {
            setSubmitFor(null);
            setTab("clips");
            live.refresh();
          }}
        />
      )}
    </div>
  );
}

function QuestsTab({ quests, speed, banned, onSubmit }: { quests: Quest[]; speed: number; banned: boolean; onSubmit: (q: Quest) => void }) {
  const now = useNow();
  const active = quests.filter((q) => q.active).sort((a, b) => (a.kind === "flash" ? -1 : 1) - (b.kind === "flash" ? -1 : 1));
  if (!active.length) {
    return (
      <div className="p-4">
        <p className="pulse-display text-4xl text-fg-2">Niciun quest activ</p>
        <p className="mt-3 text-sm text-fg-2">
          Quest-urile apar când o zonă se golește. Rămâi pe pagină, apar aici imediat.
        </p>
      </div>
    );
  }
  return (
    <ul className="pulse-grid-1px mx-4 mt-4">
      {active.map((q) => {
        const left = (q.ends_at - now / 1000) * speed; // secunde de festival
        const flash = q.kind === "flash";
        return (
          <li key={q.quest_id} className="p-4">
            <div className="flex items-start justify-between gap-3">
              <span className={`pulse-meta ${flash ? "text-crowd" : ""}`}>{flash ? "Flash quest · 2x" : "Quest zilnic"}</span>
              {flash && <span className="pulse-frame pulse-num text-xl text-pop">{mmss(left)}</span>}
            </div>
            <p className="pulse-display mt-2 text-3xl">{q.title}</p>
            <p className="mt-2 text-sm text-fg-2">{q.prompt}</p>
            <p className="pulse-meta mt-2">
              {zoneName(q.zone)} · #{q.hashtag} · {q.slots - q.slots_used} din {q.slots} premii rămase
            </p>
            <div className="mt-3 flex items-center justify-between gap-3">
              <span className="text-sm text-free">{q.reward_label}</span>
              <button
                type="button"
                disabled={banned || q.slots_used >= q.slots}
                onClick={() => onSubmit(q)}
                className="border border-free px-4 text-sm font-semibold text-free hover:bg-free hover:text-on-color disabled:border-line disabled:text-fg-3 disabled:hover:bg-transparent"
                style={{ minHeight: "var(--pulse-touch)" }}
              >
                Trimite clipul
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function SubmitSheet({
  quest,
  handle,
  onHandle,
  onClose,
  onDone,
}: {
  quest: Quest;
  handle: string;
  onHandle: (h: string) => void;
  onClose: () => void;
  onDone: () => void;
}) {
  const [url, setUrl] = useState("");
  const [tagged, setTagged] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const parsed = parseTikTokUrl(url);

  async function send() {
    setErr("");
    if (!parsed) return setErr("Link invalid. Formatul e tiktok.com/@cont/video/123…");
    if (!tagged) return setErr(`Confirmă că ai pus #${quest.hashtag} în descriere și că clipul e public.`);
    setBusy(true);
    try {
      localStorage.setItem("pulse-handle", parsed.handle);
      onHandle(parsed.handle);
      await actions.submit(quest.quest_id, parsed.handle, url.trim());
      onDone();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Nu s-a putut trimite.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-20 flex items-end justify-center bg-base-deep/80" onClick={onClose}>
      <div className="w-full max-w-md border-t border-line-strong bg-base p-4" onClick={(e) => e.stopPropagation()}>
        <p className="pulse-meta">Trimite clipul pentru</p>
        <p className="pulse-display mt-1 text-3xl">{quest.title}</p>
        <label className="mt-4 block">
          <span className="pulse-meta">Link TikTok</span>
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://www.tiktok.com/@cont/video/…"
            className="mt-1 w-full border border-line bg-raise px-3 font-mono text-sm text-fg placeholder:text-fg-3"
            style={{ minHeight: "var(--pulse-touch)" }}
          />
        </label>
        <button type="button" onClick={() => setUrl(demoUrl(handle || "fan.nibiru"))} className="pulse-meta mt-2 underline">
          Pune un link demo
        </button>
        <label className="mt-3 flex items-center gap-3 text-sm text-fg-2">
          <input type="checkbox" checked={tagged} onChange={(e) => setTagged(e.target.checked)} className="size-5 accent-[var(--pulse-free)]" />
          Clipul e public și are #{quest.hashtag} în descriere
        </label>
        <ul className="pulse-meta mt-3 space-y-1">
          <li className={parsed ? "text-free" : ""}>{parsed ? "✓" : "·"} format link {parsed ? `(@${parsed.handle})` : ""}</li>
          <li className={tagged ? "text-free" : ""}>{tagged ? "✓" : "·"} hashtag și clip public</li>
          <li>· aprobarea organizatorilor, înainte de ecranul mare</li>
        </ul>
        {err && <p className="mt-3 text-sm text-crowd">{err}</p>}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button type="button" onClick={onClose} className="border border-line text-sm text-fg-2" style={{ minHeight: "var(--pulse-touch)" }}>
            Renunță
          </button>
          <button
            type="button"
            onClick={send}
            disabled={busy}
            className="bg-free text-sm font-semibold text-on-color disabled:opacity-60"
            style={{ minHeight: "var(--pulse-touch)" }}
          >
            {busy ? "Se trimite…" : "Trimite"}
          </button>
        </div>
      </div>
    </div>
  );
}

const STATUS: Record<Clip["status"], [string, string]> = {
  pending: ["În moderare", "text-fg-2"],
  approved: ["Pe ecranul mare", "text-free"],
  rejected: ["Respins", "text-crowd"],
};

function ClipsTab({ clips }: { clips: Clip[] }) {
  const best = clips.filter((c) => c.status === "approved").sort((a, b) => b.views - a.views)[0];
  return (
    <div className="space-y-4 p-4">
      <section>
        <p className="pulse-meta mb-2">Premii virale · prag dublu: vizualizări și like-uri</p>
        <div className="pulse-grid-1px">
          {TIERS.map((t) => {
            const v = Math.min(1, (best?.views ?? 0) / t.views);
            const l = Math.min(1, (best?.likes ?? 0) / t.likes);
            const done = v >= 1 && l >= 1;
            return (
              <div key={t.level} className="p-3">
                <div className="flex items-center justify-between">
                  <span className={`text-sm font-semibold ${done ? "text-free" : ""}`}>
                    Nivel {t.level} · {t.reward}
                  </span>
                  {done && <span className="pulse-meta text-free">deblocat</span>}
                </div>
                <Bar label={`${compact(best?.views ?? 0)} / ${compact(t.views)} vizualizări`} p={v} />
                <Bar label={`${compact(best?.likes ?? 0)} / ${compact(t.likes)} like-uri`} p={l} />
              </div>
            );
          })}
        </div>
        <p className="pulse-meta mt-2">Se calculează pe cel mai bun clip aprobat. Vizualizările sunt simulate.</p>
      </section>

      <section>
        <p className="pulse-meta mb-2">Clipurile tale</p>
        {!clips.length && <p className="text-sm text-fg-2">Încă n-ai trimis niciun clip.</p>}
        <ul className="pulse-grid-1px">
          {clips.map((c) => {
            const [label, tone] = !c.public ? ["Șters sau privat", "text-crowd"] : STATUS[c.status];
            return (
              <li key={c.clip_id} className="flex items-center justify-between gap-3 p-3">
                <div className="min-w-0">
                  <p className="truncate text-sm">@{c.creator}</p>
                  <p className={`pulse-meta ${tone}`}>
                    {label}
                    {c.flag ? ` · ${c.flag}` : ""}
                  </p>
                </div>
                <p className="pulse-num shrink-0 text-right font-mono text-sm">
                  {compact(c.views)} <span className="text-fg-3">viz.</span>
                  <br />
                  {compact(c.likes)} <span className="text-fg-3">like</span>
                </p>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

function Bar({ label, p }: { label: string; p: number }) {
  return (
    <div className="mt-2">
      <div className="h-1.5 bg-raise">
        <div className={`h-full ${p >= 1 ? "bg-free" : "bg-fg-2"}`} style={{ width: `${p * 100}%` }} />
      </div>
      <p className="pulse-meta pulse-num mt-1">{label}</p>
    </div>
  );
}

function VaultTab({ wallet, refresh }: { wallet: WalletItem[]; refresh: () => void }) {
  const [open, setOpen] = useState<{ id: string; until: number } | null>(null);
  const [msg, setMsg] = useState<Record<string, string>>({});
  const now = useNow();
  const quests = wallet.filter((w) => w.source === "quest");

  async function activate(w: WalletItem) {
    setMsg((m) => ({ ...m, [w.id]: "Verific clipul…" }));
    try {
      const fresh = await actions.checkVoucher(w.id);
      if (!fresh || fresh.status !== "ready") {
        setOpen(null);
        setMsg((m) => ({
          ...m,
          [w.id]: fresh?.status === "redeemed" ? "Premiul a fost deja folosit." : "Clipul nu mai e public. Premiul a fost anulat.",
        }));
        refresh();
        return;
      }
      setMsg((m) => ({ ...m, [w.id]: "" }));
      setOpen({ id: w.id, until: Date.now() + QR_TTL * 1000 });
    } catch (e) {
      setMsg((m) => ({ ...m, [w.id]: e instanceof Error ? e.message : "Eroare de rețea" }));
    }
  }

  if (!quests.length) {
    return (
      <div className="p-4">
        <p className="pulse-display text-4xl text-fg-2">Vault gol</p>
        <p className="mt-3 text-sm text-fg-2">Premiile din quest-uri apar aici după ce clipul e aprobat.</p>
      </div>
    );
  }

  return (
    <ul className="space-y-4 p-4">
      {quests.map((w) => {
        // Dacă premiul e anulat între timp (clip șters), QR-ul dispare imediat.
        const isOpen = w.status === "ready" && open?.id === w.id && open.until > now;
        const left = isOpen ? (open!.until - now) / 1000 : 0;
        return (
          <li key={w.id} className={`border p-4 ${w.status === "revoked" ? "border-crowd" : "border-line"}`}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="pulse-display text-3xl">{w.title}</p>
                <p className="pulse-meta mt-1">La {zoneName(w.redeem_at)}</p>
              </div>
              <span
                className={`pulse-meta ${w.status === "ready" ? "text-free" : w.status === "revoked" ? "text-crowd" : ""}`}
              >
                {w.status === "ready" ? "valabil" : w.status === "revoked" ? "anulat" : "folosit"}
              </span>
            </div>

            {isOpen ? (
              <div className="mt-4 flex flex-col items-center gap-3">
                <div className="bg-fg p-3">
                  <QRCodeSVG value={w.voucher} size={208} bgColor="transparent" fgColor="currentColor" className="text-on-color" />
                </div>
                <p className="pulse-frame pulse-num text-2xl text-pop">{mmss(left)}</p>
                <p className="pulse-meta text-center">Arată codul barmanului. Expiră în 5 minute, apoi îl activezi din nou.</p>
              </div>
            ) : w.status === "ready" ? (
              <button
                type="button"
                onClick={() => activate(w)}
                className="mt-4 w-full bg-pop text-sm font-semibold text-on-color"
                style={{ minHeight: "var(--pulse-touch)" }}
              >
                Activează la bar
              </button>
            ) : null}
            {msg[w.id] && <p className={`mt-3 text-sm ${msg[w.id].startsWith("Verific") ? "text-fg-2" : "text-crowd"}`}>{msg[w.id]}</p>}
          </li>
        );
      })}
    </ul>
  );
}
