/**
 * Pulse fără semnal pe telefon.
 *
 * 1. Oferta vine de pe ecranul de lângă coadă: QR-ul de pe /display duce la /app#o=<payload P1 semnat>.
 *    Telefonul verifică semnătura local (cheia publică din cache), iar voucherul V1.<device>.<payload>
 *    se construiește pe telefon. Scanner-ul îl validează la fel ca pe unul cerut online.
 * 2. Revendicarea se anunță la server când revine semnalul (coada `claim-outbox`), ca stocul și
 *    wallet-ul să fie la zi. Dacă serverul spune că s-a terminat stocul, voucherul semnat rămâne valid.
 * 3. Clipurile pentru challenge-uri stau în coada `clip-outbox` și pleacă singure când revine semnalul.
 */
import { ApiError, claimOffer, submitClip } from "./client";
import { kvGet, kvSet, saveToVault } from "./vault";
import { makeVoucher, parsePayload, verifyPayload, type PayloadFields } from "./voucher";

/** Aceleași titluri ca în backend (ai/pulse/engine.py, TITLES). */
export const REWARD_TITLES: Record<string, string> = {
  fasttrack: "Fast-track la bar",
  softdrink: "Răcoritoare din partea casei",
  credits: "Credite Nibiru x2",
  merch: "-30% la merch",
  discount: "-20% la bar",
};

/** Cât după ce s-a schimbat QR-ul de pe ecran (la 30 s) mai acceptăm oferta: omul citește, apoi apasă. */
export const SCREEN_GRACE = 180;

export interface ScreenOffer {
  payload: string;
  fields: PayloadFields;
  title: string;
  /** true dacă am verificat semnătura pe telefon (avem cheia publică în cache) */
  verified: boolean;
}

/** Oferta din adresa deschisă de QR-ul de pe ecran (#o=P1...), sau null. */
export async function offerFromUrl(hash: string, publicKey: string | null): Promise<ScreenOffer | null> {
  const m = /[#&]o=([A-Za-z0-9._-]+)/.exec(hash);
  if (!m) return null;
  const payload = m[1];
  const fields = publicKey ? await verifyPayload(payload, publicKey) : parsePayload(payload);
  if (!fields) return null;
  return { payload, fields, title: REWARD_TITLES[fields.reward_type] ?? "Ofertă Pulse", verified: !!publicKey };
}

export const screenOfferOpen = (o: ScreenOffer, now = Date.now() / 1000) => now <= o.fields.claim_until + SCREEN_GRACE;

/** Revendicare fără internet: voucherul se face pe telefon din payload-ul semnat de server. */
export async function claimFromScreen(o: ScreenOffer, deviceId: string) {
  const voucher = makeVoucher(deviceId, o.payload);
  const item = await saveToVault({ source: "offer", id: o.fields.offer_id, title: o.title, redeem_at: o.fields.redeem_at, voucher, status: "ready" });
  await pushOutbox("claim-outbox", { offer_id: o.fields.offer_id, device_id: deviceId });
  void flushOutboxes();
  return item;
}

interface PendingClip {
  quest_id: string;
  body: { device_id: string; handle: string; url: string };
  at: number;
}

/** Clipul nu a putut pleca (fără semnal): îl ținem și îl trimitem singuri mai târziu. */
export async function queueClip(quest_id: string, body: PendingClip["body"]) {
  await pushOutbox<PendingClip>("clip-outbox", { quest_id, body, at: Math.floor(Date.now() / 1000) });
}

export const isNetworkError = (e: unknown) => !(e instanceof ApiError);

async function pushOutbox<T>(key: string, item: T) {
  const list = (await kvGet<T[]>(key)) ?? [];
  list.push(item);
  await kvSet(key, list);
  notify();
}

/** Câte lucruri așteaptă semnal (revendicări + clipuri). */
export async function pendingCount() {
  const [c, k] = await Promise.all([kvGet<unknown[]>("claim-outbox"), kvGet<unknown[]>("clip-outbox")]);
  return (c?.length ?? 0) + (k?.length ?? 0);
}

let flushing = false;
/** Trimite tot ce a așteptat. Ce primește răspuns de la server (chiar și refuz) iese din coadă. */
export async function flushOutboxes() {
  if (flushing || (typeof navigator !== "undefined" && !navigator.onLine)) return;
  flushing = true;
  try {
    const claims = (await kvGet<{ offer_id: string; device_id: string }[]>("claim-outbox")) ?? [];
    const leftC: typeof claims = [];
    for (const c of claims) {
      try {
        await claimOffer(c.offer_id, c.device_id);
      } catch (e) {
        if (isNetworkError(e)) leftC.push(c); // încă fără semnal; 409/404 = serverul a decis, voucherul semnat rămâne
      }
    }
    await kvSet("claim-outbox", leftC);

    const clips = (await kvGet<PendingClip[]>("clip-outbox")) ?? [];
    const leftK: PendingClip[] = [];
    for (const c of clips) {
      try {
        await submitClip(c.quest_id, c.body);
      } catch (e) {
        if (isNetworkError(e)) leftK.push(c);
      }
    }
    await kvSet("clip-outbox", leftK);
  } finally {
    flushing = false;
    notify();
  }
}

const listeners = new Set<() => void>();
export const onOutboxChange = (f: () => void) => (listeners.add(f), () => void listeners.delete(f));
const notify = () => listeners.forEach((f) => f());

if (typeof window !== "undefined") {
  window.addEventListener("online", () => void flushOutboxes());
  setTimeout(() => void flushOutboxes(), 2000);
  setInterval(() => void flushOutboxes(), 20_000);
}
