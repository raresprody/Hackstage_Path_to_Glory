"use client";

// Command center pe backend (web/lib): aceeași interfață ca useFestivalSim, ca UI-ul să rămână neschimbat.
// - Cele 4 zone cu simId vin din /state (live sau scenariul demo); celelalte 8 rămân animația locală.
// - Oferta, jurnalul, KPI-urile și challenge-urile vin din backend; butoanele trimit comenzile de admin.
// - Fără date de la web/lib (nici backend, nici scenariu), rămâne simularea locală întreagă.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ApiError, createOffer, createQuest, getAdminToken, kpi, setAdminToken, setAutopilot as apiAutopilot,
  simOverride, stopOffer, stopQuest, usePulse, type DecisionEntry, type Offer, type Quest,
} from "@/lib";
import { ZONES, zone } from "./festival-map";
import type { ChallengeBroadcast, RewardType } from "./pulse-bus";
import { useFestivalSim, type Drop, type LogEntry } from "./useFestivalSim";

const mapIdOf = (wire: string) => ZONES.find((z) => z.simId === wire)?.id ?? wire;
const WHO: Record<string, LogEntry["who"]> = { engine: "Autopilot", operator: "Operator", system: "Sistem" };

/** Un vizitator a apăsat o comandă rezervată echipei; ecranele arată un mesaj în loc de o fereastră cu token. */
export const ADMIN_NEEDED_EVENT = "pulse:admin-needed";

/** Echipa intră o dată cu ?admin în adresă; după asta token-ul stă salvat pe laptop. */
function isOperator(): boolean {
  if (getAdminToken()) return true;
  try {
    return new URLSearchParams(window.location.search).has("admin");
  } catch {
    return false;
  }
}

/** Rulează o comandă de admin. Vizitatorii primesc un mesaj; echipa (token salvat sau ?admin) e întrebată de token. */
export async function admin<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (!(e instanceof ApiError) || (e.status !== 401 && e.status !== 403)) throw e;
    if (!isOperator()) {
      window.dispatchEvent(new Event(ADMIN_NEEDED_EVENT));
      throw e;
    }
    const t = window.prompt(getAdminToken() ? "Token-ul echipei nu e bun. Introdu-l din nou:" : "Token-ul echipei pentru comenzile demo (rămâne salvat pe acest laptop):");
    if (!t) throw e;
    setAdminToken(t.trim());
    return fn();
  }
}

export function useFestival() {
  const local = useFestivalSim();
  const view = usePulse();
  const state = view.state;
  const live = view.source === "live" && view.connected;
  const onBackend = !!state; // live sau scenariul demo
  const [autopilot, setAutopilotState] = useState(true);
  const [notes, setNotes] = useState<LogEntry[]>([]);
  const firstSeen = useRef(new Map<string, number>());
  const noteId = useRef(0);

  // Pe backend, simularea locală nu mai lansează oferte proprii (nici pe pulse-bus).
  const { setAutopilot: setLocalAutopilot } = local;
  const localOff = useRef(false);
  useEffect(() => {
    if (onBackend && !localOff.current) {
      localOff.current = true;
      setLocalAutopilot(false);
    }
  }, [onBackend, setLocalAutopilot]);

  const note = useCallback((text: string) => {
    noteId.current += 1;
    const at = new Date().toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    setNotes((n) => [{ id: -noteId.current, at, who: "Sistem" as const, text }, ...n].slice(0, 5));
  }, []);
  const fail = useCallback(
    (what: string) => (e: unknown) => note(`${what}: ${e instanceof ApiError ? e.message : "backend-ul nu răspunde"}.`),
    [note],
  );
  const needLive = useCallback(() => {
    if (live) return true;
    note("Pe seara demo (fără backend) comenzile nu se trimit. Pornește backend-ul pentru control live.");
    return false;
  }, [live, note]);

  const occ = useMemo(() => {
    if (!state) return local.occ;
    const o = { ...local.occ };
    for (const z of state.zones) o[mapIdOf(z.id)] = Math.min(100, Math.round(z.occupancy * 1000) / 10);
    return o;
  }, [state, local.occ]);

  const drop = useMemo<Drop | null>(() => {
    if (!state) return local.drop;
    const o: Offer | undefined = [...state.offers].sort((a, b) => b.stock_total - a.stock_total)[0];
    if (!o) return null;
    const seen = firstSeen.current.get(o.offer_id) ?? Date.now();
    firstSeen.current.set(o.offer_id, seen);
    const windowMs = ((15 * 60) / Math.max(1, state.speed)) * 1000; // oferta se revendică 15 min de festival
    return {
      id: o.offer_id,
      target: mapIdOf(o.redeem_at),
      source: mapIdOf(o.shown_at),
      reward: o.reward_type as RewardType,
      title: o.title,
      limit: o.stock_total,
      claimed: o.claimed,
      endsAt: seen + windowMs,
      auto: o.auto,
    };
  }, [state, local.drop]);

  const log = useMemo<LogEntry[]>(() => {
    if (!state) return local.log;
    const fromBackend = view.decisions.slice(0, 40).map((d: DecisionEntry) => ({
      id: d.id,
      at: d.sim_time,
      who: WHO[d.source] ?? "Sistem",
      text: d.ai_text ?? d.text,
      ai: !!d.ai_text,
    }));
    return [...notes, ...fromBackend];
  }, [state, view.decisions, notes, local.log]);

  const challenge = useMemo<ChallengeBroadcast | null>(() => {
    const q: Quest | undefined = state?.quests?.find((x) => x.active);
    if (!q) return null;
    const id = mapIdOf(q.zone);
    return {
      quest_id: q.quest_id, zone: id, host: zone(id)?.name ?? q.zone, title: q.title, prompt: q.prompt, hashtag: q.hashtag,
      reward_type: q.reward_type as ChallengeBroadcast["reward_type"], reward_label: q.reward_label, slots: q.slots, expires_at: q.ends_at,
    };
  }, [state]);

  const num = (id: string) => (state ? Number(kpi(view, id)?.value ?? 0) : null);
  const saved = num("saved_sales") ?? local.saved;
  const views = num("ugc_views") ?? local.views;
  const values = Object.values(occ);
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const balance = Math.max(0, Math.round(100 - (values.reduce((a, b) => a + Math.abs(b - mean), 0) / values.length) * 2.2));

  const launch = useCallback(
    (target: string, reward: RewardType, limit: number, auto: boolean) => {
      if (!onBackend) return local.launch(target, reward, limit, auto);
      const wire = zone(target).simId;
      if (!wire) {
        note(`${zone(target).name} nu e încă în simularea backend-ului; ofertele merg doar în cele 4 zone principale.`);
        return false;
      }
      if (!needLive()) return false;
      void admin(() => createOffer({ redeem_at: wire, reward_type: reward, limit })).catch(fail("Oferta n-a pornit"));
      return true;
    },
    [onBackend, local, note, needLive, fail],
  );

  const stopDrop = useCallback(
    (reason: string) => {
      if (!onBackend) return local.stopDrop(reason);
      if (drop && needLive()) void admin(() => stopOffer(drop.id)).catch(fail("Oferta nu s-a oprit"));
    },
    [onBackend, local, drop, needLive, fail],
  );

  const setOcc = useCallback(
    (id: string, v: number) => {
      const wire = zone(id).simId;
      if (!onBackend || !wire) return local.setOcc(id, v);
      if (needLive()) void admin(() => simOverride(wire as Parameters<typeof simOverride>[0], v / 100)).catch(fail("Ocuparea nu s-a schimbat"));
    },
    [onBackend, local, needLive, fail],
  );

  const setAutopilot = useCallback(
    (on: boolean) => {
      if (!onBackend) return local.setAutopilot(on);
      if (!needLive()) return;
      setAutopilotState(on);
      void admin(() => apiAutopilot(on)).catch((e) => {
        setAutopilotState(!on);
        fail("Autopilotul nu s-a schimbat")(e);
      });
    },
    [onBackend, local, needLive, fail],
  );

  const launchChallenge = useCallback(
    (target: string, c: { reward_type: ChallengeBroadcast["reward_type"]; slots: number }) => {
      const wire = zone(target).simId;
      if (!wire) return note(`${zone(target).name} nu e încă în simularea backend-ului; challenge-urile merg doar în cele 4 zone principale.`);
      if (!needLive()) return;
      void admin(() => createQuest({ zone: wire, minutes: 30, reward_type: c.reward_type, slots: c.slots })).catch(fail("Challenge-ul n-a pornit"));
    },
    [note, needLive, fail],
  );
  const stopChallenge = useCallback(() => {
    if (challenge && needLive()) void admin(() => stopQuest(challenge.quest_id)).catch(fail("Challenge-ul nu s-a oprit"));
  }, [challenge, needLive, fail]);

  return {
    onBackend,
    source: view.source,
    simTime: state?.sim_time ?? null,
    occ, drop, log, saved, views, balance,
    autopilot: onBackend ? autopilot : local.autopilot,
    launch, stopDrop, setOcc, setAutopilot, ledMessage: local.ledMessage,
    challenge, launchChallenge, stopChallenge,
  };
}
