"use client";

// Bucățile live din pagina de prezentare: ticker-ul cu cozile și bento-ul „unde e loc acum”.
// Vin din web/lib (backend-ul live sau seara demo din scenario.json), deci se mișcă în timpul pitch-ului.

import Link from "next/link";
import { kpi, usePulse, type Zone, type ZoneId } from "@/lib";
import { ZONE_NAMES } from "@/data/mockPulseData";

const nameOf = (id: string) => ZONE_NAMES[id as ZoneId] ?? id;
const lei = (n: number) => `${Math.round(n).toLocaleString("ro-RO")} lei`;
const levelOf = (z: Zone) => (z.queue_minutes >= 8 || z.occupancy >= 0.85 ? "crowd" : z.occupancy < 0.6 ? "free" : "mid");

const FALLBACK = [
  "Nibiru Arena: 38 min coadă",
  "HYPE e la 31%, 3 min de mers",
  "Răcoritoare din partea casei la HYPE",
  "Pavilionul partenerilor: 0 min coadă",
  "Nibiru Central Stage: 12 min coadă",
];

export function LiveTicker() {
  const { state } = usePulse();
  const items = state
    ? [
        ...state.zones.map((z) =>
          z.queue_minutes >= 1 ? `${nameOf(z.id)}: ${Math.round(z.queue_minutes)} min coadă` : `${nameOf(z.id)} e la ${Math.round(z.occupancy * 100)}%, fără coadă`,
        ),
        ...state.offers.map((o) => `${o.title} la ${nameOf(o.redeem_at)}, ${o.stock} rămase`),
      ]
    : FALLBACK;
  const line = [...items, ...items];
  return (
    <div className="lp-ticker" aria-label="Cozile de acum">
      <div className="lp-ticker__track">
        {line.map((t, i) => (
          <span key={i} className="lp-ticker__item">
            {t}
          </span>
        ))}
      </div>
    </div>
  );
}

export function LiveBento() {
  const view = usePulse();
  const state = view.state;
  const saved = state ? Number(kpi(view, "saved_sales")?.value ?? 0) : null;
  const offer = state?.offers.find((o) => o.stock > 0);
  const live = view.source === "live" && view.connected;

  return (
    <div className="lp-bento pulse-grid-1px">
      <div className="lp-bento__offer">
        {offer ? (
          <>
            <span className="pulse-chamfer pulse-chamfer--free">Ofertă activă</span>
            <p className="lp-bento__deal pulse-display">{offer.title}</p>
            <p className="lp-body">
              Afișată la coada de la {nameOf(offer.shown_at)}, se folosește la {nameOf(offer.redeem_at)}, la {offer.walk_minutes} min de mers.
              Au mai rămas {offer.stock} din {offer.stock_total}.
            </p>
          </>
        ) : (
          <>
            <span className="pulse-chamfer pulse-chamfer--fg">Fără ofertă acum</span>
            <p className="lp-body">Când se face coadă undeva și altă zonă are loc, oferta apare aici și pe ecranul de lângă coadă.</p>
          </>
        )}
        <Link href="/display/mainstage" className="lp-btn lp-btn--line">
          Vezi ecranul de lângă coadă
        </Link>
      </div>

      <div className="lp-bento__saved">
        <span className="lp-label">Vânzări salvate în seara asta</span>
        <span className="lp-big pulse-num">{saved === null ? "…" : lei(saved)}</span>
        <span className="lp-body">
          {live ? "Seara simulată rulează acum pe server" : "Seara demo, redată în browser"}
          {state ? `, ora ${state.sim_time}.` : "."}
        </span>
      </div>

      {(state?.zones ?? []).map((z) => (
        <div key={z.id} className={`lp-zone lp-zone--${levelOf(z)}`}>
          <span className="lp-zone__name">{nameOf(z.id)}</span>
          <span className="lp-zone__q pulse-num">{Math.round(z.queue_minutes)} min</span>
          <span className="lp-zone__bar" aria-hidden>
            <span style={{ width: `${Math.min(100, Math.round(z.occupancy * 100))}%` }} />
          </span>
          <span className="lp-zone__occ pulse-num">{Math.min(100, Math.round(z.occupancy * 100))}% plin</span>
        </div>
      ))}
    </div>
  );
}
