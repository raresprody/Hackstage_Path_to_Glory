# Nibiru Pulse — brief pentru Claude Code

Citește acest fișier, apoi `CLAUDE.md` și `TASKS.md`. Lucrăm la HACKSTAGE (organizat de Nibiru, Beach, Please!, Selly Media Network și Global Records). Azi la 20:00 se face selecția echipelor care prezintă live, pe baza a ce e pe `main`. Predarea finală e mâine la 10:00.

## Ce s-a schimbat față de prima versiune (12 dec, dimineața)

Dacă ai citit brief-ul vechi, astea sunt diferențele. Ele bat orice altceva ai înțeles înainte.

1. **Display-ul stă la coadă, nu la barul gol.** QR-ul apare acolo unde oamenii așteaptă, iar voucherul se folosește doar în zona goală. Oferta are două zone: `shown_at` (unde e afișată) și `redeem_at` (unde se folosește). Un voucher prezentat în altă zonă decât `redeem_at` e refuzat de scanner.
2. **Ținta e omul din coadă, nu publicul headliner-ului.** Cine stă deja într-o coadă de 40 de minute e cel mai ușor de mutat.
3. **Banii vin din vânzările salvate și din sponsor.** Metrica principală e „vânzări salvate din cozi abandonate”, nu „venit în zonele goale”. Sponsorul plătește pentru fiecare vizită verificată prin scanare.
4. **Recompensele sunt în primul rând non-preț.** Fast-track, răcoritoare gratuită la o comandă, credite, merch. Reducerea e doar una dintre opțiuni. Bandit-ul alege între tipuri de recompensă.
5. **Niciodată mai mulți oameni decât încap.** Stocul ofertei vine din capacitatea liberă a zonei țintă.
6. **Quest-urile se fac în zonele goale.** Provocarea TikTok se face la Underground Stage sau la Sponsor Arena, ca să aducă oameni exact unde trebuie.

## Ideea, în cuvintele pe care le folosim peste tot

Pulse le arată oamenilor din coada de 40 de minute barul liber de lângă, cu un motiv să meargă acolo.

La orice festival, când cântă headliner-ul, barurile din jurul scenei principale au cozi de 40 de minute. Mulți renunță și nu mai cumpără nimic. În același timp, barurile secundare, scena B și cortul sponsorului stau goale, deși sunt deja plătite. Pulse prezice cu 20 de minute înainte unde se face coadă și unde e loc liber. Pe ecranul de lângă coadă arată o ofertă de 15 minute valabilă doar în zona liberă, cu stoc limitat la câți oameni mai încap acolo. Funcționează și fără internet pe telefon, pentru că la festival rețeaua mobilă pică primul lucru.

Pentru cine e:
- **organizatorul** salvează vânzările pe care coada le-ar fi pierdut și ia comision din toate barurile;
- **sponsorul** plătește pe vizită verificată la activare, deci trafic garantat și măsurabil;
- **fanul** stă mai puțin la coadă și primește ceva în plus;
- **artistul de pe scena B** are public.

Quest-urile TikTok cu sunete Global Records se fac în zonele goale, așa că aduc oameni acolo și generează conținut.

În producție, Pulse e un modul pentru aplicația festivalului sau pentru sistemul cashless deja existent, nu încă o aplicație de instalat. Datele vin din plățile cashless și din scanările brățărilor. În demo, `/app` e o pagină web și datele vin din simulator, iar asta spunem deschis.

Nu scrie în interfața participantului cuvinte ca „AI”, „bandit”, „hash” sau „surge”. Acolo omul vede doar oferte, credite și vouchere. Partea tehnică apare doar în `/command-center` și `/scanner`. Nici în pitch nu folosim „surge pricing”: spunem „ofertă de redirecționare”.

## Arhitectura

- Frontend: Next.js + Tailwind + shadcn/ui, PWA, deploy pe Vercel (HTTPS, ca să meargă camera și service worker-ul).
- Backend: FastAPI în `ai/` cu simulatorul, prognoza, motorul de oferte și un WebSocket pentru sincronizarea live a ecranelor. Rulează pe Railway sau printr-un Cloudflare Tunnel permanent. Trebuie să meargă și când nu e nimeni lângă laptop, pentru că la 20:00 cineva poate testa link-ul singur.
- Ecrane:
  - `/app`: participantul. Tab-uri Acasă (oferta activă, statusul zonelor cu timpul de așteptare), Quest-uri, Vault (vouchere QR). Stil aerisit: `p-6`, `gap-5`, `rounded-3xl`.
  - `/command-center`: organizatorii. Harta pe zone cu densitatea și capacitatea live, prognoza, jurnalul de decizii, graficul înainte/după.
  - `/scanner`: staff-ul unei zone. Citește QR-ul cu camera, validează offline, refuză voucherele pentru altă zonă, ține stocul, sincronizează când revine rețeaua. Are un comutator vizibil „Offline mode”.
  - `/display/[zona]`: ecranul de lângă **coada** din zona aglomerată. Arată timpul de așteptare de acolo, zona liberă recomandată, cât durează drumul până acolo și un QR mare cu oferta valabilă doar acolo. Exemplu: „Coada aici: 35 min. South Bar: 3 min și o răcoritoare din partea casei.”

## Cum ajunge oferta pe telefon fără internet

1. Backend-ul vede o zonă aglomerată și una cu loc liber. Decide oferta (`shown_at` = zona cu coadă, `redeem_at` = zona liberă, stocul ≤ capacitatea liberă) și o semnează cu Ed25519. Cheia privată stă doar pe server.
2. `/display/[shown_at]` arată oferta ca QR: zonele `shown_at` și `redeem_at`, tipul recompensei, expirarea, stocul, ID-ul unic și semnătura.
3. Participantul scanează QR-ul din `/app`, chiar în Airplane Mode. Aplicația verifică semnătura cu cheia publică, verifică expirarea și salvează voucherul în Vault (IndexedDB), legat de un ID al dispozitivului.
4. Barmanul din zona `redeem_at` scanează voucherul din Vault cu `/scanner`. Scanner-ul verifică semnătura offline și refuză voucherele expirate, cele pentru altă zonă și cele deja folosite pe acel dispozitiv, apoi scade stocul.
5. La revenirea rețelei, scanner-ul trimite validările, iar command center-ul marchează dublurile între scannere.

Când e online, oferta apare și direct în tab-ul Acasă, prin WebSocket.

## AI-ul care trebuie să se vadă

1. Simulator: câteva mii de participanți virtuali, 4 zone (Mainstage Orbit, South Bar Sector, Sponsor Arena, Underground Stage), fiecare cu capacitate. Pe lângă programul scenelor, cozile la baruri și venitul pe zonă, simulatorul are două mecanisme:
   - **abandon la coadă**: cu cât coada e mai lungă, cu atât mai mulți renunță și nu mai cumpără;
   - **model de răspuns la ofertă**: probabilitatea ca omul din coadă să accepte depinde de timpul de așteptare, de distanță și de tipul recompensei, cu parametri afișați.

   Datele sunt complet fictive.
2. Rulare comparativă: aceeași seară fără Pulse și cu Pulse. Metrica principală: **vânzări salvate din cozi abandonate**. Apoi minutele medii de coadă la barul principal, vizitatorii verificați la activarea sponsorului și faptul că nicio zonă nu și-a depășit capacitatea. Arătăm și o variantă pesimistă, cu acceptare scăzută: dacă tot iese câștig, cifrele sunt credibile. Graficul înainte/după e primul lucru din command center.
3. Prognoză: model simplu (LightGBM sau regresie pe ferestre de timp) care prezice densitatea și coada pe zonă la 15–30 de minute. Programul scenelor e una dintre intrări. Eroarea se afișează lângă eroarea unei reguli simple bazate doar pe program; modelul trebuie să o bată.
4. După 20:00:
   - bandit Thompson sampling pe **tipuri de recompensă** (fast-track, răcoritoare, credite, merch, reducere), cu limită de marjă;
   - jurnal de decizii explicat de LLM (Claude API), cu explicațiile pentru scenariul de demo salvate și ca rezervă offline;
   - agent pentru organizatori, doar dacă e timp.

## Prioritățile până la 20:00

1. Până la 14:00, lanțul cap-coadă cu reguli simple: în simulator se face coadă într-o zonă și se eliberează alta, se creează oferta, apare pe `/display` la coadă, telefonul o revendică, scanner-ul din zona liberă o validează.
2. 14:00–18:30: rularea comparativă și prognoza, plus graficul înainte/după în command center.
3. 18:30: freeze. Doar bug-uri.
4. 18:30–19:30: README cu link-ul live și fraza de mai sus pe primul rând, pașii „testează în 60 de secunde”, un GIF sau video scurt, verificare de pe un telefon cu date mobile.
5. 19:30: push pe `main`.

După 20:00: bandit, quest-uri TikTok în zonele goale, onboarding în 3 pași, header cu credite, modul offline complet, agentul, slide-urile, repetițiile. Freeze la 04:00, predare finală înainte de 10:00.

## Reguli din regulament

- Tot codul se scrie în timpul evenimentului. Fără cod adus de dinainte.
- Fără date personale reale în tool-uri AI. Doar date simulate.
- Fără muzică, imagini, nume sau mărci de artiști ori terți, în afară de materialele organizatorului.
- Conținutul generat de AI se etichetează în interfață.
- Orice bibliotecă, tool AI sau set de date nou intră în `docs/DISCLOSURE.md`, în același commit.
- Recompensele din quest-uri sunt non-alcoolice. Ofertele cu alcool cer verificarea vârstei. În demo nu arătăm oferte cu alcool.
