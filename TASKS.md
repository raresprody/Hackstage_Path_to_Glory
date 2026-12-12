# TASKS

Status: TODO / DOING / BLOCKED / DONE. Rezervarea se face după protocolul din `CLAUDE.md`.
A = AI și date, B = aplicația participantului și vouchere, C = dashboard, scanner și pitch. Owner-ul sugerat e doar orientativ; contează coloana Owner.

## Faza 1 — lanțul cap-coadă, urât dar funcțional (10:00–15:00)

| ID | Task | Sugerat | Owner | Status | Start | Note |
|---|---|---|---|---|---|---|
| T01 | Schelet repo: Next.js în `web/`, FastAPI în `ai/`, deploy de test pe Vercel | B | | TODO | | |
| T02 | `docs/CONTRACTS.md`: evenimente simulator, prognoză, ofertă, payload QR | A+B+C | | TODO | | împreună, max 45 min |
| T03 | Simulator simplu: participanți virtuali, 4 zone, programul scenelor, cozi | A | | TODO | | |
| T04 | Endpoint `/state` și `/offers` cu date din simulator | A | | TODO | | |
| T05 | `/app`: tab Acasă cu oferta activă și statusul zonelor (mock, apoi live) | B | | TODO | | |
| T06 | Vouchere: semnare Ed25519 pe server, QR în Vault, salvare locală | B | | TODO | | |
| T07 | `/scanner`: citire QR cu camera, verificare offline cu cheia publică, coadă de sincronizare | C | | TODO | | |
| T08 | `/command-center`: hartă pe zone și densitate live | C | | TODO | | |
| T09 | Sincronizare live între cele 3 ecrane | C | | TODO | | |

## Faza 2 — partea deșteaptă (15:00–02:00)

| ID | Task | Sugerat | Owner | Status | Start | Note |
|---|---|---|---|---|---|---|
| T10 | Model de prognoză a densității la 15–30 min, cu eroarea afișată | A | | TODO | | |
| T11 | Bandit Thompson sampling pe tipuri de ofertă, cu limită de marjă | A | | TODO | | |
| T12 | Rulare comparativă: seara fără Pulse vs cu Pulse (cozi, venit recuperat) | A | | TODO | | cifrele pentru pitch |
| T13 | Command center: jurnal de decizii AI explicat pe înțeles (LLM) | C | | TODO | | |
| T14 | Command center: grafic înainte/după și curba de învățare a bandit-ului | C | | TODO | | |
| T15 | `/app`: onboarding în 3 pași, header cu credite și bară de progres | B | | TODO | | |
| T16 | `/app`: tab Quest-uri cu trimitere link TikTok și verificare pe metadate | B | | TODO | | |
| T17 | PWA offline: service worker, Vault disponibil în Airplane Mode | B | | TODO | | |
| T18 | Antifraudă simplă la quest-uri (link duplicat, conturi multiple) | A | | TODO | | bonus |
| T19 | Agent pentru organizatori în command center, cu reguli de siguranță | A sau C | | TODO | | bonus, doar dacă e timp |

## Faza 3 — finisare și predare (02:00–10:00)

| ID | Task | Sugerat | Owner | Status | Start | Note |
|---|---|---|---|---|---|---|
| T20 | Prezentare de 4 minute (slide-uri) | C | | TODO | | |
| T21 | Scenariul demo-ului, repetat de cel puțin 3 ori cu cronometru | toți | | TODO | | |
| T22 | Video de demo de rezervă, înregistrat până la 08:00 | C | | TODO | | |
| T23 | README final: problemă, arhitectură, cum rulezi, link-uri | B | | TODO | | |
| T24 | `docs/DISCLOSURE.md` complet și verificat | A | | TODO | | obligatoriu din regulament |
| T25 | Acces de citire la repo pentru juriu, link-uri trimise înainte de 10:00 | Prody | | TODO | | predare la 09:30, nu la 09:59 |
