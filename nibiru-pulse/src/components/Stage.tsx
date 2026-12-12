"use client";

import { motion, useAnimationControls } from "framer-motion";
import { useState, type ReactNode } from "react";
import type { FxKind } from "@/lib/fx";
import { StageCommandCenter } from "./CommandCenter";
import { useFx } from "./Fx";
import { ParticipantApp } from "./ParticipantApp";
import { Scanner } from "./Scanner";

const GLOW: Partial<Record<FxKind, string>> = {
  drop: "#FFA0D1",
  claim: "#C1A5FC",
  quest: "#DDBB63",
  "scan-ok": "#74CA3B",
  "scan-bad": "#FF6A6A",
  redeem: "#74CA3B",
};

/** A phone that physically reacts: buzzes on a drop, flashes its edge on a scan. */
export function PhoneFrame({ children, label, route, react = [] }: { children: ReactNode; label: string; route: string; react?: FxKind[] }) {
  const shake = useAnimationControls();
  const [glow, setGlow] = useState<{ c: string; k: number } | null>(null);
  useFx((e) => {
    setGlow({ c: GLOW[e.kind] ?? "#FFA0D1", k: e.at });
    if (e.kind === "drop" || e.kind === "scan-bad") void shake.start({ x: [0, -7, 7, -6, 6, -3, 3, 0], rotate: [0, -1.2, 1.2, -0.8, 0.8, 0], transition: { duration: 0.55 } });
    else void shake.start({ scale: [1, 1.015, 1], transition: { duration: 0.35 } });
  }, react);
  return (
    <div className="flex h-[min(760px,calc(100dvh-90px))] min-h-[560px] flex-col items-center lg:h-full lg:min-h-0">
      <div className="mb-2 text-xs text-white/45">{label} <span className="font-mono text-white/25">{route}</span></div>
      <motion.div animate={shake} className="relative min-h-0 w-full max-w-[400px] flex-1 rounded-[44px] border border-white/15 bg-black p-2.5 shadow-[0_0_0_1px_rgba(255,255,255,0.04),0_30px_80px_rgba(0,0,0,0.6),0_0_60px_rgba(193,165,252,0.18)]">
        {glow && (
          <motion.div
            key={glow.k}
            aria-hidden
            className="pointer-events-none absolute -inset-1 rounded-[48px]"
            style={{ boxShadow: `0 0 0 2px ${glow.c}, 0 0 50px 6px ${glow.c}, 0 0 140px 20px ${glow.c}66` }}
            initial={{ opacity: 1 }}
            animate={{ opacity: 0 }}
            transition={{ duration: 1.6, ease: "easeOut" }}
          />
        )}
        <div className="absolute left-1/2 top-3.5 z-20 h-5 w-24 -translate-x-1/2 rounded-full bg-black" />
        <div className="relative h-full overflow-hidden rounded-[36px] bg-obsidian pt-6">{children}</div>
      </motion.div>
    </div>
  );
}

export function Stage() {
  const pulse = useAnimationControls();
  useFx((e) => {
    void pulse.start({ boxShadow: [`0 0 0 1px ${GLOW[e.kind]}, 0 0 60px ${GLOW[e.kind]}88`, "0 0 0 1px rgba(255,255,255,0.1), 0 0 0px transparent"], transition: { duration: 1.4 } });
  }, ["drop", "redeem", "quest"]);
  return (
    <div className="grid grid-cols-1 gap-6 p-4 pb-32 lg:h-[calc(100dvh-52px)] lg:min-h-[560px] lg:gap-4 lg:pb-28 lg:grid-cols-[minmax(300px,370px)_minmax(0,1fr)_minmax(300px,370px)]">
      <PhoneFrame label="Telefonul fanului" route="/app" react={["drop", "claim", "quest"]}>
        <ParticipantApp />
      </PhoneFrame>
      <div className="flex h-[min(760px,calc(100dvh-90px))] min-h-[560px] flex-col lg:h-auto lg:min-h-0">
        <div className="mb-2 text-center text-xs text-white/45">Ecranul organizatorului <span className="font-mono text-white/25">/command-center</span></div>
        <motion.div animate={pulse} className="min-h-0 flex-1 overflow-y-auto rounded-3xl border border-white/10 bg-black/20 [scrollbar-width:thin]">
          <StageCommandCenter />
        </motion.div>
      </div>
      <PhoneFrame label="Telefonul barmanului" route="/scanner" react={["scan-ok", "scan-bad"]}>
        <Scanner />
      </PhoneFrame>
    </div>
  );
}
