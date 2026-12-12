"use client";

// Leagă /app de web/lib (OPS): zonele, oferta și challenge-urile live, Vault-ul din IndexedDB.
// Fără backend, web/lib rulează scenariul demo; dacă nici acela nu răspunde, rămân datele mock.

import { useCallback, useEffect, useMemo, useState } from "react";
import { ApiError, claimOffer, createOffer, createQuest, saveToVault, submitClip, useDeviceId, usePulse, useVault, type Quest } from "@/lib";
import { admin } from "@/components/command-center/useFestival";
import { MAP_ZONE, ZONE_NAMES, type AppChallenge, type AppOffer, type AppZone, type DemoAppChallenge, type DemoAppOffer, type VaultEntry } from "@/data/mockPulseData";
import { PulseApp, type ClaimResult, type ClipResult } from "./PulseApp";

type Props = {
  credits: number;
  nextReward: { label: string; at_credits: number };
  zones: AppZone[];
  here: string;
  demo: DemoAppOffer;
  demoChallenge: DemoAppChallenge;
};

const mapId = (wire: string) => MAP_ZONE[wire as keyof typeof MAP_ZONE] ?? wire;

/** termenele vin în timpul serverului (state.now); pe telefon le ținem în ceasul local */
function useSkew(now: number | undefined) {
  const [skew, setSkew] = useState<number | null>(null);
  useEffect(() => {
    if (now === undefined) return;
    const t = setTimeout(() => setSkew(Date.now() / 1000 - now), 0);
    return () => clearTimeout(t);
  }, [now]);
  return skew;
}

export function AppScreen({ credits, nextReward, zones: mockZones, here, demo, demoChallenge }: Props) {
  const view = usePulse();
  const vault = useVault();
  const deviceId = useDeviceId();
  const state = view.state;
  const skew = useSkew(state?.now);
  // scenariul demo are uneori termene absolute din altă zi: atunci folosim durata din contract,
  // fixată la prima apariție a ofertei sau a challenge-ului
  const [anchors, setAnchors] = useState<Record<string, number>>({});
  useEffect(() => {
    if (!state) return;
    const add: Record<string, number> = {};
    for (const o of state.offers) if (!(o.offer_id in anchors)) add[o.offer_id] = state.now;
    for (const q of state.quests ?? []) if (!(q.quest_id in anchors)) add[q.quest_id] = state.now;
    if (!Object.keys(add).length) return;
    const t = setTimeout(() => setAnchors((a) => ({ ...add, ...a })), 0);
    return () => clearTimeout(t);
  }, [state, anchors]);
  const deadline = useCallback(
    (id: string, at: number, fallbackS = 900) => {
      const now = state?.now ?? 0;
      const left = at - now;
      const end = left > 0 && left <= 3 * 3600 ? at : (anchors[id] ?? now) + fallbackS;
      return Math.round((end + (skew ?? 0)) * 1000);
    },
    [skew, state, anchors],
  );

  const zones = useMemo<AppZone[]>(() => {
    if (!state) return mockZones;
    return mockZones.map((z) => {
      const live = state.zones.find((x) => mapId(x.id) === z.map_id);
      return live ? { ...z, occupancy: Math.min(1, live.occupancy), queue_minutes: Math.round(live.queue_minutes) } : z;
    });
  }, [state, mockZones]);

  const liveOffer = useMemo<AppOffer | null>(() => {
    if (!state?.offers.length || skew === null) return null;
    const hereWire = Object.entries(MAP_ZONE).find(([, m]) => m === here)?.[0];
    const o = state.offers.find((x) => x.shown_at === hereWire && x.stock > 0) ?? state.offers.find((x) => x.stock > 0);
    if (!o) return null;
    return {
      offer_id: o.offer_id,
      title: o.title,
      reward_type: o.reward_type,
      from: mapId(o.shown_at),
      to: mapId(o.redeem_at),
      walk_minutes: o.walk_minutes,
      stock: o.stock,
      expires_at_ms: deadline(o.offer_id, o.expires_at),
      code: o.code,
    };
  }, [state, here, deadline, skew]);

  const challenges = useMemo<AppChallenge[]>(() => {
    if (!state?.quests?.length || skew === null) return [];
    return state.quests
      .filter((q: Quest) => q.active && q.slots_used < q.slots)
      .map((q: Quest) => ({
        quest_id: q.quest_id,
        title: q.title,
        prompt: q.prompt,
        hashtag: q.hashtag,
        host: ZONE_NAMES[q.zone as keyof typeof ZONE_NAMES] ?? q.zone,
        zone: mapId(q.zone),
        reward_label: q.reward_label,
        reward_type: q.reward_type,
        slots_left: q.slots - q.slots_used,
        expires_at_ms: deadline(q.quest_id, q.ends_at, 1800),
      }));
  }, [state, deadline, skew]);

  const entries = useMemo<VaultEntry[]>(
    () =>
      vault.items.map((v) => ({
        id: v.id,
        kind: v.source === "quest" ? "quest" : "offer",
        title: v.title,
        to: mapId(v.redeem_at),
        code: state?.offers.find((o) => o.offer_id === v.id)?.code ?? `PLS-${v.id.slice(0, 4).toUpperCase()}`,
        expires_at_ms: v.expires_at ? deadline(v.id, v.expires_at) : null,
        status: v.status,
        qr: v.voucher,
      })),
    [vault.items, state, deadline],
  );

  const { claim: vaultClaim } = vault;
  const onClaim = useCallback(
    async (o: AppOffer): Promise<ClaimResult> => {
      const src = state?.offers.find((x) => x.offer_id === o.offer_id);
      try {
        if (src) {
          await vaultClaim(src);
          return "ok";
        }
        // oferta tocmai a ieșit din stare: backend-ul decide (voucher semnat sau 409), nu punem un voucher nesemnat
        if (view.source !== "live") return "local"; // ofertă demo: voucherul rămâne pe telefon
        if (!deviceId) return "error";
        const r = await claimOffer(o.offer_id, deviceId);
        await saveToVault({ source: "offer", id: r.offer.offer_id, title: r.offer.title, redeem_at: r.offer.redeem_at, voucher: r.voucher, status: "ready" });
        return "ok";
      } catch (e) {
        return e instanceof ApiError && e.status === 409 ? "soldout" : "error";
      }
    },
    [vaultClaim, state, view.source, deviceId],
  );

  const onSubmitClip = useCallback(
    async (c: AppChallenge, url: string, handle: string): Promise<ClipResult> => {
      const live = state?.quests?.some((q) => q.quest_id === c.quest_id);
      if (!live || view.source !== "live" || !deviceId) return { ok: true, demo: true };
      try {
        await submitClip(c.quest_id, { device_id: deviceId, handle, url });
        return { ok: true };
      } catch (e) {
        if (e instanceof ApiError && e.status === 409) return { ok: false, message: "Ai trimis deja un clip pentru challenge-ul ăsta." };
        if (e instanceof ApiError && e.status < 500) return { ok: false, message: "Linkul nu pare un clip valid. Verifică-l și încearcă din nou." };
        return { ok: false, message: "Nu am putut trimite acum. Încearcă din nou peste câteva secunde." };
      }
    },
    [state, view.source, deviceId],
  );

  // panoul de prezentare (desktop): pe backend trimite oferta/challenge-ul real în zona cea mai liberă
  const freest = useCallback(() => {
    const zs = state?.zones ?? [];
    return [...zs].sort((a, b) => a.occupancy - b.occupancy)[0]?.id;
  }, [state]);
  const onSendOffer = useCallback(async () => {
    const to = freest();
    if (view.source !== "live" || !to) return false;
    await admin(() => createOffer({ redeem_at: to, reward_type: "softdrink", limit: 200 }));
    return true;
  }, [view.source, freest]);
  const onSendChallenge = useCallback(async () => {
    const to = freest();
    if (view.source !== "live" || !to) return false;
    await admin(() => createQuest({ zone: to, minutes: 30, reward_type: "merch", slots: 20 }));
    return true;
  }, [view.source, freest]);

  return (
    <PulseApp
      credits={credits}
      nextReward={nextReward}
      zones={zones}
      here={here}
      liveOffer={liveOffer}
      challenges={challenges}
      vault={entries}
      onClaim={onClaim}
      onSubmitClip={onSubmitClip}
      demo={demo}
      demoChallenge={demoChallenge}
      autoDemo={!liveOffer && view.source !== "live"}
      onSendOffer={onSendOffer}
      onSendChallenge={onSendChallenge}
    />
  );
}
