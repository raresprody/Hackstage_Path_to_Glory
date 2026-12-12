"use client";

// Ecranul participantului (/app): Pulse, Zone, Vault.
// Oferta vine din canalul local al command center-ului (pulse-bus, același browser) sau, în demo,
// din datele mock. Când apare web/lib (OPS), sursa ofertelor se schimbă doar în useOfferSource.

import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";
import { ZONES, zone } from "@/components/command-center/festival-map";
import { lastOffer, subscribe, type OfferBroadcast } from "@/components/command-center/pulse-bus";
import type { AppOffer, AppZone, DemoAppOffer } from "@/data/mockPulseData";
import { QrMark, seedOf } from "./codes";
import { DragSheet, type Detent } from "./DragSheet";
import { CloseIcon, OfflineIcon, PulseIcon, VaultIcon, ZoneIcon } from "./icons";
import { OfferTicket } from "./OfferTicket";
import { PulseLogo, PulseWordmark } from "./PulseLogo";
import { PulseMap, type MapLevel } from "./PulseMap";

type Props = {
  credits: number;
  nextReward: { label: string; at_credits: number };
  zones: AppZone[];
  /** zona în care e omul la pornire (id de pe hartă) */
  here: string;
  /** oferta demo; expirarea se calculează când apare */
  demo: DemoAppOffer;
  /** pornește singur oferta demo după câteva secunde, dacă nu vine alta */
  autoDemo?: boolean;
};

type Phase = "idle" | "incoming" | "offer" | "claiming" | "zoomed" | "pending";
type Tab = "pulse" | "zone" | "vault";

const vibrate = (p: number | number[]) => {
  try {
    navigator.vibrate?.(p);
  } catch {
    // unele browsere refuză vibrația fără interacțiune
  }
};

const pad = (n: number) => String(n).padStart(2, "0");
const clockOf = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
};
const TAB_H = 64;
const SPRING = { type: "spring" as const, stiffness: 380, damping: 30 };
const levelVar = (l: MapLevel) => `var(--pulse-${l === "mid" ? "fg-2" : l})`;
const levelOf = (o: number): MapLevel => (o < 0.35 ? "free" : o > 0.75 ? "crowd" : "mid");
const mapIdOf = (wire: string) => ZONES.find((z) => z.simId === wire || z.id === wire)?.id ?? wire;
const codeOf = (id: string) => `PLS-${id.slice(0, 4).toUpperCase()}-${pad(seedOf(id) % 100)}`;

function fromBus(d: OfferBroadcast): AppOffer {
  return {
    offer_id: d.offer_id,
    title: d.title,
    reward_type: d.reward_type,
    from: mapIdOf(d.shown_at),
    to: mapIdOf(d.redeem_at),
    walk_minutes: d.walk_minutes,
    stock: d.stock,
    expires_at_ms: d.expires_at * 1000,
    code: codeOf(d.offer_id),
  };
}

function useNow() {
  const [now, setNow] = useState(0);
  useEffect(() => {
    const first = setTimeout(() => setNow(Date.now()), 0);
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, []);
  return now;
}

export function PulseApp({ credits, nextReward, zones, here: startHere, demo, autoDemo = true }: Props) {
  const demoOffer = useCallback((): AppOffer => {
    const { expires_in_s, ...rest } = demo;
    return { ...rest, expires_at_ms: Date.now() + expires_in_s * 1000 };
  }, [demo]);
  const now = useNow();
  const [tab, setTab] = useState<Tab>("pulse");
  const [phase, setPhase] = useState<Phase>("idle");
  const [offer, setOffer] = useState<AppOffer | null>(null);
  const [voucher, setVoucher] = useState<AppOffer | null>(null);
  const [here, setHere] = useState(startHere);
  const [torn, setTorn] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [vaultNew, setVaultNew] = useState(false);
  const [sheet, setSheet] = useState<string | null>(null);
  const [detent, setDetent] = useState<Detent>("half");
  const [barOpen, setBarOpen] = useState(false);

  const phaseRef = useRef(phase);
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = (fn: () => void, ms: number) => timers.current.push(setTimeout(fn, ms));
  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(() => clearTimers, []);

  const nameOf = useCallback((id: string) => zones.find((z) => z.map_id === id)?.name ?? zone(id).name, [zones]);

  /** o ofertă nouă: inima bate repede, apoi overlay-ul PULSE */
  const incoming = useCallback((o: AppOffer) => {
    if (phaseRef.current === "offer" || phaseRef.current === "claiming") return;
    clearTimers();
    setOffer(o);
    setHere(o.from);
    setTorn(false);
    setTab("pulse");
    setPhase("incoming");
    vibrate([30, 60, 30, 60, 30]);
    later(() => setPhase("offer"), 1300);
  }, []);

  const claim = () => {
    if (phase !== "offer" || !offer) return;
    setPhase("claiming");
    setVoucher(offer);
    later(() => {
      setTorn(true);
      setVaultNew(true);
      vibrate(40);
    }, 500);
    later(() => {
      setLeaving(true);
      setPhase("zoomed");
    }, 1900);
    later(() => setLeaving(false), 2250);
  };

  const notNow = () => phase === "offer" && setPhase("pending");
  const reopen = () => offer && setPhase("offer");
  const back = () => {
    setPhase("idle");
    setOffer(null);
  };

  const reset = () => {
    clearTimers();
    setPhase("idle");
    setOffer(null);
    setVoucher(null);
    setTorn(false);
    setLeaving(false);
    setVaultNew(false);
    setSheet(null);
    setDetent("half");
    setBarOpen(false);
    setTab("pulse");
    setHere(startHere);
  };

  // ofertele lansate din command center (același browser), plus ultima ofertă activă la deschidere
  useEffect(() => {
    const last = lastOffer();
    if (last && last.expires_at * 1000 > Date.now()) incoming(fromBus(last));
    return subscribe((m) => {
      if (m.type === "offer.created") incoming(fromBus(m.data));
      if (m.type === "offer.expired") {
        setOffer((o) => {
          if (!o || o.offer_id !== m.data.offer_id) return o;
          if (phaseRef.current === "offer" || phaseRef.current === "pending" || phaseRef.current === "incoming") setPhase("idle");
          return phaseRef.current === "zoomed" || phaseRef.current === "claiming" ? o : null;
        });
      }
    });
  }, [incoming]);

  // demo: dacă nu vine nimic în 4,5 secunde, pornește oferta din mock
  useEffect(() => {
    if (!autoDemo) return;
    const t = setTimeout(() => phaseRef.current === "idle" && incoming(demoOffer()), 4500);
    return () => clearTimeout(t);
  }, [autoDemo, demoOffer, incoming]);

  // oferta nerevendicată expiră
  const offerRef = useRef(offer);
  useEffect(() => {
    offerRef.current = offer;
  }, [offer]);
  useEffect(() => {
    const t = setInterval(() => {
      const o = offerRef.current;
      const p = phaseRef.current;
      if (o && o.expires_at_ms <= Date.now() && (p === "offer" || p === "pending")) {
        setPhase("idle");
        setOffer(null);
      }
    }, 1000);
    return () => clearInterval(t);
  }, []);

  const clock = offer ? clockOf(offer.expires_at_ms - now) : "";
  const vclock = voucher ? clockOf(voucher.expires_at_ms - now) : "";
  const vExpired = voucher ? now > 0 && voucher.expires_at_ms <= now : false;
  const hereZone = zones.find((z) => z.map_id === here);
  const progress = Math.min(100, Math.round((credits / nextReward.at_credits) * 100));
  const levels = Object.fromEntries(zones.map((z) => [z.map_id, levelOf(z.occupancy)]));
  const zoomed = phase === "zoomed" && voucher;

  const sheetZone = sheet ? zones.find((z) => z.map_id === sheet) : undefined;
  const openZone = (id: string) => {
    setSheet(id);
    setDetent("half");
    vibrate(10);
  };
  const showLive = !!voucher && !vExpired && tab !== "vault" && !(tab === "pulse" && (phase === "zoomed" || phase === "claiming"));

  const openTab = (t: Tab) => {
    setTab(t);
    if (t === "vault") setVaultNew(false);
  };

  return (
    <div className="pa-page">
      <div className="pa-side">
        <h1 className="pulse-display">
          Ecranul <span className="pulse-accent text-free">Pulse</span>
        </h1>
        <button type="button" className="pa-btn pa-btn--pop" onClick={() => (phase === "zoomed" ? (reset(), incoming(demoOffer())) : incoming(demoOffer()))}>
          Trimite o ofertă acum
        </button>
        <button type="button" className="pa-btn pa-btn--line" onClick={reset}>
          Reset
        </button>
      </div>

      <div className="pa-phone">
        <div className="pa-shell">
          <header className="pa-top">
            <PulseLogo />
            <span className="pa-fr" aria-label={`${credits} credite`}>
              {credits}
            </span>
          </header>
          <div className="pa-prog">
            <div className="pa-bar" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
              <i style={{ width: `${progress}%` }} />
            </div>
            <span className="pa-fr">
              {nextReward.at_credits - credits} până la {nextReward.label}
            </span>
          </div>
          <AnimatePresence initial={false}>
            {showLive && voucher && (
              <motion.button
                key="live"
                type="button"
                className="pa-live"
                onClick={() => openTab("vault")}
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={SPRING}
                aria-label={`Voucher activ: ${voucher.title}, la ${nameOf(voucher.to)}, expiră în ${vclock}. Deschide Vault.`}
              >
                <span className="pa-live__in">
                  <span className="pa-live__dot" />
                  <b>{voucher.title}</b>
                  <span className="pa-live__where">{nameOf(voucher.to)}</span>
                  <span className="pa-live__clock">{vclock}</span>
                </span>
              </motion.button>
            )}
          </AnimatePresence>

          {tab === "pulse" && (
            <section className="pa-panel" aria-label="Pulse">
              <PulseMap
                variant="pulse"
                here={here}
                focus={zoomed ? { from: voucher.from, to: voucher.to, label: `${nameOf(voucher.to).toUpperCase()} · ${voucher.walk_minutes} MIN` } : null}
              />

              {!zoomed && (
                <>
                  <div className="pa-here">
                    <b>{nameOf(here)}</b>
                    {hereZone && (
                      <span className="pa-fr">
                        {hereZone.queue_minutes}
                        <small>min coadă</small>
                      </span>
                    )}
                  </div>
                  <div className="pa-heart" data-fast={phase === "incoming"} data-gone={phase === "offer" || phase === "claiming"}>
                    <span className="pa-heart__ring" />
                    <span className="pa-heart__core">
                      <PulseIcon />
                    </span>
                  </div>
                  {phase === "idle" && <p className="pa-waiting">Te anunțăm când se eliberează ceva lângă tine.</p>}
                  {phase === "pending" && offer && (
                    <button type="button" className="pa-pass pa-pass--pop pa-pending" onClick={reopen}>
                      Ofertă activă · {clock}
                    </button>
                  )}
                </>
              )}

              {offer && (phase === "offer" || phase === "claiming" || leaving) && (
                <div className="pa-offer" role="dialog" aria-label="Ofertă nouă" data-leaving={leaving}>
                  {phase === "offer" ? (
                    <>
                      <div className="pa-burst">
                        <i />
                        <i />
                        <i />
                      </div>
                      <PulseWordmark className="pa-bigpw" drawLine />
                      <div className="pa-oc">
                        <span className="pa-pass pa-pass--pop">Ofertă 15 min</span>
                        <p className="pulse-display pa-oc__deal">{offer.title}</p>
                        <p className="pa-oc__where">
                          <span className="pa-dot pa-dot--free" />
                          La {nameOf(offer.to)}, {offer.walk_minutes} min de mers
                        </p>
                        <span className="pa-fr pa-fr--clock pa-fr--pop">{clock}</span>
                        <button type="button" className="pa-btn pa-btn--pop pa-btn--wide" onClick={claim}>
                          Revendică voucherul
                        </button>
                        <button type="button" className="pa-btn pa-btn--text" onClick={notNow}>
                          Nu acum
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="pa-tkstage">
                      <motion.div
                        style={{ width: "100%" }}
                        initial={{ y: 80, scale: 0.9, rotate: -3, opacity: 0 }}
                        animate={{ y: 0, scale: 1, rotate: 0, opacity: 1 }}
                        transition={{ type: "spring", stiffness: 300, damping: 22 }}
                      >
                      <OfferTicket
                        title={offer.title}
                        fromName={nameOf(offer.from)}
                        toName={nameOf(offer.to)}
                        walk={offer.walk_minutes}
                        clock={clock}
                        code={offer.code}
                        torn={torn}
                      />
                      </motion.div>
                      <motion.span
                        className="pa-pass pa-pass--free"
                        initial={false}
                        animate={torn ? { scale: [0.6, 1.12, 1], opacity: 1 } : { scale: 0.6, opacity: 0 }}
                        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                      >
                        Salvat în Vault
                      </motion.span>
                    </div>
                  )}
                </div>
              )}

              {zoomed && !leaving && (
                <motion.div className="pa-go" initial={{ y: 200 }} animate={{ y: 0 }} transition={{ ...SPRING, delay: 0.7 }}>
                  <div className="pa-go__row">
                    <h3>Mergi la {nameOf(voucher.to)}</h3>
                    <span className="pa-fr pa-fr--clock pa-fr--pop">{vclock}</span>
                  </div>
                  <p className="pa-go__meta">
                    <span className="pa-dot pa-dot--free" />
                    {voucher.walk_minutes} min de mers, {voucher.title}
                  </p>
                  <div className="pa-go__acts">
                    <button type="button" className="pa-btn pa-btn--free" onClick={() => openTab("vault")}>
                      Deschide QR în Vault
                    </button>
                    <button type="button" className="pa-btn pa-btn--line pa-go__x" aria-label="Înapoi la hartă" onClick={back}>
                      <CloseIcon width={20} height={20} />
                    </button>
                  </div>
                </motion.div>
              )}
            </section>
          )}

          {tab === "zone" && (
            <section className="pa-panel" aria-label="Zone">
              <PulseMap variant="zones" here={here} levels={levels} onZone={openZone} selected={sheet} />
              <DragSheet detent={detent} onDetent={setDetent} bottomInset={TAB_H} label={sheetZone ? sheetZone.name : "Zone"}>
                {sheetZone ? (
                  <ZoneDetail
                    zone={sheetZone}
                    isHere={sheetZone.map_id === here}
                    offer={offer && sheetZone.map_id === offer.to && phase !== "idle" ? offer : null}
                    onOffer={() => {
                      setSheet(null);
                      setTab("pulse");
                      if (phase === "pending") reopen();
                    }}
                    onBack={() => {
                      setSheet(null);
                      setDetent("half");
                    }}
                  />
                ) : (
                  <>
                    <h2 className="pulse-display pa-dsheet__title">Zone</h2>
                    <div className="pa-zlist">
                      {zones.map((z) => {
                        const lvl = levelOf(z.occupancy);
                        return (
                          <button type="button" key={z.map_id} onClick={() => openZone(z.map_id)}>
                            <b>
                              <span className={`pa-dot pa-dot--${lvl}`} />
                              {z.name}
                            </b>
                            <span className="pa-m" style={{ color: levelVar(lvl) }}>
                              {z.queue_minutes} min
                            </span>
                            <span className="pa-bar">
                              <i style={{ width: `${Math.round(z.occupancy * 100)}%`, background: levelVar(lvl) }} />
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </DragSheet>
            </section>
          )}

          {tab === "vault" && (
            <section className="pa-panel" aria-label="Vault">
              <div className="pa-scroll">
                <h2 className="pulse-display">Vault</h2>
                {voucher ? (
                  <motion.article
                    className="pa-wpass"
                    initial={{ y: 40, opacity: 0, scale: 0.96 }}
                    animate={{ y: 0, opacity: 1, scale: 1 }}
                    transition={SPRING}
                  >
                    <header className="pa-wpass__head">
                      <span className="pa-wpass__brand">Nibiru Pulse</span>
                      <span className="pa-pass pa-pass--ink">{vExpired ? "Expirat" : "Valid"}</span>
                    </header>
                    <p className="pa-wpass__t">{voucher.title}</p>
                    <dl className="pa-wpass__rows">
                      <div>
                        <dt>Unde</dt>
                        <dd>{nameOf(voucher.to)}</dd>
                      </div>
                      <div>
                        <dt>Expiră în</dt>
                        <dd className="pa-wpass__mono">{vclock}</dd>
                      </div>
                      <div>
                        <dt>Cod</dt>
                        <dd className="pa-wpass__mono">{voucher.code}</dd>
                      </div>
                    </dl>
                    <button
                      type="button"
                      className="pa-wpass__qr"
                      onClick={() => setBarOpen(true)}
                      disabled={vExpired}
                      aria-label="Mărește QR pentru barman"
                    >
                      <QrMark seed={seedOf(voucher.code)} label={`Voucher ${voucher.code}`} />
                    </button>
                    <p className="pa-offline">
                      <OfflineIcon />
                      Valid și fără semnal
                    </p>
                    <button type="button" className="pa-btn pa-btn--ink pa-btn--wide" onClick={() => setBarOpen(true)} disabled={vExpired}>
                      Mărește QR pentru barman
                    </button>
                  </motion.article>
                ) : (
                  <p className="pa-empty">Încă nu ai vouchere. Când apare o ofertă lângă tine, o revendici din ecranul Pulse și ajunge aici.</p>
                )}
              </div>
            </section>
          )}

          <nav className="pa-tabbar" role="tablist">
            {(
              [
                ["pulse", "Pulse", PulseIcon],
                ["zone", "Zone", ZoneIcon],
                ["vault", "Vault", VaultIcon],
              ] as const
            ).map(([id, label, Icon]) => (
              <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => openTab(id)}>
                {id === "vault" && vaultNew && (
                  <motion.span className="pa-tabbar__badge" initial={{ scale: 0 }} animate={{ scale: [0, 1.5, 1] }} transition={{ duration: 0.4 }} />
                )}
                <Icon />
                {label}
              </button>
            ))}
          </nav>

          {barOpen && voucher && (
            <div className="pa-barscr" role="dialog" aria-label="Voucher pentru barman">
              <QrMark seed={seedOf(voucher.code)} label={`Voucher ${voucher.code}`} />
              <p className="pa-code">{voucher.code}</p>
              <p className="pa-offline">
                <OfflineIcon />
                Valid și fără semnal
              </p>
              <button type="button" className="pa-btn pa-btn--ink" onClick={() => setBarOpen(false)}>
                Închide
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ZoneDetail({
  zone: z,
  isHere,
  offer,
  onOffer,
  onBack,
}: {
  zone: AppZone;
  isHere: boolean;
  offer: AppOffer | null;
  onOffer: () => void;
  onBack: () => void;
}) {
  const lvl = levelOf(z.occupancy);
  return (
    <div className="pa-zdetail">
      <h3>{z.name}</h3>
      <div className="pa-sheet__row">
        <span className="pa-fr" style={{ color: levelVar(lvl) }}>
          {z.queue_minutes}
          <small>min</small>
        </span>
        {isHere ? "Ești aici" : "coadă acum"}
      </div>
      <span className="pa-bar">
        <i style={{ width: `${Math.round(z.occupancy * 100)}%`, background: levelVar(lvl) }} />
      </span>
      {offer ? (
        <>
          <span className="pa-pass pa-pass--pop" style={{ alignSelf: "flex-start" }}>
            {offer.title}
          </span>
          <button type="button" className="pa-btn pa-btn--pop" onClick={onOffer}>
            Vezi oferta
          </button>
        </>
      ) : (
        <p style={{ fontSize: 17, color: "var(--pulse-fg-2)" }}>Nicio ofertă acum în zona asta.</p>
      )}
      <button type="button" className="pa-btn pa-btn--line" onClick={onBack}>
        Toate zonele
      </button>
    </div>
  );
}
