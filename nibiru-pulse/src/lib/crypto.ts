import type { SignedToken } from "./types";
import { randomHex } from "./util";

/**
 * Demo edge key. In production every scanner gets a per-event key provisioned
 * over MDM before gates open, rotated per day. Scanners never need the network
 * to validate a pass: they only need this key + the clock.
 */
export const EDGE_KEY = "NIBIRU-PULSE//HACKSTAGE-2026//edge-key-v1";

const enc = new TextEncoder();

function toHex(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/* ---------- Pure-JS SHA-256 fallback (crypto.subtle is missing on plain-HTTP LAN IPs) ---------- */
const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function sha256(data: Uint8Array): Uint8Array {
  const h = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const bitLen = data.length * 8;
  const padLen = ((data.length + 9 + 63) >> 6) << 6;
  const buf = new Uint8Array(padLen);
  buf.set(data);
  buf[data.length] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(padLen - 4, bitLen >>> 0);
  view.setUint32(padLen - 8, Math.floor(bitLen / 0x100000000));
  const w = new Uint32Array(64);
  for (let off = 0; off < padLen; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const a = w[i - 15], b = w[i - 2];
      const s0 = ((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3);
      const s1 = ((b >>> 17) | (b << 15)) ^ ((b >>> 19) | (b << 13)) ^ (b >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [A, B, C, D, E, F, G, H] = h;
    for (let i = 0; i < 64; i++) {
      const S1 = ((E >>> 6) | (E << 26)) ^ ((E >>> 11) | (E << 21)) ^ ((E >>> 25) | (E << 7));
      const ch = (E & F) ^ (~E & G);
      const t1 = (H + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = ((A >>> 2) | (A << 30)) ^ ((A >>> 13) | (A << 19)) ^ ((A >>> 22) | (A << 10));
      const maj = (A & B) ^ (A & C) ^ (B & C);
      const t2 = (S0 + maj) >>> 0;
      H = G; G = F; F = E; E = (D + t1) >>> 0; D = C; C = B; B = A; A = (t1 + t2) >>> 0;
    }
    h[0] = (h[0] + A) >>> 0; h[1] = (h[1] + B) >>> 0; h[2] = (h[2] + C) >>> 0; h[3] = (h[3] + D) >>> 0;
    h[4] = (h[4] + E) >>> 0; h[5] = (h[5] + F) >>> 0; h[6] = (h[6] + G) >>> 0; h[7] = (h[7] + H) >>> 0;
  }
  const out = new Uint8Array(32);
  const ov = new DataView(out.buffer);
  for (let i = 0; i < 8; i++) ov.setUint32(i * 4, h[i]);
  return out;
}

function hmacSha256Js(key: Uint8Array, msg: Uint8Array): Uint8Array {
  let k = key.length > 64 ? sha256(key) : key;
  const block = new Uint8Array(64);
  block.set(k);
  const ipad = block.map((b) => b ^ 0x36);
  const opad = block.map((b) => b ^ 0x5c);
  const inner = new Uint8Array(64 + msg.length);
  inner.set(ipad);
  inner.set(msg, 64);
  const ih = sha256(inner);
  const outer = new Uint8Array(64 + 32);
  outer.set(opad);
  outer.set(ih, 64);
  return sha256(outer);
}

let cachedKey: CryptoKey | null = null;

export function cryptoEngine(): "WebCrypto" | "JS-fallback" {
  return typeof crypto !== "undefined" && crypto.subtle ? "WebCrypto" : "JS-fallback";
}

export async function hmacHex(message: string, secret = EDGE_KEY): Promise<string> {
  if (typeof crypto !== "undefined" && crypto.subtle) {
    try {
      if (!cachedKey || secret !== EDGE_KEY) {
        const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
        if (secret !== EDGE_KEY) {
          return toHex(await crypto.subtle.sign("HMAC", key, enc.encode(message)));
        }
        cachedKey = key;
      }
      return toHex(await crypto.subtle.sign("HMAC", cachedKey, enc.encode(message)));
    } catch {
      /* fall through to JS */
    }
  }
  return toHex(hmacSha256Js(enc.encode(secret), enc.encode(message)));
}

export function canonical(t: Omit<SignedToken, "sig">): string {
  return [t.id, t.title, t.sector, t.exp, t.nonce, t.v].join("|");
}

export async function signToken(input: { id: string; title: string; sector: string; exp: number; v: number }): Promise<SignedToken> {
  const base = { ...input, nonce: randomHex(8) };
  const sig = await hmacHex(canonical(base));
  return { ...base, sig };
}

/** Constant-time-ish compare. */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

export async function verifySignature(t: SignedToken): Promise<boolean> {
  const expected = await hmacHex(canonical(t));
  return safeEqual(expected, t.sig);
}

export function parseToken(raw: string): SignedToken | null {
  try {
    const o = JSON.parse(raw);
    if (o && typeof o.id === "string" && typeof o.sig === "string" && typeof o.exp === "number" && typeof o.nonce === "string") {
      return { id: o.id, title: String(o.title ?? ""), sector: String(o.sector ?? ""), exp: o.exp, nonce: o.nonce, v: Number(o.v ?? 0), sig: o.sig };
    }
  } catch {
    /* ignore */
  }
  return null;
}

export const tokenBytes = (t: SignedToken) => enc.encode(JSON.stringify(t)).length;
