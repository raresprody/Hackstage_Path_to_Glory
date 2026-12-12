# web/lib (T05)

Tot ce le trebuie ecranelor ca să meargă pe backend-ul din `ai/`, cu fallback offline. Componentele primesc datele prin props, iar paginile le iau din hook-urile de aici, în locul lui `getPulseSnapshot()` din `web/data/mockPulseData.ts`.

```ts
import { usePulse, usePulseControls, useVault, useScanner, offerShownAt, kpi } from "@/lib";
```

## Hook-uri

| Hook | Ecran | Ce dă |
|---|---|---|
| `usePulse()` | toate | `PulseView`: `source` (`live` / `demo` / `connecting`), `connected`, `state` (zone, oferte, KPI, prognoză, quest-uri, bandit), `decisions`, `clips`, `validations`, `publicKey` |
| `usePulseControls()` | command center | `jump("headliner")`, `reset()`, `speed(10)`, `claim(offer, deviceId)`. Merg la fel pe live și pe demo |
| `useVault()` | `/app` | `deviceId`, `items` (voucherele din IndexedDB, cu `status`), `claim(offer)`. `claim` aruncă `ApiError` cu `status: 409` când s-a terminat stocul |
| `useScanner({zone, scannerId})` | `/scanner` | `scan(text)` → `{outcome, detail}` validat offline, `pending` (scanări nesincronizate), `setOffline(on)` (comutatorul „Offline mode”), `sync()` |
| `usePulseMessages(fn)` | oricare | mesajele WS brute, pentru efecte (vibrație la `offer.created`, sunet la `validation`) |

Selectori: `offerShownAt(v, zone)` (oferta pentru `/display/[zona]`), `offersRedeemAt`, `zoneById`, `kpi(v, id)`, `walkMinutes(v, from, to)`.

Pentru ce nu e acoperit de hook-uri, funcțiile REST sunt în `client.ts`: `getQuests`, `getClips`, `submitClip`, `getWallet`, plus rutele de admin (`createOffer`, `stopOffer`, `simOverride`, `setAutopilot`, `createQuest`, `approveClip`, `demoClip` etc.).

## Moduri

- **auto (implicit):** se conectează la `NEXT_PUBLIC_PULSE_API` prin WebSocket. Dacă backend-ul nu răspunde în 5 s sau pică de 3 ori la rând, trece singur pe seara din `public/demo/scenario.json` (D9). Verifică la 15 s dacă backend-ul a revenit și se întoarce pe live.
- **`?demo=1`** în URL forțează demo-ul, **`?live=1`** forțează live fără fallback. `NEXT_PUBLIC_PULSE_MODE` face același lucru pentru tot deploy-ul.
- **Pe demo**, toate tab-urile din același browser au același ceas. `jump`, `reset` și `speed` se propagă între ele, iar scanările de pe `/scanner` apar în `/command-center`. Revendicarea face voucherul local, din payload-ul semnat cu cheia de demo, deci scanner-ul îl validează la fel.

## Configurare

| Variabilă (Vercel) | Exemplu |
|---|---|
| `NEXT_PUBLIC_PULSE_API` | URL-ul fix de pe Railway (T10). Local: `http://localhost:8000` |
| `NEXT_PUBLIC_PULSE_MODE` | `auto` (implicit), `live` sau `demo` |

Token-ul de admin nu se pune într-o variabilă `NEXT_PUBLIC_*`, pentru că ar ajunge public în bundle. Command center-ul îl cere o dată operatorului și îl ține în localStorage: `setAdminToken(token)`.

## Vouchere și offline

- **Verificarea Ed25519** se face în browser, cu `@noble/ed25519`, pe formatul D2–D4. Testul pe `docs/test-vectors.json` (D3) dă exact rezultatele backend-ului: `pnpm test`.
- **Scanner-ul** ține minte ce a scanat (`used`) și pune fiecare scanare într-o coadă în IndexedDB. Când are semnal, o trimite la `POST /validations`. Serverul poate răspunde `duplicate` (folosit pe alt scanner cât erau offline) sau `revoked` (premiu anulat de anti-fraudă).
- **Cheia publică** vine de la `/keys` și rămâne în localStorage, ca scanner-ul să valideze și după o repornire fără semnal. Pe Railway trebuie setată `PULSE_SIGNING_KEY`, altfel cheia se schimbă la fiecare repornire și voucherele vechi pică.
- **`device_id`** are 8 caractere `[a-z0-9]`, generat o dată pe telefon.

## Tipuri

`api-types.ts` e generat din contract: `pnpm gen:api`, după orice schimbare în `docs/openapi.json`. `types.ts` dă numele scurte (`Offer`, `State`, `Zone`...) și mesajele WS (`PulseMessage`).
