# Frontend design: Nibiru Pulse

Limbajul vizual comun pentru `/app`, `/display/[zona]`, `/scanner` și `/command-center`. Citește-l înainte să atingi orice din `web/app`, `web/components` sau `web/data`. Dacă vrei să schimbi o regulă de aici, anunță întâi prin `scripts/pulse-log.sh info`, pentru că o regulă schimbată pe un singur ecran strică tot sistemul.

- Token-uri: [`web/app/pulse-tokens.css`](../web/app/pulse-tokens.css). Fonturi: [`web/app/fonts.ts`](../web/app/fonts.ts).
- Date simulate pentru UI: `web/data/mockPulseData.ts` (vezi §8).
- Referințe aprobate de echipă: draftul interactiv „Pulse: draft Night vision v2” și planșa de identitate (logo, bilet, badge-uri, rame pentru cifre). Ambele sunt în folderul proiectului, `design/`.

## Ideea într-o frază

Energia de noapte a unui festival Nibiru / Beach, Please!, cu disciplina semnalisticii de festival: bilete, brățări, acreditări. Culorile au un sens: **verdele laser înseamnă loc liber, magenta înseamnă coadă, iar galbenul strobe înseamnă oferta.** Restul e negru, alb și linii de 1px.

## 1. Culoarea: 2 complementare + 1 pop (75 / 20 / 5)

| Rol | Token | HEX | Proporție | Unde se folosește | Contrast pe bază |
|---|---|---|---|---|---|
| Bază | `--pulse-base` | `#08140F` | ~75% (cu neutrele) | fundalul | — |
| Bază adâncă | `--pulse-base-deep` | `#050D0A` | | celula ofertei, command center | — |
| Suprafață | `--pulse-raise` | `#0F1F18` | | piste de progres, butoane dezactivate | — |
| Complementar 1 | `--pulse-free` | `#3DFF8B` | ~10% | zonă liberă, `redeem_at`, „Valid”, credite | 14.2:1 |
| Complementar 2 | `--pulse-crowd` | `#FF2D95` | ~10% | coadă, `shown_at`, ticker, umbra biletului, „Refuzat” | 5.4:1 |
| Pop | `--pulse-pop` | `#EAFF00` | ≤5% | **doar** oferta, countdown-ul de 15 min, CTA-ul „Revendică” | 16.8:1 |
| Text | `--pulse-fg` / `-fg-2` / `-fg-3` | `#E8EFEA` / `#9FB0A6` / `#7A8E82` | | primar / secundar / meta | 16.1 / 8.3 / 5.4 |
| Hârtie | `--pulse-fg` | `#E8EFEA` | | biletul și QR-ul din Vault (fond deschis, contrast maxim pentru scanner) | — |
| Linie | `--pulse-line` / `-line-strong` | fg la 10% / 32% | | grila de 1px, rame, hover | — |

Verdele și magenta sunt complementare (144° și 330° pe roata HSL) și vin din culorile organizatorilor, Beach, Please! și Nibiru. Galbenul a câștigat în fața albului ca pop, pentru că albul e deja culoarea textului și a hârtiei.

**Reguli stricte**
1. Pe verde, magenta, galben și pe hârtie scriem cu `--pulse-on-color` (`#050D0A`). Albul pe magenta are doar 3.5:1.
2. Galbenul apare de cel mult 2 ori pe ecran. Dacă vrei să-l mai pui undeva, scoate-l din altă parte.
3. Verdele și magenta nu decorează. Un element verde înseamnă „liber / valid”, unul magenta înseamnă „coadă / refuzat”.
4. Densitatea medie e neutră (`--pulse-fg-2`).
5. Fără gradiente între nuanțe și fără glow. Singurele texturi sunt grain-ul și harta topografică foarte slabă din hero.

## 2. Tipografia

| Rol | Font | Greutăți | Unde |
|---|---|---|---|
| Display | **Big Shoulders Display** | 900 titluri, 800 cifre, 400 accent | titluri, cifre, countdown, badge-uri, ecranul de la coadă |
| Text | **Inter** | 400, 500, 600 | paragrafe, butoane, etichete |
| Mono | **JetBrains Mono** | 400, 500 | coduri de voucher (`PLS-8F2K-41`), ore, jurnalul de decizii, câmpurile din scanner |

Toate se încarcă prin `next/font/google`, deci sunt găzduite de noi la build și nu adaugă dependențe.

**Scala**

| Utilizare | Mobil | Desktop | Clasă |
|---|---|---|---|
| Titlu hero | 64–76px | `clamp(76px, 15vw, 250px)`, lh 0.84 | `pulse-display` |
| Titlu secțiune | 48–56px | până la 136px, lh 0.86 | `pulse-display` |
| Oferta pe bilet | 40–48px | 60px | `pulse-display` |
| Cifră încadrată | 32–40px, 800 | 48–72px | `pulse-frame` |
| Countdown | 32px, pop | 48–72px | `font-display pulse-num text-pop` |
| Corp | 16px | 16–18px | implicit |
| Etichetă UI | 13–14px, 500 | 14px | `text-sm` |
| Meta / cod | 12px mono | 12px mono | `pulse-meta` |

**Reguli**
- **Accentul editorial:** cuvântul-cheie din titlu trece pe greutatea **400** și pe culoarea lui de sens: `COADA ARE UN VECIN <span class="pulse-accent">GOL</span>`. Nu mai subțire de 400, ca să se citească pe telefon și pe proiector. Un singur accent pe titlu.
- Majusculele apar doar în display (titluri, badge-uri, cifre). Butoanele, etichetele și paragrafele sunt în sentence case.
- Toate cifrele sunt `tabular-nums`, în același format peste tot: `38 min`, `12 / 60`, `4.180 lei`, `10:30`.
- Diacriticele se scriu cu virgulă dedesubt (ș, ț) și sunt acoperite de `latin-ext`. La titlurile cu două rânduri de aceeași culoare, line-height-ul nu coboară sub 0.9 dacă rândul de jos are diacritice sus (Ă, Î, Â).

## 3. Geometrie și layout

- **Colțuri:** 0px pe celule și secțiuni, 2–4px pe butoane. Nimic `rounded-xl` sau mai mult. Badge-urile au colțuri **tăiate la 45°** (chamfer), nu rotunjite. Doar punctele de status sunt cercuri.
- **Grila de 1px (bento):** clasa `pulse-grid-1px`. Celulele nu au gap, liniile vin din fundal. Oferta ocupă 2×2, iar celelalte celule sunt inegale.
- **Spațierea:** grilă de 4px. În celule `p-6` pe desktop și `p-4`/`p-5` pe mobil. Spațiul din interiorul unui grup e mai mic decât cel dintre grupuri.
- **Fără spațiu mort deasupra conținutului:** primul ecran începe cu informația (unde ești, cât aștepți, oferta), nu cu un gol sub navbar.
- **Ritmul paginii de prezentare:** hero → ticker diagonal → axa „avans de 20 de minute” → bento „unde e loc acum” → cele 4 perspective. Două secțiuni la rând nu au aceeași structură.

## 4. Elementele de identitate (din planșă)

| Element | Cum arată | Componentă | Unde |
|---|---|---|---|
| **Logo** | simbolul cinetic: unde concentrice fragmentate și decalate, jumătate verde laser, jumătate magenta, cu un „N” în centru și o linie de puls care trece prin el; wordmark greu, tăiat geometric, `NIBIRU` deasupra lui `PULSE` | `PulseLogo` (SVG inline, variantele `full`, `mark`, `wordmark`) | navbar, splash, display, scanner |
| **Biletul de ofertă** | hârtie deschisă, zimți perforați pe ambele laterale, crestături pe linia dintre ofertă și cotor. În stânga: oferta (`−40% LIMONADĂ` sau `FAST-TRACK`), zona și minutele de mers. În dreapta, pe cotor: countdown, cod de bare, cod `PLS-8F2K-41` | `OfferTicket` (clasa `pulse-ticket`) | `/app` tab Pulse, hero, display |
| **Badge de acreditare** | chenar 1px cu colțuri chamfer, index mic (`01`, `02`, `03`), crosshairs de înregistrare în colțuri, text display majuscule | `PassBadge` (clasa `pulse-chamfer`) | tipul recompensei (`FAST-TRACK`, `STAGE PASS`), starea voucherului (`VAULT VALID`) |
| **Rama pentru cifre** | bordură 1px, crop-marks în două colțuri, cifre tabulare grele | `FramedNumber` (clasa `pulse-frame`) | `38 min`, `12 / 60`, `340`, countdown-uri |
| **Ticker-ul** | bandă magenta rotită −1.5°, cu date live (cozi, oferte) | `LiveTicker` | o dată pe pagina de prezentare, pe display |

**Interacțiunea biletului:** la „Revendică voucherul”, cotorul se rupe pe perforație (`data-state="claimed"`, cotorul se deplasează și se rotește 5° în 420ms), stocul scade cu 1 pe toate ecranele, iar voucherul apare în Vault ca QR. Pe ecranele unde nu e nevoie de cod de bare real, codul de bare e decorativ și se marchează cu `aria-hidden`.

**Ce NU folosim (scos după review):**
- etichete fake-tech cu `//` și sectoare inventate (`SECTOR 00`, `NIBIRU // PULSE TELEMETRY`, `OFFLINE-READY // ED25519` repetat prin colțuri);
- meta-etichete de demo în interfață (`draft`, `toate cifrele sunt simulate` în footer);
- iconița generică de cardiogramă în locul logo-ului;
- texte placeholder din concepte generate (`SETTAL NUMBERS`, `TICKET NUMBER`).

Funcția offline se comunică uman și doar unde contează: o iconiță discretă + „Valid și fără semnal” pe voucher și la scanner.

Conținutul generat de AI se etichetează scurt, cum cere regulamentul: titlul jurnalului e „Decizii automate”, iar fiecare explicație scrisă de LLM primește o etichetă mică „text generat”. Fără fraze lungi de tip disclaimer.

## 5. Mobile-first: `/app`

Produsul principal e aplicația de telefon a festivalierului. Pe telefon nu există chenar fals de telefon: interfața ocupă tot viewport-ul.

- **Viewport:** `min-height: 100dvh`. Conținutul are `padding-bottom: calc(var(--pulse-tabbar-h) + var(--pulse-safe-b))`, ca să nu intre sub tab bar.
- **Bottom tab bar** fix, 64px + safe area, 3 tab-uri în zona degetului mare: **Pulse**, **Zone**, **Vault**. Tab-ul activ e alb pe bază, iar celelalte sunt `fg-3`. Fără galben pe tab bar.
- **Țintele de atingere** au minimum 44×44px (`--pulse-touch`).
- **Tab Pulse:** sus, locația + timpul de așteptare (`Mainstage Orbit · 38 min`) și creditele într-un `FramedNumber`. În centru, `OfferTicket` cu revendicare. Jos, lista compactă cu cele 4 zone și timpii live.
- **Tab Zone:** harta schematică a festivalului cu trasee punctate și minute de mers (`2 min`, `3 min`, `4 min`) și ofertele active marcate pe zone.
- **Tab Vault:** voucherele revendicate. QR mare pe fond `--pulse-fg` (hârtie), cod mono dedesubt, `PassBadge` „VAULT VALID” și indicatorul „Valid și fără semnal”.
- **PWA:** `web/public/manifest.webmanifest` (nume, culori `#08140F`, iconițe din `PulseLogo`) e de frontend. Service worker-ul și cache-ul offline sunt la OPS (T24, `web/public/sw.js`).

Pe desktop, pagina de prezentare păstrează switcher-ul de perspective: `01 Festivalier`, `02 Ecran la coadă`, `03 Scanner staff` (cu cele 3 cazuri de validare), `04 Command center` (harta live + „Simulează final de concert la Mainstage”).

## 6. Mișcare și interacțiuni

- O singură curbă, `--pulse-ease` (`cubic-bezier(.22,1,.36,1)`). Durate: 120ms feedback, 200ms schimbări de stare, 420ms intrări și ruperea biletului.
- Animăm doar `transform`, `opacity`, `background-color`, `box-shadow`. Fără `transition-all`, fără `hover:scale` pe carduri.
- Apăsarea pe buton: `scale(.97)`. Hover pe celule: bordura trece pe `line-strong` și apare un crosshair în colț (pe desktop).
- Animații în buclă doar pe date chiar live: ticker-ul, punctul live, countdown-ul, fluxul de pe hartă.
- Totul se oprește sub `prefers-reduced-motion`.

## 7. Textele

- Recompensele urmează brief-ul: fast-track, răcoritoare gratuită la o comandă, credite, merch, iar reducerea (ex. `−40% limonadă`) e doar una dintre opțiuni. Textele din `/app` vin din șabloane fixe (D12).
- Fiecare ofertă spune unde ești (`shown_at`, magenta), unde o folosești (`redeem_at`, verde) și minutele de mers.
- Titlurile sunt scurte, fără punct la final. Butoanele spun acțiunea: „Revendică voucherul”, „Arată la bar”.
- În `/app` sunt interzise cuvintele „AI”, „bandit”, „hash” și „surge”.

## 8. Datele simulate: `web/data/mockPulseData.ts`

Toate datele de care are nevoie UI-ul până merge backend-ul stau **într-un singur fișier**, cu forme care respectă `docs/DECISIONS.md` (ID-urile zonelor din D1, `shown_at` / `redeem_at` / `reward_type` / stoc din brief, voucherul `V1.<device_id>.<payload>` din D4).

- Componentele **nu importă niciodată** direct din `mockPulseData`. Primesc datele prin props, iar paginile le iau printr-un singur punct de intrare (`getPulseSnapshot()` și hook-ul `usePulseLive()`).
- Când `web/lib` (T05) are clientul API/WS, se schimbă doar implementarea acelor două funcții. UI-ul nu se rescrie.
- Fișierul nu conține logică de server, chei sau semnături reale. Semnăturile din mock sunt string-uri de formă, nu se verifică.

## 9. Componentele

Toate sunt în `web/components/pulse/`. Primitivele shadcn din `web/components/ui/` se tematizează din token-uri și nu primesc culori proprii.

| Componentă | Ce face |
|---|---|
| `PulseLogo` | simbolul cinetic + wordmark, SVG |
| `OfferTicket` | biletul perforat cu stările activ → revendicat (rupt) → expirat |
| `PassBadge` | badge chamfer cu index și crosshairs |
| `FramedNumber` | cifra încadrată cu crop-marks |
| `FlashCountdown` | countdown mm:ss pe care îl pot folosi biletul și display-ul |
| `ZoneList` / `ZoneCell` | timpii de așteptare pe zone (listă compactă pe mobil, celulă în bento) |
| `ZoneMap` | harta schematică: scene, trasee punctate, minute de mers, oferte |
| `VoucherCard` | QR pe hârtie, cod mono, „Valid și fără semnal” |
| `TabBar` | bottom tab bar pentru `/app` |
| `LiveTicker` | banda diagonală |
| `Timeline` | axa T−20 → T−0 → offline |
| `StatFigure`, `DecisionLog`, `SimulateButton` | command center |
| `ScanResult` | banda Valid / Altă zonă / Folosit |
| `RoleSwitcher` | comutatorul de perspective pe desktop |

## 10. Cum extinzi sistemul fără să-l strici

1. Ai nevoie de o culoare? Alege unul dintre rolurile de mai sus după sens. Dacă niciunul nu se potrivește, ai nevoie de text sau de o linie, nu de o culoare nouă.
2. Folosește clasele generate (`bg-base`, `text-free`, `border-line`, `font-display`) sau `var(--pulse-*)`. Un HEX scris direct într-o componentă e bug.
3. O componentă nouă pornește dintr-una existentă. Dacă nu se poate, adaug-o în tabelul de mai sus în același commit.
4. Datele noi pentru UI intră în `mockPulseData.ts`, cu aceeași formă pe care o va avea API-ul.
5. Înainte de PR: maximum două apariții de galben pe ecran, nicio rază peste 4px, cifre tabulare, fără glow sau etichete `//`, se vede bine pe un telefon la 390px, iar butoanele au cel puțin 44px.

## 11. De unde vin regulile

- [heydamir/unslop](https://github.com/heydamir/unslop) (CC BY 4.0, Damir Sokolovsky): chrome liniștit și un singur element bogat, accentul folosit rar, cifre tabulare, mișcare doar cu sens, fără glow, emoji sau text cu gradient, fără etichete decorative.
- [nexu-io/open-design](https://github.com/nexu-io/open-design), `craft/`: plafonul de 2 apariții ale accentului pe ecran, contrastul minim, tracking-ul, cele 7 „păcate” anti-AI-slop.
- [MindStudio, „avoid vibecoded landing pages”](https://www.mindstudio.ai/blog/avoid-vibecoded-landing-pages): fără hero centrat cu blob, fără grilă de 3 carduri identice, produsul real în loc de mockup.
- Structura: benzile orizontale și asimetria din „Website layout ideas” de la Hostinger, bento-ul cu celula 2×2 din template-ul Lovable „Event DJ Site”, ticker-ul din „Poster Wedding Site”. Energia vine de la nibiru.net, beach-please.ro și hackstage.ai. Identitatea (logo, bilet, badge-uri, rame) vine din planșa echipei.

Nu am copiat cod din niciuna dintre aceste surse. Am preluat doar principii.
