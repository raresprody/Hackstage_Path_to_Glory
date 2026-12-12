"use client";

// /scanner: telefonul barmanului din zona liberă (redeem_at). Zona se alege o dată la pornire.
// Citește QR-ul voucherului cu camera (jsQR) sau din codul lipit de mână, îl validează offline
// cu cheia publică (web/lib) și trimite scanările la backend când are semnal.

import jsQR from "jsqr";
import { useCallback, useEffect, useRef, useState } from "react";
import { REWARD_TITLES, listVault, offersRedeemAt, usePulse, useScanner, type ZoneId } from "@/lib";
import type { LocalCheck } from "@/lib/voucher";
import { ZONE_NAMES } from "@/data/mockPulseData";
import { ZONE_IDS } from "@/lib/types";
import { PulseLogo } from "@/components/pulse/PulseLogo";
import { announce, BASKET_RON } from "../demo/money-bus";

const ZONE_KEY = "pulse:scanner-zone";
const ID_KEY = "pulse:scanner-id";
const nameOf = (z: ZoneId) => ZONE_NAMES[z] ?? z;

const VERDICT: Record<string, { title: string; ok: boolean }> = {
  valid: { title: "Valid", ok: true },
  wrong_zone: { title: "Altă zonă", ok: false },
  expired: { title: "Expirat", ok: false },
  used: { title: "Deja folosit", ok: false },
  bad_signature: { title: "Cod nevalid", ok: false },
  duplicate: { title: "Deja folosit", ok: false },
  revoked: { title: "Anulat", ok: false },
  sold_out: { title: "Stoc terminat", ok: false },
};


export function ScannerScreen() {
  const [zone, setZone] = useState<ZoneId | null>(null);
  const [scannerId, setScannerId] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      const z = localStorage.getItem(ZONE_KEY) as ZoneId | null;
      if (z && ZONE_IDS.includes(z)) setZone(z);
      let id = localStorage.getItem(ID_KEY);
      if (!id) {
        id = `scn-${Math.random().toString(36).slice(2, 8)}`;
        localStorage.setItem(ID_KEY, id);
      }
      setScannerId(id);
      setReady(true);
    }, 0);
    return () => clearTimeout(t);
  }, []);

  const pick = (z: ZoneId | null) => {
    if (z) localStorage.setItem(ZONE_KEY, z);
    else localStorage.removeItem(ZONE_KEY);
    setZone(z);
  };

  if (!ready) return <main className="sc-page" />;
  if (!zone) return <ZonePicker onPick={pick} />;
  return <Scan zone={zone} scannerId={scannerId} onChangeZone={() => pick(null)} />;
}

function ZonePicker({ onPick }: { onPick: (z: ZoneId) => void }) {
  return (
    <main className="sc-page sc-pick">
      <header className="sc-top">
        <PulseLogo />
      </header>
      <h1 className="pulse-display sc-pick__title">
        Unde <span className="pulse-accent">scanezi?</span>
      </h1>
      <div className="sc-pick__list pulse-grid-1px">
        {ZONE_IDS.map((z) => (
          <button key={z} type="button" className="sc-pick__item" onClick={() => onPick(z)}>
            {nameOf(z)}
          </button>
        ))}
      </div>
    </main>
  );
}

type Result = LocalCheck & { at: number };

function Scan({ zone, scannerId, onChangeZone }: { zone: ZoneId; scannerId: string; onChangeZone: () => void }) {
  const view = usePulse();
  const { scan, pending, offline, setOffline } = useScanner({ zone, scannerId, zoneName: nameOf });
  const [result, setResult] = useState<Result | null>(null);
  const [count, setCount] = useState(0);
  const [manual, setManual] = useState("");
  const [lastNote, setLastNote] = useState("");
  const [cam, setCam] = useState<"off" | "on" | "denied">("off");
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const lastRef = useRef({ code: "", at: 0 });
  const busy = useRef(false);

  const check = useCallback(
    async (raw: string) => {
      const code = raw.trim();
      if (!code || busy.current) return;
      const now = Date.now();
      if (code === lastRef.current.code && now - lastRef.current.at < 4000) return; // același QR încă în cadru
      lastRef.current = { code, at: now };
      busy.current = true;
      try {
        const r = await scan(code);
        setResult({ ...r, at: now });
        if (r.outcome === "valid") {
          setCount((c) => c + 1);
          announce({ type: "redeem", amount: BASKET_RON });
        }
        navigator.vibrate?.(r.outcome === "valid" ? 60 : [40, 60, 40, 60, 40]);
      } finally {
        busy.current = false;
      }
    },
    [scan],
  );

  // rezultatul rămâne pe ecran câteva secunde, apoi scanner-ul e gata pentru următorul client
  useEffect(() => {
    if (!result) return;
    const t = setTimeout(() => setResult(null), 4000);
    return () => clearTimeout(t);
  }, [result]);

  const stopCam = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCam("off");
  }, []);

  const startCam = async () => {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      streamRef.current = s;
      setCam("on");
    } catch {
      setCam("denied");
    }
  };

  useEffect(() => {
    if (cam !== "on" || !videoRef.current || !streamRef.current) return;
    const video = videoRef.current;
    video.srcObject = streamRef.current;
    void video.play();
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    let stop = false;
    const loop = () => {
      if (stop) return;
      if (ctx && video.readyState >= 2 && video.videoWidth) {
        const w = 480;
        const h = Math.round((video.videoHeight / video.videoWidth) * w);
        canvas.width = w;
        canvas.height = h;
        ctx.drawImage(video, 0, 0, w, h);
        const found = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "dontInvert" });
        if (found?.data) void check(found.data);
      }
      setTimeout(() => requestAnimationFrame(loop), 120);
    };
    loop();
    return () => {
      stop = true;
    };
  }, [cam, check]);

  useEffect(() => stopCam, [stopCam]);

  const here = offersRedeemAt(view, zone);
  const verdict = result ? VERDICT[result.outcome] ?? { title: result.outcome, ok: false } : null;
  const rewardOf = (r: Result) => {
    const o = view.state?.offers.find((x) => x.offer_id === r.offer_id);
    return o?.title ?? (r.fields ? REWARD_TITLES[r.fields.reward_type] : undefined);
  };
  const online = view.source === "live" && view.connected && !offline;

  return (
    <main className="sc-page">
      <header className="sc-top">
        <PulseLogo />
        <span className="sc-top__zone pulse-display">{nameOf(zone)}</span>
        <button type="button" className="sc-link" onClick={onChangeZone}>
          Schimbă zona
        </button>
      </header>

      <div className="sc-status">
        <span className={`pulse-chamfer ${online ? "pulse-chamfer--free" : "pulse-chamfer--fg"}`}>{online ? "Online" : "Offline"}</span>
        <span className="sc-status__n pulse-num">{count} validate</span>
        <span className="sc-status__n pulse-num">{pending ? `${pending} de trimis` : "Totul trimis"}</span>
        <button
          type="button"
          className={`sc-toggle ${offline ? "sc-toggle--on" : ""}`}
          aria-pressed={offline}
          onClick={() => setOffline(!offline)}
        >
          Mod offline
        </button>
      </div>

      <section className="sc-cam" aria-label="Camera">
        {cam === "on" ? (
          <>
            <video ref={videoRef} className="sc-cam__video" playsInline muted />
            <span className="sc-cam__frame" aria-hidden />
            <button type="button" className="sc-cam__stop sc-link" onClick={stopCam}>
              Oprește camera
            </button>
          </>
        ) : (
          <div className="sc-cam__off">
            <button type="button" className="pa-btn pa-btn--free" onClick={startCam}>
              Pornește camera
            </button>
            {cam === "denied" && <p className="sc-note">Camera nu e disponibilă. Lipește codul voucherului mai jos.</p>}
          </div>
        )}

        {result && verdict && (
          <div className={`sc-result ${verdict.ok ? "sc-result--ok" : "sc-result--no"}`} role="status">
            <span className="sc-result__title pulse-display">{verdict.title}</span>
            {verdict.ok && rewardOf(result) && <span className="sc-result__reward">{rewardOf(result)}</span>}
            <span className="sc-result__detail">{result.detail}</span>
          </div>
        )}
      </section>

      <form
        className="sc-manual"
        onSubmit={(e) => {
          e.preventDefault();
          lastRef.current = { code: "", at: 0 };
          void check(manual);
          setManual("");
        }}
      >
        <input
          className="sc-manual__input"
          value={manual}
          onChange={(e) => setManual(e.target.value)}
          placeholder="Lipește codul voucherului"
          aria-label="Codul voucherului"
          autoComplete="off"
          spellCheck={false}
        />
        <button type="submit" className="pa-btn pa-btn--line" disabled={!manual.trim()}>
          Verifică
        </button>
      </form>

      <button
        type="button"
        className="pa-btn pa-btn--line sc-last"
        onClick={async () => {
          const v = (await listVault()).find((x) => x.status === "ready" && x.voucher);
          if (!v) return setLastNote("Nu e niciun voucher nefolosit în Vault-ul din acest browser.");
          setLastNote("");
          lastRef.current = { code: "", at: 0 };
          void check(v.voucher);
        }}
      >
        Scanează ultimul voucher din Vault
      </button>
      {lastNote && <p className="sc-note">{lastNote}</p>}

      <section className="sc-stock" aria-label="Ofertele valabile aici">
        <h2 className="sc-stock__h">Valabile aici</h2>
        {here.length ? (
          here.map((o) => (
            <div key={o.offer_id} className="sc-stock__row">
              <span>{o.title}</span>
              <span className="pulse-num">
                {o.claimed} revendicate, {o.stock} rămase
              </span>
            </div>
          ))
        ) : (
          <p className="sc-note">Nicio ofertă activă pentru {nameOf(zone)} acum.</p>
        )}
      </section>
    </main>
  );
}
