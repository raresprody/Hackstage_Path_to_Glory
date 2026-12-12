"use client";

import { motion } from "framer-motion";
import { useState } from "react";
import { CloseIcon } from "@/components/pulse/icons";
import { zone } from "./festival-map";
import { REWARDS, freeSpots, queueMinutes, txPerMin, type Drop } from "./useFestivalSim";
import type { ChallengeBroadcast, RewardType } from "./pulse-bus";

export type ChallengeDraft = Pick<ChallengeBroadcast, "title" | "prompt" | "reward_type" | "reward_label" | "slots">;

type Props = {
  id: string;
  occ: number;
  /** minutele de coadă din backend, dacă zona există acolo */
  wait?: number;
  drop: Drop | null;
  challenge: ChallengeBroadcast | null;
  onClose: () => void;
  onOcc: (v: number) => void;
  onLaunch: (reward: RewardType, limit: number) => boolean;
  onStop: () => void;
  onChallenge: (c: ChallengeDraft) => void;
  onStopChallenge: () => void;
  onLed: (text: string) => void;
};

const LIMITS = [25, 50, 100];

/** Premiile din challenge-uri sunt non-alcoolice (regulament). */
const CH_REWARDS: { type: ChallengeDraft["reward_type"]; label: string }[] = [
  { type: "softdrink", label: "Răcoritoare din partea casei" },
  { type: "merch", label: "Tricou Nibiru Pulse" },
  { type: "credits", label: "50 de credite" },
];

export function SectorDrawer({ id, occ, wait, drop, challenge, onClose, onOcc, onLaunch, onStop, onChallenge, onStopChallenge, onLed }: Props) {
  const z = zone(id);
  const [reward, setReward] = useState<RewardType>("softdrink");
  const [limit, setLimit] = useState(50);
  const [chReward, setChReward] = useState(CH_REWARDS[0]);
  const [led, setLed] = useState("");
  const [ledError, setLedError] = useState("");
  const dropHere = drop && (drop.target === id || drop.source === id);
  const free = freeSpots(id, occ);

  const sendLed = () => {
    const text = led.trim();
    if (!text) {
      setLedError("Scrie mesajul întâi.");
      return;
    }
    onLed(text);
    setLed("");
  };

  return (
    <motion.aside
      key={id}
      initial={{ x: 40, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: 40, opacity: 0 }}
      transition={{ type: "spring", stiffness: 380, damping: 32 }}
      className="cc-drawer"
      aria-label={`Control pentru ${z.name}`}
    >
      <header className="cc-drawer__head">
        <h2>{z.name}</h2>
        <button type="button" onClick={onClose} className="cc-btn cc-btn--icon" aria-label="Închide">
          <CloseIcon width={20} height={20} />
        </button>
      </header>
      <div className="cc-drawer__tags">
        <span className="pulse-chamfer pulse-chamfer--fg">Zona {z.letter}</span>
        {!z.simId && <span className="pulse-chamfer pulse-chamfer--fg">Doar în simulare</span>}
      </div>

      <div className="cc-stats">
        {[
          ["Ocupare", `${Math.round(occ)}%`],
          ["Coadă", `${wait ?? queueMinutes(occ)} min`],
          [z.offers ? "Tranzacții" : "Locuri libere", z.offers ? `${txPerMin(occ, z.capacity)}/min` : String(free)],
        ].map(([label, value]) => (
          <div key={label}>
            <span>{label}</span>
            <b>{value}</b>
          </div>
        ))}
      </div>

      <section className="cc-block">
        <label htmlFor="occ" className="cc-label">
          Mulțime simulată <b className="cc-mono text-fg">{Math.round(occ)}%</b>
        </label>
        <input id="occ" type="range" min={0} max={100} step={1} value={Math.round(occ)} onChange={(e) => onOcc(Number(e.target.value))} className="cc-range" />
      </section>

      <section className="cc-block">
        <h3>Ofertă instant</h3>
        {!z.offers ? (
          <p className="cc-muted">Zona nu are bar sau stand, deci nu primește oferte.</p>
        ) : dropHere ? (
          <>
            <p className="cc-row">
              Activă: <b className="text-pop">{drop.title}</b>, {drop.limit - drop.claimed} din {drop.limit} rămase.
            </p>
            <button type="button" onClick={onStop} className="cc-btn">
              Oprește oferta
            </button>
          </>
        ) : (
          <>
            <div className="cc-choices">
              {REWARDS.map((r) => (
                <button key={r.type} type="button" aria-pressed={reward === r.type} onClick={() => setReward(r.type)} className="cc-btn">
                  {r.title}
                </button>
              ))}
            </div>
            <div className="cc-limits">
              Stoc
              {LIMITS.map((l) => (
                <button key={l} type="button" aria-pressed={limit === l} onClick={() => setLimit(l)} className="cc-btn">
                  {l}
                </button>
              ))}
            </div>
            <p className="cc-muted">Maximum {free} vouchere, cât loc liber are zona.</p>
            <button type="button" onClick={() => onLaunch(reward, limit)} className="cc-btn cc-btn--pop cc-btn--wide">
              Trimite oferta live
            </button>
          </>
        )}
      </section>

      <section className="cc-block">
        <h3>Challenge din zona asta</h3>
        {challenge ? (
          <>
            <p className="cc-row">
              Activ la <b>{challenge.host}</b>: {challenge.title}.
            </p>
            <button type="button" onClick={onStopChallenge} className="cc-btn">
              Oprește challenge-ul
            </button>
          </>
        ) : (
          <>
            <div className="cc-choices">
              {CH_REWARDS.map((r) => (
                <button key={r.type} type="button" aria-pressed={chReward.type === r.type} onClick={() => setChReward(r)} className="cc-btn">
                  {r.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="cc-btn cc-btn--go cc-btn--wide"
              onClick={() =>
                onChallenge({
                  title: `${z.name}, la prima mână`,
                  prompt: `Filmează 10 secunde la ${z.name} și pune hashtag-ul.`,
                  reward_type: chReward.type,
                  reward_label: chReward.label,
                  slots: Math.max(10, Math.min(50, free)),
                })
              }
            >
              Trimite challenge-ul
            </button>
          </>
        )}
      </section>

      <section className="cc-block">
        <h3>
          <label htmlFor="led">Mesaj pe ecranele zonei</label>
        </h3>
        <textarea
          id="led"
          rows={2}
          value={led}
          onChange={(e) => {
            setLed(e.target.value);
            setLedError("");
          }}
          placeholder="Barul de lângă plajă are loc acum"
          className="cc-input"
        />
        {ledError && <p className="cc-error">{ledError}</p>}
        <button type="button" onClick={sendLed} className="cc-btn">
          Trimite pe ecrane
        </button>
      </section>
    </motion.aside>
  );
}
