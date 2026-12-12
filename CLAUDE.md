# Nibiru Pulse — reguli pentru fiecare sesiune Claude Code

Echipă de 3, hackathon HACKSTAGE, 12 dec 10:00 – 13 dec 10:00. Selecția pentru demo live: azi la 20:00, pe ce e pe `main`. Predare: 13 dec, 10:00 fix.
Citește tot fișierul, `docs/BRIEF.md` și `docs/DECISIONS.md` înainte de orice modificare. Brief-ul are ideea, arhitectura și prioritățile pe ore. Deciziile tehnice (ID-urile zonelor, formatul semnat, transportul, fallback-ul, dependențele) sunt în `DECISIONS.md` și nu se schimbă fără acordul celorlalți doi.

## Rolurile

| Rol | Ce face | Om | GitHub |
|---|---|---|---|
| **FE** | frontend: toate ecranele (`/app`, `/display/[zona]`, `/scanner`, `/command-center`), UI și UX | | |
| **AI** | `ai/`: simulator, prognoză, rularea comparativă, motorul de oferte, semnarea Ed25519, FastAPI + WebSocket, apoi bandit, jurnalul LLM și agentul | | |
| **OPS** | tot ce rămâne: scheletul și deploy-ul, backend-ul mereu pornit, `web/lib` (client API/WS, mock-uri, verificare Ed25519 în browser, Vault în IndexedDB, PWA), contractele, testul pe telefon, README, DISCLOSURE, prezentarea, video-ul și predarea | | |

Rolul fiecărui laptop se setează o dată: `git config pulse.role FE` (sau `AI`, `OPS`).

## Jurnalul echipei (obligatoriu)

Toată echipa vede într-un singur loc ce vrea fiecare să facă: issue-ul [#1](https://github.com/raresprody/Hackstage_Path_to_Glory/issues/1), scris prin `scripts/pulse-log.sh`. Merge din orice branch, fără commit-uri și fără conflicte.

- La începutul sesiunii, hook-ul din `.claude/settings.json` îți arată cine lucrează la ce și ultimele intrări. Ține cont de ele: nu începe ceva ce altcineva a anunțat deja.
- **Înainte să începi** un task sau o bucată de muncă: `scripts/pulse-log.sh intent T05 "ce urmează să fac, într-o frază"`.
- **Când termini:** `scripts/pulse-log.sh done T05 "ce merge acum și unde (branch, PR)"`.
- **Dacă te blochezi:** `scripts/pulse-log.sh blocked T05 "de ce și de cine aștepți"`.
- **Când schimbi ceva ce îi afectează pe ceilalți** (port, URL, un câmp din contract, o dependență nouă, ceva în zona altcuiva): `scripts/pulse-log.sh info - "ce s-a schimbat"`.
- **Ca să vezi starea:** `scripts/pulse-log.sh active` arată cine e pe ce acum, iar `scripts/pulse-log.sh show 30` afișează ultimele 30 de intrări.

Mesajele sunt scurte, la obiect și scrise pentru colegi, nu pentru tine. Fără chei, parole sau date personale în jurnal.

## Produsul, pe scurt

Pulse le arată oamenilor din coada de 40 de minute barul liber de lângă, cu un motiv să meargă acolo. Un simulator generează traficul pe zone, inclusiv oamenii care renunță la coadă. Un model prezice unde se face coadă și unde e loc liber în 15–30 min, iar un bandit alege recompensa (fast-track, răcoritoare, credite, merch sau reducere). Oferta apare pe ecranul de lângă coadă (`shown_at`) și se folosește doar în zona liberă (`redeem_at`). Stocul e limitat la capacitatea liberă a zonei, iar barmanul validează voucherul QR offline. Quest-urile TikTok se fac în zonele goale.

Metrica principală e vânzările salvate din cozi abandonate. Detaliile și motivele sunt în `docs/BRIEF.md`, la „Ce s-a schimbat”.

Patru ecrane: `/app` (participant, mobil), `/display/[zona]` (ecranul de lângă coadă, cu QR pentru zona liberă), `/scanner` (staff-ul zonei libere), `/command-center` (organizatori).

## Protocolul de rezervare a muncii (obligatoriu)

1. Înainte de orice task: `git pull --rebase origin main`, apoi citește `TASKS.md` și rulează `scripts/pulse-log.sh active`.
2. Alege un singur task cu status `TODO`, fără owner, de preferat cu rolul tău în coloana `Rol`. Nu lua niciodată un task care are deja owner.
3. Rezervă-l: pune numele omului tău la `Owner`, status `DOING`, ora la `Start`. Commit doar pe `TASKS.md` cu mesajul `claim: T07` și fă push imediat pe `main`. Apoi `scripts/pulse-log.sh intent T07 "..."`.
4. Dacă push-ul e respins, cineva a modificat între timp. Fă `git pull --rebase`, verifică din nou că task-ul e liber și abia apoi încearcă iar. Dacă l-a luat altcineva, alege altul.
5. Lucrează pe branch-ul `t07-nume-scurt`. Atinge doar fișierele din zona task-ului (vezi „Zone de proprietate”).
6. La final: PR mic sau merge direct pe `main` dacă build-ul trece, status `DONE` în `TASKS.md`, commit `done: T07`, push, apoi `scripts/pulse-log.sh done T07 "..."`.
7. Dacă te blochezi mai mult de 30 de minute, pune status `BLOCKED`, scrie motivul în coloana `Note` și rulează `scripts/pulse-log.sh blocked T07 "..."`.

Fă commit și push des, cel puțin o dată pe oră. Codul care stă doar pe un laptop nu există la predare.

## Zone de proprietate

Ca să nu intrăm unii peste alții, fiecare director are un proprietar principal. Modifici în zona altcuiva doar dacă task-ul tău o cere explicit și anunți cu `scripts/pulse-log.sh info`.

- `ai/` — simulator, prognoză, oferte, semnare, bandit, API-ul Python (FastAPI + WebSocket). Proprietar: **AI**
- `web/app/**`, `web/components/**` — paginile și componentele tuturor ecranelor. Proprietar: **FE**
- `web/lib/**`, `web/public/sw.js`, configurația Next/Vercel, deploy-ul — logica de date, vouchere, offline. Proprietar: **OPS**. FE consumă funcțiile de aici și cere ce îi trebuie prin jurnal.
- `docs/`, `TASKS.md`, `README.md`, `scripts/`, `.claude/` — oricine, cu commit-uri mici. OPS e responsabil de README, DISCLOSURE și prezentare.

## Contracte între module

`docs/CONTRACTS.md` se scrie în prima oră și apoi nu se schimbă fără acordul celorlalți doi. Conține: formatul evenimentelor din simulator, răspunsul endpoint-ului de prognoză, formatul unei oferte și payload-ul semnat din QR. Oferta are obligatoriu `shown_at`, `redeem_at`, `reward_type` și un stoc care nu depășește capacitatea liberă din `redeem_at`. Fiecare zonă are `capacity` și `queue_minutes`. Până e gata backend-ul, frontend-ul lucrează pe date mock care respectă exact contractul.

## Stack

- Frontend: Next.js + Tailwind + shadcn/ui, deploy pe Vercel.
- AI și simulare: Python, FastAPI, pandas, scikit-learn sau LightGBM, numpy pentru bandit (Thompson sampling).
- Sincronizare live între ecrane: WebSocket din FastAPI (decis în brief).
- Backend-ul rulează pe Railway sau printr-un Cloudflare Tunnel permanent. Trebuie să meargă și când nu e nimeni lângă laptop.
- Vouchere: semnătură Ed25519. Cheia privată stă doar pe server, scanner-ul are doar cheia publică. Așa un scanner furat nu poate crea vouchere false.

## Limbajul vizual (toate ecranele)

Sistemul de design e în `docs/FRONTEND_DESIGN.md`, iar token-urile în `web/app/pulse-tokens.css`. Citește-le înainte să atingi `web/app`, `web/components` sau `web/data`. Pe scurt:

- Bază carbon / zinc neutru: fundal `#09090B`, `#050507` pentru navigare și Pitch Mode, carduri `#111114`, hover `#18181C`, linii `#27272A` / `#3F3F46`, text `#F4F4F6` / `#A1A1AA`. Accente: verde `#3DFF8B` = liber, magenta `#FF2D95` = coadă, galben `#EAFF00` doar pentru ofertă, countdown și „Revendică” (maximum 2 pe ecran).
- Fonturi: Space Grotesk (titluri și cifre, 700, -0.04em, h1 max 88px, h2 max 56px) + Plus Jakarta Sans (UI) + Space Mono (doar coduri și ceasuri).
- Cifrele stau în carduri `#111114` cu bordură de 1px, fără crop-marks. Badge-urile nu au index numeric. Biletul stă drept, fără umbră.
- Colțuri de 0–4px, badge-uri cu colțuri tăiate la 45° (chamfer, interior transparent), grilă bento de 1px, biletul de ofertă perforat (găuri transparente prin mască, nu cercuri pictate).
- **Interzis:** carduri `rounded-2xl/3xl`, butoane pill, gradiente, glow, blur decorativ, glass, emoji, etichete fake-tech cu `//`, **orice text mic sub sau deasupra unui titlu mare** (eyebrow, caption), texte de documentație în UI („pagina asta devine…”), mărci terțe reale și handle-uri sociale care par reale.
- Conținutul AI se etichetează prin titlul panoului din command center („Explicații generate de AI”), nu prin etichete mici pe fiecare rând.
- Niciun HEX scris direct în componente, doar token-uri. `/app` e mobile-first: tot viewport-ul, bottom tab bar (Pulse, Zone, Vault), ținte de minimum 44px.

Frontend-ul de producție se face pe branch-ul `feat/pulse-frontend-v1`. Ideile din prototipul colegului (Pitch Mode, Stage view, mod avion etc.) se rescriu de la zero: **nu se importă cod din alt branch sau prototip**, pentru că acela e scris înainte de eveniment.

**Sesiunile FE lucrează strict pe frontend:** `web/app`, `web/components`, `web/data/mockPulseData.ts`, `web/public/manifest.webmanifest` și asset-urile de brand. Nu ating `ai/`, API routes, autentificare sau `web/lib`. Datele simulate stau într-un singur fișier (`web/data/mockPulseData.ts`), iar componentele le primesc prin props, ca să fie înlocuite cu `web/lib` fără să rescriem UI-ul.

## Reguli de UX pentru `/app`

Interfață pe tot ecranul telefonului, cu informația imediat sus (unde ești, cât aștepți, oferta), fără detalii tehnice vizibile. Nu apar cuvinte ca „AI”, „bandit”, „hash” sau „surge”: omul vede doar oferte, credite și vouchere. Hash-urile, log-urile și jurnalul de decizii ale AI-ului apar doar în `/command-center` și `/scanner`.

## Reguli din regulamentul HACKSTAGE de care ții cont

- Tot codul se scrie în timpul evenimentului. Nu importa cod scris înainte de 12 dec, 10:00.
- Fără date personale reale în prompt-uri sau în modele. Folosește doar date fictive sau simulate.
- Fără muzică, imagini, nume sau mărci ale artiștilor sau terților, în afară de materialele primite de la organizator (inclusiv canalele oficiale Global Records, doar pentru eveniment).
- Conținutul generat de AI se etichetează în interfață.
- Orice bibliotecă, set de date sau tool AI nou se adaugă în `docs/DISCLOSURE.md` în același commit.
- Ofertele cu alcool apar doar condiționat de verificarea vârstei. Recompensele din quest-uri sunt non-alcoolice.

## Definiția lui „gata”

Rulează local, nu strică build-ul de pe `main`, folosește contractul din `docs/CONTRACTS.md` și are cel puțin un caz testat de mână. Pentru componentele AI, afișează o metrică: eroarea prognozei comparată cu regula bazată doar pe program, sau vânzările salvate în simulare.
