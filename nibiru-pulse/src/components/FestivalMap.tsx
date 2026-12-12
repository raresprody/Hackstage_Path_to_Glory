"use client";

import { motion } from "framer-motion";
import type { FlashDrop, Sector, SectorId } from "@/lib/types";
import { SECTOR_META } from "@/lib/data";
import { densityLevel } from "@/lib/util";

export function FestivalMap({
  sectors,
  drops,
  selected,
  onSelect,
  compact = false,
}: {
  sectors: Sector[];
  drops: FlashDrop[];
  selected?: SectorId | null;
  onSelect?: (id: SectorId) => void;
  compact?: boolean;
}) {
  return (
    <div className="relative w-full overflow-hidden rounded-2xl border border-white/10 bg-[#0A0A0A]">
      <svg viewBox="0 0 100 100" className="block h-full w-full" style={{ aspectRatio: compact ? "1 / 0.92" : "1 / 0.85" }} preserveAspectRatio="xMidYMid meet">
        <defs>
          <filter id="dotglow" x="-200%" y="-200%" width="500%" height="500%">
            <feGaussianBlur stdDeviation="0.6" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <pattern id="grid" width="5" height="5" patternUnits="userSpaceOnUse">
            <path d="M5 0H0V5" fill="none" stroke="rgba(255,255,255,0.045)" strokeWidth="0.2" />
          </pattern>
          <linearGradient id="sea" x1="0" x2="1">
            <stop offset="0" stopColor="#2f7fae" stopOpacity="0.55" />
            <stop offset="1" stopColor="#2f7fae" stopOpacity="0" />
          </linearGradient>
          {sectors.map((s) => (
            <radialGradient key={s.id} id={`heat-${s.id}`}>
              <stop offset="0" stopColor={densityLevel(s.density).color} stopOpacity="0.55" />
              <stop offset="1" stopColor={densityLevel(s.density).color} stopOpacity="0" />
            </radialGradient>
          ))}
        </defs>
        <rect width="100" height="100" fill="url(#grid)" />
        {/* Black Sea shoreline */}
        <path d="M0 0 H7 C4 12 8 22 5 34 C2 46 7 58 4 70 C1 82 6 92 4 100 H0Z" fill="url(#sea)" />
        <text x="1.6" y="52" fontSize="2.3" fill="#BCE7FF" opacity="0.6" transform="rotate(-90 1.6 52)" fontFamily="Inter Tight, Helvetica, sans-serif">
          MAREA NEAGRĂ
        </text>
        {/* walkways */}
        <path d="M50 38 L50 54 M28 60 L50 54 L56 54 M74 72 L74 76" stroke="rgba(255,255,255,0.12)" strokeWidth="0.6" strokeDasharray="1.2 1.2" fill="none" />
        <circle cx="50" cy="54" r="1.6" fill="rgba(255,255,255,0.25)" />
        <text x="44" y="52" fontSize="2.1" fill="rgba(255,255,255,0.35)" fontFamily="Inter Tight, Helvetica, sans-serif">
          HUB
        </text>

        {sectors.map((s) => {
          const m = SECTOR_META[s.id];
          const lvl = densityLevel(s.density);
          const cx = m.x + m.w / 2;
          const cy = m.y + m.h / 2;
          const drop = drops.find((d) => d.sectorId === s.id);
          const isSel = selected === s.id;
          return (
            <g key={s.id} onClick={() => onSelect?.(s.id)} style={{ cursor: onSelect ? "pointer" : "default" }}>
              <motion.ellipse
                cx={cx}
                cy={cy}
                initial={false}
                animate={{ rx: m.w * (0.35 + s.density / 180), ry: m.h * (0.4 + s.density / 160) }}
                transition={{ duration: 1.2 }}
                fill={`url(#heat-${s.id})`}
              />
              <motion.rect
                x={m.x}
                y={m.y}
                width={m.w}
                height={m.h}
                rx="3"
                fill="rgba(17,17,17,0.55)"
                stroke={isSel ? "#fff" : lvl.color}
                strokeWidth={isSel ? 0.7 : 0.45}
                initial={false}
                // congested sectors breathe red so the eye goes there first
                animate={{ strokeOpacity: isSel ? 0.9 : s.density > 75 ? [0.35, 1, 0.35] : 0.6 }}
                transition={s.density > 75 ? { duration: 1.6, repeat: Infinity } : { duration: 0.4 }}
              />
              <rect x={m.x} y={m.y + m.h - 1.4} width={m.w} height="1.4" rx="0.7" fill="rgba(255,255,255,0.06)" />
              <motion.rect
                x={m.x}
                y={m.y + m.h - 1.4}
                height="1.4"
                rx="0.7"
                fill={lvl.color}
                initial={false}
                animate={{ width: (m.w * s.density) / 100 }}
                transition={{ duration: 1 }}
              />
              <text x={m.x + 2} y={m.y + 4.6} fontSize={compact ? 3 : 2.8} fontWeight="700" fill="#fff" fontFamily="Inter Tight, Helvetica, sans-serif">
                {s.name}
              </text>
              <text x={m.x + 2} y={m.y + 8} fontSize="2.1" fill="rgba(255,255,255,0.5)" fontFamily="Inter Tight, Helvetica, sans-serif">
                {s.tag}
              </text>
              <text x={m.x + 2} y={m.y + m.h - 3} fontSize={m.h < 16 ? 3.2 : 4.4} fontWeight="700" fill={lvl.color} fontFamily="Inter Tight, Helvetica, sans-serif">
                {Math.round(s.density)}%
              </text>
              <text x={m.x + m.w - 2} y={m.y + m.h - 3} fontSize="2.2" textAnchor="end" fill="rgba(255,255,255,0.6)" fontFamily="Inter Tight, Helvetica, sans-serif">
                {lvl.label}, {s.queueMin}m
              </text>
              {drop && (
                <g>
                  <motion.circle
                    cx={m.x + m.w - 3.5}
                    cy={m.y + 4}
                    r="2.6"
                    fill="#FFA0D1"
                    animate={{ opacity: [1, 0.35, 1] }}
                    transition={{ repeat: Infinity, duration: 1.4 }}
                  />
                  <text x={m.x + m.w - 3.5} y={m.y + 5} fontSize="2.8" textAnchor="middle" fill="#000000" fontWeight="800">
                    ⚡
                  </text>
                </g>
              )}
            </g>
          );
        })}
        <CrowdFlow sectors={sectors} drops={drops} />
      </svg>
      <div className="pointer-events-none absolute bottom-2 left-3 flex gap-2 font-mono text-[9px] text-white/50">
        <span className="text-emerald-400">● &lt;40 Chill</span>
        <span className="text-amber-400">● 40-75 Active</span>
        <span className="text-red-400">● &gt;75 Congested</span>
      </div>
    </div>
  );
}

/** When a Flash Drop is live: shockwaves from the drop sector and people
 *  streaming in from the busy sectors. This is the "AI moves the crowd" picture. */
function CrowdFlow({ sectors, drops }: { sectors: Sector[]; drops: FlashDrop[] }) {
  if (!drops.length) return null;
  const reduce = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return (
    <g pointerEvents="none">
      {drops.slice(0, 2).map((d) => {
        const t = SECTOR_META[d.sectorId];
        const tx = t.x + t.w / 2;
        const ty = t.y + t.h / 2;
        const sources = sectors.filter((s) => s.id !== d.sectorId && s.density > 40);
        return (
          <g key={d.id}>
            {[0, 0.8, 1.6].map((delay) => (
              <motion.circle
                key={delay}
                cx={tx}
                cy={ty}
                fill="none"
                stroke="#FFA0D1"
                strokeWidth="0.5"
                initial={{ r: 2, opacity: 0.9 }}
                animate={reduce ? { r: 10, opacity: 0.3 } : { r: [2, 26], opacity: [0.9, 0] }}
                transition={reduce ? undefined : { duration: 2.4, delay, repeat: Infinity, ease: "easeOut" }}
              />
            ))}
            {!reduce &&
              sources.flatMap((s) => {
                const m = SECTOR_META[s.id];
                const sx = m.x + m.w / 2;
                const sy = m.y + m.h / 2;
                const n = Math.max(4, Math.round(s.density / 8));
                return Array.from({ length: n }, (_, i) => {
                  const jx = ((i * 37) % 9) - 4.5;
                  const jy = ((i * 53) % 7) - 3.5;
                  // a slight curve via a midpoint so the streams read as paths, not lasers
                  const mx = (sx + tx) / 2 + jy * 1.5;
                  const my = (sy + ty) / 2 - jx * 1.2;
                  return (
                    <motion.circle
                      key={`${s.id}-${i}`}
                      r="0.95"
                      fill={i % 3 === 0 ? "#FFA0D1" : "#ffffff"}
                      filter="url(#dotglow)"
                      initial={{ cx: sx + jx, cy: sy + jy, opacity: 0 }}
                      animate={{ cx: [sx + jx, mx, tx + jx * 0.4], cy: [sy + jy, my, ty + jy * 0.4], opacity: [0, 1, 0] }}
                      transition={{ duration: 2.6 + (i % 4) * 0.35, delay: (i * 0.37) % 2.6, repeat: Infinity, ease: "easeInOut" }}
                    />
                  );
                });
              })}
          </g>
        );
      })}
    </g>
  );
}
