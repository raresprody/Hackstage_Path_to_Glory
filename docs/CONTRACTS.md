# Contracte între module

Sursa de adevăr sunt modelele Pydantic din `ai/pulse/models.py` (D6). Schema completă e în `docs/openapi.json`, regenerată cu comanda de mai jos. OPS generează din ea `web/lib/api-types.ts` cu `openapi-typescript`. Formele sunt aliniate cu `web/data/mockPulseData.ts` (FE), ca UI-ul să treacă de pe mock pe backend fără rescrieri.

```bash
cd ai && PYTHONPATH=. uv run python -c "import json; from pulse.api import app; open('../docs/openapi.json','w').write(json.dumps(app.openapi(), ensure_ascii=False, indent=1))"
```

Orice schimbare aici se face cu acordul celorlalți doi și se anunță cu `scripts/pulse-log.sh info`.

## Reguli comune

- **Zone (D1):** `mainstage`, `south_bar`, `sponsor_arena`, `underground`.
- **Recompense (D2):** `fasttrack`, `softdrink`, `credits`, `merch`, `discount`. Toate sunt non-alcoolice.
- **Timpi reali:** secunde Unix UTC (`now`, `claim_until`, `expires_at`, `scanned_at`).
- **Timpul festivalului:** e separat, ca text (`sim_time`, de exemplu „23:40”) și ca minut de la 18:00 (`sim_minute`).
- **Titlurile ofertelor** sunt șabloane fixe (D12), niciodată text de LLM.

## Endpoint-uri

| Metodă | Cale | Cine | Ce face |
|---|---|---|---|
| GET | `/health` | toți | `ok`, ora din festival, câți clienți WS sunt conectați, dacă cheia e efemeră |
| GET | `/keys` | scanner | cheia publică Ed25519 (base64url) |
| GET | `/state` | toți | starea completă, ca primul mesaj de pe WS |
| GET | `/offers` | toți | ofertele active (`?include_expired=true` pentru toate) |
| GET | `/offers/{id}` | `/app` | o ofertă |
| POST | `/offers/{id}/claim` | `/app` | `{device_id}` → `{voucher, offer}`; idempotent pe device, `409` dacă s-a terminat |
| POST | `/validations` | scanner | `{items: [Validation]}` → `[ValidationResult]`, la sincronizare |
| GET | `/decisions` | command center | jurnalul de decizii, cel mai nou primul |
| POST | `/offers` | admin | ofertă manuală `{redeem_at, reward_type, limit}`; motorul alege ecranul cu cea mai mare coadă |
| DELETE | `/offers/{id}` | admin | oprește oferta |
| POST | `/sim/reset` · `/sim/jump` · `/sim/speed` | admin | D8: `jump {to: "headliner" \| "underground_peak" \| "start" \| minut}`, `speed {speed}` |
| POST | `/sim/override` | admin | `{zone, occupancy}`, pentru slider-ul din command center |
| POST | `/sim/autopilot` | admin | `{on}` pornește sau oprește motorul (Manual override) |
| GET | `/quests` | toți | quest-urile active (`?include_inactive=true` pentru toate) |
| GET | `/clips` | billboard | clipurile aprobate, cele mai văzute primele (`?status=all\|pending\|rejected`, `?quest_id=`, `?limit=`) |
| POST | `/quests/{id}/clips` | `/app` | `{device_id, handle, url}` → `Clip`; `409` la link duplicat, quest încheiat sau cont blocat |
| GET | `/wallet/{device_id}` | `/app` | voucherele telefonului: oferte revendicate și premii din quest-uri |
| POST | `/quests` | admin | flash quest manual `{zone, minutes, reward_type?, slots}` |
| DELETE | `/quests/{id}` | admin | oprește quest-ul |
| POST | `/clips/{id}/approve` · `/reject` | admin | moderare |
| POST | `/clips/{id}/demo` | admin | `{kind: viral \| bots \| deleted}`, butoanele de demo |
| WS | `/ws` | toți | mesajele de mai jos |

Rutele de admin cer header-ul `X-Pulse-Admin` cu valoarea din `PULSE_ADMIN_TOKEN`. Dacă variabila nu e setată (local), rutele sunt deschise.

## Forme

**Zone**

```json
{
  "id": "mainstage", "name": "Mainstage Orbit", "kind": "stage", "capacity": 3000,
  "occupancy": 0.94, "people": 2820, "queue_minutes": 18, "queue_length": 324,
  "level": "crowd", "served_per_min": 18, "revenue_ron": 201450, "abandoned": 812
}
```

- `level` e `crowd` dacă ocuparea e ≥ 85% sau coada e ≥ 10 min, `free` dacă ocuparea e < 65% și coada < 3 min, altfel `normal`.
- `occupancy` poate trece de 1: asta înseamnă depășire de capacitate și se vede ca atare.

**Offer**

```json
{
  "offer_id": "k3m9x2qa", "shown_at": "mainstage", "redeem_at": "south_bar",
  "reward_type": "softdrink", "title": "Răcoritoare din partea casei", "walk_minutes": 3,
  "stock": 97, "stock_total": 128, "claimed": 31,
  "claim_until": 1797107430, "expires_at": 1797109200,
  "code": "PLS-K3M9-04", "payload": "P1.k3m9x2qa.mainstage.south_bar.softdrink.1797107430.1797109200.128.<sig>",
  "auto": true
}
```

- `stock_total` ≤ locurile libere din `redeem_at` până la 90% din capacitate, minus ce au promis deja alte oferte active spre aceeași zonă.
- Pe un ecran (`shown_at`) e cel mult o ofertă activă.
- Oferta se poate revendica 15 minute de festival (90 s reali la viteza 10x). Voucherul e valabil încă 20 de minute reale după aceea.
- `payload` se schimbă la fiecare 30 s, odată cu `claim_until` (D4). Câmpul `stock` din payload e `stock_total` și nu se schimbă la rotație.

**Validation (de la scanner)** și **ValidationResult**

```json
{ "voucher": "V1.dv7k2m9q.P1....", "scanner_id": "bar-s1", "zone": "south_bar", "scanned_at": 1797107500, "local_outcome": "valid" }
{ "offer_id": "k3m9x2qa", "device_id": "dv7k2m9q", "scanner_id": "bar-s1", "outcome": "valid", "detail": "Valid." }
```

Valorile posibile pentru `outcome`:

| Valoare | Când |
|---|---|
| `valid` | voucherul trece toate verificările |
| `wrong_zone` | voucherul e pentru altă zonă |
| `used` | același scanner l-a mai scanat |
| `duplicate` | a fost folosit deja pe alt scanner, cât timp erau offline |
| `expired` | a trecut de `expires_at` + 60 s de toleranță |
| `bad_signature` | semnătura nu se verifică |
| `revoked` | premiul din quest a fost anulat de anti-fraudă |
| `sold_out` | s-au folosit deja atâtea vouchere câte spune stocul semnat în ofertă (un QR copiat pe multe telefoane nu trece de el) |

**KPI-uri în `/state`:** `saved_sales` (RON), `queue_mainstage` (min), `sponsor_visits`, `abandoned`, `claims`.

**Bandit-ul în `/state` (T18):** câmpul `bandit` e o listă cu câte un element pe recompensă. Apare doar în command center, iar în `/app` nu se vede nimic din el.

```json
{ "reward_type": "softdrink", "accept_rate": 0.583, "low": 0.579, "high": 0.586,
  "shown": 45345, "accepted": 26440, "offers": 180, "cost_ron": 6, "value_ron": 16.31, "within_margin": true }
```

- `accept_rate` e cât din cei care au văzut oferta au acceptat-o, iar `low` și `high` dau intervalul de 90%.
- `value_ron` e `accept_rate × (34 − cost_ron)`: cât aduce în medie un om care vede oferta.
- `within_margin: false` înseamnă că recompensa costă peste 40% din coșul mediu. La Sponsor Arena, unde coșul e de 28 RON, merch-ul iese din calcul.
- `/sim/reset` pornește și bandit-ul de la zero, ca seara de demo să se repete identic, cu aceleași decizii și aceleași explicații din cache. Cu `PULSE_KEEP_LEARNING=1` pe server, bandit-ul păstrează ce a învățat de la o seară la alta.

## Prognoza (T12)

`State.forecast` are câte un element pe zonă, calculat la fiecare minut de festival:

```json
{ "zone": "mainstage", "queue_15": 17.4, "queue_30": 21.0, "occupancy_15": 0.97, "occupancy_30": 1.02 }
```

- **Modelul:** LightGBM, antrenat pe 40 de seri simulate și testat pe alte 10, pe care nu le-a văzut. Seările diferă între ele prin câți oameni vin, cât de devreme ajung, cât de cald e și cât de mult atrage fiecare set.
- **KPI-ul `forecast_error`:** eroarea medie a prognozei cozii la 15 minute. Eticheta lui spune și eroarea regulii bazate doar pe program, ca termen de comparație.
- **Avertizare:** când prognoza vede o coadă de peste 10 minute care încă nu există, jurnalul de decizii primește o intrare care începe cu „Prognoză:”.
- **Ofertele rămân reactive.** Am testat oferte declanșate de prognoză și au salvat mai puțin. Detaliile sunt în `docs/results/t12-forecast.json`.
- **Reantrenare:** `cd ai && PYTHONPATH=. uv run python scripts/train_forecast.py`. Modelele se scriu în `ai/models/` și intră în imaginea Docker.

## Quest-uri și clipuri (T31, T22)

Când motorul pune o ofertă pe ecranul de lângă o coadă, lansează și un flash quest de 30 de minute de festival într-o zonă goală (sub 50%). Regulile:

- **Câte și unde:** cel mult 2 quest-uri active, cel mult unul pe zonă.
- **Oprire automată:** când zona quest-ului trece de 75% sau are coadă de 4 minute. După oprire, zona așteaptă 20 de minute până la următorul quest.
- **Pe cine atrage:** în simulare, quest-ul îi atrage doar pe cei din zona cu coadă (`relieves`), adică pe cei care văd clipurile pe ecran.
- **Premii:** doar `softdrink`, `merch` sau `credits`, fără alcool. Premiul e un voucher semnat în formatul P1, cu `offer_id = quest_id` și `shown_at = redeem_at = zona quest-ului`, deci îl validează același scanner, offline.

**Quest** (și în `State.quests`)

```json
{ "quest_id": "q7k2m9xa", "kind": "flash", "zone": "underground", "relieves": "mainstage",
  "linked_offer_id": "k3m9x2qa", "title": "Underground, la prima mână",
  "prompt": "Filmează 10 secunde din fața scenei B, cu sunetul serii.", "hashtag": "NibiruPulse",
  "reward_type": "softdrink", "reward_label": "Răcoritoare din partea casei", "reward_ron": 6,
  "slots": 50, "slots_used": 12, "starts_at": 1797107400, "ends_at": 1797107580,
  "active": true, "auto": true, "visits": 214, "clips": 17, "views": 48210 }
```

**Clip**

```json
{ "clip_id": "x8f2k1m0qa", "quest_id": "q7k2m9xa", "zone": "underground", "creator": "sara.loop37",
  "device_id": null, "simulated": true, "status": "approved", "views": 12786, "likes": 1004,
  "views_prev": 11930, "public": true, "flag": null, "created_at": 1797107460 }
```

- **Creatorii simulați** sunt fictivi (`simulated: true`).
- **Link-ul trimis din `/app`** nu se păstrează, doar hash-ul lui. Vizualizările sunt simulate și trebuie etichetate așa pe ecran.
- **Viral acum:** se calculează din `views - views_prev`.
- **Moderare:** clipurile simulate se aprobă singure după 2 minute de festival. Cele trimise din `/app` așteaptă aprobarea din command center.

**Anti-fraudă (T22)**

| Caz | Ce se întâmplă |
|---|---|
| link duplicat | `409`, clipul nu intră |
| același telefon, alt cont | clipul e respins, fără premiu |
| același cont, alt telefon | clipul e respins, fără premiu |
| peste 5.000 de vizualizări cu like-uri sub 0,3% | clipul e respins, scos de pe ecrane, premiul revocat |
| salt de 20x într-un minut | clipul e respins, scos de pe ecrane, premiul revocat |
| clip șters sau privat după premiu | clipul e respins, premiul revocat, contul blocat |

Un telefon primește cel mult un premiu pe quest. La scanare, un premiu revocat dă `revoked`.

**WalletItem:** `{source: "offer" | "quest", id, title, redeem_at, voucher, status: "ready" | "redeemed" | "revoked"}`.

**Quest-uri zilnice pe zonele din /app (Festival Zones Explorer).** Câmpuri noi pe `Quest`, opționale (`null` la flash), deci clienții vechi nu se schimbă:

| Câmp | Ce e |
|---|---|
| `area` | zona din /app: `main-stage`, `stage-b`, `food-court`, `chill-zone`, `entrance` |
| `format_tag` | formatul TikTok: `POV`, `Street Interview`, `Transition`, `Co-op`... |

- **14 quest-uri `kind: "daily"`**, create la pornire și după `/sim/reset`, cu titlu, prompt și `reward_label` proprii. Premiile rămân `softdrink`, `merch` sau `credits`, fără alcool.
- **Zona D1 a fiecărei zone din /app** (`zone`, unde se validează premiul): `main-stage` → `mainstage`, `stage-b` → `underground`, `food-court` → `south_bar`, `chill-zone` → `sponsor_arena`, `entrance` → `mainstage`. D1 rămâne neschimbat.
- **Separat de flash-uri:** nu intră în limita de 2 flash-uri active, nu se opresc când zona se umple, nu mută oameni în simulare și nu se pot opri din command center. `GET /quests` și `State.quests` le întorc după flash-uri.
- **Zone Master Bonus:** când același telefon are clipuri aprobate pe 2 quest-uri zilnice diferite din aceeași zonă, primește în wallet „Premiu secret de zonă” (`merch`, voucher P1 cu un `offer_id` propriu zonei). Dacă un clip care îl susține e marcat de anti-fraudă, premiul secret e revocat și el.
- **`POST /quests` primește opțional `area`** (una din cele 5 zone din /app): flash-ul apare pe cardul zonei, iar `zone` se ia din maparea de mai sus. Fără `area`, totul merge ca înainte.
- **`GET /clips` primește opțional `device_id`**: /app își citește doar clipurile lui, pentru progresul pe zone.

**Quest-uri pe niveluri și scări de premii (adăugat, totul opțional, clienții vechi merg neschimbat).**

| Unde | Câmp nou | Ce e |
|---|---|---|
| `Quest` | `mode` | `festival` sau `home` (Acasă, bilete) |
| `Quest` | `difficulty` | `easy`, `medium`, `hard`; `null` la Acasă și la flash |
| `Quest` | `milestones` | 4 trepte `{views, min_likes, reward_label, reward_type, sponsor}`; `reward_type` poate fi și `ticket` |
| `Clip` | `unlocked` | indicii treptelor deblocate (doar clipurile din /app, la quest-uri cu scară) |
| `ClipEvent` | `kind: "boost"`, `views` | demo: adaugă vizualizări cu 5% like-uri; anti-frauda nu-l prinde |

- **Cele 17 quest-uri zilnice** (5 Easy, 5 Medium, 4 Hard, 3 Acasă) le înlocuiesc pe cele 14 de dinainte. `area` poate fi acum și `home` (premiile se validează la `mainstage`, la intrare).
- **O treaptă se deblochează** când clipul aprobat are vizualizări ȘI like-uri peste prag. Treapta 0 („Postat”) vine la aprobare. Fiecare treaptă dă un singur voucher P1 în wallet, cu `id = <quest_id>-m<k>`, chiar dacă telefonul are mai multe clipuri pe quest.
- **QR de 5 minute:** voucherul unei trepte expiră la 5 minute; `GET /wallet` îl re-semnează cât timp telefonul cere wallet-ul (o dată pe minut cel mult).
- **Anti-fraudă:** un clip marcat sau șters revocă toate treptele lui care n-au fost folosite.
- Premiile rămân fără alcool și fără reduceri la bar (regula echipei); câteva premii din specificație sunt adaptate.

**KPI-uri noi:**

| id | Ce măsoară |
|---|---|
| `quest_visits` | oameni aduși de quest-uri din zona cu coadă, estimați din simulare |
| `ugc_clips` | clipuri aprobate |
| `ugc_views` | vizualizări, simulate |
| `ugc_cpm` | costul premiilor la 1.000 de vizualizări, în RON |
| `forecast_error` | eroarea prognozei cozii la 15 min, în minute (T12) |

## Payload semnat și voucher (D2–D4)

```
P1.<offer_id>.<shown_at>.<redeem_at>.<reward_type>.<claim_until>.<expires_at>.<stock>.<sig>
V1.<device_id>.<payload>
```

- Se semnează bytes-ii UTF-8 ai tot ce e înaintea ultimului `.`. Semnătura e Ed25519, base64url fără padding.
- Verificarea taie la ultimul `.` și nu reconstruiește nimic.
- `device_id` are 8 caractere `[a-z0-9]`.
- `docs/test-vectors.json` are o cheie doar pentru teste, un payload, semnătura lui și trei cazuri care trebuie să pice. Testul din `web/lib` (T05) trebuie să dea exact aceleași rezultate.
- Regenerare: `cd ai && PYTHONPATH=. uv run python scripts/make_test_vectors.py`.

## WebSocket `/ws` (D7)

Fiecare mesaj are forma `{ "type": "...", "ts": <unix>, "data": {...} }`.

| type | data | când |
|---|---|---|
| `state` | `State` | la conectare și la fiecare minut de festival (6 s reali la 10x) |
| `offer.created` | `Offer` | ofertă nouă (motor sau operator) |
| `offer.rotated` | `Offer` | QR nou la 30 s; ecranul de lângă coadă îl redesenează |
| `offer.expired` | `{offer_id, reason, claimed}` | timp trecut, stoc terminat sau oprită de operator |
| `validation` | `ValidationResult` + `zone` | după fiecare scanare sincronizată |
| `decision` | `DecisionEntry` | o intrare nouă în jurnalul de decizii |
| `quest.created` | `Quest` | quest nou (motor sau operator) |
| `quest.expired` | `{quest_id, reason, visits}` | timp trecut, zonă plină sau oprit de operator |
| `clip.created` | `Clip` | clip nou, încă în moderare |
| `clip.approved` | `Clip` | clipul intră pe billboard |
| `clip.flagged` | `Clip` + `was_on_screens` | anti-fraudă sau respins; dispare de pe billboard |
| `clips.views` | `{clips: [{clip_id, views, likes, views_prev}]}` | o dată pe minut de festival, primele 12 după creștere |
| `wallet.reward` | `{device_id, item: WalletItem}` | premiu nou pentru un telefon |
| `decision.explained` | `{id, ai_text, ai_model, label}` | explicația Claude pentru decizia cu același `id` (T19) |
| `sim.reset` | `{sim_time}` | simularea a pornit din nou |

`DecisionEntry` are forma `{id, ts, sim_time, source: engine|operator|system, from, to, offer_id, text, ai_text, ai_model}`.

## Explicațiile Claude în jurnal (T19)

- **`text`:** decizia scrisă din șablon, cu cifrele exacte. E mereu prezent.
- **`ai_text`:** explicația scrisă de Claude (`claude-opus-5-5`) pentru organizatori, în 1–2 propoziții. Se afișează doar în command center, cu eticheta „Generat de AI”. Nu apare niciodată în `/app` (D12).
- **Când apare:**
  - imediat, dacă explicația e deja în cache (`ai/cache/explanations.json`);
  - altfel, câteva secunde mai târziu, prin mesajul WS `decision.explained` `{id, ai_text, ai_model, label}`. Frontend-ul completează intrarea cu același `id`.
- **Ce se explică:** doar intrările `engine` și `operator`. Cele `system`, inclusiv anti-frauda cu handle-uri, nu se trimit la Claude. Handle-urile sunt oricum înlocuite înainte de apel.
- **Verificare:** o explicație care conține o cifră absentă din decizie e aruncată, la fel și răspunsurile refuzate sau trunchiate.
- **Fără cheie** (`ANTHROPIC_API_KEY` doar pe server), jurnalul folosește doar cache-ul. `PULSE_EXPLAIN=0` oprește apelurile.
- **Seara de demo:** `cd ai && PYTHONPATH=. uv run python scripts/explain_demo.py` pregătește explicațiile pentru serile cu seed-ul 7 (de la 18:00 și de la headliner) și le pune și în `scenario.json`. `/sim/reset` reia seara identic, deci cache-ul se potrivește.
- **`/health`:** câmpul `explanations` arată dacă apelurile sunt active și câte explicații vin din cache, câte apeluri s-au făcut și câte au fost respinse.

## Scenariul offline (D9)

`web/public/demo/scenario.json` e o seară completă cu seed-ul 7, exportată cu `cd ai && PYTHONPATH=. uv run python scripts/export_scenario.py`. Conține:

- **`frames`:** un cadru pe minut de festival, cu `zones` pe coloanele din `zone_fields`, `kpis`, ofertele și quest-urile active și `forecast` (zonă → `[queue_15, occupancy_15]`).
- **`offers`:** ofertele semnate cu o cheie de demo, cu `from_minute` și `to_minute`. Expiră la 30 de zile după export.
- **`quests`:** quest-urile serii, cu `from_minute` și `to_minute`.
- **`clips`:** cele mai văzute 60 de clipuri aprobate, cu `from_minute`.
- **`decisions`:** jurnalul de decizii al serii.
- **`public_key_b64u`:** cheia publică de demo, ca scanner-ul să poată valida ofertele și în modul offline.

## Variabile de mediu pe backend

| Variabilă | Implicit | Note |
|---|---|---|
| `PULSE_SIGNING_KEY` | cheie efemeră | 32 bytes base64url, doar pe server |
| `PULSE_ADMIN_TOKEN` | nesetată = admin deschis | obligatorie pe Railway |
| `SIM_SPEED` | `10` | D8 |
| `SIM_SEED` | `7` | |
| `SIM_START` | `0` | sau `headliner` |
| `PULSE_CORS_ORIGINS` | `*` | domeniul Vercel în producție |
| `ANTHROPIC_API_KEY` | nesetată = doar cache | T19, doar pe server |
| `PULSE_EXPLAIN` | `1` | `0` oprește apelurile la Claude |
| `PULSE_KEEP_LEARNING` | nesetată | `1` = bandit-ul nu se resetează la `/sim/reset` |

Cheie nouă: `cd ai && uv run python -c "from pulse.signing import Signer; s=Signer.from_env(); print(s.private_b64u)"`. Comanda trebuie rulată fără `PULSE_SIGNING_KEY` setată, ca să genereze una nouă. Valoarea afișată se pune direct în variabilele Railway și nu ajunge niciodată în repo sau în jurnal.
