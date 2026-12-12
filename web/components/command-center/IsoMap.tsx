"use client";

// Harta 2.5D: imaginea nibiru-25d.webp plus un strat SVG cu aceleași coordonate (pixeli ai imaginii).
// Imaginea și stratul stau în același container transformat, deci pan și zoom le mișcă împreună.

import { animate, motion, useMotionValue } from "framer-motion";
import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { MAP_H, MAP_W, WALKWAYS, ZONES, pointAt, route, type Pt } from "./festival-map";
import { queueMinutes, txPerMin, type Drop } from "./useFestivalSim";

export type IsoMapHandle = { reset: () => void; zoomBy: (f: number) => void };

type Props = {
  occ: Record<string, number>;
  /** minutele de coadă din backend; pe zonele fără date se estimează din ocupare */
  waits?: Record<string, number>;
  drop: Drop | null;
  selected: string | null;
  onSelect: (id: string) => void;
  ref?: Ref<IsoMapHandle>;
};

const DRAWER_W = 380;
const MAX_ZOOM = 3;

export const statusOf = (o: number) => (o < 35 ? "free" : o > 75 ? "crowd" : "mid");
const FILL = { free: "var(--pulse-free)", mid: "var(--pulse-fg-2)", crowd: "var(--pulse-crowd)" } as const;

export function IsoMap({ occ, waits = {}, drop, selected, onSelect, ref }: Props) {
  const viewport = useRef<HTMLDivElement>(null);
  const dotsLayer = useRef<SVGGElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const s = useMotionValue(0.5);
  const base = useRef(0.5);
  const [hover, setHover] = useState<string | null>(null);
  const [grabbing, setGrabbing] = useState(false);

  const fit = useCallback(
    (smooth: boolean) => {
      const el = viewport.current;
      if (!el) return;
      const { width: w, height: h } = el.getBoundingClientRect();
      base.current = Math.min(w / MAP_W, h / MAP_H);
      const to = { s: base.current, x: (w - MAP_W * base.current) / 2, y: (h - MAP_H * base.current) / 2 };
      const opts = { type: "spring" as const, stiffness: 140, damping: 24 };
      if (smooth) {
        animate(s, to.s, opts);
        animate(x, to.x, opts);
        animate(y, to.y, opts);
      } else {
        s.set(to.s);
        x.set(to.x);
        y.set(to.y);
      }
    },
    [s, x, y],
  );

  // zoom în jurul unui punct din viewport (cursorul sau centrul)
  const zoomAt = useCallback(
    (factor: number, px: number, py: number, smooth: boolean) => {
      const cur = s.get();
      const next = Math.min(base.current * MAX_ZOOM, Math.max(base.current, cur * factor));
      const k = next / cur;
      const nx = px - (px - x.get()) * k;
      const ny = py - (py - y.get()) * k;
      if (smooth) {
        const opts = { type: "spring" as const, stiffness: 180, damping: 26 };
        animate(s, next, opts);
        animate(x, nx, opts);
        animate(y, ny, opts);
      } else {
        s.set(next);
        x.set(nx);
        y.set(ny);
      }
    },
    [s, x, y],
  );

  useImperativeHandle(
    ref,
    () => ({
      reset: () => fit(true),
      zoomBy: (f: number) => {
        const r = viewport.current!.getBoundingClientRect();
        zoomAt(f, r.width / 2, r.height / 2, true);
      },
    }),
    [fit, zoomAt],
  );

  useEffect(() => {
    fit(false);
    const ro = new ResizeObserver(() => fit(false));
    if (viewport.current) ro.observe(viewport.current);
    return () => ro.disconnect();
  }, [fit]);

  // scroll = zoom spre cursor; listener nativ, ca să putem opri scroll-ul paginii
  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top, false);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomAt]);

  // drag = pan. Un drag de peste 4px anulează click-ul pe zonă.
  const drag = useRef<{ x: number; y: number; ox: number; oy: number; moved: boolean } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    drag.current = { x: e.clientX, y: e.clientY, ox: x.get(), oy: y.get(), moved: false };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) > 4) {
      d.moved = true;
      setGrabbing(true);
      viewport.current?.setPointerCapture(e.pointerId);
    }
    if (d.moved) {
      x.set(d.ox + dx);
      y.set(d.oy + dy);
    }
  };
  const onPointerUp = () => {
    setGrabbing(false);
    setTimeout(() => (drag.current = null), 0);
  };

  const select = (id: string) => {
    if (drag.current?.moved) return;
    onSelect(id);
    const z = ZONES.find((zz) => zz.id === id)!;
    const r = viewport.current!.getBoundingClientRect();
    const target = Math.max(s.get(), base.current * 1.6);
    const visibleW = r.width - DRAWER_W;
    const opts = { type: "spring" as const, stiffness: 120, damping: 22 };
    animate(s, target, opts);
    animate(x, visibleW / 2 - z.center[0] * target, opts);
    animate(y, r.height / 2 - z.center[1] * target, opts);
  };

  // particulele: buclă rAF care mișcă cercuri SVG direct, fără re-render React
  const dropRef = useRef(drop);
  useEffect(() => {
    dropRef.current = drop;
  }, [drop]);

  useEffect(() => {
    const layer = dotsLayer.current;
    if (!layer) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    type Dot = { pts: Pt[]; t: number; v: number; flow: boolean; el: SVGCircleElement };
    const dots: Dot[] = [];
    const NS = "http://www.w3.org/2000/svg";
    const randomPath = () => {
      const w = WALKWAYS[Math.floor(Math.random() * WALKWAYS.length)];
      return Math.random() < 0.5 ? w.pts : [...w.pts].reverse();
    };
    const spawn = (pts: Pt[], flow: boolean, t = 0) => {
      const el = document.createElementNS(NS, "circle");
      el.setAttribute("r", flow ? "7" : "4");
      el.setAttribute("fill", flow ? "var(--pulse-pop)" : "var(--pulse-fg)");
      el.setAttribute("opacity", flow ? "1" : "0.55");
      layer.appendChild(el);
      dots.push({ pts, t, v: flow ? 0.0045 + Math.random() * 0.002 : 0.0015 + Math.random() * 0.003, flow, el });
    };
    for (let i = 0; i < (reduced ? 0 : 70); i++) spawn(randomPath(), false, Math.random());

    let raf = 0;
    let lastSpawn = 0;
    let flowPath: { id: string; pts: Pt[] } | null = null;
    const frame = (ts: number) => {
      const d = dropRef.current;
      if (d && flowPath?.id !== d.id) flowPath = { id: d.id, pts: route(d.source, d.target) };
      if (!d) flowPath = null;
      if (flowPath && !reduced && ts - lastSpawn > 140) {
        spawn(flowPath.pts, true);
        lastSpawn = ts;
      }
      for (let i = dots.length - 1; i >= 0; i--) {
        const dot = dots[i];
        dot.t += dot.v;
        if (dot.t >= 1) {
          if (dot.flow) {
            dot.el.remove();
            dots.splice(i, 1);
            continue;
          }
          dot.t = 0;
          dot.pts = randomPath();
        }
        const [px, py] = pointAt(dot.pts, dot.t);
        dot.el.setAttribute("cx", px.toFixed(1));
        dot.el.setAttribute("cy", py.toFixed(1));
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      dots.forEach((d) => d.el.remove());
    };
  }, []);

  return (
    <div
      ref={viewport}
      className="relative h-full w-full touch-none select-none overflow-hidden bg-base-deep"
      style={{ cursor: grabbing ? "grabbing" : "grab" }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      aria-label="Harta festivalului. Trage pentru a muta, folosește scroll-ul pentru zoom."
    >
      <motion.div
        className="absolute left-0 top-0"
        style={{ x, y, scale: s, width: MAP_W, height: MAP_H, transformOrigin: "0 0" }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- imaginea e baza unui strat transformat, next/image nu aduce nimic aici */}
        <img src="/nibiru-25d.webp" alt="" width={MAP_W} height={MAP_H} draggable={false} className="pointer-events-none block" />

        <svg viewBox={`0 0 ${MAP_W} ${MAP_H}`} width={MAP_W} height={MAP_H} className="absolute inset-0">
          {WALKWAYS.map((w) => (
            <polyline
              key={`${w.a}-${w.b}`}
              points={w.pts.map((p) => p.join(",")).join(" ")}
              fill="none"
              stroke="var(--pulse-fg)"
              strokeOpacity={0.18}
              strokeWidth={3}
              strokeDasharray="10 12"
            />
          ))}

          {ZONES.map((z) => {
            const st = statusOf(occ[z.id]);
            const isSel = selected === z.id;
            const isHover = hover === z.id;
            const isTarget = drop?.target === z.id;
            const isSource = drop?.source === z.id;
            return (
              <g
                key={z.id}
                role="button"
                tabIndex={0}
                aria-label={`${z.name}, ${Math.round(occ[z.id])}% ocupat`}
                className="cursor-pointer outline-none"
                onClick={() => select(z.id)}
                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && select(z.id)}
                onPointerEnter={() => setHover(z.id)}
                onPointerLeave={() => setHover((h) => (h === z.id ? null : h))}
              >
                <polygon
                  points={z.poly.map((p) => p.join(",")).join(" ")}
                  fill={FILL[st]}
                  fillOpacity={isSel || isHover ? 0.32 : 0.14}
                  stroke={isTarget ? "var(--pulse-pop)" : isSel ? "var(--pulse-fg)" : FILL[st]}
                  strokeWidth={isSel || isTarget || isSource ? 5 : isHover ? 4 : 2}
                  strokeDasharray={isTarget ? "18 10" : undefined}
                  style={{ transition: "fill-opacity 120ms, stroke-width 120ms" }}
                >
                  {isTarget && <animate attributeName="stroke-dashoffset" from="0" to="-56" dur="1s" repeatCount="indefinite" />}
                </polygon>
                {st === "crowd" && (
                  <circle cx={z.center[0]} cy={z.center[1]} r={14} fill="none" stroke="var(--pulse-crowd)" strokeWidth={4}>
                    <animate attributeName="r" values="12;40;12" dur="1.8s" repeatCount="indefinite" />
                    <animate attributeName="stroke-opacity" values="1;0;1" dur="1.8s" repeatCount="indefinite" />
                  </circle>
                )}
                <circle cx={z.center[0]} cy={z.center[1]} r={10} fill={FILL[st]} stroke="var(--pulse-base-deep)" strokeWidth={3} />
              </g>
            );
          })}

          <g ref={dotsLayer} className="pointer-events-none" />
        </svg>

        {ZONES.map((z) => {
          const o = occ[z.id];
          const st = statusOf(o);
          const above = z.pill === "above";
          return (
            <button
              key={z.id}
              type="button"
              onClick={() => select(z.id)}
              className="absolute flex flex-col gap-1 border bg-base-deep/85 px-4 py-2.5 text-left"
              style={{
                left: z.center[0],
                top: z.center[1] + (above ? -34 : 34),
                transform: `translate(-50%, ${above ? "-100%" : "0"})`,
                borderColor: selected === z.id ? "var(--pulse-fg)" : "var(--pulse-line-strong)",
                borderWidth: selected === z.id ? "var(--pulse-bw-2)" : "var(--pulse-bw)",
                borderRadius: "var(--pulse-radius-2)",
              }}
            >
              <span className="flex items-center gap-2.5 whitespace-nowrap" style={{ fontSize: 22, fontWeight: 600 }}>
                <span
                  className="font-display pulse-num grid place-items-center"
                  style={{ fontSize: 20, fontWeight: 800, minWidth: 30, height: 30, background: FILL[st], color: "var(--pulse-on-color)", borderRadius: 2 }}
                >
                  {z.letter}
                </span>
                {z.name}
              </span>
              <span className="pulse-num whitespace-nowrap font-mono" style={{ fontSize: 18, color: "var(--pulse-fg-2)" }}>
                <span style={{ color: FILL[st] }}>{Math.round(o)}%</span>
                {" · "}
                {waits[z.id] ?? queueMinutes(o)} min
                {z.offers ? ` · ${txPerMin(o, z.capacity)} tx/min` : ""}
              </span>
            </button>
          );
        })}
      </motion.div>
    </div>
  );
}
