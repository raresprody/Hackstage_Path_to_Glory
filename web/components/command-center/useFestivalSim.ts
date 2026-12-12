"use client";

// Simulare locală pentru command center, până vine starea reală din backend (T04).
// Ceasul e accelerat 10x (D8): o ofertă de 15 minute de festival ține 90 de secunde reale.

import { useCallback, useEffect, useRef, useState } from "react";
import { ZONES, walkMinutes, wireId, zone } from "./festival-map";
import { publish, type RewardType } from "./pulse-bus";

export const REWARDS: { type: RewardType; title: string }[] = [
  { type: "softdrink", title: "Răcoritoare din partea casei" },
  { type: "fasttrack", title: "Fast-track la intrare" },
  { type: "merch", title: "-30% la merch" },
  { type: "credits", title: "Credite Nibiru x2" },
];

const OFFER_SECONDS = 90;
const RON_PER_CLAIM = 38;

export type Drop = {
  id: string;
  target: string;
  source: string;
  reward: RewardType;
  title: string;
  limit: number;
  claimed: number;
  endsAt: number;
  auto: boolean;
  /** minutele de mers din backend, aceleași ca pe telefon și pe display */
  walk?: number;
};

export type LogEntry = { id: number; at: string; who: "Autopilot" | "Operator" | "Sistem"; text: string; ai?: boolean };

export const queueMinutes = (occ: number) => (occ > 60 ? Math.round((occ - 60) * 1.25) : Math.max(1, Math.round(occ / 20)));
export const txPerMin = (occ: number, capacity: number) => Math.round((occ / 100) * capacity * 0.012);
export const freeSpots = (id: string, occ: number) => Math.round(zone(id).capacity * (1 - occ / 100));

const clamp = (v: number) => Math.min(100, Math.max(0, v));
const now = () => new Date().toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

function pickSource(occ: Record<string, number>, exclude: string) {
  return ZONES.filter((z) => z.offers && z.id !== exclude).reduce((best, z) => (occ[z.id] > occ[best.id] ? z : best)).id;
}

export function useFestivalSim() {
  const [occ, setOccState] = useState<Record<string, number>>(() => Object.fromEntries(ZONES.map((z) => [z.id, z.start])));
  const [drop, setDrop] = useState<Drop | null>(null);
  const [log, setLog] = useState<LogEntry[]>([]);
  const [autopilot, setAutopilotState] = useState(true);
  const [saved, setSaved] = useState(0);
  const [views, setViews] = useState(18400);

  // Refs pentru bucla de simulare, ca intervalul să nu fie recreat la fiecare tick.
  // Se actualizează odată cu state-ul, în fiecare funcție care îl schimbă.
  const occRef = useRef(occ);
  const dropRef = useRef<Drop | null>(null);
  const autoRef = useRef(true);
  const logId = useRef(0);
  const started = useRef(false);

  const addLog = useCallback((who: LogEntry["who"], text: string) => {
    logId.current += 1;
    const entry = { id: logId.current, at: now(), who, text };
    setLog((l) => [entry, ...l].slice(0, 30));
  }, []);

  const launch = useCallback(
    (target: string, reward: RewardType, limit: number, auto: boolean) => {
      if (dropRef.current) {
        addLog("Sistem", "Deja e o ofertă activă. Așteaptă să se termine sau oprește-o.");
        return false;
      }
      const o = occRef.current;
      const source = pickSource(o, target);
      const t = zone(target);
      const s = zone(source);
      if (o[source] <= o[target]) {
        addLog("Sistem", `${t.name} nu e mai liberă decât ${s.name}. Oferta n-ar muta pe nimeni.`);
        return false;
      }
      const stock = Math.min(limit, freeSpots(target, o[target]));
      const title = REWARDS.find((r) => r.type === reward)!.title;
      const walk = walkMinutes(source, target);
      const d: Drop = {
        id: Math.random().toString(36).slice(2, 10),
        target, source, reward, title, limit: stock, claimed: 0, auto,
        endsAt: Date.now() + OFFER_SECONDS * 1000,
      };
      setDrop(d);
      dropRef.current = d;
      publish({
        type: "offer.created",
        ts: Math.floor(Date.now() / 1000),
        data: {
          offer_id: d.id, shown_at: wireId(source), redeem_at: wireId(target), redeem_name: t.name,
          reward_type: reward, title, stock, walk_minutes: walk,
          expires_at: Math.floor(d.endsAt / 1000),
        },
      });
      if (auto) {
        addLog(
          "Autopilot",
          `${t.name} la ${Math.round(o[target])}%, coadă de ${queueMinutes(o[source])} min la ${s.name}. ` +
            `Pe ecranele de acolo: „${title}”, ${stock} locuri din cele ${freeSpots(target, o[target])} libere, ${walk} min de mers. ` +
            `Marjă estimată 58%, peste pragul de 40%.`,
        );
      } else {
        addLog("Operator", `Ofertă manuală: „${title}” la ${t.name}, afișată la ${s.name}, ${stock} locuri.`);
      }
      return true;
    },
    [addLog],
  );

  const stopDrop = useCallback(
    (reason: string) => {
      const d = dropRef.current;
      if (!d) return;
      setDrop(null);
      dropRef.current = null;
      publish({ type: "offer.expired", ts: Math.floor(Date.now() / 1000), data: { offer_id: d.id } });
      addLog("Sistem", reason);
    },
    [addLog],
  );

  useEffect(() => {
    if (!started.current) addLog("Sistem", "Command center pornit pe simularea locală, la viteză 10x.");
    started.current = true;
    const timer = setInterval(() => {
      const o = { ...occRef.current };
      for (const z of ZONES) o[z.id] = clamp(o[z.id] + (Math.random() - 0.5) * 1.6);

      const d = dropRef.current;
      if (d) {
        const left = d.limit - d.claimed;
        const n = Math.min(left, Math.ceil(Math.random() * 4));
        if (n > 0) {
          o[d.target] = Math.min(95, o[d.target] + n * 0.5);
          o[d.source] = Math.max(10, o[d.source] - n * 0.35);
          const next = { ...d, claimed: d.claimed + n };
          setDrop(next);
          dropRef.current = next;
          setSaved((s) => s + n * RON_PER_CLAIM);
        }
        if (d.claimed + n >= d.limit) stopDrop(`Oferta pentru ${zone(d.target).name} s-a epuizat: ${d.limit}/${d.limit} revendicate.`);
        else if (Date.now() > d.endsAt) stopDrop(`Oferta pentru ${zone(d.target).name} a expirat: ${d.claimed}/${d.limit} revendicate.`);
      } else if (autoRef.current) {
        const empty = ZONES.filter((z) => z.offers && o[z.id] < 30).sort((a, b) => o[a.id] - o[b.id])[0];
        if (empty) {
          occRef.current = o;
          const reward: RewardType = empty.kind === "parteneri" ? "fasttrack" : empty.kind === "scena" ? "credits" : "softdrink";
          const free = freeSpots(empty.id, o[empty.id]);
          launch(empty.id, reward, free >= 3000 ? 100 : free >= 1500 ? 50 : 25, true);
        }
      }
      setOccState(o);
      occRef.current = o;
      setViews((v) => v + Math.round(Math.random() * 90));
    }, 1000);
    return () => clearInterval(timer);
  }, [addLog, launch, stopDrop]);

  const setOcc = useCallback((id: string, v: number) => {
    setOccState((o) => {
      const next = { ...o, [id]: clamp(v) };
      occRef.current = next;
      return next;
    });
  }, []);

  const setAutopilot = useCallback(
    (on: boolean) => {
      setAutopilotState(on);
      autoRef.current = on;
      addLog("Operator", on ? "Autopilot pornit." : "Manual override: autopilotul nu mai lansează oferte.");
    },
    [addLog],
  );

  const ledMessage = useCallback(
    (id: string, text: string) => {
      publish({ type: "led.message", ts: Math.floor(Date.now() / 1000), data: { zone: wireId(id), text } });
      addLog("Operator", `Mesaj pe ecranele LED din ${zone(id).name}: „${text}”`);
    },
    [addLog],
  );

  const values = Object.values(occ);
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const dev = values.reduce((a, b) => a + Math.abs(b - mean), 0) / values.length;
  const balance = Math.max(0, Math.round(100 - dev * 2.2));

  return { occ, drop, log, autopilot, saved, views, balance, launch, stopDrop, setOcc, setAutopilot, ledMessage };
}
