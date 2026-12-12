"use client";

// Harta din foaia „Arată drumul” a unui quest: de unde ești până unde se filmează.
// Folosește aceeași imagine și aceleași coordonate ca harta festivalului (festival-map.ts), doar le citește;
// harta din tab-ul Pulse și cea din command center rămân neschimbate.

import { animate, motion, useMotionValue } from "framer-motion";
import { useCallback, useEffect, useRef } from "react";
import { MAP_H, MAP_W, pointAt, route, zone, type Pt } from "@/components/command-center/festival-map";

type Props = {
  /** zona în care e omul (id de pe hartă) */
  from: string;
  /** zona în care se face quest-ul (id de pe hartă) */
  to: string;
  /** eticheta de deasupra zonei țintă */
  label: string;
  /** cât acoperă cardul de jos, în pixeli */
  bottom?: number;
};

const pts = (p: Pt[]) => p.map((q) => q.join(",")).join(" ");
const SPRING = { type: "spring" as const, stiffness: 60, damping: 18 };

export function QuestRouteMap({ from, to, label, bottom = 300 }: Props) {
  const viewport = useRef<HTMLDivElement>(null);
  const flowLayer = useRef<SVGGElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const s = useMotionValue(0.5);
  const first = useRef(true);

  const same = from === to;
  const path = same ? null : route(from, to);
  const target = zone(to);
  const you = zone(from).center;
  const labelW = Math.max(150, label.length * 15 + 32);

  // încape tot drumul, zona țintă și eticheta, deasupra cardului de jos; dacă drumul e prea lung
  // pentru telefon, harta rămâne lizibilă (zoom minim 0.32) și se poate trage cu degetul
  const place = useCallback(() => {
    const el = viewport.current;
    if (!el) return;
    const { width: w, height: h } = el.getBoundingClientRect();
    if (!w || !h) return;
    const all: Pt[] = [...(path ?? []), ...target.poly, you, [target.center[0] - 94, target.center[1] - 130], [target.center[0] - 94 + labelW, target.center[1] - 130]];
    const xs = all.map((p) => p[0]);
    const ys = all.map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const top = 24;
    const aw = w - 40;
    const ah = Math.max(160, h - bottom - top - 16);
    const fit = Math.min(aw / Math.max(1, x1 - x0), ah / Math.max(1, y1 - y0));
    const k = Math.min(1.2, Math.max(0.32, fit));
    // dacă nu încape tot, zona quest-ului rămâne la vedere și drumul continuă spre margine
    const cx = fit >= 0.32 ? (x0 + x1) / 2 : Math.min(Math.max(target.center[0], x0 + aw / (2 * k)), x1 - aw / (2 * k));
    const next = { s: k, x: w / 2 - cx * k, y: top + ah / 2 - ((y0 + y1) / 2) * k };
    if (first.current) {
      s.set(next.s);
      x.set(next.x);
      y.set(next.y);
      first.current = false;
    } else {
      animate(s, next.s, SPRING);
      animate(x, next.x, SPRING);
      animate(y, next.y, SPRING);
    }
  }, [path, target, you, labelW, bottom, s, x, y]);

  useEffect(() => {
    place();
    const ro = new ResizeObserver(() => place());
    if (viewport.current) ro.observe(viewport.current);
    return () => ro.disconnect();
  }, [place]);

  // puncte verzi care curg pe drum, de la tine spre zona quest-ului
  useEffect(() => {
    const layer = flowLayer.current;
    if (!layer || !path) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const NS = "http://www.w3.org/2000/svg";
    const dots: { t: number; el: SVGCircleElement }[] = [];
    let raf = 0;
    let last = 0;
    const frame = (ts: number) => {
      if (ts - last > 280) {
        const el = document.createElementNS(NS, "circle");
        el.setAttribute("r", "12");
        el.style.fill = "var(--pulse-free)";
        layer.appendChild(el);
        dots.push({ t: 0, el });
        last = ts;
      }
      for (let i = dots.length - 1; i >= 0; i--) {
        const d = dots[i];
        d.t += 0.006;
        if (d.t >= 1) {
          d.el.remove();
          dots.splice(i, 1);
          continue;
        }
        const [px, py] = pointAt(path, d.t);
        d.el.setAttribute("cx", px.toFixed(1));
        d.el.setAttribute("cy", py.toFixed(1));
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      dots.forEach((d) => d.el.remove());
    };
  }, [path]);

  return (
    <div ref={viewport} className="pa-map pa-qmap" data-focus="true" aria-label="Harta drumului; o poți trage cu degetul">
      <motion.div className="pa-map__in pa-qmap__in" drag dragMomentum={false} style={{ x, y, scale: s, width: MAP_W, height: MAP_H }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- baza unui strat transformat, next/image nu ajută aici */}
        <img src="/nibiru-25d.webp" alt="" width={MAP_W} height={MAP_H} draggable={false} />
        <svg viewBox={`0 0 ${MAP_W} ${MAP_H}`} width={MAP_W} height={MAP_H}>
          <polygon className="pa-map__target" points={pts(target.poly)} />
          {path && <polyline className="pa-map__route" points={pts(path)} />}
          <g ref={flowLayer} />
          <circle className="pa-map__you" cx={you[0]} cy={you[1]} r={18} style={{ fill: "var(--pulse-crowd)" }} />
          <circle cx={you[0]} cy={you[1]} r={11} strokeWidth={4} style={{ fill: "var(--pulse-crowd)", stroke: "var(--pulse-base-deep)" }} />
          {!same && (
            <g>
              <rect x={you[0] - 70} y={you[1] + 26} width={140} height={40} strokeWidth={3} style={{ fill: "var(--pulse-base-deep)", stroke: "var(--pulse-crowd)" }} />
              <text x={you[0]} y={you[1] + 54} fontSize={22} fontWeight={700} textAnchor="middle" style={{ fontFamily: "var(--pulse-font-display)", fill: "var(--pulse-crowd)" }}>
                EȘTI AICI
              </text>
            </g>
          )}
          <rect x={target.center[0] - 94} y={target.center[1] - 118} width={labelW} height={44} strokeWidth={3} style={{ fill: "var(--pulse-base-deep)", stroke: "var(--pulse-free)" }} />
          <text x={target.center[0] - 78} y={target.center[1] - 87} fontSize={24} fontWeight={700} style={{ fontFamily: "var(--pulse-font-display)", fill: "var(--pulse-free)" }}>
            {label}
          </text>
        </svg>
      </motion.div>
    </div>
  );
}
