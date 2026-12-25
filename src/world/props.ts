import { Color, type Vector3 } from 'three';
import { V } from './sculpt';
import { disc, rounded, type Fit, type Joiner } from './stationKit';

/*
 * Rekwisietenkist: spullen die overal op de archipel terugkomen, zodat elk tafereel uit dezelfde werkplaats komt.
 * Alles staat met zijn voet op y = 0 van plek `f` en kijkt naar +z. Dik en mollig: niets is dunner dan een duim.
 * Lampen en ramen gaan in een aparte `lit`, want die krijgen `MAT.lamp` en gaan 's avonds vanzelf aan.
 */
export const RED = 0xe65545, WHITE = 0xfffaf0, YELLOW = 0xf7efe0, BLUE = 0x2a87d3, GREEN = 0x4e9b5b, TEAL = 0x276ea8, ORANGE = 0xe15647, VIOLET = 0x7fb6e4, CREAM = 0xfcf9f5;
export const WOOD = 0xd3af82, PLANK = 0xebd3b5, BEAM = 0xc7a47b, PILE = 0x9a7d5a, DARK = 0x836642, ROPE = 0xf2ece1, IRON = 0x3e6c91, STONE = 0xb7c6d3;
/** Feestkleuren op volgorde, voor vlaggetjes en lampionnen. */
export const PARTY: readonly number[] = [RED, WHITE, BLUE, WHITE, 0x73b3e8];

const flat = (hex: number) => { const c = new Color(hex); return () => c; };
/** Tint lichter (> 1) of donkerder (< 1), met behoud van de kleur zelf. */
export const shade = (hex: number, k: number) => new Color(hex).multiplyScalar(k).getHex();

/** Touw dat doorhangt. Geeft de lijn terug om er iets aan te hangen. */
export function rope(j: Joiner, a: Vector3, b: Vector3, sag = 0.4, r = 0.035, hex = ROPE) {
  const at = (t: number) => a.clone().lerp(b, t).add(V(0, -sag * 4 * t * (1 - t), 0));
  j.tube(at, () => r, flat(hex), Math.min(24, 5 + Math.ceil(a.distanceTo(b) * 1.4)), 6, (_, t) => 0.1 * 4 * t * (1 - t));
  return at;
}
/** Hangt `n` dingen gelijk verdeeld aan een lijn, elk met de helling van het touw op die plek. */
function hang(at: (t: number) => Vector3, n: number, make: (i: number, f: Fit) => void) {
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, p = at(t), q = at(t + 0.01);
    make(i, { x: p.x, y: p.y, z: p.z, ry: -Math.atan2(q.z - p.z, q.x - p.x), rz: Math.atan2(q.y - p.y, Math.hypot(q.x - p.x, q.z - p.z)) });
  }
}
export interface Line { sag?: number; /** Hoeveel; standaard ongeveer één per meter. */ n?: number; colors?: readonly number[]; first?: number; size?: number }
const amount = (a: Vector3, b: Vector3, each: number) => Math.max(2, Math.round(a.distanceTo(b) / each));

/** Slinger met dikke vlaggetjes. */
export function bunting(j: Joiner, a: Vector3, b: Vector3, { sag = 0.4, size = 1, n = amount(a, b, 0.72 * size), colors = PARTY, first = 0 }: Line = {}) {
  hang(rope(j, a, b, sag), n, (i, f) => j.at(f, () => j.slab([[0.24 * size, 0], [-0.24 * size, 0], [0, -0.54 * size]], 0.05, colors[(i + first) % colors.length], { z: 0.01, rx: 0.06 * (i % 3 - 1) }, 0.015, 0.05)));
}

/** Papieren lampionnen aan een lijn, om en om rond en lang. */
export function lampions(j: Joiner, lit: Joiner, a: Vector3, b: Vector3, { sag = 0.5, size = 1, n = amount(a, b, 1.25 * size), colors = [YELLOW, RED, WHITE, ORANGE], first = 0 }: Line = {}) {
  hang(rope(j, a, b, sag), n, (i, { x, y, z }) => lampion(j, lit, { x, y, z }, colors[(i + first) % colors.length], (i % 2 ? 0.9 : 1.1) * size, i % 2 === 1));
}
export function lampion(j: Joiner, lit: Joiner, f: Fit, hex: number, size = 1, long = false) {
  const h = (long ? 0.62 : 0.44) * size, r = (long ? 0.19 : 0.26) * size, top = -0.12 * size;
  lit.at(f, () => lit.turned([[r * 0.5, top - h], [r * 0.86, top - h * 0.82], [r, top - h * 0.5], [r * 0.86, top - h * 0.18], [r * 0.5, top]], [shade(hex, 0.86), hex, hex], {}, 14));
  j.at(f, () => { for (const y of [top, top - h]) j.turned([[r * 0.42, -0.035], [r * 0.56, -0.02], [r * 0.56, 0.03], [0, 0.04]], IRON, { y }, 10); j.block(0.05, 0.14 * size, 0.05, IRON, { y: top / 2 }, 0.015); });
}

/** Geverfde ijzeren paal met een zware voet. */
export const post = (j: Joiner, h: number, f: Fit = {}, r = 0.12, hex = IRON) => j.turned([[r * 2.1, 0], [r * 2.1, 0.12], [r * 1.5, 0.2], [r * 1.25, 0.5], [r * 1.02, 0.56], [r * 0.9, h - 0.14], [r * 1.2, h - 0.1], [r * 1.2, h], [0, h + 0.02]], hex, f);
/** Houten paal, onderaan wat dikker en met een afgeronde kop. */
export const pole = (j: Joiner, h: number, f: Fit = {}, r = 0.13, hex = PILE) => j.turned([[r * 1.25, 0], [r * 1.05, h * 0.25], [r, h - r * 0.8], [r * 0.7, h - r * 0.15], [0, h]], [shade(hex, 0.86), hex, hex, shade(hex, 1.16)], f, 10);

/** Kist met een stevig raamwerk. */
export function crate(j: Joiner, f: Fit, { w = 1, h = 0.8, d = 0.8, hex = WOOD }: { w?: number; h?: number; d?: number; hex?: number } = {}) {
  j.at(f, () => {
    j.block(w - 0.1, h - 0.06, d - 0.1, shade(hex, 0.84), { y: h / 2 }, 0.03);
    for (const x of [-1, 1]) for (const z of [-1, 1]) j.block(0.15, h, 0.15, hex, { x: x * (w / 2 - 0.075), y: h / 2, z: z * (d / 2 - 0.075) }, 0.03);
    for (const y of [0.1, h - 0.1]) { for (const z of [-1, 1]) j.block(w - 0.2, 0.16, 0.09, hex, { y, z: z * (d / 2 - 0.045) }, 0.025); for (const x of [-1, 1]) j.block(0.09, 0.16, d - 0.2, hex, { x: x * (w / 2 - 0.045), y }, 0.025); }
  });
}
/** Ton met twee hoepels. */
export function barrel(j: Joiner, f: Fit, { r = 0.42, h = 1, hex = WOOD, hoop = IRON }: { r?: number; h?: number; hex?: number; hoop?: number } = {}) {
  j.at(f, () => {
    j.turned([[r * 0.82, 0], [r * 0.96, h * 0.22], [r, h * 0.5], [r * 0.96, h * 0.78], [r * 0.82, h], [r * 0.7, h], [r * 0.7, h * 0.93], [0, h * 0.93]], [shade(hex, 0.86), hex, hex, hex, shade(hex, 1.1), shade(hex, 0.7), shade(hex, 0.7)], {}, 16);
    for (const y of [0.2, 0.8]) j.turned([[r * 0.94, y * h - 0.06], [r * 1.02, y * h - 0.05], [r * 1.02, y * h + 0.05], [r * 0.94, y * h + 0.06]], hoop, {}, 16);
  });
}
/** Volle zak met een strik. */
export function sack(j: Joiner, f: Fit, hex = 0xe2d2b5, size = 1) {
  j.at(f, () => { j.turned([[0.3, 0], [0.4, 0.08], [0.43, 0.26], [0.36, 0.46], [0.17, 0.58], [0.13, 0.64], [0.24, 0.76], [0, 0.72]].map(([r, h]) => [r * size, h * size] as [number, number]), [shade(hex, 0.86), hex, hex, hex, shade(hex, 0.8), hex, shade(hex, 1.1)], {}, 12); j.turned([[0.13, -0.03], [0.18, 0], [0.13, 0.03]].map(([r, h]) => [r * size, h * size] as [number, number]), RED, { y: 0.61 * size }, 10); });
}
/** Kom of teil, met iets erin als `fill` is gezet. */
export function bowl(j: Joiner, f: Fit, r: number, hex: number, fill?: number) {
  j.at(f, () => { j.turned([[r * 0.5, 0], [r * 0.86, r * 0.3], [r, r * 0.72], [r * 1.06, r * 0.76], [r * 0.9, r * 0.74], [r * 0.8, r * 0.5], [0, r * 0.4]], [shade(hex, 0.86), hex, hex, shade(hex, 1.12), shade(hex, 0.8)], {}, 14); if (fill !== undefined) j.turned([[r * 0.88, r * 0.6], [r * 0.7, r * 0.74], [r * 0.3, r * 0.86], [0, r * 0.88]], fill, {}, 12); });
}

export function table(j: Joiner, f: Fit, w = 1.8, d = 0.9, h = 0.78, hex = WOOD) {
  j.at(f, () => { j.block(w, 0.14, d, hex, { y: h - 0.07 }, 0.05); for (const x of [-1, 1]) for (const z of [-1, 1]) j.block(0.16, h - 0.1, 0.16, shade(hex, 0.86), { x: x * (w / 2 - 0.2), y: (h - 0.1) / 2, z: z * (d / 2 - 0.16), rz: x * 0.07 }, 0.03); });
}
export const stool = (j: Joiner, f: Fit, hex = RED, h = 0.46) => j.at(f, () => { j.turned([[0.12, 0], [0.13, h - 0.12], [0.3, h - 0.1], [0.33, h - 0.04], [0.28, h], [0, h + 0.02]], [DARK, DARK, hex, hex, shade(hex, 1.1)], {}, 14); });
export function bench(j: Joiner, f: Fit, w = 2, hex = WHITE) {
  j.at(f, () => {
    for (const x of [-1, 1]) { j.block(0.16, 0.5, 0.6, IRON, { x: x * (w / 2 - 0.25), y: 0.25 }); j.block(0.16, 0.74, 0.16, IRON, { x: x * (w / 2 - 0.25), y: 0.82, z: -0.28, rx: -0.16 }); }
    for (const z of [-0.17, 0.09]) j.block(w, 0.1, 0.22, hex, { y: 0.54, z }, 0.035);
    for (const y of [0.86, 1.12]) j.block(w, 0.2, 0.09, hex, { y, z: -0.24 - (y - 0.86) * 0.18, rx: -0.16 }, 0.035);
  });
}
export function ladder(j: Joiner, f: Fit, h: number, w = 0.62, hex = BEAM) {
  j.at(f, () => { for (const s of [-1, 1]) j.block(0.11, h, 0.11, hex, { x: s * w / 2, y: h / 2 }, 0.03); for (let y = 0.3; y < h - 0.1; y += 0.4) j.block(w, 0.1, 0.09, shade(hex, 1.12), { y }, 0.025); });
}
/** Hek langs punten op de grond ([x, y, z] in het stelsel van `j`). */
export function fence(j: Joiner, points: readonly (readonly [number, number, number])[], hex = WHITE, h = 0.85) {
  points.forEach(([x, y, z], i) => {
    j.block(0.2, h, 0.2, hex, { x, y: y + h / 2, z, ry: i }, 0.05);
    const next = points[i + 1]; if (!next) return;
    const [u, v, w] = next, l = Math.hypot(u - x, w - z);
    for (const k of [0.38, 0.74]) j.block(l, 0.15, 0.09, hex, { x: (x + u) / 2, y: (y + v) / 2 + h * k, z: (z + w) / 2, ry: -Math.atan2(w - z, u - x), rz: Math.atan2(v - y, l) }, 0.03);
  });
}
/** Steiger of vlonder van losse planken, met balken eronder. `legs`: hoe ver de palen omlaag gaan. Bovenkant op y = 0. */
export function deck(j: Joiner, f: Fit, w: number, d: number, legs = 0, hex = PLANK) {
  j.at(f, () => {
    const n = Math.max(2, Math.round(w / 0.62)), s = w / n;
    for (let i = 0; i < n; i++) j.block(s - 0.045, 0.16, d - (i * 5 % 3) * 0.09, shade(hex, [1, 0.95, 1.04, 0.98][i * 3 % 4]), { x: (i + 0.5) * s - w / 2, y: -0.08, z: (i * 5 % 3 - 1) * 0.04 }, 0.035);
    for (const z of [-1, 1]) j.block(w - 0.1, 0.26, 0.22, BEAM, { y: -0.28, z: z * (d / 2 - 0.34) }, 0.04);
    if (legs > 0) for (const x of w > 5 ? [-1, 0, 1] : [-1, 1]) for (const z of [-1, 1]) j.turned([[0.24, -legs], [0.2, -0.3]], [PILE], { x: x * (w / 2 - 0.35), z: z * (d / 2 - 0.34) }, 9);
  });
}

/** Gestreepte luifel, alleen voor winkels: daaraan herken je ze. `f` is het midden van de achterrand. */
export function awning(j: Joiner, f: Fit, w: number, d: number, a: number, b = WHITE, n = 7, slope = 0.42) {
  const s = w / n, low = -Math.tan(slope) * d, flap = [[s / 2, 0], [s / 2, -0.2], [s * 0.36, -0.3], [0, -0.35], [-s * 0.36, -0.3], [-s / 2, -0.2], [-s / 2, 0]] as const;
  j.at(f, () => { for (let i = 0; i < n; i++) { const c = i % 2 ? b : a, x = (i - (n - 1) / 2) * s; j.block(s - 0.006, 0.1, d / Math.cos(slope), c, { x, y: low / 2, z: d / 2, rx: slope }, 0.03); j.slab(flap, 0.09, c, { x, y: low + 0.05, z: d + 0.02 }, 0.03, 0.03); } });
}
/** Feestkraam (geen winkel): toonbank onder een effen tentdoek met een witte rand. */
export function stall(j: Joiner, f: Fit, { w = 2.6, d = 1.5, h = 2.5, cloth = TEAL, front = WOOD }: { w?: number; d?: number; h?: number; cloth?: number; front?: number } = {}) {
  j.at(f, () => {
    for (const x of [-1, 1]) for (const z of [-1, 1]) pole(j, h, { x: x * (w / 2 - 0.12), z: z * (d / 2 - 0.1), rz: x * -0.02 }, 0.1);
    const n = Math.round(w / 0.5), s = (w - 0.3) / n; for (let i = 0; i < n; i++) j.block(s - 0.03, 0.86, 0.12, shade(front, i % 2 ? 0.94 : 1), { x: (i + 0.5) * s - (w - 0.3) / 2, y: 0.44, z: d / 2 - 0.18 }, 0.03);
    j.block(w + 0.1, 0.14, 0.62, shade(front, 1.1), { y: 0.93, z: d / 2 - 0.14 }, 0.05);
    for (const s2 of [-1, 1]) { j.block(w + 0.4, 0.11, d * 0.66, cloth, { y: h + 0.2, z: s2 * d * 0.29, rx: s2 * 0.42 }, 0.04); j.block(w + 0.42, 0.3, 0.09, WHITE, { y: h - 0.1, z: s2 * (d * 0.59) }, 0.04); }
    j.block(w + 0.5, 0.16, 0.2, WHITE, { y: h + 0.37 }, 0.06);
  });
}

/** Bord op een plaat met een witte rand. Het opschrift komt er met `Print.put` voor, op `z` = dikte / 2 + 0.01. */
export function board(j: Joiner, f: Fit, w: number, h: number, hex = BLUE, thick = 0.14) {
  j.at(f, () => { const r = Math.min(w, h) * 0.18; j.slab(rounded(w, h, r), thick, WHITE, {}, 0.035); j.slab(rounded(w - 0.12, h - 0.12, r * 0.8), thick + 0.012, hex, {}, 0.01); });
}
/** Emaille opschrift voor `Print`: vlakke kleur, witte bies en dikke letters die altijd passen. Meer regels mag met een regeleinde. */
export const enamel = (text: string, bg: string, fg = '#fffaf0', rim = fg) => (g: CanvasRenderingContext2D, w: number, h: number) => {
  g.fillStyle = bg; g.fillRect(-w / 2, -h / 2, w, h);
  g.strokeStyle = rim; g.lineWidth = Math.max(3, h * 0.03); g.beginPath(); g.roundRect(-w / 2 + h * 0.06, -h / 2 + h * 0.06, w - h * 0.12, h - h * 0.12, h * 0.12); g.stroke();
  const lines = text.split('\n'), face = '"Cherry Bomb One", "Arial Rounded MT Bold", sans-serif', row = h * 0.8 / lines.length; let px = row * 0.92;
  g.font = `${px}px ${face}`; px *= Math.min(1, (w - h * 0.42) / Math.max(...lines.map((l) => g.measureText(l).width))); g.font = `${px}px ${face}`;
  g.fillStyle = fg; lines.forEach((l, i) => g.fillText(l, 0, (i - (lines.length - 1) / 2) * row + px * 0.03));
};

/** Karrenwiel of tandrad zonder tanden, plat in het xy-vlak. */
export function wheel(j: Joiner, f: Fit, r = 0.36, hex = RED, hub = YELLOW) {
  j.at(f, () => { j.slab(disc(r, 20), 0.14, IRON, {}, 0.04); j.slab(disc(r * 0.78, 20), 0.17, hex, {}, 0.03); j.slab(disc(r * 0.3, 12), 0.24, hub, {}, 0.04); });
}
/** Handkar met een laadbak; de handvatten wijzen naar +x. */
export function cart(j: Joiner, f: Fit, w = 1.7, hex = BLUE) {
  j.at(f, () => {
    j.block(w, 0.14, 1.05, WOOD, { y: 0.52 }, 0.04); for (const z of [-0.5, 0.5]) j.block(w, 0.34, 0.1, hex, { y: 0.74, z }, 0.04); for (const x of [-1, 1]) j.block(0.1, 0.34, 1, hex, { x: x * (w / 2 - 0.05), y: 0.74 }, 0.04);
    for (const z of [-0.62, 0.62]) { wheel(j, { x: -w * 0.18, y: 0.36, z }, 0.36); j.block(0.9, 0.1, 0.1, BEAM, { x: w / 2 + 0.36, y: 0.58, z: z * 0.72, rz: 0.12 }, 0.03); }
    j.block(0.12, 0.5, 0.12, BEAM, { x: w * 0.36, y: 0.25 }, 0.03);
  });
}

/** Roeiboot of sloep: dikke romp met een boord. Drijft goed met y op het water. */
export function boat(j: Joiner, f: Fit, { l = 3.4, w = 1.5, h = 0.8, hex = RED, trim = WHITE, seats = 2 }: { l?: number; w?: number; h?: number; hex?: number; trim?: number; seats?: number } = {}) {
  const wide = (t: number) => Math.sin(Math.PI * (0.13 + 0.87 * t) ** 0.8) ** 0.55 * w / 2, rise = (t: number) => (t * 2 - 1) ** 2 * 0.3 * h * (t > 0.5 ? 1.5 : 0.8), at = (t: number) => (t - 0.5) * l;
  const out = new Color(hex), low = out.clone().multiplyScalar(0.8), inside = new Color(shade(hex, 0.62)), N = 12, M = 10;
  j.at(f, () => {
    for (const [k, c] of [[1, out], [0.86, inside]] as const) {
      const ids = Array.from({ length: N + 1 }, (_, i) => Array.from({ length: M + 1 }, (_, m) => {
        const t = i / N, a = (m / M - 0.5) * Math.PI, s = Math.sin(a), y = Math.cos(a), top = h * 0.62 + rise(t);
        return j.vertex(V(at(t) * (k < 1 ? 0.95 : 1), top - (h * 0.95 * k + rise(t) * 0.4) * y ** 0.7, s * wide(t) * k), V((t - 0.5) * 0.9, -y, s).multiplyScalar(k < 1 ? -1 : 1).normalize(), k < 1 ? c : y > 0.55 ? low : c);
      }));
      for (let i = 0; i < N; i++) for (let m = 0; m < M; m++) { const [p, q, r, z] = [ids[i][m], ids[i + 1][m], ids[i][m + 1], ids[i + 1][m + 1]]; j.triangle(p, q, r); j.triangle(r, q, z); }
    }
    for (const s of [-1, 1]) j.tube((t) => V(at(t), h * 0.62 + rise(t), s * wide(t) * 0.95), () => 0.085, flat(trim), N + 4, 7);
    j.block(0.2, 0.5, 0.24, trim, { x: l * 0.5 - 0.02, y: h * 0.62 + rise(1) * 0.8, rz: -0.25 }, 0.06); j.block(0.14, 0.4, w * 0.62, trim, { x: -l * 0.47, y: h * 0.62 + rise(0) * 0.6 }, 0.05);
    for (let i = 0; i < seats; i++) j.block(0.34, 0.09, w * 0.86, WOOD, { x: ((i + 0.5) / seats - 0.5) * l * 0.62, y: h * 0.5 }, 0.03);
  });
}

export interface HouseLook { w?: number; d?: number; h?: number; walls?: number; roof?: number; trim?: number; door?: number; /** Deur links (-1), midden (0) of rechts (1). */ side?: number; chimney?: boolean; /** Hoogte van de nok. */ peak?: number }
/** Scheef huisje dat naar boven toe wat breder wordt: puntdak met dikke pannen, deur, ramen en een schoorsteen. Geeft de plek terug waar de rook uitkomt. */
export function house(j: Joiner, lit: Joiner, f: Fit, { w = 2.2, d = 1.9, h = 1.8, walls = WHITE, roof = BLUE, trim = shade(roof, 0.82), door = RED, side = -1, chimney = true, peak = w * 0.52 }: HouseLook = {}): Fit {
  const eave = 0.24, half = w * 0.54 + eave, a = Math.atan2(peak, half), slope = Math.hypot(peak, half);
  j.at(f, () => {
    j.block(w + 0.16, 0.22, d + 0.16, STONE, { y: 0.11 }, 0.06); j.block(w, h, d, walls, { y: 0.1 + h / 2 }, 0.09, 0.9, 1.06);
    // Gevels en dak: per kant drie rijen die over elkaar heen vallen
    for (const z of [-1, 1]) j.slab([[w * 0.526, h - 0.1], [w * 0.52, h], [0, h + peak * 0.94], [-w * 0.52, h], [-w * 0.526, h - 0.1]], 0.16, walls, { y: 0.06, z: z * (d * 0.53 - 0.075) }, 0.03);
    for (const s of [-1, 1]) for (let r = 0; r < 3; r++) {
      const k = (r + 0.5) / 3; for (let i = 0; i < 3; i++) j.block(slope / 3 + 0.12, 0.17, (d + 0.5) / 3 - 0.02, shade(roof, (i + r) % 2 ? 1 : 0.92), { x: s * half * k, y: h + 0.16 + peak * (1 - k) + (2 - r) * 0.035, z: (i - 1) * (d + 0.5) / 3, rz: -s * a }, 0.055);
    }
    j.block(0.3, 0.24, d + 0.62, trim, { y: h + peak + 0.24 }, 0.07);
    const z = d * 0.515, x = side * w * 0.25;
    j.block(0.68, 1.12, 0.14, trim, { x, y: 0.72, z }, 0.05); j.slab([...rounded(0.5, 0.94, 0.12)], 0.2, door, { x, y: 0.7, z }, 0.03); j.turned([[0.05, 0], [0.06, 0.05], [0, 0.08]], YELLOW, { x: x + 0.15, y: 0.68, z: z + 0.1, rx: Math.PI / 2 }, 8);
    j.block(0.86, 0.12, 0.4, STONE, { x, y: 0.12, z: z + 0.2 }, 0.04);
    const panes = side ? [[-side * w * 0.22, 1.02]] : [[-w * 0.33, 1.02], [w * 0.33, 1.02]];
    for (const [px, py] of panes) { j.block(0.66, 0.66, 0.12, trim, { x: px, y: py, z: z + 0.02 }, 0.05); j.block(0.78, 0.12, 0.24, trim, { x: px, y: py - 0.36, z: z + 0.06 }, 0.04); lit.at(f, () => lit.slab(rounded(0.46, 0.46, 0.08), 0.1, 0xf4eddf, { x: px, y: py, z: z + 0.05 }, 0.02)); j.block(0.07, 0.48, 0.06, trim, { x: px, y: py, z: z + 0.12 }, 0.02); }
    lit.at(f, () => lit.slab(disc(0.19, 16), 0.1, 0xf4eddf, { y: h + peak * 0.42, z: d * 0.53 - 0.02 }, 0.02)); j.tube((t) => V(Math.cos(t * 6.2832) * 0.21, h + peak * 0.42 + Math.sin(t * 6.2832) * 0.21, d * 0.53 + 0.03), () => 0.05, flat(trim), 18, 6);
    if (chimney) { j.block(0.42, 0.95, 0.42, walls, { x: -(side || 1) * w * 0.27, y: h + peak * 0.78, z: -d * 0.16 }, 0.05); j.block(0.56, 0.18, 0.56, trim, { x: -(side || 1) * w * 0.27, y: h + peak * 0.78 + 0.5, z: -d * 0.16 }, 0.05); }
  });
  return { x: -(side || 1) * w * 0.27, y: h + peak * 0.78 + 0.7, z: -d * 0.16 };
}

/** Kampvuur: ring van stenen, drie houtblokken en vlammen. De vlammen staan in `lit`. */
export function campfire(j: Joiner, lit: Joiner, f: Fit, size = 1) {
  j.at(f, () => {
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; j.blob(V(Math.cos(a) * 0.62 * size, 0.08 * size, Math.sin(a) * 0.62 * size), [0.2 * size, 0.15 * size, 0.18 * size], flat(shade(STONE, i % 2 ? 1 : 0.88)), { n: 5, m: 8 }); }
    for (let i = 0; i < 3; i++) j.tube((t) => V((t - 0.5) * 0.9 * size, 0.14 * size + t * 0.24 * size, 0).applyAxisAngle(V(0, 1, 0), i * 2.1), () => 0.09 * size, flat(DARK), 3, 7);
  });
  lit.at(f, () => { for (const [x, z, h, c] of [[0, 0, 0.95, ORANGE], [0.17, 0.08, 0.62, YELLOW], [-0.18, 0.05, 0.56, RED], [0.02, 0.16, 0.5, YELLOW]]) lit.turned([[0, 0.08], [0.2, 0.24], [0.17, 0.5], [0.06, 0.8], [0, 1]].map(([r, y]) => [r * size, y * h * size] as [number, number]), c, { x: x * size, z: z * size }, 8); });
}
