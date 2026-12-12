# Declarație de componente și instrumente AI

Cerută de regulamentul HACKSTAGE (Art. 5.2). Se completează pe parcurs, în același commit cu componenta adăugată.

## Instrumente AI folosite în dezvoltare

| Instrument | Pentru ce | Cine |
|---|---|---|
| Claude Code | generare și refactorizare de cod | toată echipa |

## Părți generate sau asistate de AI

| Fișier sau modul | Generat / asistat | Note |
|---|---|---|
| `tiktok-pulse/` (MVP TikTok Quests: /app, /billboard, /admin) | generat cu Claude Code, revizuit de echipă | scris pe 12 dec, în timpul evenimentului |

## Biblioteci și componente open source

| Bibliotecă | Licență | Folosită în |
|---|---|---|
| Next.js 15, React 19 | MIT | `tiktok-pulse/` |
| Tailwind CSS 3 | MIT | `tiktok-pulse/` |
| lucide-react | ISC | `tiktok-pulse/` (iconițe) |
| qrcode.react | ISC | `tiktok-pulse/` (QR voucher și QR profil pe billboard) |
| Open-Generative-AI (Anil-matcha) | MIT | doar inspirație vizuală pentru redesign-ul `tiktok-pulse/` (paletă, stil de panouri); niciun fișier copiat |
| Inter, JetBrains Mono (Google Fonts) | OFL | `tiktok-pulse/` |
| TikTok oEmbed (endpoint public) | termenii TikTok | `tiktok-pulse/lib/tiktok.ts`: verifică dacă un clip real e public și are hashtag-ul; fără rețea, verificarea e simulată |

## Seturi de date

| Set de date | Sursă | Note |
|---|---|---|
| Date de trafic și tranzacții | generate de simulatorul nostru | fictive, fără date personale |
| Creatori, clipuri și cifre din `tiktok-pulse/lib/seed.ts` | inventate de echipă | conturi fictive, fără persoane reale |

## Materiale de la organizator

| Material | Folosit pentru |
|---|---|

## Modele AI apelate în produs

| Model | Unde | Ce face |
|---|---|---|
