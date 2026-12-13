"use client";

// Turul de 3 minute pentru juriu: în stânga pasul (ce spui, ce apeși), în dreapta ecranul real, live.
// Ecranele rămân deschise după prima vizită, deci voucherul din /app ajunge în /scanner
// și cifrele din command center urcă pe canalul local.

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { createOffer, getState, listVault, type Offer } from "@/lib";
import { admin } from "@/components/command-center/useFestival";
import { PulseLogo } from "@/components/pulse/PulseLogo";

type Screen = { src: string; kind: "desktop" | "phone" };
type Step = { id: string; screen: Screen; seconds: number; title: string; say: string; tap: string[] };

const HOME: Screen = { src: "/", kind: "desktop" };
const CC: Screen = { src: "/command-center", kind: "desktop" };
const DISPLAY: Screen = { src: "/display/mainstage", kind: "desktop" };
const APP: Screen = { src: "/app", kind: "phone" };
const SCANNER: Screen = { src: "/scanner", kind: "phone" };
const SCREENS = [HOME, CC, DISPLAY, APP, SCANNER];

const STEPS: Step[] = [
  {
    id: "problema",
    screen: HOME,
    seconds: 20,
    title: "Nimeni nu vine la festival ca să stea la coadă",
    say: "La headliner, coada la barul de lângă scenă ajunge la un sfert de oră. Mulți renunță și nu mai cumpără nimic, iar barul de alături e pe jumătate gol.",
    tap: ["Arată banda cu cozile live de sub titlu."],
  },
  {
    id: "command-center",
    screen: CC,
    seconds: 25,
    title: "Organizatorul vede tot festivalul",
    say: "Harta e live: magenta înseamnă coadă, verde înseamnă loc liber. Modelul prezice coada cu 15 minute înainte, iar autopilotul lansează singur oferta spre zona liberă.",
    tap: ["Apasă „Simulează coada de la headliner” pe hartă.", "Arată cardul „Ce vede fanul acum” și punctele galbene de pe hartă."],
  },
  {
    id: "display",
    screen: DISPLAY,
    seconds: 20,
    title: "Ecranul de lângă coadă",
    say: "Oferta apare lângă coadă, dar se folosește doar la barul liber. Stocul e cât încape acolo, deci nu mutăm coada dintr-un loc în altul.",
    tap: ["Arată coada de aici, oferta și QR-ul."],
  },
  {
    id: "app",
    screen: APP,
    seconds: 25,
    title: "Fanul revendică din coadă",
    say: "Omul scanează QR-ul și oferta e pe telefon. Voucherul e semnat de server și rămâne valid și fără semnal.",
    tap: ["Apasă „Revendică voucherul”.", "Deschide Vault și arată voucherul.", "Dacă scrie că oferta s-a terminat: „Ofertă nouă pe telefon”."],
  },
  {
    id: "scanner",
    screen: SCANNER,
    seconds: 30,
    title: "Barmanul validează fără internet",
    say: "Scanner-ul are doar cheia publică, deci verifică semnătura pe loc, fără rețea. Un scanner furat nu poate crea vouchere, iar un voucher se folosește o singură dată.",
    tap: ["Apasă „Mod offline”.", "Apasă „Scanează ultimul voucher din Vault”: Valid.", "Apasă încă o dată: Deja folosit."],
  },
  {
    id: "quests",
    screen: APP,
    seconds: 25,
    title: "Challenge-urile umplu zonele goale",
    say: "Fanii filmează challenge-uri în zonele libere și primesc credite. Clipurile lor sunt reclamă pe care festivalul nu o mai plătește.",
    tap: ["Deschide tab-ul Quests și alege un challenge.", "„Trimite clipul”, apoi „Completează un link demo” și trimite."],
  },
  {
    id: "rezultate",
    screen: CC,
    seconds: 25,
    title: "Ce câștigă organizatorul",
    say: "Cifrele au urcat: vânzarea de la bar și clipul trimis. Pe 10 seri simulate, Pulse salvează 86.324 lei pe seară, iar prognoza greșește cu 0,76 minute, față de 1,28 cu programul.",
    tap: ["Arată KPI-urile de sus.", "Apasă „Ce a învățat AI-ul”."],
  },
  {
    id: "final",
    screen: HOME,
    seconds: 10,
    title: "Atenție transformată în încasări",
    say: "Cu Nibiru Pulse, publicul face promovare organică prin clipurile lui, iar AI-ul nostru transformă acea atenție în flux echilibrat și încasări reale în tot festivalul, chiar și fără semnal.",
    tap: ["Lasă pagina proiectului pe ecran."],
  },
];

const VOUCHER_TTL = 20 * 60; // expires_at = sfârșitul ofertei + 20 de minute de valabilitate a voucherului
const TOTAL = STEPS.reduce((s, x) => s + x.seconds, 0);
const pad = (n: number) => String(n).padStart(2, "0");
const clock = (s: number) => `${Math.floor(s / 60)}:${pad(Math.floor(s) % 60)}`;

/** iframe la mărimea reală a ecranului, scalat cât să încapă; telefonul stă într-un cadru de iPhone */
// iPhone de 6,1": ecran 390 x 844, ramă de 12 px; bara de stare și zona de jos sunt desenate de cadru
const PHONE = { screenW: 390, screenH: 844, bezel: 12, status: 50, home: 30, side: 4 };
const DEVICE_W = PHONE.screenW + 2 * PHONE.bezel + 2 * PHONE.side;
const DEVICE_H = PHONE.screenH + 2 * PHONE.bezel;

function StatusBar() {
  const [time, setTime] = useState("");
  useEffect(() => {
    const tick = () => setTime(new Date().toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit" }));
    tick();
    const t = setInterval(tick, 10_000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="tr-ios__status" aria-hidden>
      <span className="tr-ios__time">{time}</span>
      <span className="tr-ios__island" />
      <span className="tr-ios__icons">
        <svg viewBox="0 0 18 12" width="18" height="12">
          <rect x="0" y="8" width="3" height="4" rx="1" fill="currentColor" />
          <rect x="5" y="5.5" width="3" height="6.5" rx="1" fill="currentColor" />
          <rect x="10" y="3" width="3" height="9" rx="1" fill="currentColor" />
          <rect x="15" y="0" width="3" height="12" rx="1" fill="currentColor" />
        </svg>
        <svg viewBox="0 0 16 12" width="16" height="12">
          <path d="M8 11.5 5.6 9a3.4 3.4 0 0 1 4.8 0L8 11.5Zm-4.2-4.3L2.4 5.8a8 8 0 0 1 11.2 0l-1.4 1.4a6 6 0 0 0-8.4 0ZM.6 4 0 3.4a11.3 11.3 0 0 1 16 0L15.4 4A10.5 10.5 0 0 0 .6 4Z" fill="currentColor" />
        </svg>
        <svg viewBox="0 0 27 12" width="27" height="12">
          <rect x="0.5" y="0.5" width="23" height="11" rx="3" fill="none" stroke="currentColor" opacity="0.5" />
          <rect x="2" y="2" width="17" height="8" rx="1.6" fill="currentColor" />
          <rect x="24.5" y="4" width="1.8" height="4" rx="0.9" fill="currentColor" opacity="0.5" />
        </svg>
      </span>
    </div>
  );
}

function Frame({ screen, visible, version, src }: { screen: Screen; visible: boolean; version: number; src?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);
  const phone = screen.kind === "phone";
  const w = phone ? DEVICE_W : 1440;
  const h = phone ? DEVICE_H : 900;
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setScale(Math.min(el.clientWidth / w, el.clientHeight / h));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [w, h]);
  const iframe = (iw: number, ih: number) => (
    <iframe key={version} src={src ?? screen.src} title={screen.src} style={{ width: iw, height: ih }} allow="camera; clipboard-write" />
  );
  return (
    <div ref={box} className="tr-stage__box" hidden={!visible}>
      {phone ? (
        <div className="tr-ios-fit" style={{ width: w * scale, height: h * scale }}>
          <div className="tr-ios" style={{ width: w, height: h, transform: `scale(${scale})` }}>
            <span className="tr-ios__btn tr-ios__btn--action" />
            <span className="tr-ios__btn tr-ios__btn--up" />
            <span className="tr-ios__btn tr-ios__btn--down" />
            <span className="tr-ios__btn tr-ios__btn--power" />
            <div className="tr-ios__body">
              <div className="tr-ios__screen">
                <StatusBar />
                {iframe(PHONE.screenW, PHONE.screenH - PHONE.status - PHONE.home)}
                <div className="tr-ios__home" aria-hidden>
                  <span />
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="tr-frame" style={{ width: w * scale, height: h * scale }}>
          <div style={{ width: w, height: h, transform: `scale(${scale})`, transformOrigin: "0 0" }}>{iframe(w, h)}</div>
        </div>
      )}
    </div>
  );
}

export function Tour() {
  const [i, setI] = useState(0);
  const [mounted, setMounted] = useState<Set<string>>(() => new Set([HOME.src, CC.src]));
  const [versions, setVersions] = useState<Record<string, number>>({});
  const [appSrc, setAppSrc] = useState<string | undefined>();
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const step = STEPS[i];

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);

  // la scanner: zona se ia din ultimul voucher din Vault, ca să iasă Valid și nu Altă zonă
  const prepareScanner = useCallback(async () => {
    const v = (await listVault()).find((x) => x.status === "ready" && x.redeem_at);
    const before = localStorage.getItem("pulse:scanner-zone");
    // fără voucher: tot alegem o zonă, ca scanner-ul să nu rămână pe ecranul de alegere
    const zone = v?.redeem_at ?? before ?? "south_bar";
    if (zone !== before) {
      localStorage.setItem("pulse:scanner-zone", zone);
      setVersions((x) => ({ ...x, [SCANNER.src]: (x[SCANNER.src] ?? 0) + 1 }));
    }
  }, []);

  // o ofertă stă deschisă ~90 s reale; luăm una care mai are cel puțin 40 s, altfel lansăm una nouă
  const [offerNote, setOfferNote] = useState("");
  const freshOffer = useCallback(async () => {
    try {
      const st = await getState();
      const left = (o: Offer) => o.expires_at - VOUCHER_TTL - st.now;
      const open = st.offers.filter((o) => o.stock > 5 && left(o) >= 40).sort((a, b) => Number(b.shown_at === "mainstage") - Number(a.shown_at === "mainstage") || left(b) - left(a));
      let o: Offer | undefined = open[0];
      if (!o) {
        setOfferNote("Lansez o ofertă nouă pentru telefon…");
        const to = [...st.zones].sort((a, b) => a.occupancy - b.occupancy)[0]?.id;
        if (to) o = await admin(() => createOffer({ redeem_at: to, reward_type: "softdrink", limit: 150 }));
      }
      setOfferNote("");
      if (!o) return;
      setAppSrc(`${APP.src}#o=${o.payload}`);
      setVersions((x) => ({ ...x, [APP.src]: (x[APP.src] ?? 0) + 1 }));
    } catch {
      setOfferNote("");
      /* fără backend sau fără token: telefonul arată oferta lui */
    }
  }, []);

  const go = useCallback(
    (n: number) => {
      const k = Math.max(0, Math.min(STEPS.length - 1, n));
      const next = STEPS[k];
      const after = STEPS[k + 1];
      setStartedAt((s) => s ?? Date.now());
      setMounted((m) => new Set([...m, next.screen.src, ...(after ? [after.screen.src] : [])].filter((src) => src !== SCANNER.src || next.screen === SCANNER || m.has(src))));
      if (next.screen === SCANNER) void prepareScanner();
      // telefonul primește oferta de pe display ca după scanarea QR-ului: oferta semnată în link
      if (next.id === "app") void freshOffer();
      setI(k);
    },
    [prepareScanner, freshOffer],
  );

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const d = e.key === "ArrowRight" || e.key === "PageDown" ? 1 : e.key === "ArrowLeft" || e.key === "PageUp" ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      go(i + d);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [go, i]);

  const elapsed = startedAt && now ? (now - startedAt) / 1000 : 0;
  const budget = STEPS.slice(0, i + 1).reduce((s, x) => s + x.seconds, 0);
  const late = elapsed > budget;

  return (
    <div className="tr">
      <aside className="tr-side">
        <div className="tr-top">
          <PulseLogo />
          <button
            type="button"
            className={`tr-clock pulse-num ${elapsed > TOTAL ? "tr-clock--over" : ""}`}
            onClick={() => setStartedAt(Date.now())}
            title="Repornește ceasul"
          >
            {clock(elapsed)} / {clock(TOTAL)}
          </button>
        </div>

        <ol className="tr-steps" aria-label="Pașii turului">
          {STEPS.map((s, k) => (
            <li key={s.id}>
              <button type="button" aria-current={k === i ? "step" : undefined} className={k < i ? "is-done" : ""} onClick={() => go(k)} aria-label={s.title} />
            </li>
          ))}
        </ol>

        <h2 className="tr-title pulse-display">{step.title}</h2>

        <section className="tr-block">
          <h3>Spune</h3>
          <p>{step.say}</p>
        </section>

        <section className="tr-block">
          <h3>Apasă în ecran</h3>
          <ul>
            {step.tap.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </section>

        {step.id === "app" && (
          <button type="button" className="pa-btn pa-btn--line" onClick={() => void freshOffer()}>
            Ofertă nouă pe telefon
          </button>
        )}
        {offerNote && <p className="tr-note">{offerNote}</p>}

        <div className="tr-foot">
          <span className={`tr-budget pulse-num ${late ? "tr-budget--late" : ""}`}>
            {i + 1} / {STEPS.length} · până la {clock(budget)}
          </span>
          <div className="tr-nav">
            <button type="button" className="pa-btn pa-btn--line" onClick={() => go(i - 1)} disabled={i === 0}>
              Înapoi
            </button>
            <button type="button" className="pa-btn pa-btn--free" onClick={() => go(i + 1)} disabled={i === STEPS.length - 1}>
              Pasul următor
            </button>
          </div>
          <Link href={step.screen.src} target="_blank" className="tr-open">
            Deschide ecranul într-un tab nou
          </Link>
        </div>
      </aside>

      <main className="tr-stage">
        {SCREENS.filter((s) => mounted.has(s.src)).map((s) => (
          <Frame key={s.src} screen={s} visible={s === step.screen} version={versions[s.src] ?? 0} src={s === APP ? appSrc : undefined} />
        ))}
      </main>
    </div>
  );
}
