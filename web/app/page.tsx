import Link from "next/link";
import "./app/pulse-app.css";
import "./landing.css";
import { PulseLogo } from "@/components/pulse/PulseLogo";
import { OfferTicket } from "@/components/pulse/OfferTicket";
import { LiveBento, LiveTicker } from "@/components/landing/LiveParts";

// Pagina de prezentare: ideea pe înțeles, cum funcționează, rezultatele din simulare și cele 4 ecrane.
// Ritmul vine din docs/FRONTEND_DESIGN.md: hero, ticker, axa de timp, bento live, perspectivele.

const STEPS = [
  {
    at: "−15 min",
    title: "Prognoza avertizează organizatorii",
    body: "Modelul învățat pe seri simulate arată în command center unde se va face coadă, de exemplu la Nibiru Arena la headliner.",
  },
  {
    at: "0 min",
    title: "Coada crește, oferta apare lângă ea",
    body: "Când coada trece de prag, pe ecranul de lângă ea apare o recompensă valabilă doar în zona liberă. Stocul nu depășește locurile libere de acolo.",
  },
  {
    at: "+1 min",
    title: "Omul o revendică pe telefon",
    body: "Scanează QR-ul de pe ecran și primește în Vault un voucher semnat, care rămâne valid și fără semnal.",
  },
  {
    at: "+4 min",
    title: "Barmanul validează, offline",
    body: "Scanner-ul din zona liberă verifică semnătura local. Voucherul nu se poate copia și nu merge în altă zonă.",
  },
];

const SCREENS = [
  {
    href: "/app",
    title: "Participantul",
    body: "Unde e coadă, unde e loc, oferta de acum și voucherele din Vault. Pe telefon, pe tot ecranul.",
    cta: "Deschide aplicația",
    size: "lp-screen--wide",
  },
  {
    href: "/display",
    title: "Ecranul de lângă coadă",
    body: "Cât aștepți aici, unde e liber și un QR mare pentru ofertă.",
    cta: "Alege un ecran",
    size: "",
  },
  {
    href: "/scanner",
    title: "Barmanul",
    body: "Scanează voucherul și îl validează fără internet.",
    cta: "Deschide scanner-ul",
    size: "",
  },
  {
    href: "/command-center",
    title: "Organizatorii",
    body: "Harta festivalului live, ofertele și challenge-urile, jurnalul deciziilor explicat de AI și butoanele de control manual.",
    cta: "Deschide command center",
    size: "lp-screen--wide",
  },
  {
    href: "/command-center/quests",
    title: "Challenge-urile video",
    body: "Quest-urile pe zone și niveluri, aprobarea clipurilor, anti-frauda și scările de premii.",
    cta: "Deschide panoul",
    size: "",
  },
  {
    href: "/billboard",
    title: "Billboard-ul",
    body: "Ecranul mare din festival cu clipurile aprobate și flash-urile live.",
    cta: "Deschide billboard-ul",
    size: "lp-screen--wide",
  },
];

export default function Home() {
  return (
    <main className="lp">
      <nav className="lp-nav">
        <PulseLogo />
        <div className="lp-nav__links">
          <a href="#cum">Cum funcționează</a>
          <a href="#rezultate">Rezultate</a>
          <a href="#ecrane">Ecranele</a>
          <Link href="/tur">Tur ghidat</Link>
        </div>
        <Link href="/command-center" className="lp-btn lp-btn--line lp-nav__cta">
          Demo live
        </Link>
      </nav>

      <section className="lp-hero">
        <div className="lp-hero__text">
          <h1 className="pulse-display lp-h1">
            Nimeni nu vine la <span className="pulse-accent">festival</span> ca să stea la coadă
          </h1>
          <p className="lp-lead">
            Cu Nibiru Pulse, publicul face promovare organică prin clipurile lui, iar AI-ul nostru transformă acea atenție în flux echilibrat și încasări reale în tot festivalul, chiar și fără semnal.
          </p>
          <div className="lp-hero__cta">
            <Link href="/tur" className="lp-btn lp-btn--pop">
              Turul de 3 minute
            </Link>
            <Link href="/command-center" className="lp-btn lp-btn--line">
              Vezi demo-ul live
            </Link>
            <Link href="/app" className="lp-btn lp-btn--line">
              Deschide aplicația
            </Link>
          </div>
        </div>
        <div className="lp-hero__ticket" aria-label="Exemplu de ofertă">
          <OfferTicket
            title="Răcoritoare din partea casei"
            fromName="Nibiru Arena"
            toName="HYPE"
            walk={3}
            clock="14:59"
            code="PLS-8F2K-41"
            torn={false}
          />
        </div>
      </section>

      <LiveTicker />

      <section className="lp-section" id="cum">
        <h2 className="pulse-display lp-h2">
          De la coadă la barul <span className="pulse-accent">liber</span>
        </h2>
        <ol className="lp-axis">
          {STEPS.map((s) => (
            <li key={s.at} className="lp-step">
              <span className="lp-step__at pulse-num">{s.at}</span>
              <span className="lp-step__dot" aria-hidden />
              <h3 className="lp-step__title">{s.title}</h3>
              <p className="lp-body">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="lp-section">
        <h2 className="pulse-display lp-h2">
          Unde e <span className="pulse-accent">loc</span> acum
        </h2>
        <LiveBento />
      </section>

      <section className="lp-section" id="rezultate">
        <h2 className="pulse-display lp-h2">
          Vânzări <span className="pulse-accent">salvate</span>, nu pierdute
        </h2>
        <div className="lp-compare">
          <div className="lp-compare__col">
            <h3 className="lp-compare__h">Fără Pulse</h3>
            <p className="lp-compare__row">
              <span className="lp-compare__n lp-crowd pulse-num">4.422</span>
              <span className="lp-body">oameni renunță la coadă într-o seară</span>
            </p>
            <p className="lp-compare__row">
              <span className="lp-compare__n pulse-num">150.365 lei</span>
              <span className="lp-body">vânzări pierdute</span>
            </p>
          </div>
          <div className="lp-compare__col">
            <h3 className="lp-compare__h">Cu Pulse</h3>
            <p className="lp-compare__row">
              <span className="lp-compare__n lp-free pulse-num">1.576</span>
              <span className="lp-body">renunță, de aproape trei ori mai puțini</span>
            </p>
            <p className="lp-compare__row">
              <span className="lp-compare__n lp-free pulse-num">86.324 lei</span>
              <span className="lp-body">vânzări salvate într-o seară</span>
            </p>
          </div>
        </div>
        <div className="lp-compare lp-compare--ads">
          <div className="lp-compare__col">
            <h3 className="lp-compare__h">Clipurile publicului</h3>
            <p className="lp-compare__row">
              <span className="lp-compare__n lp-free pulse-num">460.000</span>
              <span className="lp-body">vizualizări organice pe seară, din challenge-urile video</span>
            </p>
          </div>
          <div className="lp-compare__col">
            <h3 className="lp-compare__h">Față de reclama plătită</h3>
            <p className="lp-compare__row">
              <span className="lp-compare__n lp-free pulse-num">−95%</span>
              <span className="lp-body">cost de promovare: 950 lei în premii, în loc de peste 18.000 lei</span>
            </p>
          </div>
        </div>
        <p className="lp-body lp-note">
          Media pe 10 seri simulate, cu participanți fictivi. Reclama plătită e estimată de noi la 40 lei pentru 1.000 de vizualizări.
        </p>
      </section>

      <section className="lp-section" id="ecrane">
        <h2 className="pulse-display lp-h2">
          Șase ecrane, aceeași <span className="pulse-accent">seară</span>
        </h2>
        <div className="lp-screens pulse-grid-1px">
          {SCREENS.map((s) => (
            <Link key={s.href} href={s.href} className={`lp-screen ${s.size}`}>
              <h3 className="lp-screen__title pulse-display">{s.title}</h3>
              <p className="lp-body">{s.body}</p>
              <span className="lp-screen__cta">{s.cta}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="lp-section lp-trust">
        <div>
          <h3 className="lp-trust__h">Vouchere care nu se pot falsifica</h3>
          <p className="lp-body">Fiecare voucher e semnat Ed25519 pe server. Scanner-ul are doar cheia publică, deci un telefon furat nu poate crea vouchere.</p>
        </div>
        <div>
          <h3 className="lp-trust__h">Merge fără semnal</h3>
          <p className="lp-body">Voucherul stă pe telefon, validarea se face local, iar scanările se trimit când revine internetul.</p>
        </div>
        <div>
          <h3 className="lp-trust__h">AI-ul se vede doar unde trebuie</h3>
          <p className="lp-body">Participantul vede oferte și vouchere. Explicațiile scrise de AI apar doar la organizatori, etichetate ca atare.</p>
        </div>
      </section>

      <footer className="lp-footer">
        <PulseLogo />
        <span className="lp-body">Fluxul festivalului, echilibrat în timp real</span>
        <span className="lp-body lp-footer__right">HACKSTAGE, decembrie 2026</span>
      </footer>
    </main>
  );
}
