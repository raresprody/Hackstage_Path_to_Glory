import Link from "next/link";

const screens = [
  { href: "/app", label: "/app", text: "Participant, pe telefon: quest-uri, clipuri, vault" },
  { href: "/billboard", label: "/billboard", text: "Ecranul LED din food court" },
  { href: "/command-center", label: "/command-center", text: "Organizatori: harta festivalului" },
  { href: "/command-center/quests", label: "Quest-uri TikTok", text: "Moderare, anti-fraudă, Flash Quest, demo" },
];

export default function Home() {
  return (
    <main className="flex min-h-dvh flex-col justify-center gap-8 p-6">
      <h1 className="pulse-display text-7xl">
        Coada are un vecin <span className="pulse-accent">gol</span>
      </h1>
      <ul className="pulse-grid-1px max-w-3xl sm:grid-cols-2">
        {screens.map((s) => (
          <li key={s.href}>
            <Link href={s.href} target="_blank" className="block p-5 hover:bg-raise">
              <span className="pulse-display text-3xl">{s.label}</span>
              <span className="pulse-meta mt-1 block">{s.text}</span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
