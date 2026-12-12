// Codul de bare de pe cotor și QR-ul din Vault, desenate din codul voucherului.
// Când primește voucherul semnat (V1.<device>.<P1…>), QR-ul e real și îl citește scanner-ul;
// altfel (demo local) e doar forma vizuală.
import { QRCodeSVG } from "qrcode.react";

const rng = (seed: number) => {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};

export const seedOf = (text: string) => [...text].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 2147483647, 7);

export function Barcode({ seed, className }: { seed: number; className?: string }) {
  const r = rng(seed);
  const bars: { x: number; w: number }[] = [];
  for (let x = 0; x < 120; ) {
    const w = 1 + Math.floor(r() * 3);
    if (r() > 0.35) bars.push({ x, w });
    x += w + 1;
  }
  return (
    <svg className={className} viewBox="0 0 120 40" preserveAspectRatio="none" aria-hidden>
      {bars.map((b) => (
        <rect key={b.x} x={b.x} y={0} width={b.w} height={40} />
      ))}
    </svg>
  );
}

export function QrMark({ seed, label, value }: { seed: number; label: string; value?: string }) {
  if (value?.startsWith("V1.")) {
    return (
      <div className="pa-qr">
        <QRCodeSVG value={value} size={256} level="M" bgColor="transparent" fgColor="currentColor" role="img" aria-label={label} style={{ color: "var(--pulse-on-color)" }} />
      </div>
    );
  }
  const N = 25;
  const r = rng(seed);
  const cells: [number, number][] = [];
  const finder = (x: number, y: number) => {
    for (let i = 0; i < 7; i++)
      for (let j = 0; j < 7; j++)
        if (i === 0 || i === 6 || j === 0 || j === 6 || (i > 1 && i < 5 && j > 1 && j < 5)) cells.push([x + i, y + j]);
  };
  const inFinder = (x: number, y: number) => (x < 8 && y < 8) || (x > N - 9 && y < 8) || (x < 8 && y > N - 9);
  finder(0, 0);
  finder(N - 7, 0);
  finder(0, N - 7);
  for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) if (!inFinder(x, y) && r() > 0.52) cells.push([x, y]);
  return (
    <div className="pa-qr">
      <svg viewBox={`0 0 ${N} ${N}`} shapeRendering="crispEdges" role="img" aria-label={label}>
        {cells.map(([x, y]) => (
          <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} />
        ))}
      </svg>
    </div>
  );
}
