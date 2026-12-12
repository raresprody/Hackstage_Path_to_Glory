# NIBIRU PULSE — HACKSTAGE MVP

Crowd-yield engine pentru festival: mută mulțimea din zonele aglomerate spre „dead-zones” cu
**Pulse Drops** generate de un **AI Yield Agent**, transformă fanii în creatori prin **Viral Quests** pe TikTok
și validează voucherele **100% offline** cu semnături HMAC-SHA256.

> Concept de hackathon (HACKSTAGE). Nu este un produs oficial al festivalului.

## Rulare locală

Cerințe: Node.js 18.17+ (recomandat 20 sau 22).

```bash
npm install
npm run dev            # http://localhost:3000
```

Build de producție (mai rapid pe scenă):

```bash
npm run build && npm start
```

## Rute

| Rută | Ce e | Unde o deschizi la pitch |
|------|------|--------------------------|
| `/` (sau `/stage`) | **Stage view**: toate cele 3 ecrane pe un singur monitor + Pitch Mode deschis | proiector, varianta „un singur laptop” |
| `/app` | Participant PWA (Pulse Radar, Viral Quests, Vault) | telefon / fereastră îngustă |
| `/command-center` | Organizer dashboard 16:9 (KPI, Digital Twin, AI Yield Agent, analytics) | proiector |
| `/scanner` | Scanner barman, Airplane Mode, validare offline, Offline Sync Queue | telefon / tabletă |

Toate tab-urile **aceluiași browser** se sincronizează instant (BroadcastChannel + LocalStorage).
Deschide `/command-center`, `/app` și `/scanner` în 3 ferestre și apasă „Force AI Flash Drop”.

## /app pe scurt (UX)

* Tutorial de 3 pași la prima deschidere (swipe sau „Continuă”), redeschis oricând din butonul **?**.
* Header de retenție: sold, bară de progres spre următoarea recompensă, **Bonus Zilnic (+25)** o dată pe zi.
* **Acasă**: o singură ofertă flash mare cu „Vreau Oferta”, zonele ca pastile Liber/Moderat/Plin, ticker social.
* **Quest-uri**: carduri simple; tap deschide un bottom sheet cu „Copiază Hashtag & Sunet”, link + „Link Demo”, „Trimite la Verificare”.
* **Vault**: carduri stil Apple Wallet; tap deschide QR-ul mare cu „Gata de scanat (Merge și Offline)”.
* Detaliile tehnice (hash-uri, bytes, telemetrie) apar doar în /command-center și /scanner.
* **Reset Demo** resetează și tutorialul.

## Pitch Mode (funcții de prezentare)

* Buton **Pitch** în bara de sus (pe `/` e deschis implicit).
* **→ / PageDown**: pasul următor • **←**: pasul anterior • **P**: auto-play • **F**: fullscreen • **Esc**: închide cardul.
* 10 pași scriptați (intro → Headliner Rush → AI decide → claim → TikTok quest → recompensă → Airplane Mode → anti-fraudă → sync → impact).
  Fiecare pas execută acțiunile reale în aplicație, nu e o animație falsă.
* **Spotlight** pe zona despre care vorbești, **speaker notes** sub fiecare pas, **cronometru** de pitch (devine roșu după 3:00).
* Pitch Mode trimite comenzi și către ferestrele `/app` și `/scanner` deschise separat (același browser).
* **Reset Demo State** (dublu click: „Confirmă reset”) pentru repetiții curate.

## Arhitectură

```
src/
  app/                    rute Next.js App Router (/, /app, /command-center, /scanner, /stage)
  components/
    ParticipantApp.tsx    View 1 – PWA mobil
    CommandCenter.tsx     View 2 – dashboard organizator
    Scanner.tsx           View 3 – scanner offline (html5-qrcode + quick-select)
    FestivalMap.tsx       harta SVG a sectoarelor (digital twin)
    PitchDirector.tsx     Pitch Mode: scenariu, auto-play, spotlight, cronometru
    Stage.tsx, Shell.tsx  layout-uri (rute sau hash pentru mockup)
  lib/
    store.tsx             motorul de sync: React Context + LocalStorage + BroadcastChannel + leader election
    engine.ts             simulare mulțime, AI Yield Agent, claim, quests, scanner, KPI
    crypto.ts             HMAC-SHA256 (Web Crypto, cu fallback JS pentru HTTP pe LAN)
    data.ts               date demo românești (sectoare, creatori TikTok, piese Global Records, RON)
backend/main.py           relay FastAPI opțional pentru demo pe mai multe dispozitive
scripts/build-mock.mjs    generează mockup-ul într-un singur fișier HTML (mock-dist/index.html)
```

### Token offline

```json
{ "id": "pass_…", "title": "1+1 Any Drink @ South Bar Sector", "sector": "South Bar Sector",
  "exp": 1765000000000, "nonce": "a66b1480c0f899ca", "v": 45, "sig": "<hmac-sha256 hex>" }
```

`sig = HMAC_SHA256(edgeKey, id|title|sector|exp|nonce|v)`. Scannerul verifică semnătura, expirarea și
`redeemed_nonces` (anti double-spend) fără rețea. În Airplane Mode tranzacțiile intră în Offline Sync Queue
și ajung în Command Center când revine conexiunea. ~220 B per pass.

## Demo pe mai multe dispozitive (opțional)

BroadcastChannel funcționează doar în același browser. Pentru proiector + telefoane pe același Wi-Fi:

```bash
# terminal 1
npm run dev:lan                                 # Next pe 0.0.0.0:3000
# terminal 2
cd backend && pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000
```

Pe fiecare dispozitiv deschide o dată: `http://<ip-laptop>:3000/app?sync=http://<ip-laptop>:8000`
(`?sync=off` dezactivează). Pe HTTP simplu camera nu pornește (browserele o cer pe HTTPS), dar quick-select merge.

## Mockup într-un singur fișier

```bash
npm run mock     # → mock-dist/index.html, se deschide direct în browser, fără server
```

Navigare prin hash: `#stage`, `#app`, `#command-center`, `#scanner`.

## Efecte (sunet, vibrație, lumină)

- Sunetele sunt sintetizate live cu Web Audio (fără fișiere audio). Pornesc după primul click pe pagină; butonul cu difuzor din bara de sus le oprește.
- Doar fereastra pe care o privești face sunet, celelalte taburi sincronizate tac.
- Efectele pornesc din starea sincronizată, deci apar în orice tab: Flash Drop cinematic (flash, undă de șoc, titlu mare, confetti), telefoane care vibrează și se luminează, hartă cu mulțimea care curge spre drop, vouchere holografice 3D, scanner cu inele verzi la validare și glitch roșu la respingere.
- Pe telefon se folosește și vibrația (navigator.vibrate). Cu „reduce motion” activ, animațiile mari se opresc.
