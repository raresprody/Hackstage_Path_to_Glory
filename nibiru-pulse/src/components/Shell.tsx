"use client";

import { useEffect, useState, type ReactNode } from "react";
import { PulseProvider } from "@/lib/store";
import { CommandCenter } from "./CommandCenter";
import { ParticipantApp } from "./ParticipantApp";
import { PitchDirector } from "./PitchDirector";
import { Scanner } from "./Scanner";
import { Stage } from "./Stage";
import { FxDirector, SoundToggle } from "./Fx";
import { CosmicBackground, Toaster, TopNav, type ViewKey } from "./ui";

const routeHref = (k: ViewKey) => (k === "stage" ? "/" : `/${k}`);

function ViewBody({ view }: { view: ViewKey }) {
  if (view === "stage") return <Stage />;
  if (view === "command-center") return <CommandCenter />;
  return <div className="h-[calc(100dvh-52px)]">{view === "app" ? <ParticipantApp /> : <Scanner />}</div>;
}

/** Route mode: used by the Next.js pages. */
export function Shell({ view }: { view: ViewKey }) {
  return (
    <PulseProvider>
      <Frame view={view} hrefFor={routeHref} />
    </PulseProvider>
  );
}

/** Hash mode: used by the single-file mockup (no server routing). */
export function HashShell() {
  const read = (): ViewKey => {
    const h = typeof window === "undefined" ? "" : window.location.hash.replace("#", "");
    return (["stage", "app", "command-center", "scanner"] as ViewKey[]).includes(h as ViewKey) ? (h as ViewKey) : "stage";
  };
  const [view, setView] = useState<ViewKey>("stage");
  useEffect(() => {
    setView(read());
    const on = () => setView(read());
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return (
    <PulseProvider>
      <Frame view={view} hrefFor={(k) => `#${k}`} />
    </PulseProvider>
  );
}

function Frame({ view, hrefFor, extra }: { view: ViewKey; hrefFor: (k: ViewKey) => string; extra?: ReactNode }) {
  return (
    <div className="min-h-[100dvh] text-white">
      <CosmicBackground />
      <TopNav current={view} hrefFor={hrefFor} right={<SoundToggle />} />
      <ViewBody view={view} />
      <Toaster />
      <FxDirector />
      <PitchDirector key={view} defaultOpen={view === "stage"} />
      {extra}
    </div>
  );
}
