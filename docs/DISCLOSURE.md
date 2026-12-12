# Declarație de componente și instrumente AI

Cerută de regulamentul HACKSTAGE (Art. 5.2). Se completează pe parcurs, în același commit cu componenta adăugată.

## Instrumente AI folosite în dezvoltare

| Instrument | Pentru ce | Cine |
|---|---|---|
| Claude Code | generare și refactorizare de cod | toată echipa |
| Gemini (generare de imagini) | planșa de concept pentru identitatea vizuală (logo, bilet, badge-uri), folosită doar ca referință; nu e inclusă în produs | FE |

## Părți generate sau asistate de AI

| Fișier sau modul | Generat / asistat | Note |
|---|---|---|
| `web/app/pulse-tokens.css`, `web/app/fonts.ts`, `docs/FRONTEND_DESIGN.md` | asistat (Claude Code) | sistemul de design, direcție aleasă de echipă dintre 3 drafturi |

## Biblioteci și componente open source

| Bibliotecă | Licență | Folosită în |
|---|---|---|
| Space Grotesk (font, Google Fonts, prin `next/font`) | SIL OFL 1.1 | titluri și cifre, `web/app/fonts.ts` |
| Plus Jakarta Sans (font, Google Fonts, prin `next/font`) | SIL OFL 1.1 | textul interfeței, `web/app/fonts.ts` |
| Space Mono (font, Google Fonts, prin `next/font`) | SIL OFL 1.1 | coduri de voucher și ceasuri, `web/app/fonts.ts` |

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

## Modele AI apelate în produs

| Model | Unde | Ce face |
|---|---|---|
