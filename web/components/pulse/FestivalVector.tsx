// Harta festivalului desenată de noi, în SVG, în același sistem de coordonate ca festival-map.ts.
// Înlocuiește imaginea generată: forme plate, linii groase, doar token-uri.

import { MAP_H, MAP_W, WALKWAYS, ZONES, type Pt } from "@/components/command-center/festival-map";

const pts = (p: Pt[]) => p.map(([x, y]) => `${x},${y}`).join(" ");

/** conturul terenului festivalului (uscat) */
const SITE: Pt[] = [
  [90, 420], [280, 170], [800, 120], [1010, 80], [1430, 165], [1560, 380], [1790, 470], [1850, 640],
  [1830, 860], [1790, 1090], [1500, 1040], [1180, 980], [800, 920], [500, 800], [440, 600], [300, 500],
];
/** marea, la est */
const SEA: Pt[] = [[1790, 470], [2000, 400], [2000, MAP_H], [1700, MAP_H], [1790, 1090], [1830, 860], [1850, 640]];
/** plaja: fâșia de nisip dintre teren și mare */
const SAND: Pt[] = [[1790, 470], [1850, 640], [1830, 860], [1790, 1090], [1740, 1080], [1780, 860], [1800, 650], [1750, 500]];

const STAGES = new Set(["arena", "central"]);

export type Block = { h: number; tone: "free" | "mid" | "crowd" };

/** o zonă ridicată ca o clădire: pereți spre privitor, apoi acoperișul */
function Prism({ poly, h, tone }: { poly: Pt[]; h: number; tone: Block["tone"] }) {
  const top = poly.map(([x, y]) => [x, y - h] as Pt);
  const walls = poly
    .map((a, i) => {
      const b = poly[(i + 1) % poly.length];
      return { a, b, y: (a[1] + b[1]) / 2 };
    })
    .filter(({ a, b }) => b[0] - a[0] !== 0 || b[1] - a[1] !== 0)
    .sort((p, q) => p.y - q.y);
  return (
    <g className={`fv-prism fv-prism--${tone}`}>
      {walls.map(({ a, b }, i) => (
        <polygon key={i} className={b[0] < a[0] ? "fv-wall fv-wall--l" : "fv-wall"} points={pts([a, b, [b[0], b[1] - h], [a[0], a[1] - h]])} />
      ))}
      <polygon className="fv-roof" points={pts(top)} />
    </g>
  );
}

export function FestivalVector({ labels = true, blocks }: { labels?: boolean; blocks?: Record<string, Block> }) {
  return (
    <svg viewBox={`0 0 ${MAP_W} ${MAP_H}`} width={MAP_W} height={MAP_H} className="fv" aria-hidden>
      <defs>
        <pattern id="fv-dots" width="40" height="40" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="2" className="fv-dot" />
        </pattern>
        <pattern id="fv-waves" width="56" height="28" patternUnits="userSpaceOnUse">
          <path d="M0 14h28" className="fv-wave" />
        </pattern>
      </defs>

      <rect width={MAP_W} height={MAP_H} className="fv-bg" />
      <rect width={MAP_W} height={MAP_H} fill="url(#fv-dots)" />

      <polygon points={pts(SEA)} className="fv-sea" />
      <polygon points={pts(SEA)} fill="url(#fv-waves)" />
      <polygon points={pts(SITE)} className="fv-site" />
      <polygon points={pts(SAND)} className="fv-sand" />

      {WALKWAYS.map((w, i) => (
        <polyline key={`o${i}`} points={pts(w.pts)} className="fv-path-o" />
      ))}
      {WALKWAYS.map((w, i) => (
        <polyline key={`i${i}`} points={pts(w.pts)} className="fv-path-i" />
      ))}

      {ZONES.map((z) => (
        <polygon key={z.id} points={pts(z.poly)} className={STAGES.has(z.id) ? "fv-zone fv-zone--stage" : "fv-zone"} />
      ))}

      {blocks &&
        [...ZONES]
          .filter((z) => blocks[z.id])
          .sort((a, b) => a.center[1] - b.center[1])
          .map((z) => <Prism key={`b${z.id}`} poly={z.poly} h={blocks[z.id].h} tone={blocks[z.id].tone} />)}

      {!blocks && ZONES.filter((z) => STAGES.has(z.id)).map((z) => (
        <g key={`s${z.id}`} transform={`translate(${z.center[0]} ${z.center[1]})`}>
          <rect x={-46} y={-14} width={92} height={28} className="fv-stage" />
        </g>
      ))}

      {labels &&
        ZONES.map((z) => (
          <text key={`t${z.id}`} x={z.center[0]} y={z.center[1] + (STAGES.has(z.id) ? 46 : 8)} className="fv-label" textAnchor="middle">
            {z.name.split(" și ")[0].toUpperCase()}
          </text>
        ))}
    </svg>
  );
}
