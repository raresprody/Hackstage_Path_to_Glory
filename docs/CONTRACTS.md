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

**KPI-uri în `/state`:** `saved_sales` (RON), `queue_mainstage` (min), `sponsor_visits`, `abandoned`, `claims`.

**Bandit-ul în `/state` (T18):** câmpul `bandit` e o listă cu câte un element pe recompensă. Apare doar în command center, iar în `/app` nu se vede nimic din el.

```json
{ "reward_type": "softdrink", "accept_rate": 0.583, "low": 0.579, "high": 0.586,
  "shown": 45345, "accepted": 26440, "offers": 180, "cost_ron": 6, "value_ron": 16.31, "within_margin": true }
```

- `accept_rate` e cât din cei care au văzut oferta au acceptat-o, iar `low` și `high` dau intervalul de 90%.
- `value_ron` e `accept_rate × (34 − cost_ron)`: cât aduce în medie un om care vede oferta.
- `within_margin: false` înseamnă că recompensa costă peste 40% din coșul mediu. La Sponsor Arena, unde coșul e de 28 RON, merch-ul iese din calcul.
- Ce a învățat bandit-ul rămâne și după `/sim/reset`, așa că învață de la o seară la alta. Se pierde doar la repornirea serverului.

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
| `sim.reset` | `{sim_time}` | simularea a pornit din nou |

`DecisionEntry` are forma `{id, ts, sim_time, source: engine|operator|system, from, to, offer_id, text}`. Textul vine acum din șabloane. La T19 va fi rescris de LLM și etichetat „Generat de AI”.

## Scenariul offline (D9)

`web/public/demo/scenario.json` e o seară completă cu seed-ul 7, exportată cu `cd ai && PYTHONPATH=. uv run python scripts/export_scenario.py`. Conține:

- **`frames`:** un cadru pe minut de festival, cu `zones` pe coloanele din `zone_fields`, `kpis` și ofertele active.
- **`offers`:** ofertele semnate cu o cheie de demo, cu `from_minute` și `to_minute`. Expiră la 30 de zile după export.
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

Cheie nouă: `cd ai && uv run python -c "from pulse.signing import Signer; s=Signer.from_env(); print(s.private_b64u)"`. Comanda trebuie rulată fără `PULSE_SIGNING_KEY` setată, ca să genereze una nouă. Valoarea afișată se pune direct în variabilele Railway și nu ajunge niciodată în repo sau în jurnal.
