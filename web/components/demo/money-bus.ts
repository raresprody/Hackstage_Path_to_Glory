// Canal local pentru cifrele de business din command center, între tab-urile aceluiași browser.
// /app anunță un clip aprobat, /scanner anunță un voucher validat; command center le adună peste datele live.

export type MoneyEvent =
  | { type: "ugc"; views: number }
  | { type: "redeem"; amount: number };

/** cât costă 1.000 de vizualizări cumpărate ca reclamă: 40 RON, adică 0,04 RON pe vizualizare */
export const RON_PER_VIEW = 0.04;
/** vizualizări estimate pentru un clip aprobat în demo */
export const VIEWS_PER_CLIP = 18_000;
/** coșul mediu la barul liber: băutura din ofertă plus una cumpărată de prieten */
export const BASKET_RON = 45;

const NAME = "nibiru-pulse-money";
let ch: BroadcastChannel | null = null;
const channel = () => {
  if (typeof window === "undefined" || !("BroadcastChannel" in window)) return null;
  ch ??= new BroadcastChannel(NAME);
  return ch;
};

export function announce(e: MoneyEvent) {
  channel()?.postMessage(e);
}

export function onMoney(fn: (e: MoneyEvent) => void) {
  const c = channel();
  const h = (m: MessageEvent<MoneyEvent>) => fn(m.data);
  c?.addEventListener("message", h);
  return () => c?.removeEventListener("message", h);
}
