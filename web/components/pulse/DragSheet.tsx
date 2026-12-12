"use client";

// Bottom sheet cu trei înălțimi (mic, mediu, plin), tras cu degetul, ca în Maps.
// Se oprește pe cea mai apropiată înălțime, ținând cont de viteza gestului.

import { animate, motion, useMotionValue, type PanInfo } from "framer-motion";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

export type Detent = "peek" | "half" | "full";

type Props = {
  detent: Detent;
  onDetent: (d: Detent) => void;
  /** înălțimea vizibilă pentru fiecare treaptă, ca fracție din container */
  heights?: Record<Detent, number>;
  /** spațiul de jos ocupat de tab bar, în px */
  bottomInset: number;
  label: string;
  children: ReactNode;
};

const DEFAULT: Record<Detent, number> = { peek: 0.24, half: 0.52, full: 0.9 };
const ORDER: Detent[] = ["peek", "half", "full"];
const SPRING = { type: "spring" as const, stiffness: 420, damping: 40 };

export function DragSheet({ detent, onDetent, heights = DEFAULT, bottomInset, label, children }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const y = useMotionValue(10000); // ascuns până se măsoară containerul
  const [H, setH] = useState(0);

  // y = cât de mult e împins sheet-ul în jos față de înălțimea plină
  const yFor = useCallback(
    (d: Detent) => Math.max(0, H - bottomInset) * (heights.full - heights[d]),
    [H, heights, bottomInset],
  );

  // înălțimea containerului; ResizeObserver o dă și la prima observare
  useEffect(() => {
    const parent = box.current?.parentElement;
    if (!parent) return;
    const ro = new ResizeObserver(([e]) => setH(e.contentRect.height));
    ro.observe(parent);
    return () => ro.disconnect();
  }, []);

  const placed = useRef(false);
  useEffect(() => {
    if (!H) return;
    if (!placed.current) {
      y.set(yFor(detent));
      placed.current = true;
    } else animate(y, yFor(detent), SPRING);
  }, [H, detent, y, yFor]);

  const onDragEnd = (_: unknown, info: PanInfo) => {
    const projected = y.get() + info.velocity.y * 0.18;
    const best = ORDER.reduce((a, b) => (Math.abs(yFor(b) - projected) < Math.abs(yFor(a) - projected) ? b : a));
    if (best === detent) animate(y, yFor(best), SPRING);
    else onDetent(best);
  };

  const cycle = () => onDetent(ORDER[(ORDER.indexOf(detent) + 1) % ORDER.length]);

  return (
    <motion.div
      ref={box}
      className="pa-dsheet"
      role="dialog"
      aria-label={label}
      style={{ y, height: `calc((100% - ${bottomInset}px) * ${heights.full})`, bottom: bottomInset }}
      drag="y"
      dragConstraints={{ top: 0, bottom: yFor("peek") }}
      dragElastic={0.08}
      dragMomentum={false}
      onDragEnd={onDragEnd}
    >
      <button type="button" className="pa-dsheet__grab" aria-label="Mărește sau micșorează panoul" onClick={cycle}>
        <span />
      </button>
      <div className="pa-dsheet__body" onPointerDownCapture={(e) => detent === "full" && e.stopPropagation()}>
        {children}
      </div>
    </motion.div>
  );
}
