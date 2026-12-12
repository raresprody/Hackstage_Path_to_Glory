# Frontend design: Nibiru Pulse („Night vision”)

Limbajul vizual comun pentru `/app`, `/display/[zona]`, `/scanner` și `/command-center`. Citește-l înainte să atingi orice din `web/app` sau `web/components`. Dacă vrei să schimbi o regulă de aici, anunță întâi prin `scripts/pulse-log.sh info`, pentru că o regulă schimbată pe un singur ecran strică tot sistemul.

- Token-uri: [`web/app/pulse-tokens.css`](../web/app/pulse-tokens.css). Fonturi: [`web/app/fonts.ts`](../web/app/fonts.ts).
- Draftul aprobat (12 dec): „Pulse draft 1: Night vision”. Fișierul e în folderul proiectului, `design/pulse-directie-1.html`.

## Ideea într-o frază

Energia de noapte a unui festival Nibiru / Beach, Please!, cu disciplina unui panou de control. Culorile au un sens: **verdele laser înseamnă loc liber, magenta înseamnă coadă, iar galbenul strobe înseamnă oferta Pulse.** Restul e negru, alb și linii de 1px.

## 1. Culoarea: 2 complementare + 1 pop

| Rol | Token | HEX | Proporție | Unde se folosește | Contrast pe bază |
|---|---|---|---|---|---|
| Bază | `--pulse-base` | `#08140F` | ~75% (cu toate neutrele) | fundalul paginii | — |
| Bază adâncă | `--pulse-base-deep` | `#050D0A` | | biletul din hero, command center, celula ofertei | — |
| Suprafață | `--pulse-raise` | `#0F1F18` | | piste de progres, input-uri | — |
| Complementar 1 | `--pulse-free` | `#3DFF8B` | ~10% | zonă liberă, `redeem_at`, „Valid” la scanner, credite | 14.2:1 |
| Complementar 2 | `--pulse-crowd` | `#FF2D95` | ~10% | coadă, `shown_at`, ticker-ul, umbra decalată a biletului, „Refuzat” | 5.4:1 |
| Pop | `--pulse-pop` | `#EAFF00` | ≤5% | **doar** valoarea ofertei, countdown-ul de 15 min, CTA-ul „Revendică” | 16.8:1 |
| Text | `--pulse-fg` / `-fg-2` / `-fg-3` | `#E8EFEA` / `#9FB0A6` / `#7A8E82` | | primar / secundar / meta și HUD | 16.1 / 8.3 / 5.4 |
| Linie | `--pulse-line` / `-line-strong` | fg la 10% / 32% | | grila de 1px, hover | — |

Verdele și magenta sunt complementare (144° și 330° pe roata HSL) și se trag din culorile brandurilor organizatorilor, Beach, Please! și Nibiru. Galbenul a câștigat în fața albului pur ca pop: albul e deja culoarea textului, deci nu ar mai ieși în evidență.

**Reguli stricte**
1. Pe verde, magenta și galben scriem cu `--pulse-on-color` (`#050D0A`). Albul pe magenta are doar 3.5:1.
2. Galbenul apare de cel mult 2 ori pe ecran, de obicei countdown + buton. Dacă vrei să-l mai pui undeva, scoate-l din altă parte.
3. Verdele și magenta nu decorează. Dacă un element verde nu înseamnă „liber / valid”, nu are voie să fie verde.
4. Densitatea medie e neutră (`--pulse-fg-2`), nu un amestec între verde și magenta.
5. Fără gradiente între nuanțe și fără glow. Singurele excepții sunt halo-ul radial foarte slab din hero (10% opacitate) și grain-ul.
6. Pe mobil, contrastul minim e 4.5:1 pentru text sub 18px. Toate perechile de mai sus îl trec.

## 2. Tipografia

| Rol | Font | Greutăți | Unde |
|---|---|---|---|
| Display | **Big Shoulders Display** | 900 (titluri), 800 (cifre), 200 (accent) | titluri, cifre mari, countdown, ecranul de la bar |
| Text | **Inter** | 400, 500, 600 | paragrafe, butoane, etichete |
| Telemetrie | **JetBrains Mono** | 400, 500 | etichete HUD, coduri voucher, jurnalul de decizii, semnături |

Toate se încarcă prin `next/font/google`, deci sunt găzduite de noi la build și nu adaugă dependențe în `package.json`.

**Scala**

| Utilizare | Mărime | Line-height | Clasă |
|---|---|---|---|
| Titlu hero | `clamp(72px, 12vw, 200px)` | 0.84 | `pulse-display` |
| Titlu secțiune | `clamp(56px, 8vw, 128px)` | 0.86 | `pulse-display` |
| Valoarea ofertei | 64–120px | 0.85 | `pulse-display` |
| Cifră din celulă | 56–80px, 800 | 1 | `font-display font-extrabold pulse-num` |
| Countdown | 48–64px, 800, pop | 1 | `font-display pulse-num text-pop` |
| Corp | 16–18px, 400 | 1.5 | implicit |
| Etichetă UI | 13–14px, 500 | 1.4 | `text-sm` |
| HUD | 11px mono, majuscule, +0.08em | 1.4 | `pulse-hud` |

**Reguli**
- **Accentul editorial:** cuvântul-cheie din titlu trece pe greutatea 200 și pe culoarea lui de sens: `COADA ARE UN VECIN <span class="pulse-accent">GOL</span>`. E contrast de greutate, nu italic, ca să rămânem într-o singură familie. Un singur accent pe titlu.
- Majusculele apar doar în display (Big Shoulders) și în HUD. Butoanele, etichetele și paragrafele sunt în sentence case.
- HUD-ul (majuscule mici) are tracking ≥ 0.06em. Display-ul condensat peste 48px merge cu tracking 0 sau ușor negativ.
- Toate cifrele sunt `tabular-nums`, în același format pe tot ecranul: `14 min`, `18.420 lei`, `12:31`.
- Diacriticele se scriu corect, cu virgulă dedesubt (ș, ț), și sunt acoperite de `latin-ext`.

## 3. Geometrie și layout

- **Colțuri:** 0px pe celule și secțiuni, 2–4px pe butoane și pe bilet. Nimic `rounded-xl` sau mai mult. Excepție fac doar punctele de status (cerc).
- **Grila de 1px (bento):** clasa `pulse-grid-1px` pe container. Celulele nu au gap, liniile vin din fundal. Prima celulă (oferta) ocupă 2×2, iar restul sunt inegale. Nu face niciodată o grilă cu celule egale care repetă același conținut.
- **Spațierea:** grilă de 4px (scala Tailwind implicită). În celule: `p-6`. Între secțiuni: `py-16` pe mobil și `py-32` pe desktop. Spațiul din interiorul unui grup e mai mic decât cel dintre grupuri.
- **Ritmul paginii:** alternăm densitatea. Hero aerisit (split 7/5) → ticker diagonal → bento dens → axă cronologică aerisită → command center dens pe `base-deep`. Două secțiuni la rând nu au aceeași structură.
- **Hero:** titlul uriaș trece puțin în spatele biletului înclinat (z-index), cu o undă de puls sau o hartă topografică foarte slabă în fundal.
- **Lățimea:** conținutul merge până la 1440px, cu padding lateral `clamp(16px, 4vw, 48px)`. Ticker-ul și benzile ies din container, pe toată lățimea.

## 4. Elementele semnătură

| Element | Ce e | Unde are voie |
|---|---|---|
| **Biletul (OfferTicket)** | bilet înclinat −2°, linie perforată punctată, umbră decalată magenta de 16px | hero, oferta activă din `/app`, voucherul din Vault |
| **Ticker-ul** | bandă magenta rotită −1.5°, Big Shoulders 800, date live (oferte, cozi) | o dată pe pagină, sub hero |
| **Grila de 1px + crosshair** | la hover, bordura trece pe `line-strong` și apare un crosshair în colț | bento, command center |
| **Eticheta HUD** | `NIBIRU // PULSE TELEMETRY`, `OFFLINE-READY // ED25519`, `SECTOR 04 · 2 MIN` | colțurile secțiunilor și celulelor în `/command-center` și `/scanner`; în `/app` doar fără termeni tehnici (`2 MIN DE MERS`) |

## 5. Mișcare și interacțiuni

- O singură curbă, `--pulse-ease` (`cubic-bezier(.22,1,.36,1)`). Durate: 120ms feedback, 200ms schimbări de stare, 420ms intrări.
- Animăm doar `transform`, `opacity`, `background-color`, `box-shadow`. Fără `transition-all`, fără `hover:scale` pe carduri.
- Apăsarea pe buton: `scale(.97)`. Hover pe celule: contrast pe bordură, nu mișcare.
- Animații în buclă doar pe date chiar live: ticker-ul, punctul live, countdown-ul.
- **„Revendică”:** biletul se rupe pe linia perforată (partea de jos coboară 8px și se rotește 3°), apare QR-ul, iar stocul scade cu 1. Tot în 420ms.
- Totul se oprește sub `prefers-reduced-motion`.

## 6. Ce e interzis pe orice ecran

Carduri `rounded-2xl/3xl` identice, gradiente mov sau albastre, glow colorat, emoji ca iconițe, text cu gradient, mai mult de 2 apariții ale galbenului pe ecran, cifre inventate fără eticheta „simulat”, semne de exclamare în UI, cuvinte de hype. În `/app` sunt interzise și cuvintele „AI”, „bandit”, „hash” și „surge” (vezi `CLAUDE.md`).

## 7. Textele

- Recompensele urmează brief-ul: în primul rând fast-track, răcoritoare gratuită la o comandă, credite, merch. Reducerea e doar una dintre opțiuni. Textele din `/app` vin din șabloanele fixe din D12.
- Fiecare ofertă spune două zone: unde ești (`shown_at`, magenta) și unde o folosești (`redeem_at`, verde), plus timpul de mers.
- Titlurile scurte, la obiect, fără punct la final. Butoanele spun acțiunea: „Revendică voucherul”, „Arată la bar”.
- Conținutul generat de AI apare doar în command center, cu eticheta „generat de AI”.

## 8. Componentele

Toate sunt în `web/components/pulse/`. Primitivele shadcn din `web/components/ui/` se tematizează din token-uri și nu primesc culori proprii.

| Componentă | Ce face | Ecrane |
|---|---|---|
| `OfferTicket` | biletul cu stările `activ` → `revendicat` (rupt, cu QR) → `expirat` | `/app`, hero, `/display` |
| `FlashCountdown` | countdown mm:ss, galben, cu bară care se golește | toate |
| `ZoneCell` | numele zonei, procentul, eticheta Liber/Normal/Coadă, bara | `/app`, `/command-center` |
| `BentoGrid` | containerul `pulse-grid-1px` cu celula mare 2×2 | `/app`, `/command-center` |
| `LiveTicker` | banda diagonală, primește o listă de mesaje | `/app` (landing), `/display` |
| `HudLabel` | eticheta mono din colț | `/command-center`, `/scanner` |
| `VoucherQR` | QR-ul voucherului (`V1.<device_id>.<payload>`, D4) pe fond deschis | `/app` Vault |
| `StatFigure` | etichetă, cifră mare, comparație („față de seara fără Pulse”) | `/command-center` |
| `ZoneMap` | harta schematică: scene, trasee punctate cu minute de mers | `/command-center`, `/display` |
| `DecisionLog` | jurnalul de decizii în mono, cu eticheta AI | `/command-center` |
| `ScanResult` | banda Valid (verde) / Refuzat (magenta), full-width | `/scanner` |
| `RoleSwitcher` | comutatorul de perspectivă Festivalier / Ecran bar / Scanner / Command center | landing-ul demo |

## 9. Cum extinzi sistemul fără să-l strici

1. Ai nevoie de o culoare? Alege unul dintre rolurile de mai sus după sens. Dacă niciunul nu se potrivește, ai nevoie de text sau de o linie, nu de o culoare nouă.
2. Folosește clasele generate (`bg-base`, `text-free`, `border-line`, `font-display`, `rounded-sharp`) sau `var(--pulse-*)`. Un HEX scris direct într-o componentă e bug.
3. O componentă nouă pornește dintr-una existentă. Dacă nu se poate, adaug-o în tabelul de mai sus în același commit.
4. Înainte de PR: un singur galben pe ecran (maximum două), nicio rază peste 4px, cifre tabulare, fără glow, se vede bine pe un telefon la 390px.

## 10. De unde vin regulile

- [heydamir/unslop](https://github.com/heydamir/unslop) (CC BY 4.0, Damir Sokolovsky): un singur element „bogat” pe ecran și chrome liniștit, accentul folosit rar, cifre tabulare, mișcare doar cu sens, o singură curbă de easing, fără glow, emoji sau text cu gradient.
- [nexu-io/open-design](https://github.com/nexu-io/open-design), `craft/`: plafonul de 2 apariții ale accentului pe ecran, contrastul minim, tracking ≥ 0.06em pe majuscule și negativ pe display, cele 7 „păcate” anti-AI-slop (indigo, gradient în hero, emoji, carduri cu bordură colorată în stânga, cifre inventate, text de umplutură).
- [MindStudio, „avoid vibecoded landing pages”](https://www.mindstudio.ai/blog/avoid-vibecoded-landing-pages): fără hero centrat cu blob, fără grilă de 3 carduri identice, un font cu personalitate, produsul real în loc de mockup.
- Structura: benzile orizontale și asimetria din „Website layout ideas” de la Hostinger, bento-ul cu celula 2×2 din template-ul Lovable „Event DJ Site”, ticker-ul din „Poster Wedding Site”. Energia vine de la nibiru.net, beach-please.ro și hackstage.ai.

Nu am copiat cod din niciuna dintre aceste surse. Am preluat doar principii.
