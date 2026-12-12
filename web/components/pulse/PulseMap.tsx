"use client";

// Harta 2.5D din /app. Folosește aceeași imagine și aceeași geometrie ca harta din command center
// (festival-map.ts), dar e făcută pentru telefon: fără pan sau zoom manual, cu fundal estompat în repaus
// și cu zoom automat pe drumul până la zona ofertei.

import { FestivalVector } from "./FestivalVector";
import { animate, motion, useMotionValue } from "framer-motion";
import { useCallback, useEffect, useRef } from "react";
import { MAP_H, MAP_W, WALKWAYS, ZONES, pointAt, route, zone, type Pt } from "@/components/command-center/festival-map";

export type MapLevel = "free" | "mid" | "crowd";

type Focus = { from: string; to: string; label: string };

type Props = {
  variant: "pulse" | "zones";
  /** zona în care e omul (id de pe hartă) */
  here: string;
  /** drumul spre oferta revendicată; null = repaus */
  focus?: Focus | null;
  /** culorile zonelor în tab-ul Zone */
  levels?: Record<string, MapLevel>;
  onZone?: (id: string) => void;
  /** zona deschisă în sheet: harta se centrează pe ea */
  selected?: string | null;
  /** fundalul: harta desenată de noi sau imaginea 3D */
  look?: "vector" | "3d" | "tilt";
  /** ocuparea 0..1 pe zone, pentru înălțimea blocurilor din harta înclinată */
  heights?: Record<string, number>;
};

const LEVEL_COLOR: Record<MapLevel, string> = {
  free: "var(--pulse-free)",
  mid: "var(--pulse-fg-2)",
  crowd: "var(--pulse-crowd)",
};

// Panoul cu o marcă reală din imaginea 3D generată. Rămâne acoperit cât folosim imaginea.
const BRAND_COVER = "1690,553 1776,570 1752,612 1668,594";
const shortName = (n: string) => n.split(" și ")[0];

const pts = (p: Pt[]) => p.map((q) => q.join(",")).join(" ");
const SPRING = { type: "spring" as const, stiffness: 60, damping: 18 };

export function PulseMap({ variant, here, focus = null, levels, onZone, selected = null, look = "vector", heights }: Props) {
  const blocks =
    look === "tilt" && levels
      ? Object.fromEntries(Object.entries(levels).map(([id, lvl]) => [id, { h: Math.round(10 + (heights?.[id] ?? 0.5) * 70), tone: lvl }]))
      : undefined;
  const viewport = useRef<HTMLDivElement>(null);
  const dotsLayer = useRef<SVGGElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const s = useMotionValue(0.5);
  const first = useRef(true);

  const flowPath = focus ? route(focus.from, focus.to) : null;
  const target = focus ? zone(focus.to) : null;
  const labelW = focus ? Math.max(150, focus.label.length * 15 + 32) : 0;

  const place = useCallback(() => {
    const el = viewport.current;
    if (!el) return;
    const { width: w, height: h } = el.getBoundingClientRect();
    if (!w || !h) return;
    let to: { s: number; x: number; y: number };
    if (variant === "zones") {
      // harta pe tot ecranul, cu zona aleasă în partea de sus, deasupra sheet-ului
      const c = selected ? zone(selected).center : ([1320, 680] as Pt);
      const k = selected ? Math.max(0.7, (h / MAP_H) * 1.4) : Math.max(0.45, (h / MAP_H) * 0.95);
      to = { s: k, x: w / 2 - c[0] * k, y: h * 0.3 - c[1] * k };
    } else if (focus) {
      // încape drumul, zona țintă și eticheta, deasupra cardului de jos
      const t = zone(focus.to);
      const all: Pt[] = [...route(focus.from, focus.to), ...t.poly, [t.center[0] - 20, t.center[1] - 130]];
      const xs = all.map((p) => p[0]);
      const ys = all.map((p) => p[1]);
      const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      const top = 24;
      const aw = w - 56;
      const ah = Math.max(160, h - 300);
      const k = Math.min(1.4, Math.max(0.45, Math.min(aw / (x1 - x0), ah / (y1 - y0))));
      to = { s: k, x: w / 2 - ((x0 + x1) / 2) * k, y: top + ah / 2 - ((y0 + y1) / 2) * k };
    } else {
      const c = zone(here).center;
      const k = Math.max(0.6, (h / MAP_H) * 1.3);
      to = { s: k, x: w / 2 - (c[0] + 40) * k, y: h * 0.44 - (c[1] - 90) * k };
    }
    if (first.current) {
      s.set(to.s);
      x.set(to.x);
      y.set(to.y);
      first.current = false;
    } else {
      animate(s, to.s, SPRING);
      animate(x, to.x, SPRING);
      animate(y, to.y, SPRING);
    }
  }, [variant, focus, here, selected, s, x, y]);

  useEffect(() => {
    place();
    const ro = new ResizeObserver(() => place());
    if (viewport.current) ro.observe(viewport.current);
    return () => ro.disconnect();
  }, [place]);

  // în tab-ul Zone harta se mută cu degetul (drag), se mărește cu două degete sau cu rotița
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const moved = useRef(0);
  const zoomAt = (px: number, py: number, f: number) => {
    const k0 = s.get();
    const k = Math.min(2.4, Math.max(0.3, k0 * f));
    x.set(px - ((px - x.get()) * k) / k0);
    y.set(py - ((py - y.get()) * k) / k0);
    s.set(k);
  };
  const local = (e: { clientX: number; clientY: number }) => {
    const r = viewport.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const gestures =
    variant === "zones"
      ? {
          onPointerDown: (e: React.PointerEvent) => {
            pointers.current.set(e.pointerId, local(e));
            if (pointers.current.size === 1) moved.current = 0;
          },
          onPointerMove: (e: React.PointerEvent) => {
            const prev = pointers.current.get(e.pointerId);
            if (!prev) return;
            const now = local(e);
            if (pointers.current.size === 1) {
              x.stop();
              y.stop();
              x.set(x.get() + now.x - prev.x);
              y.set(y.get() + now.y - prev.y);
              moved.current += Math.abs(now.x - prev.x) + Math.abs(now.y - prev.y);
              if (moved.current > 6) viewport.current?.setPointerCapture(e.pointerId);
            } else if (pointers.current.size === 2) {
              const [a, b] = [...pointers.current.entries()].map(([id, p]) => (id === e.pointerId ? now : p));
              const [pa, pb] = [...pointers.current.values()];
              const d0 = Math.hypot(pa.x - pb.x, pa.y - pb.y) || 1;
              const d1 = Math.hypot(a.x - b.x, a.y - b.y) || 1;
              zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, d1 / d0);
              moved.current += 10;
            }
            pointers.current.set(e.pointerId, now);
          },
          onPointerUp: (e: React.PointerEvent) => void pointers.current.delete(e.pointerId),
          onPointerCancel: (e: React.PointerEvent) => void pointers.current.delete(e.pointerId),
          onWheel: (e: React.WheelEvent) => {
            const p = local(e);
            zoomAt(p.x, p.y, e.deltaY < 0 ? 1.12 : 1 / 1.12);
          },
        }
      : {};
  const pick = useCallback(
    (e: React.MouseEvent<SVGPolygonElement>) => {
      if (moved.current <= 6) onZone?.(e.currentTarget.dataset.id!);
    },
    [onZone],
  );

  // oamenii care se mișcă pe alei; pe drumul ofertei curg puncte verzi
  const flowRef = useRef<Pt[] | null>(null);
  useEffect(() => {
    flowRef.current = flowPath;
  });

  useEffect(() => {
    const layer = dotsLayer.current;
    if (!layer || variant !== "pulse") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const NS = "http://www.w3.org/2000/svg";
    type Dot = { pts: Pt[]; t: number; v: number; flow: boolean; el: SVGCircleElement };
    const dots: Dot[] = [];
    const randomPath = () => {
      const w = WALKWAYS[Math.floor(Math.random() * WALKWAYS.length)];
      return Math.random() < 0.5 ? w.pts : [...w.pts].reverse();
    };
    const spawn = (p: Pt[], flow: boolean, t = 0) => {
      const el = document.createElementNS(NS, "circle");
      el.setAttribute("r", flow ? "7" : "4");
      el.style.fill = flow ? "var(--pulse-free)" : "var(--pulse-fg)";
      el.setAttribute("opacity", flow ? "1" : "0.5");
      layer.appendChild(el);
      dots.push({ pts: p, t, v: flow ? 0.006 : 0.0012 + Math.random() * 0.0025, flow, el });
    };
    for (let i = 0; i < 60; i++) spawn(randomPath(), false, Math.random());
    let raf = 0;
    let last = 0;
    const frame = (ts: number) => {
      const fp = flowRef.current;
      if (fp && ts - last > 260) {
        spawn(fp, true);
        last = ts;
      }
      for (let i = dots.length - 1; i >= 0; i--) {
        const d = dots[i];
        d.t += d.v;
        if (d.t >= 1) {
          if (d.flow) {
            d.el.remove();
            dots.splice(i, 1);
            continue;
          }
          d.t = 0;
          d.pts = randomPath();
        }
        const [px, py] = pointAt(d.pts, d.t);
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
  }, [variant]);

  const you = zone(here).center;

  return (
    <div
      ref={viewport}
      className="pa-map"
      data-focus={focus ? "true" : "false"}
      data-pan={variant === "zones"}
      {...gestures}
      aria-hidden={variant === "pulse" ? true : undefined}
    >
      <div className="pa-map__tilt" data-on={look === "tilt"}>
      <motion.div className="pa-map__in" style={{ x, y, scale: s, width: MAP_W, height: MAP_H }}>
        {look !== "3d" ? (
          <FestivalVector labels={false} blocks={blocks} />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- baza unui strat transformat, next/image nu ajută aici
          <img className="pa-map__img" src="/nibiru-25d.webp" alt="" width={MAP_W} height={MAP_H} draggable={false} />
        )}
        <svg viewBox={`0 0 ${MAP_W} ${MAP_H}`} width={MAP_W} height={MAP_H}>
          {look === "3d" && <polygon points={BRAND_COVER} strokeWidth={2} style={{ fill: "var(--pulse-raise)", stroke: "var(--pulse-line-strong)" }} />}

          {variant === "pulse" &&
            !focus &&
            look !== "tilt" &&
            levels &&
            Object.entries(levels).map(([id, lvl]) => (
              <polygon key={`p${id}`} className="pa-map__lvl" points={pts(zone(id).poly)} style={{ fill: LEVEL_COLOR[lvl], stroke: LEVEL_COLOR[lvl] }} />
            ))}

          {variant === "zones" &&
            levels &&
            Object.entries(levels).map(([id, lvl]) => {
              const z = zone(id);
              return (
                <polygon
                  key={id}
                  className="pa-map__zone"
                  points={pts(z.poly.map(([px, py]) => [px, py - (blocks?.[id]?.h ?? 0)] as Pt))}
                  role="button"
                  tabIndex={0}
                  aria-label={z.name}
                  style={{
                    fill: LEVEL_COLOR[lvl],
                    stroke: selected === id ? "var(--pulse-fg)" : LEVEL_COLOR[lvl],
                    strokeWidth: selected === id ? 6 : 4,
                  }}
                  data-id={id}
                  onClick={pick}
                  onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onZone?.(id)}
                />
              );
            })}

          {variant === "pulse" && target && flowPath && focus && (
            <g>
              <polygon className="pa-map__target" points={pts(target.poly)} />
              <polyline className="pa-map__route" points={pts(flowPath)} />
              <circle className="pa-map__you" cx={you[0]} cy={you[1]} r={18} style={{ fill: "var(--pulse-crowd)" }} />
              <circle cx={you[0]} cy={you[1]} r={11} strokeWidth={4} style={{ fill: "var(--pulse-crowd)", stroke: "var(--pulse-base-deep)" }} />
              <rect
                x={target.center[0] - 94}
                y={target.center[1] - 118}
                width={labelW}
                height={44}
                strokeWidth={3}
                style={{ fill: "var(--pulse-base-deep)", stroke: "var(--pulse-free)" }}
              />
              <text
                x={target.center[0] - 78}
                y={target.center[1] - 87}
                fontSize={24}
                fontWeight={700}
                style={{ fontFamily: "var(--pulse-font-display)", fill: "var(--pulse-free)" }}
              >
                {focus.label}
              </text>
            </g>
          )}

          <g ref={dotsLayer} />

          {(!focus || variant === "zones") &&
            ZONES.map((z) => {
              const lvl = levels?.[z.id];
              return (
                <text
                  key={`t${z.id}`}
                  x={z.center[0]}
                  y={z.center[1] + 9 - (blocks?.[z.id]?.h ?? 0)}
                  textAnchor="middle"
                  className="pa-map__name"
                  data-on={selected === z.id}
                  style={{ fill: lvl ? LEVEL_COLOR[lvl] : "var(--pulse-fg-2)" }}
                >
                  {shortName(z.name).toUpperCase()}
                </text>
              );
            })}
        </svg>
      </motion.div>
      </div>
      {variant === "pulse" && <div className="pa-map__dim" />}
    </div>
  );
}
