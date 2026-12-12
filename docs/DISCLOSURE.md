# Declarație de componente și instrumente AI

Cerută de regulamentul HACKSTAGE (Art. 5.2). Se completează pe parcurs, în același commit cu componenta adăugată.

## Instrumente AI folosite în dezvoltare

| Instrument | Pentru ce | Cine |
|---|---|---|
| Claude Code | generare și refactorizare de cod | toată echipa |

## Părți generate sau asistate de AI

| Fișier sau modul | Generat / asistat | Note |
|---|---|---|
| `ai/pulse/` (simulator, motor de oferte, semnare, API), `ai/tests/`, `ai/scripts/` | asistat (Claude Code) | scris în timpul evenimentului, revizuit de echipă |
| `docs/CONTRACTS.md`, `docs/test-vectors.json`, `docs/openapi.json` | asistat (Claude Code) / generat din cod | |

## Biblioteci și componente open source

| Bibliotecă | Licență | Folosită în |
|---|---|---|
| FastAPI | MIT | `ai/`, API și WebSocket |
| Uvicorn (+ websockets) | BSD-3-Clause | `ai/`, serverul ASGI |
| Pydantic | MIT | `ai/`, contractul (D6) |
| NumPy | BSD-3-Clause | `ai/`, simulatorul |
| cryptography | Apache-2.0 / BSD | `ai/`, semnătura Ed25519 |
| pytest, httpx | MIT, BSD-3-Clause | `ai/tests/`, doar la dezvoltare |
| uv | MIT / Apache-2.0 | managerul de pachete Python și imaginea Docker |

## Seturi de date

| Set de date | Sursă | Note |
|---|---|---|
| Date de trafic și tranzacții | generate de simulatorul nostru | fictive, fără date personale |
| `web/public/demo/scenario.json` | exportat din simulator (seed 7) | seară fictivă pentru modul „Demo offline” (D9) |

## Materiale de la organizator

| Material | Folosit pentru |
|---|---|

## Modele AI apelate în produs

| Model | Unde | Ce face |
|---|---|---|
