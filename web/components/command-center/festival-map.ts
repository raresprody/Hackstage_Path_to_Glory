// Geometria hărții 2.5D, în pixeli ai imaginii web/public/nibiru-25d.webp (afișată la 2000 × 1125; fișierul e 2720 × 1530, aceeași compoziție).
// Dacă se schimbă imaginea, se recalibrează doar fișierul ăsta.
//
// Zonele sunt generale și acoperă toată harta. Doar cele cu `simId` corespund ID-urilor
// din docs/DECISIONS.md (D1) și vor primi date de la backend. Restul sunt simulate local
// până când extindem D1.

export const MAP_W = 2000;
export const MAP_H = 1125;

export type Pt = [number, number];

export type ZoneKind = "scena" | "bar" | "food" | "parteneri" | "chill" | "camping" | "acces" | "plaja";

export type ZoneDef = {
  id: string;
  letter: string;
  name: string;
  kind: ZoneKind;
  simId?: "mainstage" | "south_bar" | "sponsor_arena" | "underground";
  center: Pt;
  poly: Pt[];
  pill: "above" | "below";
  capacity: number;
  /** poate primi oferte (are bar, stand sau activare) */
  offers: boolean;
  /** ocuparea de pornire, în procente */
  start: number;
};

export const ZONES: ZoneDef[] = [
  {
    id: "arena", letter: "A", name: "Nibiru Arena", kind: "scena", simId: "mainstage",
    center: [1050, 760], pill: "above", capacity: 12000, offers: true, start: 88,
    poly: [[820, 690], [1060, 650], [1230, 720], [1200, 830], [1080, 880], [930, 850], [830, 770]],
  },
  {
    id: "central", letter: "B", name: "Nibiru Central Stage", kind: "scena", simId: "underground",
    center: [1640, 510], pill: "above", capacity: 5000, offers: true, start: 18,
    poly: [[1530, 470], [1640, 430], [1760, 470], [1740, 560], [1620, 580], [1540, 540]],
  },
  {
    id: "hype", letter: "H", name: "HYPE și barurile din sud", kind: "bar", simId: "south_bar",
    center: [1330, 820], pill: "below", capacity: 2500, offers: true, start: 30,
    poly: [[1220, 760], [1330, 700], [1460, 760], [1470, 900], [1380, 940], [1210, 880]],
  },
  {
    id: "parteneri", letter: "P", name: "Pavilionul partenerilor", kind: "parteneri", simId: "sponsor_arena",
    center: [1725, 590], pill: "below", capacity: 800, offers: true, start: 40,
    poly: [[1660, 560], [1740, 535], [1795, 590], [1745, 645], [1670, 630]],
  },
  {
    id: "piateta", letter: "V", name: "Piațeta și grădinile", kind: "chill",
    center: [1320, 600], pill: "above", capacity: 4000, offers: true, start: 50,
    poly: [[1100, 520], [1250, 490], [1450, 510], [1520, 600], [1450, 690], [1250, 700], [1120, 640]],
  },
  {
    id: "food", letter: "F", name: "Food street nord", kind: "food",
    center: [1220, 430], pill: "above", capacity: 3000, offers: true, start: 70,
    poly: [[900, 420], [1000, 370], [1250, 390], [1530, 420], [1520, 470], [1240, 475], [1050, 485], [920, 490]],
  },
  {
    id: "beraria", letter: "C", name: "Berăria și intrarea", kind: "bar",
    center: [850, 360], pill: "above", capacity: 2000, offers: true, start: 62,
    poly: [[760, 300], [860, 280], [940, 330], [920, 400], [820, 420], [760, 390]],
  },
  {
    id: "planete", letter: "G", name: "Parcul planetelor", kind: "chill",
    center: [830, 580], pill: "above", capacity: 3500, offers: false, start: 45,
    poly: [[620, 600], [700, 500], [880, 470], [1010, 520], [1000, 640], [860, 690], [700, 680]],
  },
  {
    id: "plaja", letter: "S", name: "Plaja și pontonul", kind: "plaja",
    center: [1640, 860], pill: "below", capacity: 3000, offers: true, start: 25,
    poly: [[1540, 700], [1640, 690], [1800, 830], [1760, 1060], [1560, 1000], [1500, 880]],
  },
  {
    id: "distractii", letter: "D", name: "Parc de distracții", kind: "chill",
    center: [610, 715], pill: "above", capacity: 1200, offers: false, start: 35,
    poly: [[540, 690], [620, 655], [700, 705], [650, 765], [560, 755]],
  },
  {
    id: "camping", letter: "K", name: "Camping", kind: "camping",
    center: [1130, 210], pill: "above", capacity: 6000, offers: false, start: 20,
    poly: [[830, 150], [1000, 105], [1390, 190], [1300, 320], [1000, 255], [860, 235]],
  },
  {
    id: "parcare", letter: "P1", name: "Parcare și autobuze", kind: "acces",
    center: [380, 330], pill: "above", capacity: 1500, offers: false, start: 55,
    poly: [[130, 400], [300, 200], [620, 255], [600, 420], [410, 480], [160, 440]],
  },
];

/** Aleile dintre zone, desenate pe drumurile din imagine. Capetele sunt centrele zonelor. */
export const WALKWAYS: { a: string; b: string; pts: Pt[] }[] = [
  { a: "arena", b: "piateta", pts: [[1050, 760], [1120, 660], [1200, 600], [1320, 600]] },
  { a: "piateta", b: "central", pts: [[1320, 600], [1450, 520], [1560, 500], [1640, 510]] },
  { a: "arena", b: "hype", pts: [[1050, 760], [1230, 750], [1330, 820]] },
  { a: "hype", b: "parteneri", pts: [[1330, 820], [1480, 760], [1600, 660], [1725, 590]] },
  { a: "piateta", b: "parteneri", pts: [[1320, 600], [1480, 640], [1600, 660], [1725, 590]] },
  { a: "arena", b: "planete", pts: [[1050, 760], [900, 700], [830, 580]] },
  { a: "planete", b: "food", pts: [[830, 580], [840, 480], [930, 440], [1060, 445], [1220, 430]] },
  { a: "food", b: "central", pts: [[1220, 430], [1400, 440], [1530, 470], [1640, 510]] },
  { a: "food", b: "piateta", pts: [[1220, 430], [1250, 510], [1320, 600]] },
  { a: "beraria", b: "planete", pts: [[850, 360], [880, 440], [830, 580]] },
  { a: "beraria", b: "food", pts: [[850, 360], [980, 400], [1220, 430]] },
  { a: "camping", b: "beraria", pts: [[1130, 210], [1000, 260], [880, 300], [850, 360]] },
  { a: "hype", b: "plaja", pts: [[1330, 820], [1480, 900], [1640, 860]] },
  { a: "parteneri", b: "plaja", pts: [[1725, 590], [1640, 700], [1640, 860]] },
  { a: "planete", b: "distractii", pts: [[830, 580], [700, 680], [610, 715]] },
  { a: "parcare", b: "beraria", pts: [[380, 330], [620, 300], [780, 265], [850, 360]] },
  { a: "central", b: "parteneri", pts: [[1640, 510], [1700, 560], [1725, 590]] },
];

const segLen = (pts: Pt[]) => {
  let d = 0;
  for (let i = 1; i < pts.length; i++) d += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return d;
};

/** Cel mai scurt drum pe alei între două zone (Dijkstra pe un graf mic). */
export function route(from: string, to: string): Pt[] {
  const dist = new Map<string, number>([[from, 0]]);
  const prev = new Map<string, { node: string; pts: Pt[] }>();
  const todo = new Set(ZONES.map((z) => z.id));
  while (todo.size) {
    let u: string | null = null;
    for (const n of todo) if (dist.has(n) && (u === null || dist.get(n)! < dist.get(u)!)) u = n;
    if (u === null || u === to) break;
    todo.delete(u);
    for (const w of WALKWAYS) {
      const next = w.a === u ? w.b : w.b === u ? w.a : null;
      if (!next || !todo.has(next)) continue;
      const pts = w.a === u ? w.pts : [...w.pts].reverse();
      const alt = dist.get(u)! + segLen(pts);
      if (!dist.has(next) || alt < dist.get(next)!) {
        dist.set(next, alt);
        prev.set(next, { node: u, pts });
      }
    }
  }
  if (!prev.has(to)) return [zone(from).center, zone(to).center];
  const parts: Pt[][] = [];
  for (let n = to; n !== from; n = prev.get(n)!.node) parts.unshift(prev.get(n)!.pts);
  return parts.flatMap((p, i) => (i === 0 ? p : p.slice(1)));
}

export function pointAt(pts: Pt[], t: number): Pt {
  let s = t * segLen(pts);
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (s <= d) {
      const f = d === 0 ? 0 : s / d;
      return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f];
    }
    s -= d;
  }
  return pts[pts.length - 1];
}

/** Minute de mers, cu ~70 px de hartă pe minut. */
export const walkMinutes = (from: string, to: string) => Math.max(2, Math.round(segLen(route(from, to)) / 70));

export const zone = (id: string) => ZONES.find((z) => z.id === id)!;

/** ID-ul trimis în afară: cel din D1 când există, altfel ID-ul local al hărții. */
export const wireId = (id: string) => zone(id).simId ?? id;
