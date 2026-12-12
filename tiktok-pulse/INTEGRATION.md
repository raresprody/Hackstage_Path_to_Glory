# Integrarea tiktok-pulse cu aplicația echipei

Starea la 12 dec, 14:40. Backend-ul de pe `main` (`ai/`, T31 + T22) are deja quest-uri, clipuri, moderare, anti-fraudă și wallet. Ecranele din `tiktok-pulse/` pot rula **acum** pe el, fără nicio schimbare în `ai/` sau `web/`.

## 1. Rulare pe backend-ul echipei (merge azi)

```bash
# terminal 1: backend-ul de pe main
cd ai && uv sync && uv run uvicorn pulse.api:app --port 8000

# terminal 2: ecranele TikTok, legate de backend
cd tiktok-pulse
echo "NEXT_PUBLIC_PULSE_API=http://localhost:8000" > .env.local
npm install && npm run dev
```

Fără `NEXT_PUBLIC_PULSE_API`, aplicația merge ca înainte, pe datele demo din `lib/store.ts`. Variabila se citește la build, deci după ce o schimbi repornești `npm run dev`.

Pe Railway, `PULSE_ADMIN_TOKEN` e obligatoriu. Butoanele din `/admin` trimit `X-Pulse-Admin` doar dacă setezi `NEXT_PUBLIC_PULSE_ADMIN_TOKEN`, dar asta pune token-ul în browser. Folosește-l doar local sau pe laptopul de demo, niciodată pe un deploy public.

Testat cap-coadă pe backend-ul local: quest-ul flash lansat de motor apare în `/app` → trimiterea clipului ajunge la `POST /quests/{id}/clips` → apare în coada de moderare din `/admin` → „Aprobă” → premiul apare în wallet (`wallet.reward` pe WS) → QR-ul cu voucherul `V1.…` → validare prin `POST /validations`, cu rezultatul `valid`.

## 2. Ce se mapează pe contract

Codul e în `lib/backend.ts`. Ecranele folosesc aceeași formă (`PublicState`), iar adaptorul o construiește din endpoint-urile de mai jos.

| Ecran / acțiune | Backend (`docs/CONTRACTS.md`) |
|---|---|
| quest-uri, Flash Quest cu countdown | `GET /quests`, WS `quest.*` |
| billboard, clasamente, Viral of the Hour | `GET /clips?status=all`, WS `clip.*`, `clips.views` (viral = `views - views_prev`) |
| trimite TikTok | `POST /quests/{id}/clips` cu `{device_id, handle, url}`; handle-ul e luat din link |
| wallet | `GET /wallet/{device_id}`, WS `wallet.reward`; `device_id` stă în `localStorage` |
| QR din wallet | voucherul semnat `V1.<device>.P1…` din wallet |
| moderare | `POST /clips/{id}/approve` · `/reject` |
| Viral Spike / Bot Attack / Post & Delete | `POST /clips/{id}/demo` cu `viral` / `bots` / `deleted` |
| lansează Flash Quest | `POST /quests` cu `{zone, minutes: 30, slots}` |
| validare la bar | `POST /validations` (zona e luată din voucher) |
| KPI-uri ROI | `ugc_views`, `ugc_clips`, `ugc_cpm`, `claims` din `/state` |
| Reset demo | `POST /sim/reset` |

## 3. Ce nu există încă în backend

Pe backend, funcțiile astea sunt ascunse sau dau mesajul „merge doar pe datele demo”. Fiecare cere o schimbare de contract, deci acordul echipei.

| Funcție din tiktok-pulse | Ce ar trebui adăugat în `ai/` |
|---|---|
| modul 🏠 Acasă, bilete, „Home Ticket Win” | `mode` pe clip/telefon, premiu `ticket`, poarta ca zonă de validare |
| tier-uri cu prag dublu (10k/500, 50k/2.5k, 200k/10k) | premii pe praguri de vizualizări și like-uri, pe lângă premiul de quest |
| Rising Stars (sub 5.000 de urmăritori) | `followers` pe creator; acum lista arată toți creatorii |
| „Send Me to Nibiru” (prieten etichetat) | `partner_handle` pe clip și premiu pentru amândoi |
| verificare „just in time” la activare | un `POST /wallet/{device}/{id}/activate`; acum revocarea vine din anti-fraudă (`clip.flagged`) și se vede la scanare ca `revoked` |
| „E legitim” și „Ridică suspendarea” în anti-fraudă | rute de admin pentru a anula un flag sau o blocare |
| ticker-ul cu istoric | ticker-ul se construiește în browser din WS, deci pornește gol la fiecare deschidere |

## 4. Diferențe de reguli de știut

- **Hashtag:** backend-ul cere `#NibiruPulse`, iar demo-ul folosea `#Nibiru2026`. Pe backend se afișează cel din quest.
- **Boți:** backend-ul respinge sub 0,3% like-uri sau un salt de 20x, iar demo-ul sub 2% (din spec). Pragul backend-ului e mai permisiv.
- **Zone:** pe backend sunt doar cele 4 zone D1. `food_court` și `home` există doar în demo.
- **Premii de quest:** pe backend sunt doar `softdrink`, `merch` și `credits`. Am scos și din demo „reducerile la bar” și „Beach, Please!” (marcă terță), cum a cerut jurnalul.
- **Vizualizări:** sunt simulate în ambele moduri. Billboard-ul spune asta în subsol, cum cere contractul.

## 5. Mutarea în `web/` (pasul următor, cu FE)

`web/` e pe Next 16 + Tailwind 4, iar `tiktok-pulse/` e pe Next 15 + Tailwind 3. Ce se poate copia direct și ce trebuie adaptat:

1. `lib/backend.ts`, `lib/types.ts`, `lib/config.ts` și `lib/tiktok.ts` merg în `web/lib/quests/`. Sunt TypeScript simplu, fără dependențe de Next.
2. Ecranele: `app/billboard/page.tsx` devine ruta nouă `web/app/billboard`. Tab-ul de quest-uri, tier-urile și wallet-ul din `app/app/page.tsx` intră ca tab în `/app`-ul lui FE (`feat/pulse-frontend-v1`). Panourile din `/admin` (moderare, anti-fraudă, Flash Quest, Demo Simulator) intră în `/command-center`.
3. Stilurile: tokenii din `tailwind.config.ts` trec în `@theme` din `web/app/globals.css`, iar clasele `card`, `btn-primary`, `tile` și `label` devin `@utility` sau componente. Paleta trebuie aliniată cu `pulse-tokens.css` al lui FE.
4. Dependențe noi în `web/`: `qrcode.react` și `lucide-react`, ambele trecute deja în `docs/DISCLOSURE.md`.
5. Store-ul demo (`lib/store.ts` + `app/api/*`) **nu** se mută. Pe `web/` sursa e backend-ul, iar modul offline vine din `web/public/demo/scenario.json` (D9).
