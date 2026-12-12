import Link from "next/link";
import { ZONE_NAMES } from "@/data/mockPulseData";
import { ZONE_IDS } from "@/lib/types";

// Alegerea ecranului: fiecare display stă lângă coada unei zone.
export default function DisplayIndex() {
  return (
    <main className="dp-index">
      <h1 className="pulse-display">
        Alege <span className="pulse-accent">ecranul</span>
      </h1>
      <div className="dp-index__list pulse-grid-1px">
        {ZONE_IDS.map((id) => (
          <Link key={id} href={`/display/${id}`} className="dp-index__item">
            {ZONE_NAMES[id]}
          </Link>
        ))}
      </div>
    </main>
  );
}
