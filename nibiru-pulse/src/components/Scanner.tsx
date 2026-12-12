"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Camera, CameraOff, CloudUpload, KeyRound, Plane, ScanLine, ShieldAlert, ShieldCheck, ShieldX, Wifi, Zap } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { usePulse } from "@/lib/store";
import { forgeToken, scanRaw, setAirplane } from "@/lib/engine";
import { cryptoEngine } from "@/lib/crypto";
import type { ScanResult } from "@/lib/types";
import { cx, fmtClock, fmtInt } from "@/lib/util";
import { Glass } from "./ui";

export function Scanner() {
  const ctx = usePulse();
  const { state, update, sendUi } = ctx;
  const sc = state.scanner;
  const [overlay, setOverlay] = useState<ScanResult | null>(null);
  const seen = useRef<string | null>(sc.lastResult?.id ?? null);
  const [cam, setCam] = useState(false);
  const [engine, setEngine] = useState<string>("WebCrypto");
  useEffect(() => setEngine(cryptoEngine()), []);

  useEffect(() => {
    const r = sc.lastResult;
    if (r && r.id !== seen.current) {
      seen.current = r.id;
      setOverlay(r);
      const t = setTimeout(() => setOverlay((o) => (o?.id === r.id ? null : o)), 3600);
      return () => clearTimeout(t);
    }
  }, [sc.lastResult]);

  const active = state.passes.filter((p) => p.status === "active" && !sc.redeemedNonces.includes(p.token.nonce));
  const lastValid = state.passes.find((p) => sc.redeemedNonces.includes(p.token.nonce));
  const queueRon = sc.queue.reduce((a, t) => a + t.ron, 0);
  const todayRon = state.redemptions.filter((r) => r.passId !== "crowd").reduce((a, r) => a + r.ron, 0) + queueRon;

  const toggle = () => {
    let flushed = 0;
    const turningOn = !sc.airplane;
    update((d) => {
      flushed = setAirplane(d, turningOn);
    });
    if (!turningOn && flushed > 0) sendUi({ target: "all", cmd: "toast", text: `Offline Sync Queue: ${flushed} tranzacții sincronizate în Command Center`, tone: "success" });
  };

  return (
    <div className="relative mx-auto flex h-full w-full max-w-[430px] flex-col overflow-hidden">
      <div className="flex-1 space-y-4 overflow-y-auto px-4 pb-6 pt-3 [scrollbar-width:none]">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[11px] text-white/45">Bar #3, South Bar Sector</div>
            <h2 className="font-display text-lg font-bold">Offline QR Validator</h2>
          </div>
          <div className="text-right font-mono text-[10px] text-white/45">
            <div>{engine}</div>
            <div>HMAC-SHA256, key v1</div>
          </div>
        </div>

        <button onClick={toggle} data-spot="scan-toggle" className={cx("relative w-full overflow-hidden rounded-2xl border p-4 text-left transition", sc.airplane ? "border-magenta/60 bg-magenta/15" : "border-cyan-400/40 bg-cyan-500/10")}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={cx("grid h-11 w-11 place-items-center rounded-xl", sc.airplane ? "bg-magenta text-white" : "bg-cyan-500 text-black")}>{sc.airplane ? <Plane size={22} /> : <Wifi size={22} />}</div>
              <div>
                <div className="font-display text-sm font-bold">{sc.airplane ? "AIRPLANE MODE" : "ONLINE"}</div>
                <div className="text-[11px] text-white/60">{sc.airplane ? "100% Offline Crypto Validation" : "Cloud Sync activ"}</div>
              </div>
            </div>
            <div className={cx("relative h-7 w-12 rounded-full transition", sc.airplane ? "bg-magenta" : "bg-cyan-500")}>
              <motion.div layout className={cx("absolute top-1 h-5 w-5 rounded-full bg-white shadow", sc.airplane ? "right-1" : "left-1")} />
            </div>
          </div>
        </button>

        <Glass className="p-3" data-spot="scan-area">
          <div className="mb-2 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-sm font-semibold">
              <ScanLine size={16} className="text-emerald-400" /> Scanează pass
            </span>
            <button onClick={() => setCam(!cam)} className="flex items-center gap-1 rounded-lg border border-white/10 px-2 py-1 text-[11px] text-white/60">
              {cam ? <CameraOff size={12} /> : <Camera size={12} />} {cam ? "Oprește camera" : "Cameră reală"}
            </button>
          </div>
          {cam ? (
            <CameraScanner onScan={(raw) => scanRaw(ctx, raw)} />
          ) : (
            <div className="relative grid h-36 place-items-center overflow-hidden rounded-xl border border-emerald-400/20 bg-black/40">
              <div className="absolute inset-6 rounded-lg border-2 border-dashed border-emerald-400/30" />
              <motion.div className="absolute inset-x-6 h-0.5 bg-emerald-400 shadow-[0_0_12px_#74CA3B]" animate={{ top: ["20%", "80%", "20%"] }} transition={{ repeat: Infinity, duration: 2.4, ease: "easeInOut" }} />
              <div className="relative text-center text-[11px] text-white/50">
                Quick-select demo (nu pică sub luminile scenei)
                <br />
                sau pornește camera reală
              </div>
            </div>
          )}
          <div className="mt-3 space-y-1.5">
            <div className="text-xs text-white/40">Pass-uri active pe acest dispozitiv ({active.length})</div>
            {active.length === 0 && <div className="rounded-lg border border-dashed border-white/10 p-2.5 text-center text-[11px] text-white/40">Niciun pass activ. Revendică un Flash Drop în /app.</div>}
            {active.slice(0, 5).map((p) => (
              <button key={p.id} onClick={() => scanRaw(ctx, JSON.stringify(p.token))} className="flex w-full items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-left hover:border-emerald-400/50">
                <span className="min-w-0">
                  <span className="block truncate text-xs font-semibold">{p.title}</span>
                  <span className="font-mono text-[10px] text-white/40">{p.token.v} RON, nonce {p.token.nonce.slice(0, 8)}</span>
                </span>
                <span className="shrink-0 rounded-lg bg-emerald-500 px-2 py-1 text-[11px] font-bold text-black">SCAN</span>
              </button>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              disabled={!lastValid}
              onClick={() => lastValid && scanRaw(ctx, JSON.stringify(lastValid.token))}
              className="rounded-xl border border-amber-400/30 py-2 text-[11px] text-amber-200 disabled:opacity-30"
            >
              Test double-spend
            </button>
            <button
              disabled={!state.passes.length}
              onClick={() => state.passes[0] && scanRaw(ctx, forgeToken(state.passes[0].token))}
              className="rounded-xl border border-red-400/30 py-2 text-[11px] text-red-200 disabled:opacity-30"
            >
              Test token falsificat
            </button>
          </div>
        </Glass>

        <Glass className={cx("p-3", sc.queue.length > 0 && "border-magenta/40")} data-spot="scan-queue">
          <div className="mb-2 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-sm font-semibold">
              <CloudUpload size={16} className="text-magenta" /> Offline Sync Queue
            </span>
            <span className="font-mono text-xs text-magenta">
              {sc.queue.length} tx, {fmtInt(queueRon)} RON
            </span>
          </div>
          {sc.queue.length === 0 ? (
            <div className="text-[11px] text-white/40">{sc.airplane ? "Validările offline se adună aici." : "Gol. Online: fiecare validare ajunge instant în Command Center."}</div>
          ) : (
            <div className="space-y-1">
              {sc.queue.map((t) => (
                <div key={t.id} className="flex justify-between rounded-lg bg-black/30 px-2.5 py-1.5 font-mono text-[10px]">
                  <span className="truncate text-white/70">{t.title}</span>
                  <span className="shrink-0 text-white/40">{fmtClock(t.at)}, {t.ron} RON</span>
                </div>
              ))}
              <div className="pt-1 text-[10px] text-white/45">Se trimite automat când ieși din Airplane Mode.</div>
            </div>
          )}
        </Glass>

        <div className="grid grid-cols-3 gap-2 text-center">
          <Stat label="Validări azi" value={String(sc.history.filter((h) => h.verdict === "valid").length)} />
          <Stat label="Blocate" value={String(sc.history.filter((h) => h.verdict !== "valid").length)} />
          <Stat label="RON încasat" value={fmtInt(todayRon)} />
        </div>

        {sc.history.length > 0 && (
          <div className="space-y-1">
            <div className="text-xs text-white/40">Jurnal scanări</div>
            {sc.history.slice(0, 6).map((h) => (
              <div key={h.id} className="flex items-center justify-between rounded-lg bg-white/[0.02] px-2.5 py-1.5 text-[11px]">
                <span className="truncate">{h.title}</span>
                <span className={cx("shrink-0 font-mono", verdictTone(h).text)}>{verdictTone(h).short}</span>
              </div>
            ))}
          </div>
        )}
        <div className="flex items-center gap-1.5 rounded-xl border border-white/5 bg-black/20 p-2.5 text-[10px] text-white/45">
          <KeyRound size={12} className="shrink-0" /> Cheia de semnare e provizionată pe dispozitiv înainte de deschiderea porților. Validarea nu are nevoie de rețea.
        </div>
      </div>

      <AnimatePresence>{overlay && <ResultOverlay r={overlay} onClose={() => setOverlay(null)} />}</AnimatePresence>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/5 bg-white/[0.02] p-2">
      <div className="font-mono text-base font-bold">{value}</div>
      <div className="text-[10px] text-white/45">{label}</div>
    </div>
  );
}

function verdictTone(r: ScanResult) {
  switch (r.verdict) {
    case "valid":
      return { bg: "from-emerald-500 to-emerald-700", text: "text-emerald-300", short: `+${r.ron} RON`, icon: <ShieldCheck size={84} /> };
    case "double":
      return { bg: "from-amber-400 to-amber-700", text: "text-amber-300", short: "DOUBLE", icon: <ShieldAlert size={84} /> };
    case "expired":
      return { bg: "from-amber-400 to-amber-700", text: "text-amber-300", short: "EXPIRAT", icon: <ShieldAlert size={84} /> };
    default:
      return { bg: "from-red-500 to-red-800", text: "text-red-300", short: "RESPINS", icon: <ShieldX size={84} /> };
  }
}

function ResultOverlay({ r, onClose }: { r: ScanResult; onClose: () => void }) {
  const t = verdictTone(r);
  const ok = r.verdict === "valid";
  const headline =
    r.verdict === "valid"
      ? r.offline
        ? "VALIDATED OFFLINE"
        : "VALIDATED ONLINE"
      : r.verdict === "double"
        ? "ALREADY REDEEMED"
        : r.verdict === "expired"
          ? "PASS EXPIRED"
          : r.verdict === "forged"
            ? "INVALID SIGNATURE"
            : "UNKNOWN CODE";
  return (
    <motion.button
      onClick={onClose}
      initial={{ opacity: 0, scale: 1.05 }}
      animate={ok ? { opacity: 1, scale: 1 } : { opacity: 1, scale: 1, x: [0, -14, 12, -9, 7, -4, 0] }}
      transition={ok ? undefined : { x: { duration: 0.45 } }}
      exit={{ opacity: 0 }}
      className={cx("absolute inset-0 z-30 flex flex-col items-center justify-center overflow-hidden bg-gradient-to-b p-6 text-center text-white", t.bg)}
    >
      {ok ? (
        <>
          {/* approval: rings radiate out of the seal, a light sweep crosses the screen */}
          {[0, 0.15, 0.3].map((d) => (
            <motion.span key={d} className="absolute left-1/2 top-[38%] h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/70" initial={{ scale: 0.6, opacity: 0.9 }} animate={{ scale: 7, opacity: 0 }} transition={{ duration: 1.3, delay: d, ease: "easeOut" }} />
          ))}
          <motion.span className="absolute inset-y-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/35 to-transparent" initial={{ left: "-40%" }} animate={{ left: "130%" }} transition={{ duration: 0.9, delay: 0.1 }} />
        </>
      ) : (
        <div className="pointer-events-none absolute inset-0 opacity-25 [background:repeating-linear-gradient(0deg,rgba(0,0,0,.6)_0_2px,transparent_2px_5px)]" />
      )}
      <motion.div initial={{ scale: 0.4, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 200 }}>
        {t.icon}
      </motion.div>
      <div data-text={headline} className={cx("mt-4 font-display text-3xl font-black leading-tight", !ok && "glitch")}>{headline}</div>
      {r.verdict === "valid" && (
        <motion.div initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.15 }} className="mt-2 font-mono text-4xl font-black">
          +{r.ron} RON REVENUE
        </motion.div>
      )}
      <div className="mt-3 text-sm font-semibold opacity-90">{r.title}</div>
      <div className="mt-2 max-w-xs font-mono text-[11px] opacity-75">{r.detail}</div>
      {r.verdict === "valid" && r.offline && (
        <div className="mt-4 flex items-center gap-1.5 rounded-full bg-black/25 px-3 py-1 text-xs">
          <Zap size={12} /> pus în Offline Sync Queue
        </div>
      )}
      <div className="absolute bottom-4 text-[10px] opacity-60">atinge pentru a închide</div>
    </motion.button>
  );
}

function CameraScanner({ onScan }: { onScan: (raw: string) => void }) {
  const id = useRef(`qr-${Math.random().toString(36).slice(2)}`);
  const [err, setErr] = useState<string | null>(null);
  const last = useRef<{ raw: string; at: number }>({ raw: "", at: 0 });
  const cb = useRef(onScan);
  cb.current = onScan;
  useEffect(() => {
    let stopped = false;
    let inst: { stop: () => Promise<void>; clear: () => void } | null = null;
    (async () => {
      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        if (stopped) return;
        const q = new Html5Qrcode(id.current);
        inst = q;
        await q.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: 220 },
          (text) => {
            const now = Date.now();
            if (text === last.current.raw && now - last.current.at < 3000) return;
            last.current = { raw: text, at: now };
            cb.current(text);
          },
          () => {},
        );
      } catch (e) {
        setErr(e instanceof Error ? e.message : "Camera indisponibilă (necesită HTTPS sau localhost).");
      }
    })();
    return () => {
      stopped = true;
      inst?.stop().then(() => inst?.clear()).catch(() => {});
    };
  }, []);
  return (
    <div className="overflow-hidden rounded-xl border border-emerald-400/30 bg-black">
      <div id={id.current} className="min-h-[200px] w-full" />
      {err && <div className="p-3 text-center text-[11px] text-amber-300">{err} Folosește quick-select de mai jos.</div>}
    </div>
  );
}
