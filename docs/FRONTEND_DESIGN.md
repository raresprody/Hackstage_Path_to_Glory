# Frontend design: Nibiru Pulse

Limbajul vizual comun pentru `/app`, `/display/[zona]`, `/scanner` și `/command-center`. Citește-l înainte să atingi orice din `web/app`, `web/components` sau `web/data`. Dacă vrei să schimbi o regulă de aici, anunță întâi prin `scripts/pulse-log.sh info`, pentru că o regulă schimbată pe un singur ecran strică tot sistemul.

- Token-uri: [`web/app/pulse-tokens.css`](../web/app/pulse-tokens.css). Fonturi: [`web/app/fonts.ts`](../web/app/fonts.ts).
- Date simulate pentru UI: `web/data/mockPulseData.ts` (vezi §8).
- Referințe aprobate de echipă: draftul interactiv „Nibiru Pulse: draft v3” și planșa de identitate (logo, bilet, badge-uri, rame pentru cifre). Ambele sunt în folderul proiectului, `design/`.
- Branch-ul frontend-ului de producție: `feat/pulse-frontend-v1`. Draftul de referință curent: „Nibiru Pulse: draft v5 (carbon)” (`design/pulse-v5.html` în folderul proiectului).
- Iconițele din tab bar (Pulse, Zone, Vault) sunt SVG-uri de 24px, `stroke-width: 2`, `stroke-linecap: square`, `stroke-linejoin: miter`, desenate de echipă.

## Ideea într-o frază

Energia de noapte a unui festival Nibiru / Beach, Please!, cu disciplina semnalisticii de festival: bilete, brățări, acreditări. Culorile au un sens: **verdele laser înseamnă loc liber, magenta înseamnă coadă, iar galbenul strobe înseamnă oferta.** Restul e negru, alb și linii de 1px.

## 1. Culoarea: 2 complementare + 1 pop (75 / 20 / 5)

| Rol | Token | HEX | Proporție | Unde se folosește | Contrast pe bază |
|---|---|---|---|---|---|
| Bază | `--pulse-base` | `#09090B` | ~75% (cu neutrele) | fundalul, carbon neutru mat, fără tentă verzuie | — |
| Bază adâncă | `--pulse-base-deep` | `#050507` | | bara de navigare, Pitch Mode, sheet-uri | — |
| Card | `--pulse-surface` | `#111114` | | toate cardurile, KPI-urile, containerele, cifrele-cheie | — |
| Hover | `--pulse-raise` | `#18181C` | | hover / card activ, piste de progres, butoane dezactivate | — |
| Complementar 1 | `--pulse-free` | `#3DFF8B` | ~10% | zonă liberă, `redeem_at`, „Valid”, credite | 14.2:1 |
| Complementar 2 | `--pulse-crowd` | `#FF2D95` | ~10% | coadă, `shown_at`, ticker, umbra biletului, „Refuzat” | 5.4:1 |
| Pop | `--pulse-pop` | `#EAFF00` | ≤5% | **doar** oferta, countdown-ul de 15 min, CTA-ul „Revendică” | 16.8:1 |
| Text | `--pulse-fg` / `-fg-2` | `#F4F4F6` / `#A1A1AA` | | primar / secundar | 18.6 / 7.8 |
| Hârtie | `--pulse-fg` | `#F4F4F6` | | biletul și cardul din Vault | — |
| Hârtie pură | `--pulse-paper` | `#FFFFFF` | | **doar** ecranul „La bar” (QR la 85% din lățime, contrast maxim pentru camera barmanului) | — |
| Linie | `--pulse-line` / `-line-strong` | `#27272A` / `#3F3F46` | | bordurile de 1px, grila bento | — |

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
| Display | **Space Grotesk** | 700 (accent 400), `letter-spacing: -0.04em`, `line-height: 0.92` | titluri (h1 max 88px, h2 max 56px), cifre mari, badge-uri |
| Text | **Plus Jakarta Sans** | 400, 500, 600, 700 | paragrafe, butoane, etichete |
| Mono | **Space Mono** | 400, 700 | **exclusiv** coduri de voucher (`PLS-8F2K-41`) și ceasuri / countdown-uri |

Toate se încarcă prin `next/font/google`, deci sunt găzduite de noi la build și nu adaugă dependențe.

**Scala**

| Utilizare | Mobil | Desktop | Clasă |
|---|---|---|---|
| Titlu hero (h1) | 48–52px | `clamp(52px, 6.2vw, 88px)`, max 88px, lh 0.92 | `pulse-display` |
| Titlu secțiune (h2) | 36–40px | max 56px, lh 0.92 | `pulse-display` |
| Oferta pe bilet | 40–48px | 60px | `pulse-display` |
| Cifră încadrată | 32–40px, 800 | 48–72px | `pulse-frame` |
| Countdown | 32px, pop | 48–72px | `font-display pulse-num text-pop` |
| Corp | 16px | 16–18px | implicit |
| Etichetă UI | 13–14px, 500 | 14px | `text-sm` |
| Cod / index | 12px mono | 12px mono | `pulse-meta`, doar pentru coduri și indexul badge-urilor |

**Reguli**
- **Fără text mic lângă un titlu mare.** Nu punem eyebrow deasupra titlului, caption dedesubt sau etichete de 11–13px lipite de cifre mari. Tiparul ăsta e semnătura „AI slop”. Informația secundară merge în frază, la mărimea corpului (16–18px), într-un `PassBadge` sau într-un `FramedNumber`. Mono 12px apare doar în coduri (`PLS-8F2K-41`) și în indexul badge-urilor.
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
| **Logo** | `NIBIRU` (emblema și wordmark-ul oficial, din materialele organizatorului; până le primim ca fișier, wordmark provizoriu Space Grotesk 500 cu tracking larg) + separator 1px + `PULSE`: wordmark bloc alb-rece tăiat pe linia mediană de o undă fină de puls cu un vârf ascuțit. Fără culori. Tagline „Festival flow engine & auto-dispatch” doar lângă logo, în footer și pe splash | `PulseLogo` | navbar, header-ul din `/app`, splash, display, scanner, iconițele PWA |
| **Biletul de ofertă** | hârtie deschisă, zimți perforați pe ambele laterale, crestături pe linia dintre ofertă și cotor. În stânga: oferta (`−40% LIMONADĂ` sau `FAST-TRACK`), zona și minutele de mers. În dreapta, pe cotor: countdown, cod de bare, cod `PLS-8F2K-41` | `OfferTicket` (clasa `pulse-ticket`) | `/app` tab Pulse, hero, display |
| **Badge de acreditare** | contur 1px cu colțuri chamfer și interior **transparent** (merge peste orice fundal, inclusiv peste hârtia biletului), text display majuscule, **fără index numeric și fără crosshair**. Culoarea vine din `currentColor`: `--free`, `--crowd`, `--pop`, `--ink` | `PassBadge` (clasa `pulse-chamfer`) | tipul recompensei (`FAST-TRACK`, `STAGE PASS`), starea voucherului (`VAULT VALID`) |
| **Cifra-cheie** | card curat `#111114`, bordură 1px `#27272A`, colț de 4px, **fără crop-marks** | `FramedNumber` (clasa `pulse-frame`) | `38 min`, `12 / 60`, `340`, countdown-uri |
| **Ticker-ul** | bandă magenta rotită −1.5°, cu date live (cozi, oferte) | `LiveTicker` | o dată pe pagina de prezentare, pe display |

**Biletul, tehnic:** două bucăți de hârtie (`__main` și `__stub`), fiecare cu masca ei. Zimții și crestăturile sunt găuri transparente (`mask-composite`), nu cercuri pictate în culoarea fundalului, deci biletul stă curat peste `base`, `deep` sau `raise`. Umbra magenta decalată se pune pe părinte (`filter: drop-shadow`). Sub 400px, zimții, crestăturile și umbra se micșorează singure. Biletul trebuie să încapă la 375px.

**Interacțiunea biletului:** la „Revendică voucherul”, cotorul se rupe pe perforație (`data-state="claimed"`, se deplasează și se rotește 5° în 420ms), telefonul vibrează (`navigator.vibrate([40])`), stocul scade cu 1 pe toate ecranele, iar sub bilet apare „Deschide QR în Vault”, cu un punct pe tab-ul Vault. Codul de bare e decorativ (`aria-hidden`).

**Ce NU folosim (scos după review):**
- text mic sub sau deasupra unui titlu mare (eyebrow, caption, subtitlu de 12px);
- texte de documentație în interfață („Sub 600px, pagina devine aplicația…”), meta-etichete de demo (`draft`, `toate cifrele sunt simulate`);
- etichete fake-tech cu `//` și sectoare inventate (`SECTOR 00`, `NIBIRU // PULSE TELEMETRY`, `OFFLINE-READY // ED25519` repetat prin colțuri);
- logo generat procedural (bucle de arce), care se transformă în zgomot la 28px;
- liquid glass, aurore, folie holografică, borduri „aura” rotative, confetti, carduri `rounded-3xl` și butoane pill;
- mărci terțe reale (bănci, băuturi energizante) și handle-uri sociale care par reale. Numele din mock sunt clar fictive;
- iconița generică de cardiogramă în locul logo-ului;
- texte placeholder din concepte generate (`SETTAL NUMBERS`, `TICKET NUMBER`).

Funcția offline se comunică uman și doar unde contează: o iconiță discretă + „Valid și fără semnal” pe voucher și la scanner.

Jurnalul din command center se numește **„Auto-dispatch”**. Regulamentul și D12 cer totuși etichetarea textului scris de LLM, așa că lângă titlu stă un singur badge chamfer „Text generat de AI”, la aceeași înălțime cu titlul (nu caption, nu etichetă pe fiecare rând). În `/app` nu există text generat (șabloane fixe, D12).

## 5. Mobile-first: `/app`

Produsul principal e aplicația de telefon a festivalierului. Pe telefon nu există chenar fals de telefon: interfața ocupă tot viewport-ul.

- **Viewport:** `min-height: 100dvh`. Conținutul are `padding-bottom: calc(var(--pulse-tabbar-h) + var(--pulse-safe-b))`, ca să nu intre sub tab bar.
- **Bottom tab bar** fix, 64px + safe area, 3 tab-uri în zona degetului mare: **Pulse**, **Zone**, **Vault**. Tab-ul activ e alb pe bază, iar celelalte sunt `fg-3`. Fără galben pe tab bar.
- **Țintele de atingere** au minimum 44×44px (`--pulse-touch`).
- **Tab Pulse:** sus, locația + timpul de așteptare (`Mainstage Orbit · 38 min`) și creditele într-un `FramedNumber`. În centru, `OfferTicket` cu revendicare. Jos, lista compactă cu cele 4 zone și timpii live.
- **Tab Zone:** harta schematică a festivalului cu trasee punctate și minute de mers (`2 min`, `3 min`, `4 min`) și ofertele active marcate pe zone.
- **Header:** logo (mark 28px + wordmark), creditele într-un `FramedNumber` și progresul spre recompensă: o bară de 4px + `160 până la merch` în ramă. Bara e galbenă doar când lipsesc sub 50 de credite.
- **Onboarding** la prima deschidere: 3 ecrane pline, `1 / 3` în ramă, titlu mare, un singur rând de 18px, buton galben de 48px „Continuă”. Se ține minte în `localStorage` (cheia `pulse.onboarded`).
- **Tab Zone:** tap pe o zonă de pe hartă deschide un bottom sheet (`pulse-sheet`, colțuri 0) cu timpul de așteptare încadrat, minutele de mers și oferta activă din zona aceea. Quest-urile se deschid tot ca sheet: recompensa în ramă (`+50`), butoanele „Copiază hashtag” și „Trimite la verificare” (48px).
- **Tab Vault:** voucherul revendicat cu `PassBadge` „VAULT VALID”, countdown-ul live până la `expires_at`, QR pe hârtie, codul mono și „Valid și fără semnal”. Butonul **„Mărește QR pentru barman”** deschide ecranul **„La bar”**: alb pur (`--pulse-paper`), QR la 85% din lățime, codul și „Valid și fără semnal”, nimic altceva. Se închide cu un buton de 48px.
- **Flash Drop:** la o ofertă nouă, biletul intră din dreapta în 360ms (`pulse-drop-in`), iar ticker-ul magenta traversează o dată ecranul.
- **PWA:** `web/public/manifest.webmanifest` (nume, culori `#09090B`, iconițe din `PulseLogo`) e de frontend. Service worker-ul și cache-ul offline sunt la OPS (T24, `web/public/sw.js`).

Pe desktop, pagina de prezentare păstrează switcher-ul de perspective: `01 Festivalier`, `02 Ecran la coadă`, `03 Scanner staff`, `04 Command center`.

## 5b. Prezentarea: Stage view și Pitch Mode (prioritatea demo-ului de la 20:00)

- **Stage view** (`/stage`): toate perspectivele pe un singur ecran, `100dvh`, grilă de 1px. `/app` în stânga, display-ul și scanner-ul pe centru, command center-ul în dreapta. Toate citesc aceeași stare, deci o revendicare se vede peste tot.
- **Pitch Mode:** bară jos, 56px (`--pulse-pitchbar-h`), pe `--pulse-base-deep`. Conține titlul pasului, `03 / 10` în ramă, ← →, auto-play și cronometrul într-un `FramedNumber`, care trece pe magenta după `03:00`. Cei 10 pași sunt în `mockPulseData.pitch`. Fiecare pas mută spotlight-ul (`pulse-spotlight`: outline galben de 1px + colțuri de 8px, fără glow) pe perspectiva lui și execută acțiunea reală (revendicare, scanare, mod avion, final de concert). Tastatură: ←/→, `P` auto-play, `F` fullscreen, `Esc` închide. Notițele vorbitorului apar doar dacă le deschizi.
- **Scanner:** comutator mecanic **MOD AVION** + contor în ramă (`3 în așteptare`). În modul avion, scanările valide cresc contorul; la oprire se golește la `0` și apare „Sincronizat” în verde. Validare = flash verde plin pe panou, 280ms (`pulse-flash-ok`) + `navigator.vibrate([30, 50, 80])`. Respingere (`FOLOSIT`, `ALTĂ ZONĂ`) = glitch brutalist pe titlu (`pulse-glitch`, `steps(2)`, ±3px magenta și verde, 240ms, fără blur) + `navigator.vibrate([120, 40, 120])`.
- **Command center:** KPI-urile sunt verticale: eticheta sus (`#A1A1AA`, 15px), cifra jos (Space Grotesk 700, 36px), în carduri `#111114`, fără suprapuneri la nicio lățime. „Reset demo” cere confirmare cu al doilea click în 2,5 secunde („Confirmă reset”).
- Vibrația se apelează doar dacă există `navigator.vibrate`, iar totul respectă `prefers-reduced-motion`.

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
| `FramedNumber` | cifra-cheie într-un card curat |
| `FlashCountdown` | countdown mm:ss pe care îl pot folosi biletul și display-ul |
| `ZoneList` / `ZoneCell` | timpii de așteptare pe zone (listă compactă pe mobil, celulă în bento) |
| `ZoneMap` | harta schematică: scene, trasee punctate, minute de mers, oferte |
| `VoucherCard` | QR pe hârtie, cod mono, „Valid și fără semnal” |
| `TabBar` | bottom tab bar pentru `/app` |
| `LiveTicker` | banda diagonală |
| `Timeline` | axa T−20 → T−0 → offline |
| `StatFigure`, `DecisionLog`, `SimulateButton`, `ResetDemoButton` | command center |
| `ScanResult`, `AirplaneToggle`, `SyncQueue` | scanner: rezultatul (flash / glitch), modul avion, coada offline |
| `RoleSwitcher` | comutatorul de perspective pe desktop |
| `RewardProgress` | bara de 4px + „160 până la merch” |
| `Onboarding` | cele 3 ecrane de la prima deschidere |
| `BottomSheet`, `ZoneSheet`, `QuestSheet` | sheet-urile din `/app` |
| `BarScreen` | ecranul „La bar”, cu QR pe alb pur |
| `StageView`, `PitchBar`, `Spotlight` | prezentarea de la demo |

## 10. Cum extinzi sistemul fără să-l strici

1. Ai nevoie de o culoare? Alege unul dintre rolurile de mai sus după sens. Dacă niciunul nu se potrivește, ai nevoie de text sau de o linie, nu de o culoare nouă.
2. Folosește clasele generate (`bg-base`, `text-free`, `border-line`, `font-display`) sau `var(--pulse-*)`. Un HEX scris direct într-o componentă e bug.
3. O componentă nouă pornește dintr-una existentă. Dacă nu se poate, adaug-o în tabelul de mai sus în același commit.
4. Datele noi pentru UI intră în `mockPulseData.ts`, cu aceeași formă pe care o va avea API-ul.
5. Înainte de PR: maximum două apariții de galben pe ecran, nicio rază peste 4px, cifre tabulare, niciun text mic lângă un titlu mare, niciun text de documentație în UI, fără glow sau etichete `//`, se vede bine pe un telefon la 390px, iar butoanele au cel puțin 44px.

## 11. De unde vin regulile

- [heydamir/unslop](https://github.com/heydamir/unslop) (CC BY 4.0, Damir Sokolovsky): chrome liniștit și un singur element bogat, accentul folosit rar, cifre tabulare, mișcare doar cu sens, fără glow, emoji sau text cu gradient, fără etichete decorative.
- [nexu-io/open-design](https://github.com/nexu-io/open-design), `craft/`: plafonul de 2 apariții ale accentului pe ecran, contrastul minim, tracking-ul, cele 7 „păcate” anti-AI-slop.
- [MindStudio, „avoid vibecoded landing pages”](https://www.mindstudio.ai/blog/avoid-vibecoded-landing-pages): fără hero centrat cu blob, fără grilă de 3 carduri identice, produsul real în loc de mockup.
- Structura: benzile orizontale și asimetria din „Website layout ideas” de la Hostinger, bento-ul cu celula 2×2 din template-ul Lovable „Event DJ Site”, ticker-ul din „Poster Wedding Site”. Energia vine de la nibiru.net, beach-please.ro și hackstage.ai. Identitatea (logo, bilet, badge-uri, rame) vine din planșa echipei.

- Câteva idei de UX (Pitch Mode, Stage view, modul avion la scanner, onboarding, progresul spre recompensă, sheet-urile de quest) vin din prototipul unui coleg. Acel prototip e scris înainte de eveniment, deci **nu s-a importat nimic din el**: ideile sunt rescrise de la zero în acest sistem.

Nu am copiat cod din niciuna dintre aceste surse. Am preluat doar principii.
