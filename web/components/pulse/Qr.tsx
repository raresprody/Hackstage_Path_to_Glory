// QR real (scanabil), desenat ca SVG din modulele calculate de biblioteca `qrcode`.
// Culoarea vine din CSS (fill pe svg), deci rămâne pe token-uri.

import QRCode from "qrcode";
import { useMemo } from "react";

export function Qr({ value, label, className }: { value: string; label: string; className?: string }) {
  const { size, cells } = useMemo(() => {
    const q = QRCode.create(value, { errorCorrectionLevel: "M" });
    const n = q.modules.size;
    const out: [number, number][] = [];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.modules.get(y, x)) out.push([x, y]);
    return { size: n, cells: out };
  }, [value]);
  const m = 2; // marginea liniștită cerută de cititoare
  return (
    <svg
      className={className}
      viewBox={`${-m} ${-m} ${size + 2 * m} ${size + 2 * m}`}
      shapeRendering="crispEdges"
      role="img"
      aria-label={label}
    >
      <path d={cells.map(([x, y]) => `M${x} ${y}h1v1h-1z`).join("")} />
    </svg>
  );
}
