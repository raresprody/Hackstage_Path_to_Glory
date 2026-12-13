# Nibiru Pulse

**Pulse le arată oamenilor din coada de 40 de minute barul liber de lângă, cu un motiv să meargă acolo.**

Când cântă headliner-ul, barurile din jurul scenei principale au cozi de 40 de minute. Mulți renunță și nu mai cumpără nimic. La trei minute de mers, barurile secundare și pavilionul partenerilor stau goale. Când coada crește, pe ecranul de lângă ea apare o ofertă de 15 minute care se folosește doar în zona liberă, cu stoc cât mai încape acolo. O prognoză îi avertizează pe organizatori cu 15–30 de minute înainte. Merge și fără semnal pe telefon.

**Cel mai rapid mod de a-l vedea:** https://nibiru-pulse.vercel.app/tur, un tur ghidat de 3 minute prin toate ecranele, live.

Proiect făcut la HACKSTAGE, 12–13 decembrie 2026. Toate datele sunt simulate și fictive.

![Pagina proiectului](docs/screenshots/landing.jpg)

## Live

| Ecran | Pentru cine | Link |
|---|---|---|
| Turul de 3 minute | juriu, prima vizită | https://nibiru-pulse.vercel.app/tur |
| Pagina proiectului | juriu | https://nibiru-pulse.vercel.app |
| `/app` | fanul, pe telefon | https://nibiru-pulse.vercel.app/app |
| `/display/mainstage` | ecranul de lângă coadă | https://nibiru-pulse.vercel.app/display/mainstage |
| `/scanner` | barmanul din zona liberă | https://nibiru-pulse.vercel.app/scanner |
| `/command-center` | organizatorii | https://nibiru-pulse.vercel.app/command-center |
| API | backend-ul, mereu pornit | https://pulse-api-production-1832f880.up.railway.app/health |

Simularea rulează continuu pe server, la 10 minute de festival pe minut real, și reia seara de la headliner. Toate ecranele văd aceeași seară, live, prin WebSocket.

## Testează în 60 de secunde

Ai nevoie de un laptop și un telefon.

1. Pe laptop deschide **/display/mainstage**. E ecranul de lângă coada de la scena principală: coada de aici, oferta și un QR.
2. Scanează QR-ul cu telefonul. Se deschide **/app** cu oferta. Apasă **Revendică voucherul**: voucherul semnat apare în **Vault**, cu QR-ul lui.
3. Pe laptop deschide **/scanner** și alege zona în care se folosește oferta (scrie pe ofertă). Scanează QR-ul din Vault cu camera sau lipește codul. Rezultatul e **Valid**. A doua scanare dă **Deja folosit**, iar în altă zonă dă **Altă zonă**.
4. Deschide **/command-center**, apoi **Ce a învățat AI-ul**: prognoza cozilor, ce recompensă convinge și vânzările salvate.

Ca să încerci fără semnal: deschide `/app` o dată cu internet, pune telefonul în mod avion, apoi scanează QR-ul de pe display. Voucherul se face pe telefon, iar scanner-ul îl validează fără internet.

## Cele patru ecrane

| Fanul (`/app`) | Barmanul (`/scanner`) |
|---|---|
| <img src="docs/screenshots/app.jpg" width="300" alt="/app pe telefon"> | <img src="docs/screenshots/scanner.jpg" width="300" alt="/scanner"> |

**Ecranul de lângă coadă (`/display/[zona]`)**

![Display](docs/screenshots/display.jpg)

**Organizatorii (`/command-center`)**

![Command center](docs/screenshots/command-center.jpg)

## Cum funcționează

1. **Cu 15–30 de minute înainte.** Prognoza vede că la scena principală se face coadă și că un bar din apropiere rămâne liber.
2. **Oferta.** Motorul pune pe ecranele de lângă coadă (`shown_at`) o ofertă care se folosește doar în zona liberă (`redeem_at`). Stocul nu trece de câți oameni mai încap acolo. Recompensa o alege bandit-ul: fast-track, răcoritoare, credite, merch sau reducere.
3. **Revendicarea.** Fanul scanează QR-ul de pe ecran și primește un voucher semnat Ed25519, legat de telefonul lui.
4. **La bar.** Scanner-ul verifică semnătura cu cheia publică, fără internet, și refuză voucherele din altă zonă, expirate, folosite deja sau peste stoc. Validările se sincronizează când revine semnalul.
5. **Quest-uri.** Challenge-urile video se fac în zonele goale, așa că aduc oameni exact unde e loc. Clipurile trec prin moderare și anti-fraudă înainte de premiu, iar premiile sunt fără alcool.

## Unde e AI-ul

Toate cele trei componente se văd în command center, în panoul **Ce a învățat AI-ul**.

![Ce a învățat AI-ul](docs/screenshots/ai-panel.jpg)

| Componentă | Ce face | Cum se măsoară |
|---|---|---|
| **Prognoza cozilor** (`ai/pulse/forecast.py`) | LightGBM pentru coadă și ocupare, la +15 și +30 min, pe fiecare zonă. Intrări: starea zonei acum, cum s-a schimbat în ultimele 1, 5 și 10 minute, programul scenelor | Pe 10 seri de test (alte seed-uri decât la antrenare), coada la +15 min: eroare medie **0,76 min**, față de **1,28 min** cu regula bazată doar pe program. Prinde dinainte 85% din cozile de peste 10 minute (programul: 76%) |
| **Alegerea recompensei** (`ai/pulse/bandit.py`) | Thompson sampling: învață ce recompensă acceptă oamenii și o alege pe cea care aduce cel mai mult după cost, cu limită de marjă. Nu vede parametrii ascunși ai simulatorului | Câștig net pe seară: **69.699 lei** cu ce a învățat, față de 65.407 lei cu o regulă fixă și 64.538 lei la întâmplare |
| **Explicațiile deciziilor** (`ai/pulse/explain.py`) | Claude (`claude-opus-5-5`) rescrie fiecare decizie din jurnal pe înțelesul unui organizator. Decizia exactă rămâne alături | Apar doar în command center, cu eticheta „Generat de AI”. Fără cheie API, backend-ul merge cu explicațiile salvate |

Fanul nu vede nimic din toate acestea: în `/app` apar doar oferte, credite și vouchere.

## Rezultate

Aceeași seară rulată fără Pulse și cu Pulse. Media pe 10 seri simulate, cu participanți fictivi (`docs/results/`).

| Pe seară | Fără Pulse | Cu Pulse |
|---|---|---|
| Oameni care renunță la coadă | 4.422 | **1.576** |
| Vânzări pierdute din cozi abandonate | 150.365 lei | 53.568 lei |
| Vânzări salvate | 0 | **86.324 lei** |

Și dacă oamenii ar răspunde la oferte de două ori mai rar decât în simulare, tot se salvează **48.713 lei** pe seară.

## Fără semnal

La festival, rețeaua mobilă pică prima. De aceea:

- **Oferta vine de pe ecran, nu de pe internet.** QR-ul de pe display conține oferta semnată. Telefonul verifică semnătura și își face singur voucherul.
- **Barmanul nu are nevoie de internet.** Scanner-ul are doar cheia publică, deci un scanner furat nu poate crea vouchere false. Validările se trimit când revine semnalul, iar un voucher folosit pe două scanere offline e prins la sincronizare.
- **Un QR copiat nu dă vouchere la nesfârșit.** Stocul e semnat în ofertă, iar scanner-ul și serverul se opresc la el.
- **Aplicația se deschide în mod avion.** Un service worker păstrează `/app`, `/scanner` și ecranele de display după prima vizită. Revendicările și clipurile trimise fără semnal așteaptă și pleacă singure.

## Arhitectura

```
ai/          Python 3.12, FastAPI + WebSocket: simulator, prognoză, motor de oferte,
             bandit, semnare Ed25519, quest-uri, explicații LLM. Pe Railway.
web/         Next.js + Tailwind: cele patru ecrane. Pe Vercel.
web/lib/     client REST + WebSocket, verificare Ed25519 în browser, Vault în IndexedDB,
             cozile offline, fallback pe o seară înregistrată (web/public/demo/scenario.json).
docs/        brief, decizii, contractele dintre module, rezultate, deploy.
```

Contractele (evenimente, ofertă, payload-ul semnat din QR) sunt în [`docs/CONTRACTS.md`](docs/CONTRACTS.md), iar deciziile tehnice în [`docs/DECISIONS.md`](docs/DECISIONS.md). Dacă backend-ul nu răspunde, command center-ul și display-urile trec singure pe seara înregistrată.

### Rulare locală

```bash
cd ai && uv sync && uv run uvicorn pulse.api:app --port 8000
```

```bash
cd web && pnpm install && NEXT_PUBLIC_PULSE_API=http://localhost:8000 pnpm dev
```

Teste: `cd ai && uv run pytest` (40) și `cd web && pnpm test` (7, inclusiv vectorii de test Ed25519 comuni cu backend-ul). Deploy-ul e descris în [`docs/DEPLOY.md`](docs/DEPLOY.md).

## Regulile HACKSTAGE

- Tot codul e scris în timpul evenimentului, în acest repo.
- Fără date personale: participanții, clipurile și creatorii sunt simulați, cu nume clar fictive (`fan_demo_NN`).
- Conținutul generat de AI e etichetat în interfață: explicațiile din jurnal („Generat de AI”), harta 2.5D („Hartă generată cu AI”) și panoul „Ce a învățat AI-ul”.
- Bibliotecile și instrumentele AI folosite sunt în [`docs/DISCLOSURE.md`](docs/DISCLOSURE.md).
- Recompensele din quest-uri sunt fără alcool. Ofertele cu alcool ar apărea doar după verificarea vârstei.
- Fără mărci sau handle-uri reale de terți în interfață.

## Echipa

| Rol | GitHub |
|---|---|
| AI, backend, deploy, integrare | [@raresprody](https://github.com/raresprody) |
| Frontend | [@Denixzertyux](https://github.com/Denixzertyux) |
| Quest-uri și challenge-uri video | [@sebilicaboss123](https://github.com/sebilicaboss123) |
