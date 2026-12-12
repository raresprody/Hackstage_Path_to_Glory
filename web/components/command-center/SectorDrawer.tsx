"use client";

import { motion } from "framer-motion";
import { useState } from "react";
import { zone } from "./festival-map";
import { REWARDS, freeSpots, queueMinutes, txPerMin, type Drop } from "./useFestivalSim";
import type { RewardType } from "./pulse-bus";

type Props = {
  id: string;
  occ: number;
  drop: Drop | null;
  onClose: () => void;
  onOcc: (v: number) => void;
  onLaunch: (reward: RewardType, limit: number) => boolean;
  onStop: () => void;
  onLed: (text: string) => void;
};

const LIMITS = [25, 50, 100];

export function SectorDrawer({ id, occ, drop, onClose, onOcc, onLaunch, onStop, onLed }: Props) {
  const z = zone(id);
  const [reward, setReward] = useState<RewardType>("softdrink");
  const [limit, setLimit] = useState(50);
  const [led, setLed] = useState("");
  const [ledError, setLedError] = useState("");
  const dropHere = drop && (drop.target === id || drop.source === id);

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
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className="absolute inset-y-3 right-3 z-20 flex w-[356px] flex-col gap-5 overflow-y-auto border border-line-strong bg-base-deep/95 p-5"
      style={{ borderRadius: "var(--pulse-radius-2)" }}
      aria-label={`Control pentru ${z.name}`}
    >
      <header className="flex items-start justify-between gap-3">
        <div>
          <p className="pulse-meta">Zona {z.letter}{z.simId ? ` · ${z.simId}` : " · doar în simulare locală"}</p>
          <h2 className="pulse-display mt-1 text-4xl">{z.name}</h2>
        </div>
        <button type="button" onClick={onClose} className="border border-line px-2 py-1 text-sm text-fg-2 hover:border-line-strong" aria-label="Închide">
          ✕
        </button>
      </header>

      <div className="pulse-grid-1px grid-cols-3">
        {[
          ["Ocupare", `${Math.round(occ)}%`],
          ["Coadă", `${queueMinutes(occ)} min`],
          [z.offers ? "Tranzacții" : "Locuri libere", z.offers ? `${txPerMin(occ, z.capacity)}/min` : String(freeSpots(id, occ))],
        ].map(([label, value]) => (
          <div key={label} className="p-3">
            <p className="pulse-meta">{label}</p>
            <p className="font-display pulse-num text-2xl font-extrabold">{value}</p>
          </div>
        ))}
      </div>

      <section className="flex flex-col gap-2">
        <label htmlFor="occ" className="flex justify-between text-sm text-fg-2">
          Mulțime simulată <span className="pulse-num font-mono text-fg">{Math.round(occ)}%</span>
        </label>
        <input id="occ" type="range" min={0} max={100} step={1} value={Math.round(occ)} onChange={(e) => onOcc(Number(e.target.value))} className="accent-[var(--pulse-fg)]" />
        <p className="pulse-meta">Mută slider-ul ca să vezi cum reacționează autopilotul.</p>
      </section>

      <section className="flex flex-col gap-3 border-t border-line pt-4">
        <h3 className="text-sm font-semibold">Ofertă instant pentru zona asta</h3>
        {!z.offers ? (
          <p className="text-sm text-fg-2">Zona nu are bar sau stand, deci nu primește oferte.</p>
        ) : dropHere ? (
          <div className="flex flex-col gap-2 text-sm">
            <p>
              Activă: <span className="text-pop">„{drop.title}”</span>, {drop.limit - drop.claimed} din {drop.limit} rămase.
            </p>
            <button type="button" onClick={onStop} className="border border-line-strong px-3 py-2 hover:bg-raise">
              Oprește oferta
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2">
              {REWARDS.map((r) => (
                <button
                  key={r.type}
                  type="button"
                  onClick={() => setReward(r.type)}
                  className={`border px-3 py-2 text-left text-sm ${reward === r.type ? "border-fg bg-raise" : "border-line text-fg-2 hover:border-line-strong"}`}
                >
                  {r.title}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 text-sm">
              <span className="text-fg-2">Limită</span>
              {LIMITS.map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setLimit(l)}
                  className={`pulse-num border px-3 py-1 font-mono ${limit === l ? "border-fg bg-raise" : "border-line text-fg-2"}`}
                >
                  {l}
                </button>
              ))}
            </div>
            <p className="pulse-meta">
              Se afișează în zona cea mai aglomerată și se folosește doar aici. Stocul nu trece de {freeSpots(id, occ)} locuri libere.
            </p>
            <button
              type="button"
              onClick={() => onLaunch(reward, limit)}
              className="bg-pop px-4 py-3 text-left font-semibold text-on-color hover:brightness-95"
            >
              Trimite live în /app și pe ecranele LED
            </button>
          </>
        )}
      </section>

      <section className="flex flex-col gap-2 border-t border-line pt-4">
        <label htmlFor="led" className="text-sm font-semibold">
          Mesaj pe ecranele LED ale zonei
        </label>
        <textarea
          id="led"
          rows={2}
          value={led}
          onChange={(e) => {
            setLed(e.target.value);
            setLedError("");
          }}
          placeholder="Barul de lângă plajă are loc acum"
          className="resize-none border border-line bg-raise px-3 py-2 text-sm outline-none focus:border-line-strong"
        />
        {ledError && <p className="text-sm text-crowd">{ledError}</p>}
        <button type="button" onClick={sendLed} className="border border-line-strong px-3 py-2 text-sm hover:bg-raise">
          Trimite pe ecrane
        </button>
      </section>
    </motion.aside>
  );
}
