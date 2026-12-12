/**
 * Vault-ul participantului și coada offline a scanner-ului, în IndexedDB.
 * Dacă IndexedDB lipsește (Safari privat), merge în memorie până la reîncărcare.
 */
import { getWallet } from "./client";
import type { WalletItem, ZoneId } from "./types";
import { parsePayload, parseVoucher } from "./voucher";

const DB = "nibiru-pulse";
const VERSION = 1;
type StoreName = "vault" | "outbox" | "kv";

let dbp: Promise<IDBDatabase | null> | null = null;
const mem: Record<StoreName, Map<IDBValidKey, unknown>> = { vault: new Map(), outbox: new Map(), kv: new Map() };
let memSeq = 0;

function db(): Promise<IDBDatabase | null> {
  if (dbp) return dbp;
  dbp = new Promise((resolve) => {
    if (typeof indexedDB === "undefined") return resolve(null);
    const req = indexedDB.open(DB, VERSION);
    req.onupgradeneeded = () => {
      const d = req.result;
      if (!d.objectStoreNames.contains("vault")) d.createObjectStore("vault", { keyPath: "id" });
      if (!d.objectStoreNames.contains("outbox")) d.createObjectStore("outbox", { autoIncrement: true });
      if (!d.objectStoreNames.contains("kv")) d.createObjectStore("kv");
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  });
  return dbp;
}

const wrap = <T>(r: IDBRequest<T>) => new Promise<T>((res, rej) => ((r.onsuccess = () => res(r.result)), (r.onerror = () => rej(r.error))));

async function op<T>(store: StoreName, mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>, fallback: () => T): Promise<T> {
  const d = await db();
  if (!d) return fallback();
  return wrap(f(d.transaction(store, mode).objectStore(store)));
}

export const kvGet = <T>(key: string) => op<T | undefined>("kv", "readonly", (s) => s.get(key), () => mem.kv.get(key) as T | undefined);
export const kvSet = (key: string, value: unknown) => op("kv", "readwrite", (s) => s.put(value, key), () => (mem.kv.set(key, value), key));

/* ---------- device_id: 8 caractere [a-z0-9] (D4) ---------- */
const DEVICE = "pulse:device-id";
export function newDeviceId(): string {
  const abc = "abcdefghijklmnopqrstuvwxyz0123456789";
  return Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => abc[b % 36]).join("");
}
let devicePromise: Promise<string> | null = null;
/** Un singur device_id pe telefon, chiar dacă mai multe componente îl cer deodată la prima pornire. */
export function getDeviceId(): Promise<string> {
  devicePromise ??= loadDeviceId().catch((e) => {
    devicePromise = null;
    throw e;
  });
  return devicePromise;
}
async function loadDeviceId(): Promise<string> {
  let id: string | null = null;
  try {
    id = localStorage.getItem(DEVICE);
  } catch {
    /* privat */
  }
  id ??= (await kvGet<string>("device_id")) ?? null;
  if (!id || !/^[a-z0-9]{8}$/.test(id)) id = newDeviceId();
  try {
    localStorage.setItem(DEVICE, id);
  } catch {
    /* privat */
  }
  await kvSet("device_id", id);
  return id;
}

/* ---------- Vault ---------- */
export interface VaultItem extends WalletItem {
  reward_type: string | null;
  shown_at: ZoneId | null;
  expires_at: number | null;
  saved_at: number;
}

const listeners = new Set<() => void>();
export const onVaultChange = (f: () => void) => (listeners.add(f), () => void listeners.delete(f));
const changed = () => listeners.forEach((f) => f());

export function toVaultItem(w: WalletItem): VaultItem {
  const p = parseVoucher(w.voucher);
  const f = p ? parsePayload(p.payload) : null;
  return { ...w, reward_type: f?.reward_type ?? null, shown_at: f?.shown_at ?? null, expires_at: f?.expires_at ?? null, saved_at: Math.floor(Date.now() / 1000) };
}

export async function saveToVault(w: WalletItem): Promise<VaultItem> {
  const item = toVaultItem(w);
  await op("vault", "readwrite", (s) => s.put(item), () => (mem.vault.set(item.id, item), item.id));
  changed();
  return item;
}

export async function listVault(): Promise<VaultItem[]> {
  const all = await op<VaultItem[]>("vault", "readonly", (s) => s.getAll() as IDBRequest<VaultItem[]>, () => [...mem.vault.values()] as VaultItem[]);
  return all.sort((a, b) => b.saved_at - a.saved_at);
}

/** Aduce starea de pe server (folosit / anulat de anti-fraudă) și premiile primite cât telefonul a fost închis. */
export async function syncWallet(deviceId: string): Promise<VaultItem[]> {
  try {
    const remote = await getWallet(deviceId);
    const local = new Map((await listVault()).map((v) => [v.id, v]));
    for (const w of remote) {
      const old = local.get(w.id);
      if (!old || old.status !== w.status || old.voucher !== w.voucher) await saveToVault(w);
    }
  } catch {
    /* offline: rămâne ce e local */
  }
  return listVault();
}

/* ---------- coada offline a scanner-ului ---------- */
export async function outboxAdd(v: unknown): Promise<void> {
  await op("outbox", "readwrite", (s) => s.add(v), () => (mem.outbox.set(++memSeq, v), memSeq));
}
export async function outboxAll<T>(): Promise<{ key: IDBValidKey; value: T }[]> {
  const d = await db();
  if (!d) return [...mem.outbox.entries()].map(([key, value]) => ({ key, value: value as T }));
  const s = d.transaction("outbox", "readonly").objectStore("outbox");
  const [keys, values] = await Promise.all([wrap(s.getAllKeys()), wrap(s.getAll())]);
  return keys.map((key, i) => ({ key, value: values[i] as T }));
}
export async function outboxRemove(keys: IDBValidKey[]): Promise<void> {
  const d = await db();
  if (!d) return void keys.forEach((k) => mem.outbox.delete(k));
  const s = d.transaction("outbox", "readwrite").objectStore("outbox");
  await Promise.all(keys.map((k) => wrap(s.delete(k))));
}
