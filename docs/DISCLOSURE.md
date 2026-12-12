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
| `web/public/nibiru-25d.webp` | generat (Gemini) | imagine de bază pentru hartă |

## Biblioteci și componente open source

| Bibliotecă | Licență | Folosită în |
|---|---|---|
| Big Shoulders (font, Google Fonts, prin `next/font`; fostul Big Shoulders Display) | SIL OFL 1.1 | titluri și cifre, `web/app/fonts.ts` |
| Next.js | MIT | aplicația web |
| React | MIT | aplicația web |
| Tailwind CSS | MIT | stiluri |
| Framer Motion | MIT | pan, zoom și animațiile din `/command-center` |
| Inter (font, Google Fonts, prin `next/font`) | SIL OFL 1.1 | textul interfeței, `web/app/fonts.ts` |
| JetBrains Mono (font, Google Fonts, prin `next/font`) | SIL OFL 1.1 | telemetrie și coduri, `web/app/fonts.ts` |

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

## Materiale de la organizator

| Material | Folosit pentru |
|---|---|
| Harta oficială Nibiru 2026 ([nibiru.net/harta](https://nibiru.net/harta)) | pozițiile și numele zonelor (Nibiru Arena, Central Stage, Berăria, Piațeta) și referință pentru imaginea 2.5D |

## Modele AI apelate în produs

| Model | Unde | Ce face |
|---|---|---|
