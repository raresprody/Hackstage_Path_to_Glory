# TASKS

Status: TODO / DOING / BLOCKED / DONE. Rezervarea se face după protocolul din `CLAUDE.md`, iar fiecare rezervare se anunță și în jurnal (`scripts/pulse-log.sh intent`).
Roluri: **FE** = frontend (toate ecranele), **AI** = `ai/` (simulare, prognoză, oferte, API), **OPS** = integrare, deploy, `web/lib`, QA și prezentare. Coloana `Rol` e orientativă; contează coloana `Owner`.

Ordinea zilei (din `docs/BRIEF.md`): lanțul cap-coadă până la 14:00 → comparativ + prognoză până la 18:30 → **freeze la 18:30** → README și test pe telefon → **push pe `main` la 19:30** → selecție la 20:00.

## Faza 1 — lanțul cap-coadă cu reguli simple (10:00–14:00)

Ținta: în simulator se face coadă într-o zonă și alta e liberă → se creează oferta → apare pe `/display` lângă coadă → telefonul o revendică → scanner-ul din zona liberă o validează.

| ID | Task | Rol | Owner | Status | Start | Note |
|---|---|---|---|---|---|---|
| T01 | Schelet: Next.js + Tailwind + shadcn în `web/`, FastAPI în `ai/`, deploy de test pe Vercel | OPS | | TODO | | primul, ceilalți încep pe T02 în paralel |
| T02 | `docs/CONTRACTS.md`: evenimente simulator, `/state` (zone cu `capacity`, `queue_minutes`), ofertă (`shown_at`, `redeem_at`, `reward_type`, stoc), payload QR semnat, voucher, validare, mesaje WebSocket | toți (scrie OPS) | Prody | DONE | 13:10 | împreună, max 45 min; pornește de la `docs/DECISIONS.md`; sursa = modelele Pydantic din `ai/pulse/models.py` (D6), aliniate cu `web/data/mockPulseData.ts`; branch `t04-backend-oferte` |
| T03 | Simulator simplu: câteva mii de participanți, 4 zone cu capacitate, programul scenelor, cozi, abandon la coadă, model de răspuns la ofertă, venit pe zonă | AI | Prody | DONE | 13:10 | branch `t04-backend-oferte` |
| T04 | Motor de oferte pe reguli (zonă cu coadă → zonă liberă, stoc ≤ capacitatea liberă) + semnare Ed25519 + endpoint-uri `/state`, `/offers`, `/validations` + WebSocket | AI | Prody | DONE | 13:10 | include `docs/test-vectors.json` (D3); branch `t04-backend-oferte` |
| T05 | `web/lib`: client API și WS, mock-uri exact pe contract, verificare Ed25519 în browser, Vault în IndexedDB | OPS | Prody | DONE | 14:25 | FE pornește pe mock-urile de aici; testul pe `docs/test-vectors.json` trebuie să treacă (D3); pe main; ghid în web/lib/README.md |
| T06 | `/display/[zona]`: ecranul de lângă coadă — timpul de așteptare aici, zona liberă recomandată și drumul până acolo, QR mare cu oferta, se schimbă live | FE | Prody | DONE | 15:56 | pe main; /display listează zonele; QR spre /app |
| T07 | `/app`: tab Acasă (ofertă activă, zonele cu timpul de așteptare), scanare QR de pe display, Vault cu zona unde se folosește voucherul | FE | | TODO | | |
| T08 | `/scanner`: zona scanner-ului aleasă la pornire, cameră, validare offline, refuz pentru vouchere din altă zonă, stoc, comutator „Offline mode”, coadă de sincronizare | FE | Prody | DONE | 15:56 | pe main; cameră (jsQR) + cod lipit, validare offline din web/lib, Mod offline, sincronizare |
| T09 | `/command-center` v1: harta pe zone cu densitatea live | FE | Prody | DONE | 11:51 | hartă 2.5D pe imaginea generată, branch `t09-harta-25d` |
| T10 | Backend mereu pornit: Railway sau Cloudflare Tunnel permanent, URL fix, variabile în Vercel | OPS | Prody | DONE | 14:34 | trebuie să meargă fără nimeni lângă laptop; URL-uri și pași în docs/DEPLOY.md |

## Faza 2 — dovada că merge (14:00–18:30)

| ID | Task | Rol | Owner | Status | Start | Note |
|---|---|---|---|---|---|---|
| T11 | Rulare comparativă: aceeași seară fără Pulse și cu Pulse. Principal: vânzări salvate din cozi abandonate; apoi coada la barul principal, vizitatori verificați la sponsor, zero depășiri de capacitate. Plus varianta pesimistă | AI | | TODO | | cifrele pentru pitch |
| T12 | Prognoză a densității și a cozii la 15–30 min (LightGBM sau regresie pe ferestre, programul ca intrare), cu eroarea afișată lângă regula bazată doar pe program | AI | Prody | DONE | 14:03 | branch `t12-prognoza` |
| T13 | Command center: graficul înainte/după primul pe pagină, plus prognoza pe zone | FE | Prody | DONE | 16:58 | panoul „Ce a învățat AI-ul”: prognoza live pe zone (+15/+30), eroarea față de program, fără/cu Pulse pe 10 seri |
| T14 | Test cap-coadă pe telefon cu date mobile, plus lista de bug-uri pentru FE și AI | OPS | | TODO | | se repetă după fiecare merge mare |

## Faza 3 — freeze și vitrina pentru 20:00 (18:30–19:30)

| ID | Task | Rol | Owner | Status | Start | Note |
|---|---|---|---|---|---|---|
| T15 | README: fraza din brief pe primul rând, link-ul live, „testează în 60 de secunde”, GIF sau video scurt | OPS | Prody | DONE | 17:00 | capturi în docs/screenshots; lipsește încă GIF-ul sau video-ul |
| T16 | `docs/DISCLOSURE.md` la zi cu tot ce s-a folosit până acum | OPS | | TODO | | |
| T17 | Bug-uri din T14, doar fix-uri, nimic nou | toți | | TODO | | push pe `main` la 19:30 |

## Faza 4 — după selecție (20:00–04:00, freeze la 04:00)

| ID | Task | Rol | Owner | Status | Start | Note |
|---|---|---|---|---|---|---|
| T18 | Bandit Thompson sampling pe tipuri de recompensă (fast-track, răcoritoare, credite, merch, reducere), cu limită de marjă | AI | Prody | DONE | 13:27 | branch `t18-bandit` |
| T19 | Jurnal de decizii explicat de LLM (Claude API), cu explicațiile pentru demo salvate ca rezervă offline | AI | Prody | DONE | 14:16 | etichetat ca generat de AI; pe main; cache-ul demo: ai/scripts/explain_demo.py |
| T20 | Command center: jurnalul de decizii și curba de învățare a bandit-ului | FE | Prody | DONE | 16:58 | jurnalul cu „Generat de AI”; în panoul AI: acceptarea live pe recompensă, cu interval, și câștigul net pe 10 seri față de regula fixă |
| T21 | `/app`: tab Quest-uri legate de zonele goale (Underground Stage, Sponsor Arena), cu link TikTok și verificare pe metadate | FE | | TODO | | recompense non-alcoolice |
| T22 | Antifraudă la quest-uri (link duplicat, conturi multiple) | AI | Prody | DONE | 13:45 | în backend, branch `t31-quests` |
| T31 | Quest-uri în backend: motorul lansează quest-ul în zona goală odată cu oferta, clipuri (simulate + trimise din `/app`), moderare, vizualizări, premii non-alcoolice ca vouchere semnate, KPI vizite aduse în zonele goale, WS pentru billboard | AI | Prody | DONE | 13:45 | leagă MVP-ul lui Sebastian (`tiktok-pulse/`) de `ai/`; branch `t31-quests` |
| T23 | `/app`: onboarding în 3 pași, header cu credite și bară de progres | FE | | TODO | | |
| T24 | Offline complet: service worker, Vault și scanner în Airplane Mode | OPS | Prody | DONE | 16:40 | pe main; QR-ul de pe display poartă oferta semnată, voucher făcut pe telefon, cozi pentru revendicări și clipuri, plafon de stoc la bar (sold_out), sw.js |
| T25 | Agent pentru organizatori, cu reguli de siguranță vizibile | AI | | TODO | | bonus, doar dacă e timp |

## Faza 5 — prezentare și predare (până la 10:00)

| ID | Task | Rol | Owner | Status | Start | Note |
|---|---|---|---|---|---|---|
| T26 | Slide-uri pentru demo-ul de 4 minute | OPS | | TODO | | se poate începe din seara asta |
| T27 | Scenariul demo-ului, repetat de cel puțin 3 ori cu cronometru | toți (conduce OPS) | | TODO | | |
| T28 | Video de demo de rezervă, înregistrat până la 08:00 | OPS | | TODO | | |
| T29 | README final și `docs/DISCLOSURE.md` verificat | OPS | | TODO | | obligatoriu din regulament |
| T30 | Acces de citire pentru juriu, link-uri trimise | OPS | | TODO | | predare la 09:30, nu la 09:59 |
