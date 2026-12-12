# Nibiru Pulse · TikTok Quests (MVP)

Festivalierii devin promotori TikTok ai festivalului. Filmează quest-uri în locație, clipurile aprobate urcă pe ecranul gigant din Food Court, iar vizualizările reale (verificate anti-boți) deblochează recompense: reduceri la bar, merch, upgrade VIP.

> Concept HACKSTAGE, nu produs oficial Nibiru sau Beach, Please!. Toți creatorii, clipurile și cifrele sunt fictive.

## Pornire

Cere Node.js 18.18+ (testat pe Node 22).

```bash
cd tiktok-pulse
npm install
npm run dev
```

Deschide http://localhost:3000. Pagina de start e un **Demo Launcher** cu 3 butoane care deschid ecranele în tab-uri separate:

| Ruta | Ecran | Unde îl arăți |
|---|---|---|
| `/app` | aplicația participantului (mobil) | telefon sau fereastră îngustă |
| `/billboard` | ecranul LED 16:9 | proiector / TV, apasă F11 |
| `/admin` | Control Center pentru organizatori și sponsori | laptop |

Pe alt telefon din aceeași rețea: `npm run dev -- -H 0.0.0.0`, apoi `http://<ip-laptop>:3000/app`. Parametrul `?u=u4` deschide aplicația ca alt creator.

Nu are nevoie de bază de date sau chei. Datele stau în memoria serverului și pornesc din `lib/seed.ts`. Butonul **Reset demo** din `/admin` le readuce la starea inițială.

## Demo de 3 minute pentru juriu

Deschide `/billboard` pe ecranul mare, `/app` pe telefon și `/admin` pe laptop.

1. **Quest în 15 secunde.** În `/app`, la Flash Quest-ul de la Stage B, apasă „Trimite TikTok-ul” → „Folosește un link demo” → „Trimite”. Se văd verificările (link, public, `#Nibiru2026`), iar recompensa apare imediat în Wallet. Clipul intră în coada de moderare din `/admin`.
2. **Moderare.** În `/admin` apasă „Aprobă”. Doar clipurile aprobate apar pe billboard.
3. **Viral Spike.** În Demo Simulator, cu `@andreea.vibes` selectat, apasă „Viral Spike”. Billboard-ul o pune în „Viral of the Hour” (cu QR spre profilul ei), ticker-ul anunță, iar telefonul primește Tier 1 și Tier 2 Merch.
4. **Voucher dinamic.** În `/app` → Wallet → „Activează la bar”. Serverul verifică din nou clipul și dă un QR valid 5 minute, cu numărătoare inversă. În `/admin` → „Validare la bar” → „Scanează” (sau lipești codul). A doua scanare e refuzată.
5. **Post & Delete.** În simulator apasă „Post & Delete” pe `@andreea.vibes`, apoi în `/app` încearcă să activezi alt voucher. Verificarea pică: voucherele se anulează, contul e suspendat și dispare de pe billboard. Apare în „Anti-fraudă”.
6. **Bot Attack.** Alege `@radu.drops` și apasă „Bot Attack” (+40.000 vizualizări, 35 de like-uri). Clipul e marcat, dispare de pe billboard și pierde premiile.
7. **Flash Quest.** Din „Lansează Flash Quest” trimiți o provocare de 30 de minute pentru o zonă goală. Apare pe telefoane (notificare + countdown) și pe billboard.

Cardurile ROI de sus (vizualizări organice, clipuri UGC, vouchere folosite, CPM estimat) se actualizează live la fiecare pas.

## Design

Stilul vizual e inspirat de [Open-Generative-AI](https://github.com/Anil-matcha/Open-Generative-AI) (MIT): negru aproape pur, panouri „glass”, cyan electric `#22d3ee` cu mov `#a855f7`, butoane uppercase și un layout de studio cu sidebar de iconițe în `/admin`. Am preluat doar limbajul vizual (paletă, spațiere, tipografie). Codul e scris de la zero, conform regulamentului. Tokenii sunt în `tailwind.config.ts`, iar clasele comune (`card`, `btn-primary`, `tile`, `label`) sunt în `app/globals.css`. Fontul Inter se încarcă de pe Google Fonts. Fără internet, se folosește fontul sistemului.

## Cum funcționează

- **Un singur backend** în rutele API Next.js (`app/api/*`), cu un store în memorie (`lib/store.ts`).
- **Sincronizare live prin Server-Sent Events** (`/api/stream`): la fiecare schimbare, toate ecranele primesc starea nouă. Dacă SSE pică, clientul trece pe polling la 2 secunde.
- **Praguri duble pentru premii:** Tier 1 = 10k vizualizări și 500 like-uri, Tier 2 = 50k și 2.500, Tier 3 = 200k și 10.000.
- **Anti-boți:** un clip e blocat dacă like-urile sunt sub 2% din vizualizări (de la 5.000 de vizualizări în sus), sau dacă un salt brusc de peste 5.000 de vizualizări vine cu sub 2% like-uri.
- **Anti „Post & Delete”:** voucherul nu are QR static. La „Activează la bar” serverul verifică încă o dată clipul. Dacă a dispărut, anulează voucherele și suspendă contul. Verificarea se repetă și la scanarea de la bar.
- **QR-ul voucherului:** `NP1.<voucher>.<expirare>.<semnătură HMAC-SHA256>`, valid 5 minute, folosibil o singură dată.
- **Link-uri TikTok reale:** pentru un link real, serverul încearcă oEmbed-ul public TikTok (fără cheie) ca să vadă dacă clipul e public și are hashtag-ul. Link-urile demo (ID care începe cu `7512`) și cazurile fără internet folosesc metadate simulate, marcate „metadate demo” în moderare. Vizualizările vin din simulator: API-ul oficial cu statistici cere aprobare de la TikTok.
- **CPM estimat:** costul recompenselor emise / vizualizări organice × 1.000, comparat cu un reper de 30 RON pentru reclame plătite. Reperul e o estimare de lucru și se schimbă cu `PAID_CPM_RON` în `.env.local`.

## Structura

```
tiktok-pulse/
  app/
    page.tsx              Demo Launcher
    app/page.tsx          participant (quest-uri, tier-uri, wallet, trimitere clip)
    billboard/page.tsx    ecran LED 16:9
    admin/page.tsx        moderare, anti-fraudă, Flash Quest, ROI, Demo Simulator
    api/state             GET starea completă
    api/stream            SSE
    api/action/[name]     POST: submit, activate, redeem, moderate, flash, clear-bot, unban,
                          sim-spike, sim-post-delete, sim-bot, reset
  lib/
    types.ts              schema: User, Quest, Submission, Voucher, TickerEvent, Metrics
    config.ts             hashtag, praguri, zone, reguli anti-fraudă
    seed.ts               9 creatori fictivi, 4 quest-uri, 13 clipuri
    store.ts              toată logica de business
    tiktok.ts             parsare link + oEmbed
    live.ts               hook-ul de sincronizare și clasamentele
```

## Limitări cunoscute

- Starea e în memoria unui singur proces Node. Merge cu `npm run dev` sau `npm start` pe un laptop sau un server. Pe Vercel (serverless) instanțele nu împart memoria, deci sincronizarea nu e garantată acolo.
- Token-urile QR active sunt incluse în starea publică, ca să meargă butonul „Scanează” din `/admin`. Într-un produs real, ar ajunge doar la telefonul proprietarului.
