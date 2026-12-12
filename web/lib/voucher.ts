/**
 * Payload semnat și voucher (D2–D4), verificat în browser cu Ed25519.
 *   P1.<offer_id>.<shown_at>.<redeem_at>.<reward_type>.<claim_until>.<expires_at>.<stock>.<sig>
 *   V1.<device_id>.<payload>
 * Se verifică bytes-ii UTF-8 de dinaintea ultimului „.”, fără să reconstruim nimic.
 * Aceleași reguli ca Engine.validate din ai/pulse/engine.py; `duplicate` și `revoked`
 * le știe doar serverul, la sincronizare.
 * Fără importuri interne la runtime, ca testul să ruleze direct cu `node --test`.
 */
import { verifyAsync } from "@noble/ed25519";
import type { ScanOutcome, ZoneId } from "./types";

export const CLOCK_SKEW = 60; // secunde (D4)

export interface PayloadFields {
  offer_id: string;
  shown_at: ZoneId;
  redeem_at: ZoneId;
  reward_type: string;
  claim_until: number;
  expires_at: number;
  stock: number;
}

export function b64uDecode(text: string): Uint8Array {
  const b64 = text.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((text.length + 3) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function parsePayload(payload: string): PayloadFields | null {
  const cut = payload.lastIndexOf(".");
  if (cut <= 0) return null;
  const parts = payload.slice(0, cut).split(".");
  if (parts.length !== 8 || parts[0] !== "P1") return null;
  const [, offer_id, shown_at, redeem_at, reward_type, cu, ea, st] = parts;
  const nums = [cu, ea, st].map(Number);
  if (nums.some((n) => !Number.isInteger(n))) return null;
  return {
    offer_id,
    shown_at: shown_at as ZoneId,
    redeem_at: redeem_at as ZoneId,
    reward_type,
    claim_until: nums[0],
    expires_at: nums[1],
    stock: nums[2],
  };
}

export function parseVoucher(voucher: string): { device_id: string; payload: string } | null {
  if (!voucher.startsWith("V1.")) return null;
  const rest = voucher.slice(3);
  const dot = rest.indexOf(".");
  if (dot <= 0) return null;
  const device_id = rest.slice(0, dot);
  const payload = rest.slice(dot + 1);
  if (!payload.startsWith("P1.")) return null;
  return { device_id, payload };
}

export function makeVoucher(deviceId: string, payload: string): string {
  return `V1.${deviceId}.${payload}`;
}

/** Câmpurile, dacă semnătura e bună; altfel null. */
export async function verifyPayload(payload: string, publicKeyB64u: string): Promise<PayloadFields | null> {
  const cut = payload.lastIndexOf(".");
  if (cut <= 0) return null;
  const body = payload.slice(0, cut);
  const sig = payload.slice(cut + 1);
  try {
    const sigBytes = b64uDecode(sig);
    const pub = b64uDecode(publicKeyB64u);
    if (sigBytes.length !== 64 || pub.length !== 32) return null;
    const ok = await verifyAsync(sigBytes, new TextEncoder().encode(body), pub);
    return ok ? parsePayload(payload) : null;
  } catch {
    return null;
  }
}

export interface LocalCheck {
  outcome: ScanOutcome;
  detail: string;
  offer_id: string | null;
  device_id: string | null;
  fields: PayloadFields | null;
}

export interface CheckOptions {
  zone: ZoneId;
  publicKey: string;
  now?: number; // secunde Unix
  /** offer_id:device_id → deja scanat pe acest scanner */
  used?: Set<string>;
  zoneName?: (z: ZoneId) => string;
}

export const usedKey = (offerId: string, deviceId: string) => `${offerId}:${deviceId}`;

/** Verificarea offline de pe scanner. Nu marchează voucherul ca folosit: asta face scanner.ts. */
export async function checkVoucher(voucher: string, o: CheckOptions): Promise<LocalCheck> {
  const parsed = parseVoucher(voucher.trim());
  if (!parsed) return { outcome: "bad_signature", detail: "Codul nu e un voucher Pulse.", offer_id: null, device_id: null, fields: null };
  const fields = await verifyPayload(parsed.payload, o.publicKey);
  if (!fields) return { outcome: "bad_signature", detail: "Semnătura nu se verifică.", offer_id: null, device_id: parsed.device_id, fields: null };
  const base = { offer_id: fields.offer_id, device_id: parsed.device_id, fields };
  if (fields.redeem_at !== o.zone) {
    const name = o.zoneName?.(fields.redeem_at) ?? fields.redeem_at;
    return { ...base, outcome: "wrong_zone", detail: `Se folosește doar la ${name}.` };
  }
  const now = o.now ?? Math.floor(Date.now() / 1000);
  if (now > fields.expires_at + CLOCK_SKEW) return { ...base, outcome: "expired", detail: "Voucherul a expirat." };
  if (o.used?.has(usedKey(fields.offer_id, parsed.device_id))) return { ...base, outcome: "used", detail: "Voucherul a fost folosit deja." };
  return { ...base, outcome: "valid", detail: "Valid." };
}
