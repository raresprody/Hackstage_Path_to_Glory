"use client";
/**
 * Hook-urile pentru ecrane. Componentele primesc datele prin props de la pagini; paginile
 * le iau de aici, în locul lui getPulseSnapshot() din web/data/mockPulseData.ts.
 */
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { pulse } from "./live";
import { emptyView, type PulseView } from "./reducer";
import { Scanner, type ScannerOptions } from "./scanner";
import type { Offer, PulseMessage } from "./types";
import { getDeviceId, listVault, onVaultChange, saveToVault, syncWallet, type VaultItem } from "./vault";

const SERVER_VIEW = emptyView();

/** Starea live: zone, oferte, KPI, prognoză, quest-uri, decizii, clipuri, validări. */
export function usePulse(): PulseView {
  return useSyncExternalStore(pulse().subscribe, pulse().getSnapshot, () => SERVER_VIEW);
}

/** Comenzile (jump, reset, speed, claim), aceleași pe live și pe demo. */
export const usePulseControls = () => pulse().controls;

/** Efecte pe mesaje: vibrație la ofertă nouă, sunet la scanare etc. */
export function usePulseMessages(fn: (m: PulseMessage) => void) {
  useEffect(() => pulse().onMessage(fn), [fn]);
}

export function useDeviceId(): string | null {
  const [id, setId] = useState<string | null>(null);
  useEffect(() => void getDeviceId().then(setId), []);
  return id;
}

/** Vault-ul din /app: voucherele telefonului, persistente offline, plus revendicarea. */
export function useVault() {
  const deviceId = useDeviceId();
  const [items, setItems] = useState<VaultItem[]>([]);
  const refresh = useCallback(() => void listVault().then(setItems), []);

  useEffect(() => {
    refresh();
    return onVaultChange(refresh);
  }, [refresh]);
  useEffect(() => {
    if (!deviceId) return;
    void syncWallet(deviceId);
    const off = pulse().onMessage((m) => {
      if (m.type === "wallet.reward" && m.data.device_id === deviceId) void saveToVault(m.data.item);
    });
    const onOnline = () => void syncWallet(deviceId);
    window.addEventListener("online", onOnline);
    return () => {
      off();
      window.removeEventListener("online", onOnline);
    };
  }, [deviceId]);

  /** Aruncă ApiError cu status 409 dacă oferta s-a terminat. */
  const claim = useCallback(
    async (offer: Offer) => {
      const id = deviceId ?? (await getDeviceId());
      const res = await pulse().controls.claim(offer, id);
      return saveToVault({ source: "offer", id: res.offer.offer_id, title: res.offer.title, redeem_at: res.offer.redeem_at, voucher: res.voucher, status: "ready" });
    },
    [deviceId],
  );

  return { deviceId, items, claim };
}

/** Scanner-ul din /scanner. `scan` validează offline; coada se trimite singură când revine semnalul. */
export function useScanner(o: ScannerOptions) {
  const scanner = useMemo(() => new Scanner(o), [o.zone, o.scannerId]); // eslint-disable-line react-hooks/exhaustive-deps
  const [pending, setPending] = useState(0);
  const [offline, setOfflineState] = useState(false);
  const update = useCallback(() => void scanner.pending().then(setPending), [scanner]);

  useEffect(() => {
    update();
    const flush = () => void scanner.sync().then(update);
    const t = setInterval(flush, 5000);
    window.addEventListener("online", flush);
    return () => {
      clearInterval(t);
      window.removeEventListener("online", flush);
    };
  }, [scanner, update]);

  const scan = useCallback(async (raw: string) => {
    const r = await scanner.scan(raw);
    update();
    return r;
  }, [scanner, update]);

  const setOffline = useCallback((on: boolean) => {
    scanner.setForcedOffline(on);
    setOfflineState(on);
    if (!on) void scanner.sync().then(update);
  }, [scanner, update]);

  return { scan, pending, offline, setOffline, sync: () => scanner.sync().then((r) => (update(), r)) };
}
