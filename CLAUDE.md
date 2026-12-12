# Nibiru Pulse — reguli pentru fiecare sesiune Claude Code

Echipă de 3, hackathon HACKSTAGE, 12 dec 10:00 – 13 dec 10:00. Predare: 13 dec, 10:00 fix.
Citește tot fișierul înainte de orice modificare.

## Produsul, pe scurt

Nibiru Pulse echilibrează mulțimea la festival. Un simulator generează traficul pe zone, un model prezice ce zonă se golește în 15–30 min, un bandit alege oferta (flash-deal de 15 min, stoc limitat), oferta ajunge pe telefonul participantului, iar barmanul validează voucherul QR offline. Quest-urile TikTok aduc oamenii în aplicație și le dau credite.

Trei ecrane: `/app` (participant, mobil), `/command-center` (organizatori), `/scanner` (staff).

## Protocolul de rezervare a muncii (obligatoriu)

1. Înainte de orice task: `git pull --rebase origin main`, apoi citește `TASKS.md`.
2. Alege un singur task cu status `TODO` care nu are owner. Nu lua niciodată un task care are deja owner.
3. Rezervă-l: pune numele omului tău la `Owner`, status `DOING`, ora la `Start`. Commit doar pe `TASKS.md` cu mesajul `claim: T07` și fă push imediat pe `main`.
4. Dacă push-ul e respins, cineva a modificat între timp. Fă `git pull --rebase`, verifică din nou că task-ul e liber și abia apoi încearcă iar. Dacă l-a luat altcineva, alege altul.
5. Lucrează pe branch-ul `t07-nume-scurt`. Atinge doar fișierele din zona task-ului (vezi „Zone de proprietate”).
6. La final: PR mic sau merge direct pe `main` dacă build-ul trece, status `DONE` în `TASKS.md`, commit `done: T07`, push.
7. Dacă te blochezi mai mult de 30 de minute, pune status `BLOCKED` și scrie motivul în coloana `Note`.

Fă commit și push des, cel puțin o dată pe oră. Codul care stă doar pe un laptop nu există la predare.

## Zone de proprietate

Ca să nu intrăm unii peste alții, fiecare director are un proprietar principal. Modifici în zona altcuiva doar dacă task-ul tău o cere explicit și anunți în grupul echipei.

- `ai/` — simulator, prognoză, bandit, API-ul Python (FastAPI). Proprietar: A
- `web/app/(participant)` și `web/lib/voucher` — aplicația participantului, PWA, vouchere QR. Proprietar: B
- `web/app/command-center`, `web/app/scanner` — dashboard și scanner. Proprietar: C
- `docs/` și `TASKS.md` — oricine, cu commit-uri mici

## Contracte între module

`docs/CONTRACTS.md` se scrie în prima oră și apoi nu se schimbă fără acordul celorlalți doi. Conține: formatul evenimentelor din simulator, răspunsul endpoint-ului de prognoză, formatul unei oferte și payload-ul semnat din QR. Până e gata backend-ul, frontend-ul lucrează pe date mock care respectă exact contractul.

## Stack

- Frontend: Next.js + Tailwind + shadcn/ui, deploy pe Vercel.
- AI și simulare: Python, FastAPI, pandas, scikit-learn sau LightGBM, numpy pentru bandit (Thompson sampling).
- Sincronizare live între cele 3 ecrane: Supabase Realtime sau WebSocket din FastAPI. Se decide în prima oră și se notează aici.
- Vouchere: semnătură Ed25519. Cheia privată stă doar pe server, scanner-ul are doar cheia publică. Așa un scanner furat nu poate crea vouchere false.

## Reguli de UX pentru `/app`

Interfață aerisită (`p-6`, `gap-5`, `rounded-3xl`), fără detalii tehnice vizibile. Hash-urile, log-urile și jurnalul de decizii ale AI-ului apar doar în `/command-center` și `/scanner`.

## Reguli din regulamentul HACKSTAGE de care ții cont

- Tot codul se scrie în timpul evenimentului. Nu importa cod scris înainte de 12 dec, 10:00.
- Fără date personale reale în prompt-uri sau în modele. Folosește doar date fictive sau simulate.
- Fără muzică, imagini, nume sau mărci ale artiștilor sau terților, în afară de materialele primite de la organizator (inclusiv canalele oficiale Global Records, doar pentru eveniment).
- Conținutul generat de AI se etichetează în interfață.
- Orice bibliotecă, set de date sau tool AI nou se adaugă în `docs/DISCLOSURE.md` în același commit.
- Ofertele cu alcool apar doar condiționat de verificarea vârstei. Recompensele din quest-uri sunt non-alcoolice.

## Definiția lui „gata”

Rulează local, nu strică build-ul de pe `main`, folosește contractul din `docs/CONTRACTS.md` și are cel puțin un caz testat de mână. Pentru componentele AI, afișează o metrică (eroarea prognozei, venit recuperat în simulare).
