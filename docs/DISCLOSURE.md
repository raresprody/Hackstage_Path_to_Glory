# Declarație de componente și instrumente AI

Cerută de regulamentul HACKSTAGE (Art. 5.2). Se completează pe parcurs, în același commit cu componenta adăugată.

## Instrumente AI folosite în dezvoltare

| Instrument | Pentru ce | Cine |
|---|---|---|
| Claude Code | generare și refactorizare de cod | toată echipa |
| Gemini (generare de imagini) | planșa de concept pentru identitatea vizuală (logo, bilet, badge-uri), folosită doar ca referință; nu e inclusă în produs | FE |
| Gemini (generare de imagini) | `web/public/nibiru-25d.webp`, harta 2.5D ilustrativă a festivalului, pornită de la harta oficială Nibiru 2026; e etichetată în interfață ca generată cu AI | Prody |

## Părți generate sau asistate de AI

| Fișier sau modul | Generat / asistat | Note |
|---|---|---|
| `web/app/pulse-tokens.css`, `web/app/fonts.ts`, `docs/FRONTEND_DESIGN.md` | asistat (Claude Code) | sistemul de design, direcție aleasă de echipă dintre 3 drafturi |
| `web/components/command-center/*`, `web/app/command-center/page.tsx` | asistat (Claude Code) | harta 2.5D, simularea locală, drawer-ul de control |
| `web/components/command-center/AiPanel.tsx`, `web/data/aiResults.ts` | asistat (Claude Code) | panoul „Ce a învățat AI-ul”: prognoza, bandit-ul și vânzările salvate, live și pe 10 seri simulate |
| `web/lib/offline.ts`, `web/public/sw.js`, `web/components/pwa/RegisterSW.tsx` | asistat (Claude Code) | Pulse fără semnal: oferta semnată din QR-ul display-ului, cozile pentru revendicări și clipuri, service worker |
| `web/components/quests/*`, `web/app/billboard`, `web/app/command-center/quests` | asistat (Claude Code) | challenge-urile TikTok pe backend-ul `ai/`, prin `web/lib`: billboard, moderare, anti-fraudă și butoanele de demo; vizualizările sunt simulate și etichetate pe ecran |
| `web/components/pulse/FestivalZones.tsx`, `web/components/pulse/zoneCatalog.ts`, quest-urile zilnice, scările de premii și Zone Master Bonus din `ai/pulse/quests.py` | asistat (Claude Code) | tab-ul Quests din `/app`: 17 quest-uri TikTok pe niveluri (Easy/Medium/Hard) și Acasă, cu scări de premii pe vizualizări, premii fără alcool |
| `web/public/nibiru-25d.webp` | generat (Gemini) | imagine de bază pentru hartă |
| `ai/pulse/` (simulator, motor de oferte, semnare, API), `ai/tests/`, `ai/scripts/` | asistat (Claude Code) | scris în timpul evenimentului, revizuit de echipă |
| `docs/CONTRACTS.md`, `docs/test-vectors.json`, `docs/openapi.json` | asistat (Claude Code) / generat din cod | |
| `ai/pulse/bandit.py`, `ai/scripts/compare_rewards.py`, `docs/results/t18-bandit.json` | asistat (Claude Code) / generat din simulare | bandit Thompson sampling (T18), rezultate pe date fictive |
| `ai/pulse/quests.py`, `ai/scripts/compare_quests.py`, `docs/results/t31-quests.json` | asistat (Claude Code) / generat din simulare | quest-uri și anti-fraudă (T31, T22); creatori, clipuri și vizualizări fictive |
| `web/lib/**` | asistat (Claude Code) | client API/WS, verificare Ed25519, Vault, scanner offline (T05) |
| `ai/pulse/explain.py`, `ai/scripts/explain_demo.py`, `ai/cache/explanations.json` | asistat (Claude Code) / text generat de Claude | explicațiile din jurnal sunt conținut generat de AI și sunt etichetate în interfață |
| `ai/pulse/forecast.py`, `ai/scripts/train_forecast.py`, `ai/scripts/compare_forecast.py`, `docs/results/t12-forecast.json`, `docs/results/summary.json` | asistat (Claude Code) / generat din simulare | prognoza LightGBM (T12) |
| `ai/models/forecast_*.txt`, `ai/models/forecast_meta.json` | modele antrenate de noi | antrenate doar pe seri simulate (seed 100-139), fără date reale |

## Biblioteci și componente open source

| Bibliotecă | Licență | Folosită în |
|---|---|---|
| Space Grotesk (font, Google Fonts, prin `next/font`) | SIL OFL 1.1 | titluri și cifre, `web/app/fonts.ts` |
| Plus Jakarta Sans (font, Google Fonts, prin `next/font`) | SIL OFL 1.1 | textul interfeței, `web/app/fonts.ts` |
| Space Mono (font, Google Fonts, prin `next/font`) | SIL OFL 1.1 | coduri de voucher și ceasuri, `web/app/fonts.ts` |
| Next.js | MIT | aplicația web |
| React | MIT | aplicația web |
| Tailwind CSS | MIT | stiluri |
| qrcode.react | ISC | QR-ul real al voucherelor din Vault (`/app`) și QR-ul spre profil de pe `/billboard` |
| Framer Motion | MIT | pan, zoom și animațiile din `/command-center` și `/app` |
| FastAPI | MIT | `ai/`, API și WebSocket |
| Uvicorn (+ websockets) | BSD-3-Clause | `ai/`, serverul ASGI |
| Pydantic | MIT | `ai/`, contractul (D6) |
| NumPy | BSD-3-Clause | `ai/`, simulatorul |
| LightGBM | MIT | `ai/`, prognoza cozilor (T12) |
| anthropic (SDK Python) | MIT | `ai/`, explicațiile din jurnalul de decizii (T19) |
| @noble/ed25519 | MIT | `web/lib`, verificarea voucherelor în browser, offline (T05) |
| openapi-typescript | MIT | `web/lib/api-types.ts`, generat din `docs/openapi.json` (doar la dezvoltare) |
| qrcode (+ @types/qrcode) | MIT | `web/components/pulse/Qr.tsx`: QR-ul real al voucherului din Vault și QR-ul de pe `/display` (T06) |
| jsqr | Apache-2.0 | `/scanner`: citirea QR-ului din camera telefonului (T08) |
| cryptography | Apache-2.0 / BSD | `ai/`, semnătura Ed25519 |
| pytest, httpx | MIT, BSD-3-Clause | `ai/tests/`, doar la dezvoltare |
| uv | MIT / Apache-2.0 | managerul de pachete Python și imaginea Docker |

## Ghiduri de design consultate (fără cod copiat)

| Sursă | Licență | Ce am preluat |
|---|---|---|
| [heydamir/unslop](https://github.com/heydamir/unslop), Damir Sokolovsky | CC BY 4.0 | reguli anti-„AI slop”: accent rar, fără glow sau gradiente, mișcare cu sens |
| [nexu-io/open-design](https://github.com/nexu-io/open-design), `craft/` | vezi repo-ul | plafon pentru accent, contrast minim, reguli de tracking |
| MindStudio, „Avoid vibecoded landing pages” | articol | tipare de layout de evitat |

## Seturi de date

| Set de date | Sursă | Note |
|---|---|---|
| Date de trafic și tranzacții | generate de simulatorul nostru | fictive, fără date personale |
| `web/public/demo/scenario.json` | exportat din simulator (seed 7) | seară fictivă pentru modul „Demo offline” (D9) |

## Materiale de la organizator

| Material | Folosit pentru |
|---|---|
| Harta oficială Nibiru 2026 ([nibiru.net/harta](https://nibiru.net/harta)) | pozițiile și numele zonelor (Nibiru Arena, Central Stage, Berăria, Piațeta) și referință pentru imaginea 2.5D |

## Modele AI apelate în produs

| Model | Unde | Ce face |
|---|---|---|
| Claude Opus 5.5 (`claude-opus-5-5`, Anthropic API) | backend, `ai/pulse/explain.py` | rescrie deciziile motorului ca explicații scurte pentru organizatori; doar în command center, etichetat „Generat de AI”; primește doar date simulate, fără date personale |
