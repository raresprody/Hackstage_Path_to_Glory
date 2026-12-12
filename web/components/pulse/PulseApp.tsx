"use client";

// Ecranul participantului (/app): Pulse, Zone, Vault.
// Primește prin props oferta live, challenge-urile active și Vault-ul (din web/lib sau din mock).
// Ofertele din command center-ul local (pulse-bus, același browser) intră și ele.

import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";
import { ZONES, walkMinutes, zone } from "@/components/command-center/festival-map";
import { lastOffer, subscribe, type ChallengeBroadcast, type OfferBroadcast } from "@/components/command-center/pulse-bus";
import type { AppChallenge, AppOffer, AppZone, DemoAppChallenge, DemoAppOffer, VaultEntry } from "@/data/mockPulseData";
import { QrMark, seedOf } from "./codes";
import { DragSheet, type Detent } from "./DragSheet";
import { AssistIcon, ChallengeIcon, CloseIcon, OfflineIcon, PulseIcon, VaultIcon, ZoneIcon } from "./icons";
import { OfferTicket } from "./OfferTicket";
import { PulseLogo, PulseWordmark } from "./PulseLogo";
import { PulseMap, type MapLevel } from "./PulseMap";

export type ClaimResult = "ok" | "soldout" | "error";
export type ClipResult = { ok: true; demo?: boolean } | { ok: false; message: string };

type Props = {
  credits: number;
  nextReward: { label: string; at_credits: number };
  zones: AppZone[];
  /** zona în care e omul la pornire (id de pe hartă) */
  here: string;
  /** oferta pentru coada în care stă omul; null = niciuna */
  liveOffer?: AppOffer | null;
  /** challenge-urile active */
  challenges?: AppChallenge[];
  /** voucherele și premiile salvate pe telefon */
  vault?: VaultEntry[];
  /** revendicarea pe server; lipsă = voucher local (demo) */
  onClaim?: (o: AppOffer) => Promise<ClaimResult>;
  onSubmitClip?: (c: AppChallenge, url: string, handle: string) => Promise<ClipResult>;
  /** oferta și challenge-ul demo, pentru butoanele de demo */
  demo: DemoAppOffer;
  demoChallenge: DemoAppChallenge;
  /** pornește singur oferta demo după câteva secunde, dacă nu vine alta */
  autoDemo?: boolean;
};

type Phase = "idle" | "incoming" | "offer" | "claiming" | "zoomed" | "pending";
type Tab = "pulse" | "zone" | "quests" | "vault";
type Item = { kind: "offer"; offer: AppOffer } | { kind: "challenge"; ch: AppChallenge };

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
/** creditele primite când accepți un challenge */
const ACCEPT_CREDITS = 50;
const filming = () => typeof location !== "undefined" && new URLSearchParams(location.search).has("film");

/** cifra urcă în ~700 ms până la valoarea nouă */
function Rolling({ value }: { value: number }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / 700);
      const v = Math.round(a + (value - a) * (1 - Math.pow(1 - k, 3)));
      setShown(v);
      from.current = v;
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{shown}</>;
}

const SPRING = { type: "spring" as const, stiffness: 380, damping: 30 };
const levelVar = (l: MapLevel) => `var(--pulse-${l === "mid" ? "fg-2" : l})`;
const levelOf = (o: number): MapLevel => (o < 0.35 ? "free" : o > 0.75 ? "crowd" : "mid");
const mapIdOf = (wire: string) => ZONES.find((z) => z.simId === wire || z.id === wire)?.id ?? wire;
const codeOf = (id: string) => `PLS-${id.slice(0, 4).toUpperCase()}-${pad(seedOf(id) % 100)}`;
const idOf = (i: Item) => (i.kind === "offer" ? i.offer.offer_id : i.ch.quest_id);
const toOf = (i: Item) => (i.kind === "offer" ? i.offer.to : i.ch.zone);
const expiresOf = (i: Item) => (i.kind === "offer" ? i.offer.expires_at_ms : i.ch.expires_at_ms);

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

function challengeFromBus(d: ChallengeBroadcast): AppChallenge {
  return {
    quest_id: d.quest_id,
    title: d.title,
    prompt: d.prompt,
    hashtag: d.hashtag,
    host: d.host,
    zone: mapIdOf(d.zone),
    reward_label: d.reward_label,
    reward_type: d.reward_type,
    slots_left: d.slots,
    expires_at_ms: d.expires_at * 1000,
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

export function PulseApp(props: Props) {
  const { credits, nextReward, zones, here: startHere, liveOffer = null, challenges = [], vault = [], onClaim, onSubmitClip, demo, demoChallenge, autoDemo = true } = props;

  const demoOffer = useCallback((): AppOffer => {
    const { expires_in_s, ...rest } = demo;
    return { ...rest, offer_id: `${rest.offer_id.slice(0, 4)}${Date.now().toString(36).slice(-4)}`, expires_at_ms: Date.now() + expires_in_s * 1000 };
  }, [demo]);
  const makeDemoChallenge = useCallback((): AppChallenge => {
    const { expires_in_s, ...rest } = demoChallenge;
    return { ...rest, quest_id: `${rest.quest_id.slice(0, 4)}${Date.now().toString(36).slice(-4)}`, expires_at_ms: Date.now() + expires_in_s * 1000 };
  }, [demoChallenge]);

  const now = useNow();
  const [tab, setTab] = useState<Tab>("pulse");
  const [phase, setPhase] = useState<Phase>("idle");
  const [item, setItem] = useState<Item | null>(null);
  const [active, setActive] = useState<Item | null>(null);
  const [localVault, setLocalVault] = useState<VaultEntry[]>([]);
  const [localChallenges, setLocalChallenges] = useState<AppChallenge[]>([]);
  const [sent, setSent] = useState<Record<string, true>>({});
  const [accepted, setAccepted] = useState<Record<string, true>>({});
  const [bonus, setBonus] = useState(0);
  const [here, setHere] = useState(startHere);
  const [torn, setTorn] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [vaultNew, setVaultNew] = useState(false);
  const [sheet, setSheet] = useState<string | null>(null);
  const [detent, setDetent] = useState<Detent>("peek");
  const [barFor, setBarFor] = useState<VaultEntry | null>(null);
  const [openPass, setOpenPass] = useState<string | null>(null);
  const [clipFor, setClipFor] = useState<AppChallenge | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const phaseRef = useRef(phase);
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  const seen = useRef(new Set<string>());
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = (fn: () => void, ms: number) => timers.current.push(setTimeout(fn, ms));
  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(() => clearTimers, []);

  const nameOf = useCallback((id: string) => zones.find((z) => z.map_id === id)?.name ?? zone(id).name, [zones]);
  const say = (text: string) => {
    setToast(text);
    setTimeout(() => setToast((t) => (t === text ? null : t)), 3600);
  };

  /** o ofertă sau un challenge nou: inima bate repede, apoi overlay-ul */
  const incoming = useCallback((next: Item) => {
    const p = phaseRef.current;
    if (p === "offer" || p === "claiming" || p === "incoming") return false;
    seen.current.add(idOf(next));
    clearTimers();
    setItem(next);
    if (next.kind === "offer") setHere(next.offer.from);
    setTorn(false);
    setLeaving(false);
    setTab("pulse");
    setPhase("incoming");
    vibrate(next.kind === "offer" ? [30, 60, 30, 60, 30] : [20, 40, 20]);
    later(() => setPhase("offer"), 1300);
    return true;
  }, []);

  const addLocalVoucher = (o: AppOffer) =>
    setLocalVault((v) => [
      { id: o.offer_id, kind: "offer", title: o.title, to: o.to, code: o.code, expires_at_ms: o.expires_at_ms, status: "ready", qr: o.code },
      ...v.filter((x) => x.id !== o.offer_id),
    ]);

  const claim = async () => {
    if (phase !== "offer" || item?.kind !== "offer") return;
    const o = item.offer;
    setPhase("claiming");
    const res = onClaim ? await onClaim(o).catch((): ClaimResult => "error") : "ok";
    if (res === "soldout") {
      say("S-a terminat stocul. Te anunțăm la următoarea ofertă.");
      setPhase("idle");
      setItem(null);
      return;
    }
    if (res === "error" || !onClaim) addLocalVoucher(o);
    setOpenPass(o.offer_id);
    setActive(item);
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

  const accept = () => {
    if (phase !== "offer" || item?.kind !== "challenge") return;
    vibrate(30);
    setActive(item);
    setAccepted((a) => ({ ...a, [item.ch.quest_id]: true }));
    setBonus((b) => b + ACCEPT_CREDITS);
    setLeaving(true);
    setPhase("zoomed");
    later(() => setLeaving(false), 350);
  };

  const notNow = () => phase === "offer" && setPhase("pending");
  const reopen = () => item && setPhase("offer");
  const back = () => {
    setPhase("idle");
    setItem(null);
  };

  const reset = () => {
    clearTimers();
    seen.current.clear();
    setPhase("idle");
    setItem(null);
    setActive(null);
    setLocalVault([]);
    setLocalChallenges([]);
    setSent({});
    setAccepted({});
    setBonus(0);
    setTorn(false);
    setLeaving(false);
    setVaultNew(false);
    setSheet(null);
    setDetent("half");
    setBarFor(null);
    setOpenPass(null);
    setClipFor(null);
    setTab("pulse");
    setHere(startHere);
  };

  const sendDemoChallenge = () => {
    const c = makeDemoChallenge();
    setLocalChallenges((l) => [c, ...l]);
    if (phaseRef.current === "zoomed" || phaseRef.current === "pending") setPhase("idle");
    phaseRef.current = "idle";
    incoming({ kind: "challenge", ch: c });
  };

  const submitClip = async (c: AppChallenge, url: string, handle: string) => {
    const res: ClipResult = onSubmitClip ? await onSubmitClip(c, url, handle) : { ok: true, demo: true };
    if (!res.ok) return res;
    setSent((s) => ({ ...s, [c.quest_id]: true }));
    setClipFor(null);
    say("Clip trimis. Premiul ajunge în Vault după aprobare.");
    if (res.demo) {
      // demo: aprobarea vine după câteva secunde, ca la moderarea reală
      later(() => {
        setLocalVault((v) => [
          { id: c.quest_id, kind: "quest", title: c.reward_label, to: c.zone, code: codeOf(c.quest_id), expires_at_ms: null, status: "ready", qr: codeOf(c.quest_id) },
          ...v.filter((x) => x.id !== c.quest_id),
        ]);
        setOpenPass(c.quest_id);
        setVaultNew(true);
        vibrate([30, 40, 30]);
        say(`Clip aprobat. ${c.reward_label} e în Vault.`);
      }, 4000);
    }
    return res;
  };

  // ofertele din command center-ul local (același browser)
  useEffect(() => {
    const last = lastOffer();
    const first = last && last.expires_at * 1000 > Date.now() ? setTimeout(() => incoming({ kind: "offer", offer: fromBus(last) }), 0) : undefined;
    const off = subscribe((m) => {
      if (m.type === "offer.created") incoming({ kind: "offer", offer: fromBus(m.data) });
      if (m.type === "quest.created") {
        const c = challengeFromBus(m.data);
        setLocalChallenges((l) => [c, ...l.filter((x) => x.quest_id !== c.quest_id)]);
        if (phaseRef.current === "zoomed" || phaseRef.current === "pending") phaseRef.current = "idle";
        incoming({ kind: "challenge", ch: c });
      }
      if (m.type === "quest.expired") {
        setLocalChallenges((l) => l.filter((x) => x.quest_id !== m.data.quest_id));
        const p = phaseRef.current;
        if (p === "offer" || p === "pending" || p === "incoming") {
          setItem((it) => {
            if (!it || idOf(it) !== m.data.quest_id) return it;
            setPhase("idle");
            return null;
          });
        }
      }
      if (m.type === "offer.expired") {
        const p = phaseRef.current;
        if (p === "offer" || p === "pending" || p === "incoming") {
          setItem((it) => {
            if (!it || idOf(it) !== m.data.offer_id) return it;
            setPhase("idle");
            return null;
          });
        }
      }
    });
    return () => {
      clearTimeout(first);
      off();
    };
  }, [incoming]);

  // oferta și challenge-urile din date: fiecare apare o singură dată
  useEffect(() => {
    if (!liveOffer || seen.current.has(liveOffer.offer_id) || filming()) return;
    const t = setTimeout(() => incoming({ kind: "offer", offer: liveOffer }), 0);
    return () => clearTimeout(t);
  }, [liveOffer, incoming]);
  useEffect(() => {
    if (phase !== "idle") return;
    const fresh = [...localChallenges, ...(filming() ? [] : challenges)].find((c) => !seen.current.has(c.quest_id) && c.expires_at_ms > Date.now());
    if (!fresh) return;
    const t = setTimeout(() => incoming({ kind: "challenge", ch: fresh }), 1500);
    return () => clearTimeout(t);
  }, [challenges, localChallenges, incoming, phase]);

  // demo: dacă nu vine nimic în 4,5 secunde, pornește oferta din mock
  useEffect(() => {
    if (!autoDemo || filming()) return;
    const t = setTimeout(() => phaseRef.current === "idle" && incoming({ kind: "offer", offer: demoOffer() }), 4500);
    return () => clearTimeout(t);
  }, [autoDemo, demoOffer, incoming]);

  // oferta sau challenge-ul neluat expiră
  const itemRef = useRef(item);
  useEffect(() => {
    itemRef.current = item;
  }, [item]);
  useEffect(() => {
    const t = setInterval(() => {
      const it = itemRef.current;
      const p = phaseRef.current;
      if (it && expiresOf(it) <= Date.now() && (p === "offer" || p === "pending")) {
        setPhase("idle");
        setItem(null);
      }
    }, 1000);
    return () => clearInterval(t);
  }, []);

  const allVault = [...localVault, ...vault.filter((v) => !localVault.some((l) => l.id === v.id))];
  const allChallenges = [...localChallenges, ...challenges.filter((c) => !localChallenges.some((l) => l.quest_id === c.quest_id))].filter(
    (c) => !now || c.expires_at_ms > now,
  );
  const clock = item ? clockOf(expiresOf(item) - now) : "";
  const aclock = active ? clockOf(expiresOf(active) - now) : "";
  const activeLive = !!active && (!now || expiresOf(active) > now);
  const hereZone = zones.find((z) => z.map_id === here);
  const total = credits + bonus;
  const progress = Math.min(100, Math.round((total / nextReward.at_credits) * 100));
  const levels = Object.fromEntries(zones.map((z) => [z.map_id, levelOf(z.occupancy)]));
  const zoomed = phase === "zoomed" && active ? active : null;
  const challengeAt = (id: string) => allChallenges.find((c) => c.zone === id);
  const openChallenges = allChallenges.filter((c) => !accepted[c.quest_id]).length;
  const selectedPass = allVault.some((x) => x.id === openPass) ? openPass : (allVault[0]?.id ?? null);
  // ca în Wallet: celelalte pass-uri stau în teanc sus, cel ales e deschis dedesubt
  const walletOrder = selectedPass ? [...allVault.filter((v) => v.id !== selectedPass), ...allVault.filter((v) => v.id === selectedPass)] : allVault;

  const sheetZone = sheet ? zones.find((z) => z.map_id === sheet) : undefined;
  const openZone = (id: string) => {
    setSheet(id);
    setDetent("half");
    vibrate(10);
  };
  const showLive = activeLive && tab !== "vault" && !(tab === "pulse" && (phase === "zoomed" || phase === "claiming"));

  const openTab = (t: Tab) => {
    setTab(t);
    if (t === "zone" && !sheet) setDetent("peek");
    if (t === "vault") setVaultNew(false);
  };
  /** din tab-ul Challenge-uri: un challenge acceptat se deschide direct pe hartă */
  const goChallenge = (c: AppChallenge) => {
    clearTimers();
    seen.current.add(c.quest_id);
    const it: Item = { kind: "challenge", ch: c };
    setAccepted((a) => ({ ...a, [c.quest_id]: true }));
    setItem(it);
    setActive(it);
    setLeaving(false);
    setSheet(null);
    setTab("pulse");
    setPhase("zoomed");
    vibrate(20);
  };
  const showChallenge = (c: AppChallenge) => {
    setSheet(null);
    setTab("pulse");
    if (active?.kind === "challenge" && active.ch.quest_id === c.quest_id) {
      setPhase("zoomed");
      return;
    }
    if (phaseRef.current === "zoomed" || phaseRef.current === "pending") phaseRef.current = "idle";
    incoming({ kind: "challenge", ch: c });
  };

  // pentru filmări: ?clean=1 ascunde panoul din stânga; tastele O, C, R pornesc oferta, challenge-ul, reset-ul
  const [clean, setClean] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setClean(new URLSearchParams(location.search).get("clean") === "1"), 0);
    return () => clearTimeout(t);
  }, []);
  const keys = useRef({ offer: () => {}, challenge: () => {}, reset: () => {} });
  useEffect(() => {
    keys.current = {
      offer: () => {
        if (phaseRef.current === "zoomed" || phaseRef.current === "pending") phaseRef.current = "idle";
        incoming({ kind: "offer", offer: demoOffer() });
      },
      challenge: sendDemoChallenge,
      reset,
    };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.metaKey || e.ctrlKey) return;
      const k = e.key.toLowerCase();
      if (k === "o") keys.current.offer();
      if (k === "c") keys.current.challenge();
      if (k === "r") keys.current.reset();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="pa-page" data-clean={clean}>
      <div className="pa-side">
        <h1 className="pulse-display">
          Ecranul <span className="pulse-accent text-free">Pulse</span>
        </h1>
        <button
          type="button"
          className="pa-btn pa-btn--pop"
          onClick={() => {
            if (phaseRef.current === "zoomed" || phaseRef.current === "pending") phaseRef.current = "idle";
            incoming({ kind: "offer", offer: demoOffer() });
          }}
        >
          Trimite o ofertă acum
        </button>
        <button type="button" className="pa-btn pa-btn--free" onClick={sendDemoChallenge}>
          Trimite un challenge acum
        </button>
        <button type="button" className="pa-btn pa-btn--line" onClick={reset}>
          Reset
        </button>
      </div>

      <div className="pa-phone">
        <div className="pa-shell">
          <header className="pa-top">
            <PulseLogo />
            <span className="pa-fr" aria-label={`${total} credite`} data-up={bonus > 0}>
              <Rolling value={total} />
            </span>
          </header>
          <div className="pa-prog">
            <div className="pa-bar" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
              <i style={{ width: `${progress}%` }} />
            </div>
            <span className="pa-fr">
              <Rolling value={Math.max(0, nextReward.at_credits - total)} /> până la {nextReward.label}
            </span>
          </div>
          <AnimatePresence initial={false}>
            {showLive && active && (
              <motion.button
                key="live"
                type="button"
                className="pa-live"
                data-kind={active.kind}
                onClick={() => (active.kind === "offer" ? openTab("vault") : showChallenge(active.ch))}
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={SPRING}
                aria-label={
                  active.kind === "offer"
                    ? `Voucher activ: ${active.offer.title}, la ${nameOf(active.offer.to)}, expiră în ${aclock}. Deschide Vault.`
                    : `Challenge activ la ${nameOf(active.ch.zone)}, se termină în ${aclock}.`
                }
              >
                <span className="pa-live__in">
                  <span className="pa-live__dot" />
                  <b>{active.kind === "offer" ? active.offer.title : "Challenge"}</b>
                  <span className="pa-live__where">{nameOf(toOf(active))}</span>
                  <span className="pa-live__clock">{aclock}</span>
                </span>
              </motion.button>
            )}
          </AnimatePresence>

          {tab === "pulse" && (
            <section className="pa-panel" aria-label="Pulse">
              <PulseMap
                variant="pulse"
                here={here}
                focus={
                  zoomed
                    ? {
                        from: zoomed.kind === "offer" ? zoomed.offer.from : here,
                        to: toOf(zoomed),
                        label: `${nameOf(toOf(zoomed)).toUpperCase()} · ${zoomed.kind === "offer" ? zoomed.offer.walk_minutes : walkMinutes(here, zoomed.ch.zone)} MIN`,
                      }
                    : null
                }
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
                  <div className="pa-heart" data-fast={phase === "incoming"} data-kind={item?.kind ?? "offer"} data-gone={phase === "offer" || phase === "claiming"}>
                    <span className="pa-heart__ring" />
                    <span className="pa-heart__core">
                      <PulseIcon />
                    </span>
                  </div>
                  <button type="button" className="pa-assist" aria-label="Întreabă despre festival">
                    <AssistIcon />
                  </button>
                  {phase === "idle" && <p className="pa-waiting">Te anunțăm când se eliberează ceva lângă tine.</p>}
                  {phase === "pending" && item && (
                    <button type="button" className={`pa-pass pa-pass--${item.kind === "offer" ? "pop" : "free"} pa-pending`} onClick={reopen}>
                      {item.kind === "offer" ? "Ofertă activă" : "Challenge activ"} · {clock}
                    </button>
                  )}
                </>
              )}

              {item && (phase === "offer" || phase === "claiming" || leaving) && (
                <div className="pa-offer" role="dialog" aria-label={item.kind === "offer" ? "Ofertă nouă" : "Challenge nou"} data-leaving={leaving} data-kind={item.kind}>
                  {item.kind === "challenge" ? (
                    <>
                      <div className="pa-burst">
                        <i />
                        <i />
                        <i />
                      </div>
                      <p className="pulse-display pa-bigword">Challenge</p>
                      <div className="pa-oc">
                        <span className="pa-pass pa-pass--free">De la {item.ch.host}</span>
                        <p className="pulse-display pa-oc__deal pa-oc__deal--ch">{item.ch.title}</p>
                        <p className="pa-oc__prompt">
                          {item.ch.prompt} <span className="pa-tag">#{item.ch.hashtag}</span>
                        </p>
                        <div className="pa-oc__row">
                          <span className="pa-pass pa-pass--free">{item.ch.reward_label}</span>
                          <span className="pa-fr pa-fr--clock pa-fr--free">{clock}</span>
                        </div>
                        <p className="pa-oc__where">
                          <span className="pa-dot pa-dot--free" />
                          {item.ch.slots_left} locuri, la {nameOf(item.ch.zone)}
                        </p>
                        <button type="button" className="pa-btn pa-btn--free pa-btn--wide" onClick={accept}>
                          Accept challenge-ul
                        </button>
                        <button type="button" className="pa-btn pa-btn--text" onClick={notNow}>
                          Nu acum
                        </button>
                      </div>
                    </>
                  ) : phase === "offer" ? (
                    <>
                      <div className="pa-burst">
                        <i />
                        <i />
                        <i />
                      </div>
                      <PulseWordmark className="pa-bigpw" drawLine />
                      <div className="pa-oc">
                        <span className="pa-pass pa-pass--pop">Ofertă 15 min</span>
                        <p className="pulse-display pa-oc__deal">{item.offer.title}</p>
                        <p className="pa-oc__where">
                          <span className="pa-dot pa-dot--free" />
                          La {nameOf(item.offer.to)}, {item.offer.walk_minutes} min de mers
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
                          title={item.offer.title}
                          fromName={nameOf(item.offer.from)}
                          toName={nameOf(item.offer.to)}
                          walk={item.offer.walk_minutes}
                          clock={clock}
                          code={item.offer.code}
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
                <motion.div className="pa-go" initial={{ y: 220 }} animate={{ y: 0 }} transition={{ ...SPRING, delay: zoomed.kind === "offer" ? 0.7 : 0.4 }}>
                  <div className="pa-go__row">
                    <h3>Mergi la {nameOf(toOf(zoomed))}</h3>
                    <span className={`pa-fr pa-fr--clock pa-fr--${zoomed.kind === "offer" ? "pop" : "free"}`}>{aclock}</span>
                  </div>
                  {zoomed.kind === "offer" ? (
                    <p className="pa-go__meta">
                      <span className="pa-dot pa-dot--free" />
                      {zoomed.offer.walk_minutes} min de mers, {zoomed.offer.title}
                    </p>
                  ) : (
                    <p className="pa-go__meta">
                      <span className="pa-dot pa-dot--free" />
                      {zoomed.ch.prompt}
                    </p>
                  )}
                  <div className="pa-go__acts">
                    {zoomed.kind === "offer" ? (
                      <button type="button" className="pa-btn pa-btn--free" onClick={() => openTab("vault")}>
                        Deschide QR în Vault
                      </button>
                    ) : sent[zoomed.ch.quest_id] ? (
                      <button type="button" className="pa-btn pa-btn--line" onClick={() => openTab("vault")}>
                        Clip trimis, vezi Vault
                      </button>
                    ) : (
                      <button type="button" className="pa-btn pa-btn--free" onClick={() => setClipFor(zoomed.ch)}>
                        Trimite clipul
                      </button>
                    )}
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
                    offer={item?.kind === "offer" && sheetZone.map_id === item.offer.to && phase !== "idle" ? item.offer : null}
                    challenge={challengeAt(sheetZone.map_id) ?? null}
                    onOffer={() => {
                      setSheet(null);
                      setTab("pulse");
                      if (phase === "pending") reopen();
                    }}
                    onChallenge={showChallenge}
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
                        const ch = challengeAt(z.map_id);
                        return (
                          <button type="button" key={z.map_id} onClick={() => openZone(z.map_id)}>
                            <b>
                              <span className={`pa-dot pa-dot--${lvl}`} />
                              {z.name}
                              {ch && <span className="pa-pass pa-pass--free pa-pass--sm">Challenge</span>}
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

          {tab === "quests" && (
            <section className="pa-panel" aria-label="Challenge-uri">
              <div className="pa-scroll">
                <h2 className="pulse-display">Challenge</h2>
                {allChallenges.length ? (
                  <div className="pa-chlist">
                    {allChallenges.map((c) => {
                      const on = !!accepted[c.quest_id];
                      return (
                        <article key={c.quest_id} className="pa-chcard" data-on={on}>
                          <div className="pa-chcard__row">
                            <span className={`pa-pass pa-pass--${on ? "free" : "ink-fg"}`}>{on ? "Acceptat" : `De la ${c.host}`}</span>
                            <span className="pa-fr pa-fr--clock pa-fr--free">{clockOf(c.expires_at_ms - now)}</span>
                          </div>
                          <h3>{c.title}</h3>
                          <p>
                            {c.prompt} <span className="pa-tag">#{c.hashtag}</span>
                          </p>
                          <p>
                            Premiu: <b className="text-fg">{c.reward_label}</b>, la {nameOf(c.zone)}. {c.slots_left} locuri.
                          </p>
                          <div className="pa-chcard__acts">
                            {!on ? (
                              <button type="button" className="pa-btn pa-btn--free" onClick={() => goChallenge(c)}>
                                Accept challenge-ul
                              </button>
                            ) : sent[c.quest_id] ? (
                              <button type="button" className="pa-btn pa-btn--line" onClick={() => openTab("vault")}>
                                Clip trimis, vezi Vault
                              </button>
                            ) : (
                              <button type="button" className="pa-btn pa-btn--free" onClick={() => setClipFor(c)}>
                                Trimite clipul
                              </button>
                            )}
                            {on && (
                              <button type="button" className="pa-btn pa-btn--line" onClick={() => goChallenge(c)}>
                                Ruta
                              </button>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                ) : (
                  <p className="pa-empty">Niciun challenge acum. Când un punct de activare pornește unul lângă tine, apare aici și pe ecranul Pulse.</p>
                )}
              </div>
            </section>
          )}

          {tab === "vault" && (
            <section className="pa-panel" aria-label="Vault">
              <div className="pa-scroll">
                <div className="pa-scroll__h">
                  <h2 className="pulse-display">Vault</h2>
                  {allVault.length > 1 && <span className="pa-fr">{allVault.length}</span>}
                </div>
                {allVault.length ? (
                  <div className="pa-wstack">
                    <AnimatePresence initial={false}>
                      {walletOrder.map((v) => (
                        <WalletPass
                          key={v.id}
                          entry={v}
                          open={v.id === selectedPass}
                          now={now}
                          whereName={nameOf(v.to)}
                          onOpen={() => {
                            setOpenPass(v.id);
                            vibrate(10);
                          }}
                          onBar={() => setBarFor(v)}
                        />
                      ))}
                    </AnimatePresence>
                  </div>
                ) : (
                  <p className="pa-empty">Încă nu ai vouchere. Când apare o ofertă sau un challenge lângă tine, îl iei din ecranul Pulse și ajunge aici.</p>
                )}
              </div>
            </section>
          )}

          <nav className="pa-tabbar" role="tablist">
            {(
              [
                ["pulse", "Pulse", PulseIcon],
                ["zone", "Zone", ZoneIcon],
                ["quests", "Challenge", ChallengeIcon],
                ["vault", "Vault", VaultIcon],
              ] as const
            ).map(([id, label, Icon]) => (
              <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => openTab(id)}>
                {id === "quests" && openChallenges > 0 && <span className="pa-tabbar__badge" />}
                {id === "vault" && vaultNew && (
                  <motion.span className="pa-tabbar__badge" initial={{ scale: 0 }} animate={{ scale: [0, 1.5, 1] }} transition={{ duration: 0.4 }} />
                )}
                <Icon />
                {label}
              </button>
            ))}
          </nav>

          <AnimatePresence>
            {toast && (
              <motion.p
                key={toast}
                className="pa-toast"
                role="status"
                initial={{ y: -16, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: -16, opacity: 0 }}
                transition={SPRING}
              >
                {toast}
              </motion.p>
            )}
          </AnimatePresence>

          {clipFor && (
            <>
              <div className="pa-scrim" onClick={() => setClipFor(null)} />
              <ClipSheet challenge={clipFor} zoneName={nameOf(clipFor.zone)} onSubmit={submitClip} onClose={() => setClipFor(null)} />
            </>
          )}

          {barFor && (
            <div className="pa-barscr" role="dialog" aria-label="Voucher pentru barman">
              <QrMark seed={seedOf(barFor.qr)} label={`Voucher ${barFor.code}`} />
              <p className="pa-code">{barFor.code}</p>
              <p className="pa-offline">
                <OfflineIcon />
                Valid și fără semnal
              </p>
              <button type="button" className="pa-btn pa-btn--ink" onClick={() => setBarFor(null)}>
                Închide
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function WalletPass({
  entry: v,
  open,
  now,
  whereName,
  onOpen,
  onBar,
}: {
  entry: VaultEntry;
  open: boolean;
  now: number;
  whereName: string;
  onOpen: () => void;
  onBar: () => void;
}) {
  const expired = v.expires_at_ms !== null && now > 0 && v.expires_at_ms <= now;
  const usable = v.status === "ready" && !expired;
  const status = v.status === "redeemed" ? "Folosit" : v.status === "revoked" ? "Anulat" : expired ? "Expirat" : "Valid";
  const kind = v.kind === "offer" ? "Voucher" : "Premiu challenge";

  if (!open) {
    return (
      <motion.button
        layout
        type="button"
        className="pa-wpass pa-wpass--closed"
        data-kind={v.kind}
        data-off={!usable}
        onClick={onOpen}
        aria-label={`${kind}: ${v.title}, ${status}. Deschide.`}
        transition={SPRING}
      >
        <span className="pa-wpass__t">{v.title}</span>
        <span className="pa-pass pa-pass--ink">{status}</span>
      </motion.button>
    );
  }
  return (
    <motion.article layout className="pa-wpass" data-kind={v.kind} data-off={!usable} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={SPRING}>
      <header className="pa-wpass__head">
        <span className="pa-wpass__brand">{kind}</span>
        <span className="pa-pass pa-pass--ink">{status}</span>
      </header>
      <p className="pa-wpass__t">{v.title}</p>
      <dl className="pa-wpass__rows">
        <div>
          <dt>Unde</dt>
          <dd>{whereName}</dd>
        </div>
        {v.expires_at_ms !== null && (
          <div>
            <dt>Expiră în</dt>
            <dd className="pa-wpass__mono">{clockOf(v.expires_at_ms - now)}</dd>
          </div>
        )}
        <div>
          <dt>Cod</dt>
          <dd className="pa-wpass__mono">{v.code}</dd>
        </div>
      </dl>
      <button type="button" className="pa-wpass__qr" onClick={onBar} disabled={!usable} aria-label="Mărește QR pentru barman">
        <QrMark seed={seedOf(v.qr)} label={`Voucher ${v.code}`} />
      </button>
      <p className="pa-offline">
        <OfflineIcon />
        Valid și fără semnal
      </p>
      <button type="button" className="pa-btn pa-btn--ink pa-btn--wide" onClick={onBar} disabled={!usable}>
        Mărește QR pentru barman
      </button>
    </motion.article>
  );
}

function ClipSheet({
  challenge: c,
  zoneName,
  onSubmit,
  onClose,
}: {
  challenge: AppChallenge;
  zoneName: string;
  onSubmit: (c: AppChallenge, url: string, handle: string) => Promise<ClipResult>;
  onClose: () => void;
}) {
  const [url, setUrl] = useState("");
  const [handle, setHandle] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^https?:\/\/\S+$/.test(url.trim())) return setError("Pune linkul clipului, începe cu https://");
    if (handle.trim().replace(/^@/, "").length < 2) return setError("Scrie numele contului tău.");
    setBusy(true);
    const res = await onSubmit(c, url.trim(), handle.trim().replace(/^@/, ""));
    setBusy(false);
    if (!res.ok) setError(res.message);
  };

  return (
    <form className="pa-sheet" role="dialog" aria-label="Trimite clipul" onSubmit={send}>
      <h3>Trimite clipul</h3>
      <p className="pa-sheet__row">
        {c.prompt} La {zoneName}, cu #{c.hashtag}.
      </p>
      <label className="pa-field">
        <span>Linkul clipului</span>
        <input type="url" inputMode="url" value={url} onChange={(e) => (setUrl(e.target.value), setError(""))} placeholder="https://" autoComplete="off" />
      </label>
      <label className="pa-field">
        <span>Contul tău</span>
        <input type="text" value={handle} onChange={(e) => (setHandle(e.target.value), setError(""))} autoComplete="off" />
      </label>
      {error && <p className="pa-error">{error}</p>}
      <button type="submit" className="pa-btn pa-btn--free" disabled={busy}>
        {busy ? "Se trimite" : "Trimite clipul"}
      </button>
      <button type="button" className="pa-btn pa-btn--line" onClick={onClose}>
        Închide
      </button>
    </form>
  );
}

function ZoneDetail({
  zone: z,
  isHere,
  offer,
  challenge,
  onOffer,
  onChallenge,
  onBack,
}: {
  zone: AppZone;
  isHere: boolean;
  offer: AppOffer | null;
  challenge: AppChallenge | null;
  onOffer: () => void;
  onChallenge: (c: AppChallenge) => void;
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
      {offer && (
        <>
          <span className="pa-pass pa-pass--pop" style={{ alignSelf: "flex-start" }}>
            {offer.title}
          </span>
          <button type="button" className="pa-btn pa-btn--pop" onClick={onOffer}>
            Vezi oferta
          </button>
        </>
      )}
      {challenge && (
        <>
          <span className="pa-pass pa-pass--free" style={{ alignSelf: "flex-start" }}>
            Challenge · {challenge.reward_label}
          </span>
          <button type="button" className="pa-btn pa-btn--free" onClick={() => onChallenge(challenge)}>
            Vezi challenge-ul
          </button>
        </>
      )}
      {!offer && !challenge && <p className="pa-muted">Nicio ofertă acum în zona asta.</p>}
      <button type="button" className="pa-btn pa-btn--line" onClick={onBack}>
        Toate zonele
      </button>
    </div>
  );
}
