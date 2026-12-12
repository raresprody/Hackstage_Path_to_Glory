# Deploy (T10)

Două bucăți:
- **Backend-ul** (`ai/`, FastAPI + WebSocket) rulează pe Railway, cu un URL fix.
- **Frontend-ul** (`web/`, Next.js) rulează pe Vercel și vorbește cu backend-ul prin `NEXT_PUBLIC_PULSE_API`.

## Ce rulează acum

| Ce | URL |
|---|---|
| Frontend (Vercel, proiectul `nibiru-pulse`) | https://nibiru-pulse.vercel.app |
| Backend (Railway, proiectul `nibiru-pulse`, serviciul `pulse-api`) | https://pulse-api-production-1832f880.up.railway.app |

- Pe Railway sunt setate `PULSE_SIGNING_KEY`, `PULSE_ADMIN_TOKEN`, `SIM_SPEED=5`, `SIM_START=headliner` și `SIM_LOOP_END=380`: seara se repetă între 22:45 și 00:20, unde sunt cozi și oferte, iar o ofertă rămâne deschisă 3 minute reale. `ANTHROPIC_API_KEY` nu e setată, deci jurnalul arată deciziile exacte, fără explicații LLM. Înainte de pitch, butonul „Sari la headliner” din command center reia seara de la 22:45.
- Token-ul de admin e la Prody, pe laptop. Îl cereți pe chat privat, nu prin jurnal.
- Pe Vercel e setată `NEXT_PUBLIC_PULSE_API` (production și preview).
- **Frontend-ul se publică singur din GitHub:** orice push pe `main` ajunge în producție, iar orice alt branch primește un preview. Proiectul Vercel are Root Directory = `web`.
- Deploy manual, de urgență: `vercel --prod`, rulat din rădăcina repo-ului (nu din `web/`).
- Backend-ul nu e legat de GitHub. Deploy nou: `cd ai && npx @railway/cli up --detach --service pulse-api`.

Dacă backend-ul nu răspunde, ecranele trec singure pe seara din `web/public/demo/scenario.json` (D9), deci demo-ul merge oricum.

## Backend pe Railway

Configurarea e în `ai/railway.json`:
- build din `ai/Dockerfile`;
- health check pe `/health`;
- repornire automată;
- **o singură instanță**, pentru că starea simulării stă în memorie. Nu se pun mai multe replici.

```bash
npx @railway/cli login
```

```bash
cd ai && npx @railway/cli init --name nibiru-pulse-api
```

```bash
cd ai && npx @railway/cli up --detach
```

```bash
cd ai && npx @railway/cli domain
```

Ultima comandă dă URL-ul public (`https://<ceva>.up.railway.app`). URL-ul ăsta intră în Vercel.

### Variabile pe Railway

Se pun din panoul Railway (Variables) sau cu `npx @railway/cli variables --set NUME=valoare`. **Nu intră niciodată în repo, în jurnal sau în chat.**

| Variabilă | Obligatorie | Valoare |
|---|---|---|
| `PULSE_SIGNING_KEY` | da | cheia privată Ed25519. Generare locală: `cd ai && uv run python -c "from pulse.signing import Signer; print(Signer.from_env().private_b64u)"`. Fără ea, cheia se schimbă la fiecare repornire și voucherele deja emise pică la scanare |
| `PULSE_ADMIN_TOKEN` | da | un șir lung, aleator (`openssl rand -hex 24`). Operatorul îl introduce o dată în command center |
| `PULSE_CORS_ORIGINS` | recomandat | domeniul Vercel, de exemplu `https://nibiru-pulse.vercel.app`. Implicit e `*` |
| `ANTHROPIC_API_KEY` | nu | explicațiile Claude noi din jurnal (T19). Fără ea merg doar cele din cache |
| `SIM_SPEED` | nu | implicit `10` (D8) |
| `SIM_START` | nu | `headliner` pornește direct la momentul cu coadă |
| `SIM_LOOP_END` | nu | minutul de la 18:00 la care seara se reia de la `SIM_START` (ex. `380` = 00:20); implicit, sfârșitul nopții |

Railway setează `PORT`; Dockerfile-ul îl folosește.

### Verificare

```bash
curl -s https://<url-railway>/health
```

Răspunsul trebuie să aibă `"ok": true` și `"ephemeral_key": false`. Dacă vezi `true`, lipsește `PULSE_SIGNING_KEY`.

## Frontend pe Vercel

Proiectul Vercel are **Root Directory = `web`**, iar comenzile `vercel` se rulează din rădăcina repo-ului.

```bash
vercel login
```

```bash
vercel link
```

```bash
vercel env add NEXT_PUBLIC_PULSE_API production
```

```bash
vercel --prod
```

`NEXT_PUBLIC_PULSE_API` intră în bundle la build, deci după ce o schimbi trebuie făcut deploy din nou. Pentru un deploy care merge doar pe seara înregistrată, setează `NEXT_PUBLIC_PULSE_MODE=demo`.

## Rezervă: Cloudflare Tunnel de pe laptop

Dacă Railway nu merge, backend-ul pornește local și se expune printr-un tunel:

```bash
cd ai && uv run uvicorn pulse.api:app --port 8000
```

```bash
cloudflared tunnel --url http://localhost:8000
```

URL-ul `trycloudflare.com` se schimbă la fiecare pornire și merge doar cât e laptopul deschis. E doar pentru urgențe; pentru jurizare rămâne Railway.
