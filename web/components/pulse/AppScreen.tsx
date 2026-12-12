"use client";

// Leagă /app de web/lib (OPS): zonele, oferta și challenge-urile live, Vault-ul din IndexedDB.
// Fără backend, web/lib rulează scenariul demo; dacă nici acela nu răspunde, rămân datele mock.

import { useCallback, useEffect, useMemo, useState } from "react";
import { ApiError, claimFromScreen, claimOffer, createOffer, createQuest, getClips, isNetworkError, offerFromUrl, onOutboxChange, pendingCount, queueClip, saveToVault, screenOfferOpen, submitClip, syncWallet, useDeviceId, usePulse, usePulseMessages, useVault, walkMinutes, type PulseMessage, type Quest, type ScreenOffer, type ZoneId } from "@/lib";
import { admin } from "@/components/command-center/useFestival";
import { MAP_ZONE, ZONE_NAMES, type AppChallenge, type AppOffer, type AppZone, type DemoAppChallenge, type DemoAppOffer, type VaultEntry } from "@/data/mockPulseData";
import { demoZoneQuests, type AreaId, type ClipState, type Difficulty, type QuestProgress, type ZoneQuest } from "./zoneCatalog";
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
const hostOf = (wire: string) => ZONE_NAMES[wire as keyof typeof ZONE_NAMES] ?? wire;
const RANK: Record<ClipState, number> = { approved: 3, pending: 2, rejected: 1 };

/** termenele vin în timpul serverului (state.now); pe telefon le ținem în ceasul local */
function useSkew(now: number | undefined) {
  const [skew, setSkew] = useState(0);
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
  const deadline = useCallback((at: number) => Math.round((at + skew) * 1000), [skew]);

  // Premiile din challenge-uri: aprobat → apare în Vault, clip șters sau marcat de anti-fraudă → anulat.
  // Pe lângă mesajele WS, verificăm wallet-ul la 10 s, ca să nu pierdem nimic dacă WS-ul a căzut o clipă.
  const onClip = useCallback(
    (m: PulseMessage) => {
      if ((m.type === "clip.flagged" || m.type === "clip.approved") && deviceId && m.data.device_id === deviceId) void syncWallet(deviceId);
    },
    [deviceId],
  );
  usePulseMessages(onClip);
  useEffect(() => {
    if (!deviceId || view.source !== "live") return;
    const t = setInterval(() => void syncWallet(deviceId), 10_000);
    return () => clearInterval(t);
  }, [deviceId, view.source]);

  // Clipurile mele, pentru starea quest-urilor din zone și Zone Master Bonus.
  const [myClips, setMyClips] = useState<Record<string, QuestProgress>>({});
  const loadMine = useCallback(async () => {
    if (!deviceId) return;
    try {
      const list = await getClips({ status: "all", device_id: deviceId, limit: 200 });
      const out: Record<string, QuestProgress> = {};
      for (const c of list) {
        const st = c.status as ClipState;
        const prev = out[c.quest_id];
        if (!prev || RANK[st] > RANK[prev.status] || (st === prev.status && c.views > prev.views))
          out[c.quest_id] = { status: st, views: c.views, likes: c.likes, unlocked: c.unlocked ?? [] };
      }
      setMyClips(out);
    } catch {
      // fără backend rămâne ce știm
    }
  }, [deviceId]);
  useEffect(() => {
    if (!deviceId || view.source !== "live") return;
    const first = setTimeout(() => void loadMine(), 0);
    const t = setInterval(() => void loadMine(), 3_000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, [deviceId, view.source, loadMine]);
  const onMine = useCallback(
    (m: PulseMessage) => {
      if (m.type === "sim.reset") setMyClips({});
      if ((m.type === "clip.created" || m.type === "clip.approved" || m.type === "clip.flagged") && deviceId && m.data.device_id === deviceId) void loadMine();
    },
    [deviceId, loadMine],
  );
  usePulseMessages(onMine);

  const zones = useMemo<AppZone[]>(() => {
    if (!state) return mockZones;
    return mockZones.map((z) => {
      const live = state.zones.find((x) => mapId(x.id) === z.map_id);
      return live ? { ...z, occupancy: Math.min(1, live.occupancy), queue_minutes: Math.round(live.queue_minutes) } : z;
    });
  }, [state, mockZones]);

  // fără semnal: live, dar deconectat (web/lib păstrează ultima stare reală)
  const [netDown, setNetDown] = useState(false);
  useEffect(() => {
    const upd = () => setNetDown(!navigator.onLine);
    const t = setTimeout(upd, 0);
    window.addEventListener("online", upd);
    window.addEventListener("offline", upd);
    return () => {
      clearTimeout(t);
      window.removeEventListener("online", upd);
      window.removeEventListener("offline", upd);
    };
  }, []);
  const offline = netDown || (view.source === "live" && !view.connected && !!state);
  const [pending, setPending] = useState(0);
  useEffect(() => {
    const upd = () => void pendingCount().then(setPending);
    upd();
    return onOutboxChange(upd);
  }, []);

  // QR-ul de pe ecranul de lângă coadă deschide /app#o=<oferta semnată>: merge și fără semnal pe telefon
  const [screen, setScreen] = useState<ScreenOffer | null>(null);
  useEffect(() => {
    const read = () =>
      void offerFromUrl(window.location.hash, view.publicKey).then((o) => {
        if (o && screenOfferOpen(o)) setScreen(o);
      });
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, [view.publicKey]);
  const screenOffer = useMemo<AppOffer | null>(() => {
    if (!screen) return null;
    const f = screen.fields;
    return {
      offer_id: f.offer_id,
      title: screen.title,
      reward_type: f.reward_type,
      from: mapId(f.shown_at),
      to: mapId(f.redeem_at),
      walk_minutes: walkMinutes(view, f.shown_at as ZoneId, f.redeem_at as ZoneId) ?? 4,
      stock: f.stock,
      expires_at_ms: f.expires_at * 1000,
      code: `PLS-${f.offer_id.slice(0, 4).toUpperCase()}`,
    };
  }, [screen, view]);

  const liveOffer = useMemo<AppOffer | null>(() => {
    if (screenOffer) return screenOffer;
    if (!state?.offers.length) return null;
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
      expires_at_ms: deadline(o.expires_at),
      code: o.code,
    };
  }, [state, here, deadline, screenOffer]);

  const challenges = useMemo<AppChallenge[]>(() => {
    if (!state?.quests?.length) return [];
    return state.quests
      .filter((q: Quest) => q.active && q.kind !== "daily" && q.slots_used < q.slots)
      .map((q: Quest) => ({
        area: q.area ?? null,
        quest_id: q.quest_id,
        title: q.title,
        prompt: q.prompt,
        hashtag: q.hashtag,
        host: ZONE_NAMES[q.zone as keyof typeof ZONE_NAMES] ?? q.zone,
        zone: mapId(q.zone),
        reward_label: q.reward_label,
        reward_type: q.reward_type,
        slots_left: q.slots - q.slots_used,
        expires_at_ms: deadline(q.ends_at),
      }));
  }, [state, deadline]);

  // Quest-urile zilnice pe zonele din /app; fără backend, catalogul demo cu aceleași texte.
  const zoneQuests = useMemo<ZoneQuest[]>(() => {
    const daily = (state?.quests ?? []).filter((q: Quest) => q.kind === "daily" && q.active && q.area);
    if (!daily.length) return view.source === "live" ? [] : demoZoneQuests(mapId, hostOf);
    return daily.map((q: Quest) => ({
      quest_id: q.quest_id,
      title: q.title,
      prompt: q.prompt,
      hashtag: q.hashtag,
      host: hostOf(q.zone),
      zone: mapId(q.zone),
      reward_label: q.reward_label,
      reward_type: q.reward_type,
      slots_left: q.slots - q.slots_used,
      expires_at_ms: deadline(q.ends_at),
      area: q.area as AreaId,
      format_tag: q.format_tag ?? "",
      mode: q.mode ?? "festival",
      difficulty: (q.difficulty ?? null) as Difficulty | null,
      milestones: q.milestones ?? [],
    }));
  }, [state, view.source, deadline]);

  // „Claim QR”: QR-ul unei trepte ține 5 minute, așa că cerem wallet-ul acum, ca să-l avem proaspăt
  const onClaimStep = useCallback(async () => {
    if (deviceId) await syncWallet(deviceId);
  }, [deviceId]);

  const entries = useMemo<VaultEntry[]>(
    () =>
      vault.items.map((v) => ({
        id: v.id,
        kind: v.source === "quest" ? "quest" : "offer",
        title: v.title,
        to: mapId(v.redeem_at),
        code: state?.offers.find((o) => o.offer_id === v.id)?.code ?? `PLS-${v.id.slice(0, 4).toUpperCase()}`,
        expires_at_ms: v.expires_at ? v.expires_at * 1000 : null,
        status: v.status,
        qr: v.voucher,
      })),
    [vault.items, state],
  );

  const { claim: vaultClaim } = vault;
  const onClaim = useCallback(
    async (o: AppOffer): Promise<ClaimResult> => {
      // oferta luată de pe ecran: online o cerem la server, fără semnal facem voucherul pe telefon din payload-ul semnat
      if (screen && o.offer_id === screen.fields.offer_id) {
        const id = deviceId;
        if (!id) return "error";
        const online = view.source === "live" && view.connected && state?.offers.some((x) => x.offer_id === o.offer_id);
        try {
          if (online) {
            const r = await claimOffer(o.offer_id, id);
            await saveToVault({ source: "offer", id: r.offer.offer_id, title: r.offer.title, redeem_at: r.offer.redeem_at, voucher: r.voucher, status: "ready" });
          } else await claimFromScreen(screen, id);
        } catch (e) {
          if (e instanceof ApiError && e.status === 409) return "soldout";
          if (!isNetworkError(e)) return "error";
          await claimFromScreen(screen, id);
        }
        history.replaceState(null, "", window.location.pathname + window.location.search);
        setScreen(null);
        return "ok";
      }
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
    [vaultClaim, state, view.source, view.connected, deviceId, screen],
  );

  const onSubmitClip = useCallback(
    async (c: AppChallenge, url: string, handle: string): Promise<ClipResult> => {
      const live = state?.quests?.some((q) => q.quest_id === c.quest_id);
      if (!live || view.source !== "live" || !deviceId) return { ok: true, demo: true };
      try {
        await submitClip(c.quest_id, { device_id: deviceId, handle, url });
        return { ok: true };
      } catch (e) {
        if (isNetworkError(e)) {
          // fără semnal: clipul pleacă singur când revine
          await queueClip(c.quest_id, { device_id: deviceId, handle, url });
          return { ok: true, queued: true };
        }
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
      zoneQuests={zoneQuests}
      progress={view.source === "live" ? myClips : undefined}
      onClaimStep={onClaimStep}
      vault={entries}
      onClaim={onClaim}
      onSubmitClip={onSubmitClip}
      demo={demo}
      demoChallenge={demoChallenge}
      autoDemo={!liveOffer && view.source !== "live"}
      onSendOffer={onSendOffer}
      onSendChallenge={onSendChallenge}
      offline={offline}
      pending={pending}
    />
  );
}
