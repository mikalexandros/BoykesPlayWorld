import { Color, type BufferGeometry, type Vector3 } from 'three';
import { Font, type FontData } from 'three/addons/loaders/FontLoader.js';
import { balloon } from '../../../scenes/balloon';
import { merge } from '../../geo';
import { BLUE, CREAM, DARK, lampions, ORANGE, PLANK, pole, RED, shade, WHITE, WOOD, YELLOW } from '../../props';
import { V } from '../../sculpt';
import { disc, Joiner, rounded, type Fit } from '../../stationKit';
import type { Bench } from './bench';
import fontData from './letters.json';

/** Hoogte van het podium boven de finish. */
export const TOP = 1.36;
const SHINE = 0xf7efe0, AMBER = 0xe15647;
/** De torens van de poort, vanuit het midden van het podium. */
export const TOWER = { x: 4.85, z: -2.1, y: 6.9 };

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
    const z = (i - 4) * 0.75, half = Math.sqrt(3.42 ** 2 - (Math.abs(z) + 0.35) ** 2) + 0.06;
    j.block(half * 2, 0.16, 0.71, shade(PLANK, [1, 0.95, 1.03, 0.97][i * 3 % 4]), { y: TOP - 0.08, z }, 0.035);
  }
  gold.turned([[3.3, 1.06], [3.6, 1.1], [3.68, 1.2], [3.68, 1.34], [3.58, 1.45], [3.4, 1.45], [3.32, 1.36]], SHINE, {}, 48);
  // Dikke stippen langs de rand, zodat hij van opzij op een grote trom lijkt
  for (let i = 0; i < 18; i++) { const a = (i + 0.5) / 18 * Math.PI * 2; if (Math.abs(a - Math.PI / 2) > 0.5) j.slab(disc(0.24, 16), 0.12, i % 2 ? CREAM : YELLOW, { x: Math.cos(a) * 3.46, y: 0.76, z: Math.sin(a) * 3.46, ry: Math.PI / 2 - a }, 0.03); }
  for (let i = 0; i < 3; i++) {
    const y = (i + 1) * 0.34, front = 3.2 + (3 - i) * 0.55;
    j.block(3.2, y + 1.6, front - 2.6, CREAM, { y: (y - 1.6) / 2, z: (front + 2.6) / 2 }, 0.07);
    carpet(j, y, front - 0.55, front + 0.03, 0.36);
  }
  carpet(j, TOP + 0.01, 0.1, 3.72, 0.36); carpet(j, 0.02, 4.8, 5, 0);
}
/** Stuk loper op hoogte `y` van z = a tot b, met `drop` aan de voorkant omlaag. */
function carpet(j: Joiner, y: number, a: number, b: number, drop: number) {
  for (const [w, x, hex] of [[1.62, 0, RED], [0.17, -0.89, YELLOW], [0.17, 0.89, YELLOW]] as const) {
    j.block(w, 0.09, b - a, hex, { x, y: y + 0.03, z: (a + b) / 2 }, 0.02); if (drop) j.block(w, drop, 0.09, shade(hex, 0.92), { x, y: y + 0.05 - drop / 2, z: b }, 0.02);
  }
}

/** Voetstuk met een kussen, waar de beker op staat. Geeft de hoogte van het kussen terug. */
export const PLINTH = { y: TOP + 1.42, z: -1 };
export function plinth({ j, gold }: Bench) {
  j.at({ y: TOP, z: PLINTH.z }, () => {
    j.turned([[1.06, 0], [1.06, 0.2], [0.86, 0.32], [0.66, 0.5], [0.62, 0.8], [0.76, 1], [0.94, 1.08], [0.94, 1.2], [0, 1.22]], [CREAM, CREAM, WHITE, CREAM, CREAM, WHITE], {}, 26);
    j.blob(V(0, 1.3, 0), [0.84, 0.2, 0.84], (t) => new Color(shade(RED, 0.8 + t * 0.3)), { n: 9, m: 26 });
  });
  for (const [r, y] of [[1.08, 0.12], [0.66, 0.64], [0.97, 1.14]]) gold.turned([[r - 0.06, y - 0.07], [r + 0.03, y - 0.05], [r + 0.05, y], [r + 0.03, y + 0.05], [r - 0.06, y + 0.07]], SHINE, { y: TOP, z: PLINTH.z }, 28);
}

/** Het teken van het feest: de gouden beker op een blauwe schijf met een witte rand, voorkant naar +z. */
export function badge(j: Joiner, r: number) {
  const bowl = [[-0.4, 0.42], [-0.36, 0], [-0.22, -0.2], [0.22, -0.2], [0.36, 0], [0.4, 0.42]] as const, gold = 0xe9b53f, star = Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2, k = (i % 2 ? 0.09 : 0.2) * r; return [-Math.sin(a) * k, Math.cos(a) * k] as const; }), at = (x: number, y: number, z: number) => V(x * r, y * r, z * r);
  j.slab(disc(r, 26), 0.2, WHITE, {}, 0.05); j.slab(disc(r * 0.84, 24), 0.26, BLUE, {}, 0.04); j.slab(bowl.map(([x, y]) => [x * r, y * r] as const), 0.42 * r, gold, { z: 0.16 }, 0.05);
  for (const s of [-1, 1]) j.tube((t) => { const a = 1.5 - t * 3.2; return at(s * (0.38 + Math.cos(a) * 0.2), 0.16 + Math.sin(a) * 0.17, 0.27); }, () => 0.055 * r, () => new Color(gold), 12, 7);
  j.block(0.14 * r, 0.3 * r, 0.2 * r, gold, { y: -0.32 * r, z: 0.2 }, 0.02); j.block(0.5 * r, 0.14 * r, 0.26 * r, gold, { y: -0.48 * r, z: 0.2 }, 0.03);
  j.slab(star, 0.12 * r, RED, { y: 0.13 * r, z: 0.16 + 0.22 * r }, 0.012);
}
/** Toren van drie feesttonnen, met bovenop een gouden schaal voor het vuur. */
function tower({ j, gold }: Bench, side: number) {
  j.at({ x: side * TOWER.x, z: TOWER.z }, () => {
    j.turned([[1.42, -2.4], [1.42, 0.5], [1.3, 0.72], [0, 0.74]], [0x5d6c78, 0x818e97, 0xa5afb8], {}, 26);
    [[RED, 1.12], [CREAM, 1.05], [RED, 0.98]].forEach(([hex, r], i) => { const y = 0.7 + i * 1.92; j.turned([[r * 0.9, y], [r, y + 0.4], [r * 1.03, y + 0.92], [r, y + 1.44], [r * 0.9, y + 1.84]], [shade(hex, 0.84), hex, hex, hex, shade(hex, 1.06)], {}, 26); });
    // Op elke toren het teken van het feest: de gouden beker
    j.at({ y: 3.54, z: 1.02 }, () => { badge(j, 0.64); });
  });
  for (const [r, y] of [[1.12, 0.7], [1.06, 2.58], [1, 4.5], [0.96, 6.42]]) gold.turned([[r - 0.1, y - 0.12], [r + 0.02, y - 0.1], [r + 0.08, y], [r + 0.02, y + 0.1], [r - 0.1, y + 0.12]], SHINE, { x: side * TOWER.x, z: TOWER.z }, 28);
  gold.turned([[0.5, 6.44], [0.62, 6.6], [1.02, 7.02], [1.14, 7.3], [1.04, 7.36], [0.9, 7.14], [0, 6.9]], [AMBER, SHINE, SHINE, SHINE, SHINE, AMBER], { x: side * TOWER.x, z: TOWER.z }, 28);
  for (const a of [0.3, 1.4, 2.4]) j.block(1.7, 0.3, 0.32, WOOD, { x: side * TOWER.x, y: TOWER.y + 0.2 + a * 0.06, z: TOWER.z, ry: a }, 0.08);
}
/** Het vuur in de schalen, vanaf de rand omhoog zodat het kan oplaaien door te rekken. */
export function flames(): BufferGeometry {
  const f = new Joiner();
  for (const s of [-1, 1]) for (const [x, z, r, h, hex] of [[0, -0.12, 0.6, 2.1, ORANGE], [0.36, 0.2, 0.4, 1.25, YELLOW], [-0.36, 0.22, 0.36, 1, 0xe15647]])
    f.tube((t) => V(s * TOWER.x + x + 0.2 * h * Math.sin(t * 4.2 + x * 5) * t * 0.5, h * t, TOWER.z + z), (t) => r * Math.sin(Math.PI * (0.24 + 0.76 * t)) ** 0.9 + 0.004, (t) => new Color(hex).lerp(new Color(YELLOW), 0.5 * (1 - t)), 9, 12);
  return f.build();
}

/** Boog tussen de torens: van binnen naar buiten hoogte `y` op afstand `x` uit het midden. */
const rise = (x: number, w: number, h: number) => Math.sqrt(Math.max(0, 1 - (x / w) ** 2)) * h;

/** De gouden poort: torens, boog, naambord en een kroon van palmblad, met daarachter een zon van doek. */
export function gate(b: Bench) {
  const { j, gold, lit } = b, z = TOWER.z, w = TOWER.x, y0 = 5.7;
  for (const s of [-1, 1]) tower(b, s);
  gold.tube((t) => { const a = Math.PI * (1 - t); return V(Math.cos(a) * w, y0 + Math.sin(a) * 3.1, z); }, (_, a) => 0.62 / (Math.abs(Math.cos(a)) ** 5 + Math.abs(Math.sin(a)) ** 5) ** 0.2, () => new Color(SHINE), 34, 16);
  for (let i = 0; i < 15; i++) { const a = Math.PI * (0.06 + 0.88 * i / 14); lit.blob(V(Math.cos(a) * w, y0 + Math.sin(a) * 3.1, z + 0.62), 0.17, () => new Color(0xecd7b1), { n: 6, m: 10 }); }
  // Toneelvloer tussen de torens, en daarachter een zon van doek: vierentwintig stralen in twee blauwen
  j.block(8.6, TOP + 1.6, 2, shade(BLUE, 0.72), { y: (TOP - 1.6) / 2 - 0.02, z: z - 0.3 }, 0.05);
  const mid = V(0, PLINTH.y + 0.75, z - 1.05), edge = (a: number) => { const c = Math.cos(a), s = Math.sin(a); let r = 0.5; while (r < 9 && Math.abs(mid.x + c * r) < 4.8 && mid.y + s * r > 1 && (mid.y + s * r < y0 || mid.y + s * r < y0 + rise(mid.x + c * r, w, 3.1))) r += 0.05; return V(mid.x + c * r, mid.y + s * r, mid.z); };
  const n = 96, up = V(0, 0, 1), tones = [new Color(0x3085cb), new Color(0x4b9de0)];
  for (let i = 0; i < n; i++) { const c = tones[Math.floor(i / n * 24) % 2]; j.triangle(j.vertex(mid, up, c), j.vertex(edge(i / n * Math.PI * 2), up, c), j.vertex(edge((i + 1) / n * Math.PI * 2), up, c)); }
  for (const s of [-1, 1]) { curtain(j, gold, s, y0, z); spotlight(b, s); }
  sign(b, y0 + 3.1, z);
}
/** Schijnwerper aan de toren, met zijn lens naar de beker. `BEAM` is waar de bundel begint. */
export const BEAM = { x: 3.42, y: 5.1, z: TOWER.z + 1.15 };
function spotlight({ j, gold, lit }: Bench, side: number) {
  const from = V(side * BEAM.x, BEAM.y, BEAM.z), to = V(0, PLINTH.y + 0.5, PLINTH.z).sub(from), at: Fit = { x: from.x, y: from.y, z: from.z, ry: Math.atan2(to.x, to.z), rx: Math.acos(to.y / to.length()) };
  j.turned([[0, -0.72], [0.26, -0.7], [0.3, -0.5], [0.36, -0.1], [0.34, 0]], DARK, at, 18); gold.turned([[0.34, -0.1], [0.42, -0.08], [0.44, 0.02], [0.36, 0.06], [0.3, 0]], SHINE, at, 18); lit.turned([[0.32, -0.02], [0.2, 0.05], [0, 0.07]], 0xf7f1e7, at, 16);
  j.block(0.9, 0.18, 0.2, DARK, { x: side * (BEAM.x + 0.55), y: BEAM.y + 0.16, z: BEAM.z - 0.32, ry: side * 0.35 }, 0.04);
}
/** Dik gordijn, op heuphoogte opzij gebonden. */
function curtain(j: Joiner, gold: Joiner, side: number, y0: number, z: number) {
  const top = (u: number) => 4.35 - u * 2.5, tie = 3.1, low = 1.4;
  cloth(j, 30, 14, (u, v) => {
    const high = y0 + rise(top(u), TOWER.x, 2.6), y = high + (low - high) * v, k = Math.min(1, Math.abs(y - tie) / (y > tie ? high - tie : tie - low)), pull = y > tie ? k ** 1.4 : k ** 0.8 * 0.4;
    return V(side * (4.35 - u * (0.75 + 1.75 * pull)), y, z + 0.05 + (0.1 + 0.1 * pull) * Math.sin(u * 6 * Math.PI * 2) * 0.9 + 0.12);
  }, (u, v) => shade(RED, 0.72 + 0.3 * (0.5 + 0.5 * Math.sin(u * 6 * Math.PI * 2)) - v * 0.06));
gold.tube((t) => V(side * (3.94 + Math.cos(t * Math.PI * 2) * 0.52), tie, z + 0.18 + Math.sin(t * Math.PI * 2) * 0.3), (_, a) => 0.07 + 0.1 * Math.abs(Math.sin(a)), () => new Color(SHINE), 18, 8);
}
/** Naambord met de letters van het logo, voor een waaier van palmblad. */
function sign({ j, gold, lit }: Bench, y: number, z: number) {
  const at: Fit = { y: y + 0.15, z: z + 0.72, rx: -0.06 };
  for (const [x, a, l] of [[-3.3, 1.05, 2.3], [-0.95, 0.42, 2.7], [0, 0, 3.1], [0.95, -0.42, 2.7], [3.3, -1.05, 2.3]]) palm(j, { x, y: y + (Math.abs(x) > 2 ? 0.2 : 0.75), z: z + 0.1 - Math.abs(a) * 0.2, rz: a }, l);
  gold.slab(rounded(7.3, 2.24, 0.62, 7), 0.42, SHINE, at, 0.1); j.slab(rounded(6.86, 1.8, 0.46, 7), 0.52, RED, at, 0.06);
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) lit.blob(V((i - 4) * 0.8, y + 0.15 + s * 1.01, z + 0.98 - s * 0.06), 0.12, () => new Color(0xecd7b1), { n: 5, m: 9 });
}
/** Mollig palmblad langs +y: een nerf met aan weerskanten vier dikke, afgeronde vingers. */
export function palm(j: Joiner, f: Fit, l: number, tip = 0x81c585, root = 0x388145) {
  const c = (t: number) => new Color(root).lerp(new Color(tip), t), spine = (t: number) => V(0, l * t, 0.16 * l * t * t);
  j.at(f, () => {
    j.tube(spine, (t) => (0.13 - t * 0.05) * l * 0.36, () => c(0.75), 6, 7);
    for (let i = 0; i < 9; i++) {
      const s = i === 8 ? 0 : i % 2 ? 1 : -1, t = i === 8 ? 0.72 : 0.16 + (i >> 1) * 0.19, len = l * (i === 8 ? 0.36 : 0.44 - Math.abs(t - 0.4) * 0.2), a = s * (1.12 - t * 0.55), o = spine(t);
      j.tube((q) => o.clone().add(V(Math.sin(a) * len * q, Math.cos(a) * len * q, 0.1 * len * q * q)), (q, e) => (0.012 + 0.105 * Math.sin(Math.PI * Math.min(1, 0.2 + q * 0.8)) ** 0.6) * l * (0.4 + 0.6 * Math.abs(Math.cos(e))), (q) => c(q * 0.9), 6, 8);
    }
  });
}

/** Tribune: `ROWS` banken achter elkaar op een houten trap. `x`, `y` en `z` zijn de voet van de voorste rij, die langs `ry` naar het podium kijkt. */
export interface Tribune { x: number; y: number; z: number; ry: number; w: number; hex: number }
export const ROWS = 3, STEP = { deep: 1.02, high: 0.6, seat: 0.4 };
const BACK = -(ROWS - 1) * STEP.deep - 0.52, CREST = (ROWS - 1) * STEP.high;
export function stand(b: Bench, t: Tribune) {
  const { j } = b, { w, hex } = t;
  j.at(t, () => {
    for (let r = 0; r < ROWS; r++) {
      const y = r * STEP.high, z = -r * STEP.deep;
      for (const k of [0, 1]) j.block(w, 0.14, STEP.deep / 2 - 0.03, shade(PLANK, k ? 0.96 : 1.02), { y: y - 0.07, z: z + 0.26 - k * 0.5 }, 0.03);
      j.block(w, STEP.high + 0.02, 0.12, shade(hex, r ? 1 : 0.94), { y: y - STEP.high / 2 - 0.02, z: z + 0.46 }, 0.03);
      j.block(w - 0.2, 0.14, 0.46, shade(WOOD, 1.12), { y: y + STEP.seat - 0.07, z: z - 0.16 }, 0.05);
      for (const x of [-1, 0, 1]) j.block(0.16, STEP.seat - 0.1, 0.34, shade(PLANK, 0.8), { x: x * (w / 2 - 0.4), y: y + (STEP.seat - 0.1) / 2, z: z - 0.16 }, 0.03);
    }
    j.block(w + 0.3, 3.4, -BACK + 0.4, shade(hex, 0.8), { y: -2.15, z: (BACK + 0.4) / 2 }, 0.08);
    j.block(w + 0.2, 1.3, 0.14, hex, { y: CREST + 0.3, z: BACK }, 0.04); j.block(w + 0.44, 0.18, 0.28, CREAM, { y: CREST + 1, z: BACK }, 0.06);
    for (const s of [-1, 1]) {
      const x = s * (w / 2 + 0.08), run = 0.5 - BACK - 0.05, up = CREST + 0.56;
      j.slab([[0.5, -0.5], [0.5, 0.42], [BACK + 0.05, CREST + 0.98], [BACK + 0.05, -0.5]].map(([x, y]) => [-x, y] as const).reverse(), 0.16, hex, { x, ry: Math.PI / 2 }, 0.05);
      j.block(0.28, 0.18, Math.hypot(run, up) + 0.2, CREAM, { x, y: 0.42 + up / 2, z: (0.5 + BACK + 0.05) / 2, rx: Math.atan2(up, run) }, 0.06);
    }
  });
  strings(b, t);
}
/** Lampionnen van de toren naar twee masten aan de buitenkant van de tribune, zodat het publiek onder een dak van licht zit. */
function strings({ j, lit }: Bench, t: Tribune) {
  const s = Math.sign(t.x), c = Math.cos(t.ry), n = Math.sin(t.ry), x = s * (t.w / 2 + 0.2), mast = (z: number, foot: number, h: number) => { const f: Fit = { x: t.x + x * c + z * n, y: t.y + foot, z: t.z - x * n + z * c }; pole(j, h, f, 0.15, WHITE); j.blob(V(f.x!, f.y! + h + 0.08, f.z!), 0.24, () => new Color(YELLOW), { n: 7, m: 12 }); return V(f.x!, f.y! + h - 0.1, f.z!); };
  const back = mast(BACK - 0.1, -0.6, CREST + 4.6), front = mast(0.7, -1.4, 5.1), high = V(s * (TOWER.x + 0.75), 6.35, TOWER.z + 0.5);
  lampions(j, lit, high, back, { sag: 0.7, size: 1.25 }); lampions(j, lit, back, front, { sag: 0.45, size: 1.25, first: 2 }); lampions(j, lit, high.clone().setY(5.2), front, { sag: 1, size: 1.25, first: 1 });
}

/** Grote trom op een eigen verhoging: het vel ligt op `KETTLE.y` boven de grond en veert los mee als erop wordt gesprongen. */
export const KETTLE = { r: 1.3, y: 1.42 };
export function kettle({ j, gold }: Bench, f: Fit) {
  const { r, y } = KETTLE;
  j.at(f, () => {
    for (const [r, y] of [[1.92, -0.3], [1.58, 0.06]]) j.turned([[r, y - 1.4], [r, y - 0.08], [r - 0.08, y], [0, y + 0.02]], [shade(CREAM, 0.84), CREAM, CREAM, WHITE], {}, 32);
    j.turned([[r * 0.7, 0.08], [r * 0.76, 0.14], [r * 0.93, 0.5], [r, 0.86], [r, y - 0.12]], [shade(RED, 0.8), RED, RED, RED], {}, 34);
    // Een zigzag van dikke latten: zo ziet iedereen dat het een trom is
    for (let i = 0; i < 16; i++) { const a = (i + 0.5) / 16 * Math.PI * 2; j.block(0.1, 0.72, 0.1, CREAM, { x: Math.cos(a) * r * 0.985, y: 0.82, z: Math.sin(a) * r * 0.985, ry: Math.PI / 2 - a, rz: i % 2 ? 0.42 : -0.42 }, 0.03); }
  });
  for (const [h, k] of [[0.42, 0.93], [y - 0.08, 1]]) gold.turned([[r * k - 0.08, h - 0.12], [r * k + 0.06, h - 0.1], [r * k + 0.11, h], [r * k + 0.06, h + 0.1], [r * k - 0.05, h + 0.11]], SHINE, f, 34);
}
