import Link from "next/link";
import { LayoutDashboard, MonitorPlay, Smartphone } from "lucide-react";

const views = [
  {
    href: "/app",
    title: "Participant",
    sub: "Telefonul din public: quest-uri, tier-uri virale, wallet cu QR dinamic",
    icon: Smartphone,
    color: "text-pink",
    tag: "mobil · /app",
  },
  {
    href: "/billboard",
    title: "Giant Billboard",
    sub: "Ecranul LED din Food Court: clasamente live, Viral of the Hour, ticker",
    icon: MonitorPlay,
    color: "text-sky",
    tag: "16:9 · /billboard",
  },
  {
    href: "/admin",
    title: "Control Center",
    sub: "Moderare, anti-fraudă, Flash Quests, ROI pentru sponsori și Demo Simulator",
    icon: LayoutDashboard,
    color: "text-lav",
    tag: "desktop · /admin",
  },
];

export default function Launcher() {
  return (
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col justify-center gap-10 p-6 md:p-12">
      <header className="flex flex-col gap-3">
        <span className="chip w-fit border border-line bg-white/5 text-zinc-300">
          Beach, Please! · Costinești · Demo Launcher
        </span>
        <h1 className="h-display text-5xl md:text-7xl">
          Nibiru <span className="text-pink glow-pink">Pulse</span>
        </h1>
        <p className="max-w-2xl text-lg text-zinc-400">
          Festivalierii devin promotori TikTok. Fiecare clip aprobat urcă pe ecranul gigant, iar vizualizările reale
          deblochează recompense în festival. Deschide cele 3 ecrane în tab-uri separate pentru juriu.
        </p>
      </header>

      <section className="grid gap-5 md:grid-cols-3">
        {views.map((v) => (
          <Link
            key={v.href}
            href={v.href}
            target="_blank"
            className="card group flex flex-col gap-5 p-7 transition hover:-translate-y-1 hover:neon-border"
          >
            <v.icon className={`h-12 w-12 ${v.color}`} strokeWidth={1.5} />
            <div className="flex flex-col gap-2">
              <h2 className="h-display text-2xl">{v.title}</h2>
              <p className="text-zinc-400">{v.sub}</p>
            </div>
            <span className="mt-auto flex items-center justify-between text-sm">
              <span className="font-mono text-zinc-500">{v.tag}</span>
              <span className="rounded-full bg-pink px-4 py-2 font-semibold text-black">Deschide ↗</span>
            </span>
          </Link>
        ))}
      </section>

      <section className="card grid gap-4 p-6 text-sm text-zinc-400 md:grid-cols-3">
        <p><b className="text-white">1. Viral Spike</b> · în /admin → Demo Simulator. Billboard-ul și telefonul primesc Tier 2 Merch instant.</p>
        <p><b className="text-white">2. Post &amp; Delete</b> · simulează ștergerea, apoi în /app apasă „Activează la bar”. QR-ul e refuzat și contul suspendat.</p>
        <p><b className="text-white">3. Bot Attack</b> · +40.000 vizualizări cu 35 de like-uri. Clipul dispare de pe billboard și pierde premiile.</p>
      </section>

      <footer className="text-xs text-zinc-600">
        Concept HACKSTAGE, nu produs oficial Nibiru sau Beach, Please!. Creatorii și cifrele sunt fictive.
      </footer>
    </main>
  );
}
