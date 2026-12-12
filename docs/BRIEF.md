# Nibiru Pulse — brief pentru Claude Code

Citește acest fișier, apoi `CLAUDE.md` și `TASKS.md`. Lucrăm la HACKSTAGE (organizat de Nibiru, Beach, Please!, Selly Media Network și Global Records). Azi la 20:00 se face selecția echipelor care prezintă live, pe baza a ce e pe `main`. Predarea finală e mâine la 10:00.

## Ideea, în cuvintele pe care le folosim peste tot

Pulse mută oamenii de la cozile de 40 de minute spre barurile și scenele goale, cu oferte trimise exact când și unde trebuie.

La orice festival, când cântă headliner-ul, barurile din jurul scenei principale au cozi de 40 de minute, iar barurile secundare, scena B și cortul sponsorului stau goale, deși sunt deja plătite. Pulse prezice cu 20 de minute înainte ce zonă se golește și trimite acolo o ofertă de 15 minute, cu stoc limitat. Funcționează și fără internet pe telefon, pentru că la festival rețeaua mobilă pică primul lucru.

Pentru cine e: organizatorul vinde în zonele care altfel pierd bani, sponsorul primește trafic garantat și măsurabil la activare, fanul stă mai puțin la coadă, artistul de pe scena B are public. Quest-urile TikTok cu sunete Global Records aduc oamenii în aplicație și generează conținut.

Nu scrie în interfața participantului cuvinte ca „AI”, „bandit”, „hash” sau „surge”. Acolo omul vede doar oferte, credite și vouchere. Partea tehnică apare doar în `/command-center` și `/scanner`.

## Arhitectura

- Frontend: Next.js + Tailwind + shadcn/ui, PWA, deploy pe Vercel (HTTPS, ca să meargă camera și service worker-ul).
- Backend: FastAPI în `ai/` cu simulatorul, prognoza, motorul de oferte și un WebSocket pentru sincronizarea live a ecranelor. Rulează pe un laptop expus prin Cloudflare Tunnel sau pe Railway. Trebuie să meargă și când nu e nimeni lângă laptop, pentru că la 20:00 cineva poate testa link-ul singur.
- Ecrane:
  - `/app`: participantul. Tab-uri Acasă (oferta activă, statusul zonelor), Quest-uri, Vault (vouchere QR). Stil aerisit: `p-6`, `gap-5`, `rounded-3xl`.
  - `/command-center`: organizatorii. Harta pe zone cu densitatea live, prognoza, jurnalul de decizii, graficul înainte/după.
  - `/scanner`: staff-ul. Citește QR-ul cu camera, validează offline, ține stocul, sincronizează când revine rețeaua. Are un comutator vizibil „Offline mode”.
  - `/display/[zona]`: ecranul de lângă bar sau scenă. Afișează un QR mare cu oferta activă.

## Cum ajunge oferta pe telefon fără internet

1. Backend-ul decide oferta pentru o zonă și o semnează cu Ed25519 (cheia privată stă doar pe server).
2. `/display/[zona]` arată oferta ca QR: zonă, tip ofertă, expirare, stoc, ID unic, semnătură.
3. Participantul scanează QR-ul din `/app`, chiar în Airplane Mode. Aplicația verifică semnătura cu cheia publică, verifică expirarea și salvează voucherul în Vault (IndexedDB).
4. Barmanul scanează voucherul din Vault cu `/scanner`, care verifică semnătura offline, refuză voucherele expirate sau deja folosite pe acel dispozitiv și scade stocul.
5. La revenirea rețelei, scanner-ul trimite validările, iar command center-ul marchează dublurile între scannere.

Când e online, oferta apare și direct în tab-ul Acasă, prin WebSocket.

## AI-ul care trebuie să se vadă

1. Simulator: câteva mii de participanți virtuali, 4 zone (Mainstage Orbit, South Bar Sector, Sponsor Arena, Underground Stage), programul scenelor, cozi la baruri, venit pe zonă. Date complet fictive.
2. Rulare comparativă: aceeași seară fără Pulse și cu Pulse. Metrici: minute medii de coadă la barul principal, venit în zonele goale, vizitatori la activarea sponsorului. Graficul înainte/după e primul lucru din command center.
3. Prognoză: model simplu (LightGBM sau regresie pe ferestre de timp) care prezice densitatea pe zonă la 15–30 de minute, cu eroarea afișată.
4. După 20:00: bandit Thompson sampling pe tipuri de ofertă, cu limită de marjă; jurnal de decizii explicat de LLM (Claude API), cu explicațiile pentru scenariul de demo salvate și ca rezervă offline; agent pentru organizatori, doar dacă e timp.

## Prioritățile până la 20:00

1. Până la 14:00, lanțul cap-coadă cu reguli simple: simulatorul golește o zonă, se creează oferta, apare pe `/display`, telefonul o revendică, scanner-ul o validează.
2. 14:00–18:30: rularea comparativă și prognoza, plus graficul înainte/după în command center.
3. 18:30: freeze. Doar bug-uri.
4. 18:30–19:30: README cu link-ul live și fraza de mai sus pe primul rând, pașii „testează în 60 de secunde”, un GIF sau video scurt, verificare de pe un telefon cu date mobile.
5. 19:30: push pe `main`.

După 20:00: bandit, quest-uri TikTok, onboarding în 3 pași, header cu credite, modul offline complet, agentul, slide-urile, repetițiile. Freeze la 04:00, predare finală înainte de 10:00.

## Reguli din regulament

- Tot codul se scrie în timpul evenimentului. Fără cod adus de dinainte.
- Fără date personale reale în tool-uri AI. Doar date simulate.
- Fără muzică, imagini, nume sau mărci de artiști ori terți, în afară de materialele organizatorului.
- Conținutul generat de AI se etichetează în interfață.
- Orice bibliotecă, tool AI sau set de date nou intră în `docs/DISCLOSURE.md`, în același commit.
- Recompensele din quest-uri sunt non-alcoolice. Ofertele cu alcool cer verificarea vârstei.
