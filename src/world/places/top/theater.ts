import { Color, type BufferGeometry, type Vector3 } from 'three';
import { Font, type FontData } from 'three/addons/loaders/FontLoader.js';
import { balloon } from '../../../scenes/balloon';
import { merge } from '../../geo';
import { BLUE, CREAM, DARK, PLANK, RED, shade, WHITE, YELLOW } from '../../props';
import { V } from '../../sculpt';
import { disc, rounded, type Fit, type Joiner } from '../../stationKit';
import fontData from './letters.json';

/** De werkbank voor het theater: verf en hout, goud, en alles wat 's avonds licht geeft. */
export interface Bench { j: Joiner; gold: Joiner; lit: Joiner }

/** Hoogte van het podium boven de finish. */
export const TOP = 1.36;
export const SHINE = 0xffbd2a, AMBER = 0xe08a12;
/** De torens van de poort, vanuit het midden van het podium. */
export const TOWER = { x: 4.85, z: -2.1, y: 6.7 };
const FLAME = 0xffa62e;

const TINT = new Color(), font = new Font(fontData as unknown as FontData);
/** Letters uit hetzelfde lettertype als het logo, opgeblazen tot dik speelgoed. */
export function letters(word: string, size: number, hex: number): BufferGeometry {
  const c = new Color(hex), low = c.clone().multiplyScalar(0.9), round = 0.09 * size, bevel = (r: number): [number, number] => { const k = Math.min(1, r / round), h = Math.sqrt(1 - (1 - k) ** 2) * round; return [h, k < 1 ? (1 - k) / Math.max(0.08, h / round) : 0]; };
  const all = font.generateShapes(word, size), g = merge(all.map((s) => balloon([s], { step: size * 0.045, tint: TINT, flat: true, depth: size * 0.2, profile: bevel, color: (_x, y, _r, out) => out.copy(low).lerp(c, Math.min(1, Math.max(0, y / size * 1.6))) })));
  g.computeBoundingBox(); const b = g.boundingBox!;
  return g.translate(-(b.min.x + b.max.x) / 2, -(b.min.y + b.max.y) / 2, 0);
}

/** Doek met plooien: `at` geeft de plek voor u (opzij) en v (naar beneden). */
export function cloth(j: Joiner, nu: number, nv: number, at: (u: number, v: number) => Vector3, paint: (u: number, v: number) => number) {
  const ids: number[][] = [], c = new Color();
  for (let i = 0; i <= nv; i++) {
    ids.push([]);
    for (let k = 0; k <= nu; k++) {
      const u = k / nu, v = i / nv, n = at(u + 0.004, v).sub(at(u - 0.004, v)).cross(at(u, v - 0.004).sub(at(u, v + 0.004))).normalize();
      ids[i].push(j.vertex(at(u, v), n, c.setHex(paint(u, v)).clone()));
    }
  }
  for (let i = 0; i < nv; i++) for (let k = 0; k < nu; k++) { const [a, b, d, e] = [ids[i][k], ids[i][k + 1], ids[i + 1][k], ids[i + 1][k + 1]]; j.triangle(a, d, b); j.triangle(b, d, e); }
}

/** Rond podium van planken in een gouden rand, met een rode loper van de finish tot het voetstuk. */
export function podium({ j, gold }: Bench) {
  j.turned([[3.3, -2.2], [3.34, 0], [3.46, 0.16], [3.46, 0.96], [3.34, 1.12]], [shade(BLUE, 0.72), shade(BLUE, 0.8), BLUE, BLUE, shade(BLUE, 1.1)], {}, 44);
  for (let i = 0; i < 9; i++) {
    const z = (i - 4) * 0.75, half = Math.sqrt(3.4 ** 2 - Math.max(0, Math.abs(z) - 0.2) ** 2);
    j.block(half * 2, 0.16, 0.71, shade(PLANK, [1, 0.95, 1.03, 0.97][i * 3 % 4]), { y: TOP - 0.08, z }, 0.035);
  }
  gold.turned([[3.3, 1.06], [3.6, 1.1], [3.68, 1.2], [3.68, 1.34], [3.58, 1.45], [3.4, 1.45], [3.32, 1.36]], SHINE, {}, 48);
  // Dikke platen langs de rand, zodat hij van opzij op een grote trom lijkt
  for (let i = 0; i < 18; i++) { const a = (i + 0.5) / 18 * Math.PI * 2; if (Math.abs(a - Math.PI / 2) > 0.5) j.slab(rounded(0.62, 0.62, 0.3), 0.12, i % 2 ? CREAM : YELLOW, { x: Math.cos(a) * 3.44, y: 0.56, z: Math.sin(a) * 3.44, ry: Math.PI / 2 - a }, 0.03); }
  for (let i = 0; i < 3; i++) {
    const y = (i + 1) * 0.34, front = 3.2 + (3 - i) * 0.55;
    j.block(3.2, y + 1.6, front - 2.6, CREAM, { y: (y - 1.6) / 2, z: (front + 2.6) / 2 }, 0.07);
    carpet(j, y, front - 0.55, front + 0.03, 0.36);
  }
  carpet(j, TOP + 0.01, 0.1, 3.72, 0.36); carpet(j, 0.02, 4.8, 5.42, 0);
}
/** Stuk loper op hoogte `y` van z = a tot b, met `drop` aan de voorkant omlaag. */
function carpet(j: Joiner, y: number, a: number, b: number, drop: number) {
  for (const [w, x, hex] of [[1.62, 0, RED], [0.17, -0.89, YELLOW], [0.17, 0.89, YELLOW]] as const) {
    j.block(w, 0.09, b - a, hex, { x, y: y + 0.03, z: (a + b) / 2 }, 0.02); if (drop) j.block(w, drop, 0.09, shade(hex, 0.92), { x, y: y + 0.05 - drop / 2, z: b }, 0.02);
  }
}

/** Voetstuk met een kussen, waar de kokosnoot op ligt. Geeft de hoogte van het kussen terug. */
export const PLINTH = { y: TOP + 1.42, z: -1 };
export function plinth({ j, gold }: Bench) {
  j.at({ y: TOP, z: PLINTH.z }, () => {
    j.turned([[1.06, 0], [1.06, 0.2], [0.86, 0.32], [0.66, 0.5], [0.62, 0.8], [0.76, 1], [0.94, 1.08], [0.94, 1.2], [0, 1.22]], [CREAM, CREAM, WHITE, CREAM, CREAM, WHITE], {}, 26);
    j.blob(V(0, 1.3, 0), [0.84, 0.2, 0.84], (t) => new Color(shade(RED, 0.8 + t * 0.3)), { n: 9, m: 26 });
  });
  for (const [r, y] of [[1.08, 0.12], [0.66, 0.64], [0.97, 1.14]]) gold.turned([[r - 0.06, y - 0.07], [r + 0.03, y - 0.05], [r + 0.05, y], [r + 0.03, y + 0.05], [r - 0.06, y + 0.07]], SHINE, { y: TOP, z: PLINTH.z }, 28);
}

/** Toren van drie feesttonnen, met bovenop een gouden schaal voor het vuur. */
function tower({ j, gold }: Bench, side: number) {
  j.at({ x: side * TOWER.x, z: TOWER.z }, () => {
    j.turned([[1.42, -2.4], [1.42, 0.5], [1.3, 0.72], [0, 0.74]], [0x5a4a7c, 0x7d6a9a, 0x9d8bb8], {}, 26);
    [[RED, 1.12], [CREAM, 1.05], [RED, 0.98]].forEach(([hex, r], i) => { const y = 0.7 + i * 1.92; j.turned([[r * 0.9, y], [r, y + 0.4], [r * 1.03, y + 0.92], [r, y + 1.44], [r * 0.9, y + 1.84]], [shade(hex, 0.84), hex, hex, hex, shade(hex, 1.06)], {}, 26); });
    // Op elke toren het teken van het feest: een kokosnoot met drie ogen
    j.at({ y: 3.54, z: 1.02 }, () => { j.slab(disc(0.62, 24), 0.2, BLUE, {}, 0.05); j.slab(disc(0.46, 22), 0.28, 0xb3622a, {}, 0.05); for (const [x, y, r] of [[-0.16, 0.12, 0.075], [0.16, 0.12, 0.075], [0, -0.13, 0.095]]) j.slab(disc(r, 12), 0.34, 0x4b2114, { x, y }, 0.02); });
  });
  for (const [r, y] of [[1.12, 0.7], [1.06, 2.58], [1, 4.5], [0.96, 6.42]]) gold.turned([[r - 0.1, y - 0.12], [r + 0.02, y - 0.1], [r + 0.08, y], [r + 0.02, y + 0.1], [r - 0.1, y + 0.12]], SHINE, { x: side * TOWER.x, z: TOWER.z }, 28);
  gold.turned([[0.5, 6.44], [0.62, 6.6], [1.02, 7.02], [1.14, 7.3], [1.04, 7.36], [0.9, 7.14], [0, 6.9]], [AMBER, SHINE, SHINE, SHINE, SHINE, AMBER], { x: side * TOWER.x, z: TOWER.z }, 28);
}

/** Boog tussen de torens: van binnen naar buiten hoogte `y` op afstand `x` uit het midden. */
const rise = (x: number, w: number, h: number) => Math.sqrt(Math.max(0, 1 - (x / w) ** 2)) * h;

/** De gouden poort: torens, boog, naambord en een kroon van palmblad, met daarachter een zon van doek. */
export function gate(b: Bench) {
  const { j, gold, lit } = b, z = TOWER.z, w = TOWER.x, y0 = 5.7;
  for (const s of [-1, 1]) tower(b, s);
  gold.tube((t) => { const a = Math.PI * (1 - t); return V(Math.cos(a) * w, y0 + Math.sin(a) * 3.1, z); }, (_, a) => 0.62 / (Math.abs(Math.cos(a)) ** 5 + Math.abs(Math.sin(a)) ** 5) ** 0.2, () => new Color(SHINE), 34, 16);
  for (let i = 0; i < 15; i++) { const a = Math.PI * (0.06 + 0.88 * i / 14); lit.blob(V(Math.cos(a) * w, y0 + Math.sin(a) * 3.1, z + 0.62), 0.17, () => new Color(0xffe58a), { n: 6, m: 10 }); }
  // Zon van doek achter de kokosnoot: twaalf stralen in twee blauwen
  const mid = V(0, PLINTH.y + 0.75, z - 0.25), edge = (a: number) => { const c = Math.cos(a), s = Math.sin(a); let r = 0.5; while (r < 9 && Math.abs(mid.x + c * r) < 4.3 && mid.y + s * r > 1 && (mid.y + s * r < y0 || mid.y + s * r < y0 + rise(mid.x + c * r, w - 0.3, 2.9))) r += 0.05; return V(mid.x + c * r, mid.y + s * r, mid.z); };
  const n = 96, up = V(0, 0, 1), tones = [new Color(0x1f7fdc), new Color(0x3b9cf0)];
  for (let i = 0; i < n; i++) { const c = tones[Math.floor(i / n * 24) % 2]; j.triangle(j.vertex(mid, up, c), j.vertex(edge(i / n * Math.PI * 2), up, c), j.vertex(edge((i + 1) / n * Math.PI * 2), up, c)); }
  for (const s of [-1, 1]) curtain(j, gold, s, y0, z);
  sign(b, y0 + 3.1, z);
  void DARK; void FLAME;
}
/** Dik gordijn, op heuphoogte opzij gebonden. */
function curtain(j: Joiner, gold: Joiner, side: number, y0: number, z: number) {
  const top = (u: number) => 4.35 - u * 2.5, tie = 3.1, low = 1.4;
  cloth(j, 30, 14, (u, v) => {
    const high = y0 + rise(top(u), TOWER.x, 2.6), y = high + (low - high) * v, k = Math.min(1, Math.abs(y - tie) / (y > tie ? high - tie : tie - low)), pull = y > tie ? k ** 1.4 : k ** 0.8 * 0.4;
    return V(side * (4.35 - u * (0.75 + 1.75 * pull)), y, z + 0.05 + (0.1 + 0.1 * pull) * Math.sin(u * 6 * Math.PI * 2) * 0.9 + 0.12);
  }, (u, v) => shade(RED, 0.72 + 0.3 * (0.5 + 0.5 * Math.sin(u * 6 * Math.PI * 2)) - v * 0.06));
  gold.tube((t) => V(side * (3.55 + Math.cos(t * Math.PI * 2) * 0.52), tie + Math.sin(t * Math.PI * 2) * 0.1 * side, z + 0.2 + Math.sin(t * Math.PI * 2) * 0.3), () => 0.09, () => new Color(SHINE), 16, 7);
}
/** Naambord met de letters van het logo, voor een waaier van palmblad. */
function sign({ j, gold, lit }: Bench, y: number, z: number) {
  const at: Fit = { y: y + 0.15, z: z + 0.72, rx: -0.06 };
  for (const [a, l] of [[-1.15, 2.5], [-0.62, 3], [0, 3.3], [0.62, 3], [1.15, 2.5]]) palm(j, { x: Math.sin(a) * 0.9, y: y + 0.2 + Math.cos(a) * 0.5, z: z - 0.1 - Math.abs(a) * 0.12, rz: -a }, l);
  gold.slab(rounded(7.3, 2.24, 0.62, 7), 0.42, SHINE, at, 0.1); j.slab(rounded(6.86, 1.8, 0.46, 7), 0.52, RED, at, 0.06);
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) lit.blob(V((i - 4) * 0.8, y + 0.15 + s * 1.01, z + 0.98 - s * 0.06), 0.12, () => new Color(0xffe58a), { n: 5, m: 9 });
}
/** Mollig palmblad langs +y: een nerf met aan weerskanten dikke, afgeronde vingers. */
export function palm(j: Joiner, f: Fit, l: number, tip = 0x9fe06a, root = 0x2a9a57) {
  const c = (t: number) => new Color(root).lerp(new Color(tip), t);
  j.at(f, () => {
    j.tube((t) => V(0, l * t, 0.16 * Math.sin(t * 2.6)), (t) => 0.13 * (1 - t * 0.6), (t) => c(0.4 + t * 0.5), 6, 7);
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) {
      const t = 0.2 + i * 0.145, len = l * 0.42 * Math.sin(Math.PI * (0.25 + t * 0.62)), a = 1.05 - t * 0.5, d = V(s * Math.sin(a), Math.cos(a), 0), o = V(0, l * t, 0.1 * Math.sin(t * 2.6));
      j.tube((q) => o.clone().addScaledVector(d, len * q).add(V(0, -0.12 * q * q * len, 0.05 * Math.sin(q * 3))), (q, e) => 0.02 + 0.2 * Math.sin(Math.PI * Math.min(1, 0.14 + q * 0.86)) ** 0.7 * (0.42 + 0.58 * Math.abs(Math.cos(e))), (q) => c(t * 0.5 + q * 0.5), 5, 8);
    }
  });
}

/** Tribune: `ROWS` banken achter elkaar op een houten trap. Alles telt vanaf de voet van de voorste rij, die naar +z kijkt. */
export const ROWS = 3, STEP = { deep: 1.02, high: 0.6, seat: 0.4 };
export function stand({ j }: Bench, f: Fit, w: number, hex: number) {
  j.at(f, () => {
    for (let r = 0; r < ROWS; r++) {
      const y = r * STEP.high, z = -r * STEP.deep;
      for (const k of [0, 1]) j.block(w, 0.14, STEP.deep / 2 - 0.03, shade(PLANK, k ? 0.96 : 1.02), { y: y - 0.07, z: z + 0.26 - k * 0.5 }, 0.03);
      j.block(w, STEP.high + 0.02, 0.12, shade(hex, r ? 1 : 0.94), { y: y - STEP.high / 2 - 0.02, z: z + 0.46 }, 0.03);
      j.block(w - 0.2, 0.14, 0.46, WHITE, { y: y + STEP.seat - 0.07, z: z - 0.16 }, 0.05);
      for (const x of [-1, 0, 1]) j.block(0.16, STEP.seat - 0.1, 0.34, shade(PLANK, 0.8), { x: x * (w / 2 - 0.4), y: y + (STEP.seat - 0.1) / 2, z: z - 0.16 }, 0.03);
    }
    const back = -(ROWS - 1) * STEP.deep - 0.52, high = (ROWS - 1) * STEP.high;
    j.block(w + 0.3, 3.4, -back + 0.4, shade(hex, 0.8), { y: -1.95 - 0.2, z: (back + 0.4) / 2 }, 0.08);
    for (const y of [0.42, 0.86]) j.block(w + 0.2, 0.2, 0.12, hex, { y: high + y, z: back }, 0.04);
    for (const s of [-1, 1]) {
      j.slab([[0.5, -0.5], [0.5, 0.42], [back + 0.05, high + 0.98], [back + 0.05, -0.5]].map(([x, y]) => [-x, y] as const).reverse(), 0.16, hex, { x: s * (w / 2 + 0.08), ry: Math.PI / 2 }, 0.05);
    }
  });
}

/** Keteltrom: het vel ligt op `KETTLE` boven de grond en veert los mee als erop wordt geslagen. */
export const KETTLE = { r: 1.18, y: 1.3 };
export function kettle({ j, gold }: Bench, f: Fit) {
  const { r, y } = KETTLE;
  j.at(f, () => {
    j.turned([[r * 0.42, 0], [r * 0.5, 0.05], [r * 0.82, 0.34], [r * 0.98, 0.7], [r, y - 0.12]], [shade(RED, 0.8), RED, RED, RED], {}, 32);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; j.tube((t) => V(Math.cos(a) * r * (0.4 + 0.72 * t), 0.02 + t * 0.62, Math.sin(a) * r * (0.4 + 0.72 * t)), (t) => 0.14 - t * 0.04, () => new Color(CREAM), 4, 8); }
  });
  gold.turned([[r - 0.06, y - 0.2], [r + 0.08, y - 0.18], [r + 0.13, y - 0.08], [r + 0.08, y + 0.02], [r - 0.04, y + 0.03]], SHINE, f, 34);
}
