// Canalul local dintre ecrane: BroadcastChannel + LocalStorage.
// Merge doar între tab-urile aceluiași browser. E calea de demo pe un singur laptop (D9);
// între dispozitive, sincronizarea vine din WebSocket-ul FastAPI (D7), prin web/lib (OPS).
// Mesajele au aceeași formă ca în D7: { type, ts, data }.

export type PulseMessage =
  | { type: "offer.created"; ts: number; data: OfferBroadcast }
  | { type: "offer.expired"; ts: number; data: { offer_id: string } }
  | { type: "led.message"; ts: number; data: { zone: string; text: string } };

export type OfferBroadcast = {
  offer_id: string;
  shown_at: string;
  redeem_at: string;
  redeem_name: string;
  reward_type: RewardType;
  title: string;
  stock: number;
  walk_minutes: number;
  expires_at: number;
};

export type RewardType = "softdrink" | "fasttrack" | "merch" | "credits";

const CHANNEL = "nibiru-pulse";
const LAST_OFFER = "pulse:last-offer";

let channel: BroadcastChannel | null = null;
const getChannel = () => {
  if (typeof window === "undefined" || !("BroadcastChannel" in window)) return null;
  channel ??= new BroadcastChannel(CHANNEL);
  return channel;
};

export function publish(msg: PulseMessage) {
  getChannel()?.postMessage(msg);
  try {
    if (msg.type === "offer.created") localStorage.setItem(LAST_OFFER, JSON.stringify(msg.data));
    if (msg.type === "offer.expired") localStorage.removeItem(LAST_OFFER);
  } catch {
    // modul privat din Safari poate refuza LocalStorage; canalul merge oricum
  }
}

export function subscribe(fn: (msg: PulseMessage) => void) {
  const ch = getChannel();
  const handler = (e: MessageEvent<PulseMessage>) => fn(e.data);
  ch?.addEventListener("message", handler);
  return () => ch?.removeEventListener("message", handler);
}

export function lastOffer(): OfferBroadcast | null {
  try {
    const raw = localStorage.getItem(LAST_OFFER);
    return raw ? (JSON.parse(raw) as OfferBroadcast) : null;
  } catch {
    return null;
  }
}
