import Link from "next/link";
import { ArrowUpRight, Bot, Home, LayoutDashboard, MonitorPlay, ShieldCheck, Smartphone, Sparkles, TrendingUp, Trash2 } from "lucide-react";

const views = [
  {
    href: "/app",
    title: "Participant",
    sub: "Mod 🎪 Festival sau 🏠 Acasă, quest-uri TikTok, tier-uri și wallet cu QR dinamic.",
    icon: Smartphone,
    tag: "Mobil",
    route: "/app",
    img: "/previews/app.png",
  },
  {
    href: "/billboard",
    title: "Giant Billboard",
    sub: "Clasamente live, Viral of the Hour și ticker pe ecranul LED.",
    icon: MonitorPlay,
    tag: "16:9 LED",
    route: "/billboard",
    img: "/previews/billboard.png",
  },
  {
    href: "/admin",
    title: "Control Center",
    sub: "Moderare, anti-fraudă, Flash Quests, ROI și Demo Simulator.",
    icon: LayoutDashboard,
    tag: "Desktop",
    route: "/admin",
    img: "/previews/admin.png",
  },
];

const demo = [
  { icon: TrendingUp, color: "text-primary", title: "Viral Spike", text: "Un clip sare la 55k. Billboard-ul și telefonul primesc Tier 2 Merch instant." },
  { icon: Home, color: "text-lav", title: "Home Ticket Win", text: "Un clip filmat acasă ajunge la 16k. Bilet gratuit cu QR pe telefon și anunț pe billboard." },
  { icon: Trash2, color: "text-danger", title: "Post & Delete", text: "Clipul dispare, iar la „Activează la bar” QR-ul e refuzat și contul suspendat." },
  { icon: Bot, color: "text-gold", title: "Bot Attack", text: "+40.000 vizualizări cu 35 de like-uri. Clipul pierde billboard-ul și premiile." },
];

export default function Launcher() {
  return (
    <main className="relative min-h-screen overflow-hidden">
      <div className="pointer-events-none absolute inset-0 grid-bg [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)]" />
      <div className="relative mx-auto flex max-w-6xl flex-col gap-14 px-6 py-14 md:py-20">
        {/* hero */}
        <section className="flex flex-col items-center gap-6 text-center">
          <span className="chip border border-primary/20 bg-primary/10 text-primary">
            <Sparkles className="h-3 w-3" /> Beach, Please! · Costinești · Demo Launcher
          </span>
          <h1 className="h-display max-w-4xl text-5xl leading-[0.95] md:text-8xl">
            Nibiru <span className="grad-text">Pulse</span>
          </h1>
          <p className="max-w-2xl text-base font-medium leading-relaxed text-white/50 md:text-lg">
            Cei de la festival și cei rămași acasă devin promotori TikTok. Clipurile aprobate urcă pe ecranul gigant,
            iar vizualizările reale deblochează vouchere la bar sau bilete pentru mâine.
          </p>

          {/* preview-uri înclinate */}
          <div className="mt-4 flex items-end justify-center">
            {views.map((v, i) => (
              <Link
                key={v.href}
                href={v.href}
                target="_blank"
                className={`group relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.02] shadow-3xl transition-all duration-300 hover:z-20 hover:rotate-0 hover:scale-110 ${
                  i === 0
                    ? "z-10 h-48 w-24 -rotate-[10deg] sm:h-64 sm:w-32"
                    : i === 1
                    ? "z-0 -ml-6 h-40 w-72 -rotate-[2deg] sm:h-52 sm:w-96"
                    : "z-10 -ml-6 h-40 w-60 rotate-[8deg] sm:h-52 sm:w-80"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={v.img} alt={v.title} className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-105" />
                <span className="absolute bottom-2 left-2 chip bg-black/70 text-white/80">{v.tag}</span>
              </Link>
            ))}
          </div>
        </section>

        {/* cele 3 ecrane */}
        <section className="grid gap-4 md:grid-cols-3">
          {views.map((v, i) => (
            <Link
              key={v.href}
              href={v.href}
              target="_blank"
              style={{ animationDelay: `${i * 80}ms` }}
              className="card group flex animate-rise flex-col gap-5 p-6 transition-all hover:border-primary/40 hover:bg-white/[0.05]"
            >
              <div className="flex items-center justify-between">
                <span className="tile h-12 w-12 group-hover:border-primary/30">
                  <v.icon className="h-6 w-6" />
                </span>
                <span className="font-mono text-xs text-white/30">{v.route}</span>
              </div>
              <div className="flex flex-col gap-2">
                <h2 className="text-xl font-black tracking-tight">{v.title}</h2>
                <p className="text-sm font-medium leading-relaxed text-white/50">{v.sub}</p>
              </div>
              <span className="btn-soft mt-auto w-full py-2.5">
                Deschide <ArrowUpRight className="h-4 w-4" />
              </span>
            </Link>
          ))}
        </section>

        {/* scenarii pentru juriu */}
        <section className="flex flex-col gap-4">
          <span className="label">Demo Simulator · în /admin</span>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {demo.map((d) => (
              <div key={d.title} className="card-solid flex gap-4 p-5">
                <span className={`tile h-10 w-10 ${d.color}`}>
                  <d.icon className="h-5 w-5" />
                </span>
                <div className="flex flex-col gap-1">
                  <b className="text-sm">{d.title}</b>
                  <span className="text-xs font-medium leading-relaxed text-white/45">{d.text}</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        <footer className="flex items-center justify-center gap-2 text-xs text-white/30">
          <ShieldCheck className="h-3.5 w-3.5" />
          Concept HACKSTAGE, nu produs oficial Nibiru sau Beach, Please!. Creatorii și cifrele sunt fictive.
        </footer>
      </div>
    </main>
  );
}
