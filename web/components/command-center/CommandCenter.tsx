"use client";

import { AnimatePresence } from "framer-motion";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createQuest, usePulseControls } from "@/lib";
import { BASKET_RON, onMoney, RON_PER_VIEW } from "../demo/money-bus";
import { AiPanel } from "./AiPanel";
import { IsoMap, type IsoMapHandle } from "./IsoMap";
import { SectorDrawer, type ChallengeDraft } from "./SectorDrawer";
import { walkMinutes, zone } from "./festival-map";
import { publish, type ChallengeBroadcast } from "./pulse-bus";
import { ADMIN_NEEDED_EVENT, admin, useFestival } from "./useFestival";

const CHALLENGE_SECONDS = 180; // 30 de minute de festival, la viteza 10x

const pad = (n: number) => String(n).padStart(2, "0");
const clockOf = (s: number) => `${pad(Math.floor(Math.max(0, s) / 60))}:${pad(Math.max(0, s) % 60)}`;
const ron = (n: number) => `${Math.round(n).toLocaleString("ro-RO")} RON`;
const compact = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toLocaleString("ro-RO", { maximumFractionDigits: 2 })}M` : Math.round(n).toLocaleString("ro-RO"));

/** urcă spre valoarea nouă în ~0,8 s, ca saltul să se vadă pe proiector */
function useCountUp(target: number) {
  const [shown, setShown] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / 800);
      const v = a + (target - a) * (1 - (1 - k) ** 3);
      from.current = v;
      setShown(v);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return shown;
}

export function CommandCenter() {
  const sim = useFestival();
  const [selected, setSelected] = useState<string | null>(null);
  const [showAi, setShowAi] = useState(false);
  const [localChallenge, setChallenge] = useState<ChallengeBroadcast | null>(null);
  const challenge = sim.onBackend ? sim.challenge : localChallenge;
  const [now, setNow] = useState(0);
  const map = useRef<IsoMapHandle>(null);
  const d = sim.drop;
  const controls = usePulseControls();
  const [scene, setScene] = useState<"rush" | "calm" | null>(null);
  // clipuri aprobate în /app și vouchere validate în /scanner, pe canalul local
  const [extra, setExtra] = useState({ views: 0, revenue: 0 });
  useEffect(
    () =>
      onMoney((e) =>
        setExtra((x) => (e.type === "ugc" ? { ...x, views: x.views + e.views } : { ...x, revenue: x.revenue + e.amount })),
      ),
    [],
  );
  const views = sim.views + extra.views;
  const adsSaved = useCountUp(views * RON_PER_VIEW);
  const revenue = useCountUp(sim.saved + extra.revenue);
  const reach = useCountUp(views);
  const [teamOnly, setTeamOnly] = useState(false);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    const show = () => {
      setTeamOnly(true);
      clearTimeout(t);
      t = setTimeout(() => setTeamOnly(false), 6000);
    };
    window.addEventListener(ADMIN_NEEDED_EVENT, show);
    return () => {
      window.removeEventListener(ADMIN_NEEDED_EVENT, show);
      clearTimeout(t);
    };
  }, []);
  const runScene = async (s: "rush" | "calm") => {
    setScene(s);
    try {
      await admin(() => (s === "rush" ? controls.jump("headliner") : controls.reset()));
    } catch {
      /* token refuzat sau backend oprit */
    } finally {
      setScene(null);
    }
  };

  useEffect(() => {
    const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (!challenge || !now || challenge.expires_at > now) return;
    publish({ type: "quest.expired", ts: Date.now(), data: { quest_id: challenge.quest_id } });
    const t = setTimeout(() => setChallenge(null), 0);
    return () => clearTimeout(t);
  }, [challenge, now]);

  const launchChallenge = async (id: string, c: ChallengeDraft) => {
    if (sim.onBackend) return sim.launchChallenge(id, c);
    const z = zone(id);
    // Zonele cu simId există și în backend: challenge-ul ajunge pe toate telefoanele și pe /billboard,
    // cu același quest_id, ca /app să nu-l arate de două ori. Fără backend rămâne doar pe canalul local.
    let questId = Math.random().toString(36).slice(2, 10).padEnd(8, "0");
    if (z.simId) {
      try {
        questId = (await createQuest({ zone: z.simId, minutes: 30, slots: c.slots, reward_type: c.reward_type })).quest_id;
      } catch {
        /* backend oprit: doar demo local */
      }
    }
    const data: ChallengeBroadcast = {
      quest_id: questId,
      zone: id,
      host: z.name,
      title: c.title,
      prompt: c.prompt,
      hashtag: "NibiruPulse",
      reward_type: c.reward_type,
      reward_label: c.reward_label,
      slots: c.slots,
      expires_at: Math.floor(Date.now() / 1000) + CHALLENGE_SECONDS,
    };
    publish({ type: "quest.created", ts: Date.now(), data });
    setChallenge(data);
  };
  const stopChallenge = () => {
    if (sim.onBackend) return sim.stopChallenge();
    if (challenge) publish({ type: "quest.expired", ts: Date.now(), data: { quest_id: challenge.quest_id } });
    setChallenge(null);
  };

  const kpis = [
    { label: "Reclamă economisită", value: ron(adsSaved), tone: "text-free", title: `${RON_PER_VIEW.toLocaleString("ro-RO")} RON pe vizualizare, cât ar costa aceeași audiență cumpărată ca reclamă` },
    { label: "Vânzări recuperate", value: ron(revenue), tone: "text-free", title: `Vânzări din cozile abandonate, plus ${BASKET_RON} RON pe fiecare voucher validat la bar` },
    { label: "Vizualizări #Nibiru2026", value: compact(reach), tone: "", title: "Vizualizări din clipurile challenge-urilor" },
    { label: "Vouchere fără semnal", value: "Gata", tone: "text-free", title: "Voucherul semnat are câteva sute de octeți și se validează la bar fără internet" },
  ];

  return (
    <div className="cc">
      <header className="cc-head">
        <div className="cc-title">
          <h1>
            Nibiru Pulse <span className="pulse-accent">command center</span>
          </h1>
          <span className={`pulse-chamfer ${sim.source === "live" ? "pulse-chamfer--free" : "pulse-chamfer--fg"}`}>
            {sim.source === "live" ? `Live · ${sim.simTime}` : sim.source === "demo" ? `Demo offline · ${sim.simTime}` : "Simulare"}
          </span>
        </div>

        <div className="cc-kpis">
          {kpis.map((k) => (
            <div key={k.label} className="cc-kpi" title={k.title}>
              <span>{k.label}</span>
              <b className={k.tone}>{k.value}</b>
            </div>
          ))}
        </div>

        <div className="cc-seg" role="group" aria-label="Autopilot">
          Autopilot
          <button type="button" aria-pressed={sim.autopilot} onClick={() => sim.setAutopilot(true)} className="cc-btn cc-btn--free">
            Pornit
          </button>
          <button type="button" aria-pressed={!sim.autopilot} onClick={() => sim.setAutopilot(false)} className="cc-btn cc-btn--crowd">
            Manual
          </button>
        </div>

        <button type="button" className="cc-btn" aria-pressed={showAi} onClick={() => setShowAi((v) => !v)}>
          Ce a învățat AI-ul
        </button>

        <Link href="/command-center/quests" className="cc-btn">
          Challenge-uri video
        </Link>
      </header>

      <main className="cc-main">
        <div className="cc-mapwrap">
          <IsoMap ref={map} occ={sim.occ} drop={d} selected={selected} onSelect={setSelected} />

          {teamOnly && (
            <p className="cc-float cc-teamonly" role="status">
              Comenzile demo sunt rezervate echipei. Seara rulează singură, pe autopilot.
            </p>
          )}
          {sim.onBackend && (
            <div className="cc-float cc-scenes" role="group" aria-label="Scenarii demo">
              <button type="button" className="cc-btn" disabled={!!scene} onClick={() => runScene("rush")}>
                {scene === "rush" ? "Se derulează" : "Simulează coada de la headliner"}
              </button>
              <button type="button" className="cc-btn" disabled={!!scene} onClick={() => runScene("calm")}>
                {scene === "calm" ? "Se derulează" : "Flux echilibrat"}
              </button>
            </div>
          )}

          <div className="cc-float cc-zoom">
            <button type="button" onClick={() => map.current?.zoomBy(1.4)} className="cc-btn cc-btn--icon" aria-label="Mărește">
              +
            </button>
            <button type="button" onClick={() => map.current?.zoomBy(1 / 1.4)} className="cc-btn cc-btn--icon" aria-label="Micșorează">
              −
            </button>
            <button type="button" onClick={() => map.current?.reset()} className="cc-btn">
              Toată harta
            </button>
          </div>

          <div className="cc-float cc-legend">
            <span>
              <i className="cc-sq bg-free" /> sub 35%
            </span>
            <span>
              <i className="cc-sq bg-fg-2" /> 35–75%
            </span>
            <span>
              <i className="cc-sq bg-crowd" /> peste 75%
            </span>
            <span>
              <i className="cc-dot bg-pop" /> oameni mutați de ofertă
            </span>
          </div>

          <div className="cc-float cc-mapnote">
            <span className="pulse-chamfer pulse-chamfer--fg">Hartă generată cu AI</span>
          </div>

          {showAi && <AiPanel onClose={() => setShowAi(false)} />}

          <AnimatePresence>
            {selected && (
              <SectorDrawer
                key={selected}
                id={selected}
                occ={sim.occ[selected]}
                drop={d}
                challenge={challenge}
                onClose={() => setSelected(null)}
                onOcc={(v) => sim.setOcc(selected, v)}
                onLaunch={(reward, limit) => sim.launch(selected, reward, limit, false)}
                onStop={() => sim.stopDrop("Oferta a fost oprită de operator.")}
                onChallenge={(c) => launchChallenge(selected, c)}
                onStopChallenge={stopChallenge}
                onLed={(text) => sim.ledMessage(selected, text)}
              />
            )}
          </AnimatePresence>
        </div>

        <aside className="cc-side">
          <section className="cc-sec">
            <h2 className="cc-h2">Ce vede fanul acum</h2>
            {d ? (
              <div className="cc-card cc-card--pop">
                <span className="pulse-chamfer pulse-chamfer--pop" style={{ alignSelf: "flex-start" }}>
                  Ofertă 15 min
                </span>
                <p className="cc-deal cc-deal--pop">{d.title}</p>
                <p className="cc-row">
                  La <b>{zone(d.target).name}</b>, {walkMinutes(d.source, d.target)} min de mers
                </p>
                <p className="cc-row">
                  <b className="cc-mono text-free">
                    {d.limit - d.claimed} din {d.limit}
                  </b>{" "}
                  rămase
                </p>
              </div>
            ) : (
              <p className="cc-muted">Nicio ofertă activă acum.</p>
            )}
            {challenge && (
              <div className="cc-card cc-card--free">
                <div className="cc-row cc-row--split">
                  <span className="pulse-chamfer pulse-chamfer--free">Challenge</span>
                  <b className="cc-mono text-free">{clockOf(challenge.expires_at - now)}</b>
                </div>
                <p className="cc-deal">{challenge.title}</p>
                <p className="cc-row">
                  La <b>{challenge.host}</b>. Premiu: {challenge.reward_label}
                </p>
                <button type="button" className="cc-btn" onClick={stopChallenge}>
                  Oprește challenge-ul
                </button>
              </div>
            )}
          </section>

          <section className="cc-sec cc-sec--grow">
            <h2 className="cc-h2">Auto-dispatch</h2>
            <ol className="cc-log">
              {sim.log.map((e) => (
                <li key={e.id}>
                  <span className={`pulse-chamfer cc-who ${e.who === "Autopilot" ? "pulse-chamfer--pop" : e.who === "Operator" ? "pulse-chamfer--free" : "pulse-chamfer--fg"}`}>
                    {e.who}
                  </span>
                  <span>
                    {e.ai && <span className="pulse-chamfer pulse-chamfer--fg cc-who">Generat de AI</span>} {e.text}
                  </span>
                  <time>{e.at}</time>
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </main>
    </div>
  );
}
