# Decizii tehnice

Decizii luate înainte de T02, ca să nu le redeschidem la fiecare task. `docs/CONTRACTS.md` (T02) pornește de la ele și le detaliază. O decizie de aici se schimbă doar cu acordul celorlalți doi și cu `scripts/pulse-log.sh info`.

Fiecare decizie are un „de ce”, ca agentul care o citește să nu o „repare” din neștiință.

## D1. Zonele au ID-uri fixe

| ID | Nume afișat | Rol în demo |
|---|---|---|
| `mainstage` | Mainstage Orbit | zona cu coadă |
| `south_bar` | South Bar Sector | bar liber |
| `sponsor_arena` | Sponsor Arena | activarea sponsorului |
| `underground` | Underground Stage | scena B |

URL-urile folosesc ID-ul: `/display/mainstage`, `/scanner?zone=south_bar`.

**De ce:** sunt folosite în payload-ul semnat, în URL-uri, în simulator și în UI. Dacă fiecare le scrie altfel, semnăturile și filtrele pică.

## D2. Payload-ul semnat e un string fix, nu JSON

QR-ul de pe display conține un link: `https://<domeniu-vercel>/app/claim#<payload>`.

```
P1.<offer_id>.<shown_at>.<redeem_at>.<reward_type>.<claim_until>.<expires_at>.<stock>.<sig>
```

- Câmpurile sunt despărțite prin `.`, iar ordinea de mai sus e fixă. Niciun câmp nu conține `.`.
- `offer_id` e un ID scurt (`[a-z0-9]{8}`). Timpii (`claim_until`, `expires_at`) sunt secunde Unix UTC, întregi.
- `reward_type` ia una dintre valorile `fasttrack`, `softdrink`, `credits`, `merch`, `discount`.
- `sig` e semnătura Ed25519, în base64url fără `=`. Se semnează **exact bytes-ii UTF-8 ai string-ului de dinaintea ultimului `.`**, adică totul de la `P1` până la `stock` inclusiv.
- Verificarea taie la ultimul `.` și verifică pe ce a rămas, fără să parseze și să reconstruiască string-ul.

**De ce:** dacă Python semnează JSON și JS îl re-serializează, ordinea cheilor sau spațiile diferă și semnătura pică fără ca vreo parte să greșească. Link-ul cu `#` face ca și camera nativă a telefonului să deschidă aplicația. Partea de după `#` nu pleacă la server, deci revendicarea merge și offline, dacă pagina e deja în cache.

## D3. Chei și biblioteci Ed25519

- Cheia privată stă doar în backend, în variabila `PULSE_SIGNING_KEY` (32 de bytes raw, base64url). Nu intră niciodată în repo.
- Cheia publică (32 de bytes raw, base64url) e în `NEXT_PUBLIC_PULSE_PUBKEY` pe Vercel și e servită și la `GET /pubkey`.
- În Python folosim `cryptography` (`Ed25519PrivateKey`), iar în browser `@noble/ed25519`, nu WebCrypto. În `@noble/ed25519` folosim funcțiile async (`verifyAsync`) sau setăm explicit funcția sha512.
- **Vector de test comun:** AI pune în `docs/test-vectors.json` o cheie de test, un payload semnat și unul cu semnătura stricată. OPS scrie un test în `web/lib` care trebuie să le accepte, respectiv să le refuze. Fără testul ăsta verde, T04 și T05 nu sunt gata.

**De ce:** suportul WebCrypto pentru Ed25519 diferă între browsere, mai ales pe iPhone. Vectorul de test prinde din prima oră nepotrivirile dintre Python și JS.

## D4. Rotirea QR-ului și voucherul legat de dispozitiv

- Display-ul cere un payload proaspăt semnat la fiecare 30 de secunde. La rotire rămâne același `offer_id` și se schimbă doar `claim_until` (= acum + 90 s) și semnătura. Voucherul rămâne valabil până la `expires_at`, adică vreo 15 minute.
- `/app` păstrează cel mult un voucher pe `offer_id`, deci o rotire nouă nu îi dă aceluiași telefon încă un voucher.
- La revendicare, `/app` verifică semnătura și `claim_until`, apoi salvează în Vault voucherul `{ payload, device_id, claimed_at }`. `device_id` e un ID aleatoriu generat o dată și ținut în IndexedDB.
- QR-ul de voucher pe care îl scanează barmanul conține `V1.<device_id>.<payload>`.
- Scanner-ul verifică semnătura ofertei, `expires_at` și `redeem_at` = zona lui, apoi refuză perechea (`offer_id`, `device_id`) dacă a mai văzut-o.
- Toleranța la ceas e de 60 de secunde pe orice verificare de timp.

**Limita, spusă deschis:** offline, un voucher copiat pe alt telefon poate fi folosit o dată pe fiecare scanner. Dublurile se văd în command center la sincronizare. În pitch: „offline nu poți preveni 100%, dar limitezi și detectezi”.

**De ce:** fără rotire, o poză a QR-ului trimisă pe grup golește stocul. Telefonul nu poate semna cu cheia serverului, deci legătura cu dispozitivul se face prin `device_id`, iar dublurile se prind prin deduplicare, nu prin semnătură.

## D5. Stocul offline se împarte pe scannere

Stocul ofertei vine din capacitatea liberă a zonei `redeem_at` (vezi brief-ul). Fiecare scanner primește la pornire o cotă din stocul zonei lui și scade local din ea. Rămășițele se reconciliază la sincronizare.

**De ce:** offline, două scannere nu își pot spune unul altuia cât s-a consumat.

## D6. Contractul are o singură sursă: modelele Pydantic

- Toate formele de date (`Zone`, `State`, `Offer`, `Validation`, mesajele WebSocket) se definesc ca modele Pydantic în `ai/`.
- FastAPI le publică automat la `/openapi.json`.
- `web/lib/api-types.ts` se generează cu `openapi-typescript` prin `pnpm gen:api`. Fișierul generat nu se editează de mână.
- Mock-urile din `web/lib` folosesc aceste tipuri, ca să nu poată ieși din contract.

**De ce:** trei oameni și trei agenți vor modifica fiecare câmpurile „în bine”. Cu o singură sursă, o nepotrivire devine eroare de compilare, nu bug în demo.

## D7. Transport: REST + un singur WebSocket

- `NEXT_PUBLIC_API_URL` e mereu `https://...`, iar WebSocket-ul e la `wss://.../ws`.
- Mesajele WebSocket au forma `{ "type": ..., "ts": <unix>, "data": ... }`. Tipurile de mesaje sunt `state`, `offer.created`, `offer.expired`, `validation`, `sim.reset`.
- CORS permite domeniul Vercel și `localhost:3000`.
- Toate timpii reali sunt în secunde Unix UTC. Timpul din simulare e într-un câmp separat, `sim_time` (`"23:40"`).

**De ce:** o pagină HTTPS nu are voie să vorbească cu un backend `http://` sau `ws://`, iar asta pică de obicei abia la primul deploy.

## D8. Ceasul simulării e accelerat și se poate reseta

- Simularea acoperă o seară între 18:00 și 02:00 și se reia în buclă. Viteza implicită e 10x (`SIM_SPEED=10`), deci 1 minut real înseamnă 10 minute de festival.
- Același `seed` dă aceeași seară, ceea ce face rularea comparativă reproductibilă.
- Command center-ul controlează simularea prin trei endpoint-uri: `POST /sim/reset`, `POST /sim/jump` (`to=headliner`) și `POST /sim/speed`. Toate cer header-ul `X-Pulse-Admin` cu valoarea din `PULSE_ADMIN_TOKEN`.
- Fără token, command center-ul doar se uită.

**De ce:** la 20:00 juriul poate intra fix într-un moment în care nu se întâmplă nimic. Iar fără token, oricine cu link-ul ne poate reseta demo-ul în timp ce îl testează altcineva.

## D9. Dacă backend-ul nu răspunde, frontend-ul rulează un scenariu înregistrat

- AI exportă din simulator o seară completă în `web/public/demo/scenario.json`, cu stări pe zone, oferte și validări pe o linie de timp. Ofertele sunt semnate cu cheia de demo.
- Clientul din `web/lib` trece pe scenariu dacă backend-ul nu răspunde în 3 secunde sau dacă WebSocket-ul cade de mai mult de 10 secunde. Revine singur când backend-ul răspunde iar.
- Command center-ul și scanner-ul arată un badge vizibil, „Demo offline”. `/app` nu arată nimic tehnic.

**De ce:** juriul poate testa link-ul singur. O pagină albă ne scoate din selecție, un demo înregistrat nu.

## D10. Backend-ul pe Railway, cu starea în memorie

- Imaginea e făcută dintr-un `Dockerfile` pe `python:3.12-slim`, cu `libgomp1` instalat, pentru LightGBM.
- Rulează o singură instanță, fără bază de date. O repornire resetează simularea, ceea ce e acceptabil.
- Cloudflare Tunnel rămâne rezervă, nu planul principal.

**De ce:** laptopul intră în sleep, iar tunelul rapid primește alt URL la fiecare pornire. Iar fără `libgomp1`, LightGBM nu pornește în container.

## D11. Cine adaugă dependențe

- În `web/` adaugă dependențe doar OPS. Ceilalți le cer prin jurnal, cu `info`.
- În `ai/` adaugă doar AI, prin `uv` (`pyproject.toml` + `uv.lock`).
- Orice dependență nouă intră în `docs/DISCLOSURE.md` în același commit.

**De ce:** `package.json` și lockfile-ul sunt locul numărul unu pentru conflicte de merge când lucrează trei agenți deodată.

## D12. Textele din `/app` sunt șabloane fixe

Textele ofertelor din `/app` vin din șabloane scrise de noi, pe `reward_type` și zonă. LLM-ul scrie doar în command center, unde textul e etichetat „Generat de AI”. Apelurile la Claude se fac doar din backend, cheia `ANTHROPIC_API_KEY` stă doar pe server, iar explicațiile pentru scenariul de demo se salvează în cache.

**De ce:** regulamentul cere etichetarea conținutului AI, iar brief-ul interzice cuvinte tehnice în `/app`. Cu șabloane, regula și brief-ul nu se mai contrazic.

## D13. iPhone-ul real se testează devreme

Camera (scanarea QR-ului din `/app` și din `/scanner`) se testează pe un iPhone real cu Safari, prin link-ul Vercel, înainte de 13:00.

**De ce:** Safari pe iPhone se poartă diferit la cameră, iar dacă aflăm asta la 19:00 nu mai avem timp de o soluție.
