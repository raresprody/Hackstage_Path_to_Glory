"use client";

// /display/[zona]: ecranul de lângă coadă. Arată coada de aici, oferta afișată aici (shown_at)
// cu zona în care se folosește (redeem_at), drumul până acolo și un QR mare care deschide /app.
// Datele vin din web/lib (live pe backend sau scenariul demo), se schimbă singure.

import { useEffect, useMemo, useState } from "react";
import { usePulse, walkMinutes, type Zone, type ZoneId } from "@/lib";
import { ZONE_NAMES } from "@/data/mockPulseData";
import { PulseLogo } from "@/components/pulse/PulseLogo";
import { Qr } from "@/components/pulse/Qr";

const nameOf = (id: string) => ZONE_NAMES[id as ZoneId] ?? id;
const levelOf = (z: Zone) => (z.queue_minutes >= 8 || z.occupancy >= 0.85 ? "crowd" : z.occupancy < 0.6 ? "free" : "mid");
const clock = (s: number) => {
  const t = Math.max(0, Math.round(s));
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
};

/** secundele rămase până la `at` (timpul serverului), numărate pe ceasul ecranului */
function useCountdown(at: number | undefined, serverNow: number | undefined) {
  const [now, setNow] = useState(0);
  const [skew, setSkew] = useState(0);
  useEffect(() => {
    if (serverNow === undefined) return;
    const t = setTimeout(() => setSkew(Date.now() / 1000 - serverNow), 0);
    return () => clearTimeout(t);
  }, [serverNow]);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now() / 1000), 1000);
    return () => clearInterval(t);
  }, []);
  if (at === undefined || !now) return null;
  return at + skew - now;
}

export function DisplayScreen({ zone }: { zone: ZoneId }) {
  const view = usePulse();
  const state = view.state;
  const here = state?.zones.find((z) => z.id === zone);
  const offer = state?.offers.find((o) => o.shown_at === zone && o.stock > 0) ?? null;

  // fără ofertă: zona cea mai liberă de lângă
  const freest = useMemo(() => {
    const others = (state?.zones ?? []).filter((z) => z.id !== zone);
    return others.sort((a, b) => a.occupancy - b.occupancy)[0];
  }, [state, zone]);
  const target = offer ? offer.redeem_at : freest?.id;
  const walk = offer?.walk_minutes ?? (target ? walkMinutes(view, zone, target as ZoneId) : undefined);
  const left = useCountdown(offer?.expires_at, state?.now);

  const [appUrl, setAppUrl] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setAppUrl(`${window.location.origin}/app`), 0);
    return () => clearTimeout(t);
  }, []);

  const queue = Math.round(here?.queue_minutes ?? 0);

  return (
    <main className="dp-page">
      <header className="dp-top">
        <PulseLogo />
        <span className="dp-top__zone pulse-display">{nameOf(zone)}</span>
        <span className="dp-top__clock pulse-num">{state?.sim_time ?? "--:--"}</span>
      </header>

      <div className="dp-grid pulse-grid-1px">
        <section className="dp-queue" aria-label="Coada de aici">
          <span className="dp-label">Coadă aici</span>
          <span className={`dp-big pulse-num ${queue >= 8 ? "dp-big--crowd" : ""}`}>
            {queue}
            <span className="dp-unit">min</span>
          </span>
        </section>

        {offer ? (
          <section className="dp-offer" aria-label="Oferta de acum">
            <span className="pulse-chamfer pulse-chamfer--pop">Ofertă {Math.max(1, Math.round((left ?? 900) / 60))} min</span>
            <h1 className="dp-title pulse-display">{offer.title}</h1>
            <p className="dp-go">
              Mergi la <strong className="dp-go__to">{nameOf(offer.redeem_at)}</strong>, {walk ?? "?"} min de mers
            </p>
            <div className="dp-row">
              <span className="dp-clock pulse-num">{left === null ? "--:--" : clock(left)}</span>
              <span className="dp-stock pulse-num">
                {offer.stock} din {offer.stock_total} rămase
              </span>
            </div>
          </section>
        ) : (
          <section className="dp-offer" aria-label="Zona liberă">
            <span className="pulse-chamfer pulse-chamfer--free">Liber acum</span>
            <h1 className="dp-title pulse-display">
              {freest ? nameOf(freest.id) : "Se încarcă"}
            </h1>
            {freest && (
              <p className="dp-go">
                Coadă de {Math.round(freest.queue_minutes)} min, {walk ?? "?"} min de mers
              </p>
            )}
          </section>
        )}

        <section className="dp-qr" aria-label="Deschide Pulse pe telefon">
          {/* cu ofertă, QR-ul poartă oferta semnată: telefonul o revendică și fără internet */}
          <div className="dp-qr__paper">
            {appUrl && <Qr value={offer ? `${appUrl}#o=${offer.payload}` : appUrl} label="Deschide Pulse pe telefon" />}
          </div>
          <p className="dp-qr__text">Scanează și revendică voucherul pe telefon</p>
        </section>

        <section className="dp-zones" aria-label="Toate zonele">
          {(state?.zones ?? []).map((z) => (
            <div key={z.id} className={`dp-zone dp-zone--${levelOf(z)} ${z.id === zone ? "dp-zone--here" : ""} ${z.id === target ? "dp-zone--target" : ""}`}>
              <span className="dp-zone__name">{nameOf(z.id)}</span>
              <span className="dp-zone__q pulse-num">{Math.round(z.queue_minutes)} min</span>
            </div>
          ))}
        </section>
      </div>
    </main>
  );
}
