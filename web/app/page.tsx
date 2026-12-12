import Link from "next/link";

export default function Home() {
  return (
    <main className="flex min-h-dvh flex-col justify-center gap-6 p-6">
      <h1 className="pulse-display text-7xl">
        Coada are un vecin <span className="pulse-accent">gol</span>
      </h1>
      <Link href="/app" className="w-fit border border-line-strong px-4 py-2 hover:bg-raise">
        Aplicația Pulse
      </Link>
      <Link href="/command-center" className="w-fit border border-line-strong px-4 py-2 hover:bg-raise">
        Command center
      </Link>
      <Link href="/display" className="w-fit border border-line-strong px-4 py-2 hover:bg-raise">
        Ecranele de lângă coadă
      </Link>
      <Link href="/scanner" className="w-fit border border-line-strong px-4 py-2 hover:bg-raise">
        Scanner
      </Link>
      <Link href="/command-center/quests" className="w-fit border border-line-strong px-4 py-2 hover:bg-raise">
        Challenge-uri TikTok
      </Link>
      <Link href="/billboard" className="w-fit border border-line-strong px-4 py-2 hover:bg-raise">
        Billboard
      </Link>
    </main>
  );
}
