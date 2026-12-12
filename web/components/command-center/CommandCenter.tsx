"use client";

import { AnimatePresence } from "framer-motion";
import Link from "next/link";
import { useRef, useState } from "react";
import { IsoMap, type IsoMapHandle } from "./IsoMap";
import { SectorDrawer } from "./SectorDrawer";
import { walkMinutes, zone } from "./festival-map";
import { useFestivalSim } from "./useFestivalSim";

export function CommandCenter() {
  const sim = useFestivalSim();
  const [selected, setSelected] = useState<string | null>(null);
  const map = useRef<IsoMapHandle>(null);
  const d = sim.drop;

  const kpis = [
    { label: "Vânzări salvate", value: `${sim.saved.toLocaleString("ro-RO")} RON`, tone: "text-free" },
    { label: "Echilibru mulțime", value: `${sim.balance}%`, tone: "" },
    { label: "Vizualizări TikTok (quest-uri)", value: sim.views.toLocaleString("ro-RO"), tone: "" },
    { label: "Status rețea · voucher <1KB", value: "Offline-ready", tone: "text-free" },
  ];

  return (
    <div className="flex h-dvh flex-col bg-base">
      <header className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-line px-5 py-3">
        <div>
          <p className="pulse-display text-2xl">
            Nibiru Pulse <span className="pulse-accent">command center</span>
          </p>
          <p className="pulse-meta">Simulare locală · viteză 10x · datele sunt fictive</p>
        </div>

        <div className="pulse-grid-1px order-last w-full grid-cols-2 sm:grid-cols-4 xl:order-none xl:w-auto xl:min-w-0 xl:flex-1">
          {kpis.map((k) => (
            <div key={k.label} className="px-4 py-2">
              <p className="pulse-meta">{k.label}</p>
              <p className={`font-display pulse-num text-2xl font-extrabold ${k.tone}`}>{k.value}</p>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-2" role="group" aria-label="Autopilot">
          <span className="pulse-meta">Autopilot</span>
          <button
            type="button"
            onClick={() => sim.setAutopilot(true)}
            className={`border px-3 py-1.5 text-sm ${sim.autopilot ? "border-free bg-free text-on-color" : "border-line text-fg-2"}`}
          >
            On
          </button>
          <button
            type="button"
            onClick={() => sim.setAutopilot(false)}
            className={`border px-3 py-1.5 text-sm ${!sim.autopilot ? "border-crowd bg-crowd text-on-color" : "border-line text-fg-2"}`}
          >
            Manual override
          </button>
        </div>

        <Link href="/command-center/quests" className="border border-line-strong px-3 py-1.5 text-sm hover:bg-raise">
          Quest-uri TikTok
        </Link>
      </header>

      <main className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="relative min-h-[420px]">
          <IsoMap ref={map} occ={sim.occ} drop={d} selected={selected} onSelect={setSelected} />

          <div className="absolute bottom-3 left-16 z-10 flex gap-1">
            <button type="button" onClick={() => map.current?.zoomBy(1.4)} className="border border-line-strong bg-base-deep/90 px-3 py-1.5" aria-label="Mărește">
              +
            </button>
            <button type="button" onClick={() => map.current?.zoomBy(1 / 1.4)} className="border border-line-strong bg-base-deep/90 px-3 py-1.5" aria-label="Micșorează">
              −
            </button>
            <button type="button" onClick={() => map.current?.reset()} className="border border-line-strong bg-base-deep/90 px-3 py-1.5 text-sm">
              Reset view
            </button>
          </div>

          <div className="pulse-meta absolute left-3 top-3 z-10 flex flex-wrap items-center gap-3 border border-line bg-base-deep/90 px-3 py-1.5">
            <span><span className="text-free">■</span> sub 35%</span>
            <span><span className="text-fg-2">■</span> 35–75%</span>
            <span><span className="text-crowd">■</span> peste 75%</span>
            <span><span className="text-pop">●</span> oameni mutați de ofertă</span>
          </div>

          <p className="pulse-meta absolute bottom-3 right-3 z-10 border border-line bg-base-deep/90 px-2 py-1">
            Hartă ilustrativă generată cu AI (Gemini)
          </p>

          <AnimatePresence>
            {selected && (
              <SectorDrawer
                key={selected}
                id={selected}
                occ={sim.occ[selected]}
                drop={d}
                onClose={() => setSelected(null)}
                onOcc={(v) => sim.setOcc(selected, v)}
                onLaunch={(reward, limit) => sim.launch(selected, reward, limit, false)}
                onStop={() => sim.stopDrop("Oferta a fost oprită de operator.")}
                onLed={(text) => sim.ledMessage(selected, text)}
              />
            )}
          </AnimatePresence>
        </div>

        <aside className="flex min-h-0 flex-col border-l border-line">
          <section className="border-b border-line p-4">
            <p className="pulse-meta mb-2">Ce vede acum fanul în /app</p>
            {d ? (
              <div className="border border-pop p-4" style={{ borderRadius: "var(--pulse-radius-2)" }}>
                <p className="pulse-meta">Ofertă de 15 minute</p>
                <p className="pulse-display mt-1 text-3xl text-pop">{d.title}</p>
                <p className="mt-2 text-sm text-fg-2">
                  La {zone(d.target).name} · {walkMinutes(d.source, d.target)} min de mers
                </p>
                <p className="pulse-num mt-2 font-mono text-sm text-free">
                  {d.limit - d.claimed} din {d.limit} rămase
                </p>
              </div>
            ) : (
              <p className="text-sm text-fg-2">Nicio ofertă activă acum.</p>
            )}
          </section>

          <section className="flex min-h-0 flex-1 flex-col p-4">
            <p className="pulse-meta mb-2">Jurnal de decizii</p>
            <ol className="min-h-0 flex-1 space-y-0 overflow-y-auto">
              {sim.log.map((e) => (
                <li key={e.id} className="flex gap-2 border-t border-line py-2 text-sm">
                  <span
                    className={`h-fit shrink-0 px-1.5 py-0.5 font-mono text-[11px] ${
                      e.who === "Autopilot" ? "bg-pop text-on-color" : e.who === "Operator" ? "bg-raise text-fg" : "text-fg-3"
                    }`}
                  >
                    {e.who}
                  </span>
                  <span className="flex-1 text-fg-2">{e.text}</span>
                  <span className="pulse-meta shrink-0">{e.at}</span>
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </main>
    </div>
  );
}
