import { Color, type BufferGeometry } from 'three';
import { lerp } from '../../core/noise';
import { BLUE, bowl, CREAM, DARK, GREEN, IRON, pole, RED, ROPE, shade, TEAL, WHITE, WOOD, YELLOW } from '../props';
import { TAU, V } from '../sculpt';
import { disc, Joiner, rounded } from '../stationKit';
import { GOLD, LIT } from './craft';

/** Blikvangers buiten het pad: vuurtoren, luchtballon, walvis, dolfijn, zandkasteel, schatkist, hangmat en waterlelie. */
const { sin, cos, PI } = Math, NIGHT = 0x1f304b, BELLY = 0xf1f5ff, flat = (hex: number) => { const c = new Color(hex); return () => c; };
const make = (build: (j: Joiner) => void): BufferGeometry => { const j = new Joiner(); build(j); return j.build(); };
/** Rond oog met een glimlichtje. */
function eye(j: Joiner, x: number, y: number, z: number, s: number) { const k = Math.sign(z); j.blob(V(x, y, z), [s, s * 1.2, s * 0.5], flat(WHITE), { n: 6, m: 10 }); j.blob(V(x + s * 0.2, y, z + k * s * 0.26), [s * 0.62, s * 0.8, s * 0.36], flat(NIGHT), { n: 6, m: 10 }); j.blob(V(x + s * 0.4, y + s * 0.36, z + k * s * 0.5), s * 0.2, flat(WHITE), { n: 4, m: 6 }); }
/** Vin met een dikke rand, plat in het xz-vlak, van (0, 0) naar buiten; `k` spiegelt hem naar -z. */
function fin(j: Joiner, k: number, s: number, hex: number, x: number, y: number, z: number, tilt = 0) {
  const o = ([[0.3, 0], [0.1, 0.8], [-0.35, 1.15], [-0.5, 0.95], [-0.42, 0.4], [-0.4, 0]] as const).map(([a, b]) => [a * s, k * b * s] as const);
  j.slab(k > 0 ? o : o.reverse(), 0.16 * s, hex, { x, y, z, rx: PI / 2 - k * tilt }, 0.06 * s);
}

/** Vuurtoren: een dikke rood-witte toren op een stenen bordes, met een galerij om het licht. Het licht zit op LIGHT_Y. */
export const LIGHT_Y = 9.35;
export const lighthouse = () => make((j) => {
  const wide = (y: number) => 1.14 + 0.92 * (1 - y / 8) ** 2;
  j.turned([[2.95, -1], [2.8, 0.02], [2.72, 0.1], [2.5, 0.12], [2.5, 0.34], [2.42, 0.42], [0, 0.42]], [0xa6b8c6, 0xa6b8c6, 0xeef0f2, 0xb7c6d3, 0xb7c6d3, 0xf5f7f8, 0xf5f7f8], {}, 20);
  for (let i = 0; i < 5; i++) j.turned(Array.from({ length: 6 }, (_, k) => { const y = lerp(i, i + 1, k / 5) * 1.56; return [wide(y), y + 0.36] as [number, number]; }), i % 2 ? WHITE : RED, {}, 28);
  // Galerij met een dikke reling
  j.turned([[1.12, 7.95], [1.62, 8.14], [1.7, 8.2], [1.7, 8.42], [1.64, 8.5], [0, 8.5]], IRON, {}, 28);
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; j.block(0.13, 0.7, 0.13, WHITE, { x: cos(a) * 1.56, y: 8.8, z: sin(a) * 1.56, ry: -a }, 0.03); }
  for (const y of [8.84, 9.14]) j.tube((t) => V(cos(t * TAU) * 1.56, y, sin(t * TAU) * 1.56), () => 0.07, flat(WHITE), 28, 7);
  // Lantaarnkamer: zes stijlen, het licht en een rood dak
  j.turned([[0.98, 8.5], [0.98, 8.72], [0.9, 8.78], [0, 8.78]], RED, {}, 20); j.blob(V(0, LIGHT_Y, 0), [0.58, 0.66, 0.58], flat(0xe8d0a4), { n: 10, m: 16, sway: LIT });
  for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * TAU; j.block(0.15, 1.4, 0.15, WHITE, { x: cos(a) * 0.86, y: 9.4, z: sin(a) * 0.86, ry: -a }, 0.04); }
  j.turned([[1.02, 9.98], [1.3, 10.02], [1.34, 10.1], [1.3, 10.2], [1.06, 10.42], [0.62, 10.84], [0.22, 11.06], [0, 11.1]], RED, {}, 24); j.turned([[0.12, 11], [0.12, 11.3], [0.24, 11.4], [0.24, 11.56], [0, 11.76]], YELLOW, {}, 12);
  // Deur met een stoepje, en ramen die meedraaien met de trap
  const arch = (w: number, h: number) => [[w / 2, 0], ...Array.from({ length: 9 }, (_, i) => [cos(i / 8 * PI) * w / 2, h - w / 2 + sin(i / 8 * PI) * w / 2] as const), [-w / 2, 0]] as readonly (readonly [number, number])[], lean = 0.19;
  j.at({ y: 0.42, z: wide(0.1) - 0.06, rx: -lean }, () => { j.slab(arch(1.24, 1.76), 0.3, WHITE, {}, 0.06); j.slab(arch(0.92, 1.56), 0.38, TEAL, {}, 0.04); j.blob(V(0.26, 0.74, 0.22), 0.085, flat(YELLOW), { n: 5, m: 8 }); }); j.block(1.6, 0.2, 0.8, 0xf5f7f8, { y: 0.44, z: 2.3 }, 0.06); j.block(1.9, 0.2, 1.1, 0xeef0f2, { y: 0.24, z: 2.5 }, 0.06);
  for (const [y, a] of [[3.1, -0.5], [4.7, 0.35], [6.25, -0.3]]) { const r = wide(y - 0.1); j.at({ ry: a }, () => j.at({ y, z: r - 0.05, rx: -0.1 }, () => { j.slab(arch(0.82, 1.04), 0.26, IRON, {}, 0.05); j.slab(arch(0.54, 0.8), 0.32, 0xe8d0a4, { y: 0.11 }, 0.03, LIT * 0.86); })); }
});

/** Luchtballon met acht brede banen en een stevige mand. Onderkant mand op y = 0. */
export const balloon = () => make((j) => {
  const round = (k: number) => { const a = 0.32 + k * (PI - 0.32); return [2.66 * sin(a) ** 0.9, 5.35 - cos(a) * (a < 1.57 ? 3.1 : 2.7)] as [number, number]; };
  for (let i = 0; i < 8; i++) { const hex = new Color(i % 2 ? WHITE : TEAL), n = 14, rows = Array.from({ length: n + 1 }, (_, y) => { const [r, h] = round(y / n), up = round(Math.min(1, y / n + 0.02)), l = Math.hypot(up[0] - r, up[1] - h) || 1; return [0, 1, 2, 3].map((k) => { const a = (i + k / 3) / 8 * TAU, out = V(cos(a) * (up[1] - h), r - up[0], sin(a) * (up[1] - h)).divideScalar(l); return j.vertex(V(cos(a) * r, h, sin(a) * r), y === n ? V(0, 1, 0) : out, hex); }); });
    for (let y = 0; y < n; y++) for (let k = 0; k < 3; k++) { j.triangle(rows[y][k], rows[y + 1][k], rows[y][k + 1]); j.triangle(rows[y][k + 1], rows[y + 1][k], rows[y + 1][k + 1]); } }
  j.turned([[0.86, 2.42], [0.98, 2.36], [1.02, 2.5], [0.94, 2.62]], RED, {}, 24); j.turned([[0.3, 7.98], [0.32, 8.12], [0, 8.2]], RED, {}, 14);
  for (let i = 0; i < 4; i++) { const a = (i + 0.5) / 4 * TAU; j.tube((t) => V(cos(a) * (0.74 + t * 0.22), 0.9 + t * 1.55, sin(a) * (0.74 + t * 0.22)), () => 0.055, flat(ROPE), 2, 6); }
  j.turned([[0.62, 0], [0.7, 0.06], [0.84, 0.84], [0.7, 0.84], [0, 0.6]], [shade(WOOD, 0.86), WOOD, WOOD, DARK, DARK], {}, 18); j.turned([[0.8, 0.76], [0.92, 0.8], [0.92, 0.96], [0.8, 1], [0.7, 0.9]], RED, {}, 18);
});

/** Walvis aan het oppervlak: neus naar +x, y = 0 is de waterlijn. */
export const whale = () => make((j) => {
  const HEX = 0x4b87b8; j.blob(V(0.5, 0, 0), [2.5, 1.3, 1.44], flat(HEX), { n: 14, m: 24 }); j.blob(V(0.54, -0.02, 0), [2.52, 1.31, 1.45], flat(BELLY), { n: 7, m: 24, from: 0.52 });
  j.tube((t) => V(-0.9 - t * 2.1, 0.05 + t * t * 0.75, 0), (t) => 1.02 * (1 - t) + 0.2, flat(HEX), 8, 16); for (const k of [-1, 1]) { fin(j, k, 1.15, HEX, -2.9, 0.82, 0, 0.2); fin(j, k, 1.05, HEX, 0.7, -0.2, k * 1.25, -0.3); eye(j, 1.9, 0.5, k * 1.12, 0.24); }
  j.turned([[0.22, 0], [0.28, 0.04], [0.26, 0.1], [0.14, 0.05]], shade(HEX, 0.8), { x: 0.75, y: 1.24 }, 12);
});
/** Waterstraal uit het spuitgat, met een kruin van bollen. Schaalt vanaf de onderkant. */
export const spout = () => make((j) => {
  j.turned([[0.24, 0], [0.16, 0.3], [0.18, 1], [0.32, 1.5]], 0xf0f5fa, {}, 12); for (let i = 0; i < 6; i++) j.blob(V(cos(i * 1.05) * 0.4, 1.5 - (i % 2) * 0.1, sin(i * 1.05) * 0.4), 0.32 - (i % 2) * 0.05, flat(i % 2 ? 0xdeeaf4 : 0xf0f5fa), { n: 6, m: 9 });
});
/** Dolfijn in een halve sprongbocht. Neus naar +x. */
export const dolphin = () => make((j) => {
  const HEX = 0x65a4d7, bend = (t: number) => V(1.15 - t * 2.4, 0.4 * sin(t * PI) - 0.1, 0), thick = (t: number) => 0.4 * sin(PI * (0.12 + t * 0.8)) ** 0.75; j.tube(bend, thick, flat(HEX), 14, 14); j.tube((t) => bend(0.06 + t * 0.6).add(V(0, -0.05, 0)), (t) => thick(0.06 + t * 0.6) * 0.96, flat(BELLY), 9, 14);
  j.blob(V(1.24, -0.14, 0), [0.32, 0.12, 0.15], flat(HEX), { n: 6, m: 10 }); for (const k of [-1, 1]) { fin(j, k, 0.52, HEX, -1.24, -0.04, 0); fin(j, k, 0.46, HEX, 0.4, -0.02, k * 0.26, -0.5); eye(j, 0.86, 0.1, k * 0.25, 0.09); } j.slab([[0.24, 0], [-0.2, 0.46], [-0.34, 0.42], [-0.24, 0]], 0.12, HEX, { x: 0.02, y: 0.6 }, 0.05);
});

/** Zandkasteel: drie dikke torens met kantelen, een poort, één grote vlag, en de emmer waar het mee gebouwd is. */
export const sandcastle = () => make((j) => {
  const SAND = 0xe9cba6, DAMP = 0xceab80, tower = (x: number, z: number, r: number, h: number) => {
    j.turned([[r * 1.14, 0.2], [r * 1.04, 0.46], [r, h - 0.12], [r * 1.2, h], [r * 1.2, h + 0.1], [0, h + 0.1]], [DAMP, SAND, SAND, SAND, shade(SAND, 1.06), shade(SAND, 1.06)], { x, z }, 16);
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + 0.3; j.block(r * 0.5, 0.26, 0.2, SAND, { x: x + cos(a) * r * 1.03, y: h + 0.2, z: z + sin(a) * r * 1.03, ry: PI / 2 - a }, 0.05); }
  };
  j.turned([[2.35, -0.3], [2.2, 0.06], [1.95, 0.26], [0, 0.32]], [DAMP, DAMP, SAND], {}, 20); tower(0, -0.35, 0.84, 1.85); tower(-1.2, 0.35, 0.54, 1.1); tower(1.2, 0.3, 0.54, 1.25);
  j.block(1.6, 0.8, 0.4, SAND, { y: 0.6, z: 0.62 }, 0.08); j.slab([[0.26, 0], [0.26, 0.4], [0.16, 0.58], [0, 0.64], [-0.16, 0.58], [-0.26, 0.4], [-0.26, 0]], 0.12, 0x846948, { y: 0.24, z: 0.8 }, 0.03);
  j.turned([[0.055, 1.9], [0.055, 3.05], [0.1, 3.1], [0, 3.2]], WHITE, { z: -0.35 }, 8); j.slab([[0, 0.24], [0, -0.24], [0.86, 0]], 0.08, RED, { x: 0.05, y: 2.78, z: -0.35 }, 0.03);
  j.at({ x: 1.95, y: 0.1, z: 1.05, rz: -0.24 }, () => { bowl(j, {}, 0.36, BLUE); j.turned([[0.24, 0], [0.38, 0.5], [0.43, 0.52], [0.43, 0.6], [0.34, 0.6], [0, 0.4]], [BLUE, BLUE, WHITE, WHITE, SAND, SAND], {}, 16); }); j.at({ x: -2.2, y: 0.05, z: 1.1, rz: 0.3, rx: 0.2 }, () => { j.slab(rounded(0.36, 0.5, 0.12), 0.09, RED, { y: 0.1 }, 0.03); j.turned([[0.06, 0.3], [0.06, 0.95], [0.12, 0.98], [0.12, 1.08], [0, 1.1]], [WOOD, WOOD, RED, RED], {}, 8); });
});

/** Open schatkist, half in het zand gezakt: een bolle berg munten met twee edelstenen. */
export const treasure = () => make((j) => {
  const COIN = 0xf7efe0, coin = (x: number, y: number, z: number, rx: number, rz: number) => j.at({ x, y, z, rx, rz }, () => j.slab(disc(0.22, 12), 0.1, COIN, { rx: PI / 2 }, 0.03, GOLD));
  j.block(1.9, 0.74, 1.16, WOOD, { y: 0.3 }, 0.07); j.block(1.66, 0.1, 0.94, DARK, { y: 0.66 }, 0.02);
  j.at({ y: 0.66, z: -0.56, rx: -1.15 }, () => { j.at({ z: 0.56, ry: PI / 2 }, () => j.slab([[-0.58, 0], [0.58, 0], [0.56, 0.24], [0.36, 0.46], [0, 0.56], [-0.36, 0.46], [-0.56, 0.24]], 1.9, WOOD, {}, 0.05)); for (const x of [-0.62, 0.62]) j.at({ x, z: 0.56, ry: PI / 2 }, () => j.slab([[-0.62, -0.02], [0.62, -0.02], [0.6, 0.26], [0.38, 0.5], [0, 0.61], [-0.38, 0.5], [-0.6, 0.26]], 0.22, YELLOW, {}, 0.04, GOLD)); });
  for (const x of [-0.62, 0.62]) j.block(0.22, 0.78, 1.24, YELLOW, { x, y: 0.3 }, 0.04); j.block(0.36, 0.4, 0.14, YELLOW, { y: 0.52, z: 0.6 }, 0.05); j.blob(V(0, 0.55, 0.7), 0.06, flat(NIGHT), { n: 5, m: 8 });
  j.blob(V(0, 0.62, 0), [0.78, 0.34, 0.42], flat(shade(COIN, 0.86)), { n: 6, m: 14, sway: GOLD }); for (const [x, y, z, rx, rz] of [[-0.46, 0.86, 0.12, 0.3, 0.3], [-0.1, 0.98, 0.1, 0.2, -0.1], [0.32, 0.92, 0.16, 0.3, -0.3], [0.05, 0.86, 0.34, 0.7, 0], [-0.3, 0.8, 0.34, 0.8, 0.2], [0.52, 0.82, -0.05, 0, -0.5], [1.25, 0.05, 0.7, 0.1, 0.1], [-1.2, 0.05, 0.62, -0.1, 0.05], [0.5, 0.05, 1.02, 0.1, 0]] as const) coin(x, y, z, rx, rz);
  for (const [x, y, z, hex] of [[0.3, 1.02, -0.06, RED], [-0.38, 1, -0.08, 0x458dc8]] as const) j.turned([[0, 0], [0.19, 0.17], [0.15, 0.28], [0, 0.29]], hex, { x, y: y - 0.1, z, rz: x * 0.6 }, 6);
});

/** Hangmat tussen twee dikke palen, met een kussen. Langs de x-as. */
export const hammock = () => make((j) => {
  const LONG = 2.02, dip = (t: number) => 1.72 - 0.98 * (1 - (2 * t - 1) ** 2), half = (t: number) => 0.16 + 0.72 * sin(t * PI) ** 0.6;
  for (const s of [-1, 1]) { pole(j, 2.7, { x: s * (LONG + 0.62), y: -0.3, rz: s * -0.1 }, 0.19); j.turned([[0.23, 0], [0.26, 0.05], [0.26, 0.17], [0.23, 0.22]], ROPE, { x: s * (LONG + 0.45), y: 1.86, rz: s * -0.1 }, 12); j.tube((t) => V(s * (LONG - 0.08 + t * 0.42), dip(0) + t * 0.24, 0), () => 0.06, flat(ROPE), 2, 6); }
  // Vier brede banen; elke baan heeft zijn eigen hoekpunten, dus de kleurgrens is scherp
  for (let i = 0; i < 5; i++) for (const under of [0, 1]) { const hex = new Color(i % 2 ? WHITE : TEAL), rows = Array.from({ length: 4 }, (_, a) => { const t = (i + a / 3) / 5; return Array.from({ length: 7 }, (_, b) => { const q = b / 3 - 1, slope = 7.84 * (2 * t - 1) / (LONG * 4); return j.vertex(V((t - 0.5) * 2 * LONG, dip(t) + 0.28 * q * q * sin(t * PI) - under * 0.07, q * half(t)), V(-slope, 1, -0.7 * q).normalize().multiplyScalar(under ? -1 : 1), hex); }); });
    for (let a = 0; a < 3; a++) for (let b = 0; b < 6; b++) { const [p, q, r, s] = [rows[a][b], rows[a][b + 1], rows[a + 1][b], rows[a + 1][b + 1]]; if (under) { j.triangle(p, r, q); j.triangle(q, r, s); } else { j.triangle(p, q, r); j.triangle(q, s, r); } } }
  for (const z of [-1, 1]) j.tube((t) => V((t - 0.5) * 2 * LONG, dip(t) + 0.28 * sin(t * PI) - 0.03, z * half(t)), () => 0.06, flat(CREAM), 16, 6); j.blob(V(-1.08, 1.2, 0), [0.38, 0.17, 0.5], flat(YELLOW), { n: 8, m: 12 });
});

/** Drijvende lelie: drie dikke bladen met een hap eruit, en één bloem. */
export const waterLily = () => make((j) => {
  for (const [x, z, r, a, hex] of [[0, 0, 1, 0.6, GREEN], [1.36, 0.6, 0.72, 2.4, shade(GREEN, 1.14)], [-0.86, 1.2, 0.6, 4.2, shade(GREEN, 0.9)]] as const) j.slab([[r * 0.24, 0], ...Array.from({ length: 19 }, (_, i) => { const b = 0.3 + i / 18 * (TAU - 0.6); return [cos(b) * r, sin(b) * r] as const; })], 0.12, hex, { x, y: 0.02, z, rx: -PI / 2, ry: a }, 0.05);
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; j.at({ y: 0.1, ry: a }, () => j.at({ x: 0.26, rz: 0.55 }, () => j.blob(V(0.08, 0.06, 0), [0.28, 0.09, 0.17], flat(0xffffff), { n: 6, m: 10 }))); } j.blob(V(0, 0.2, 0), [0.17, 0.14, 0.17], flat(YELLOW), { n: 6, m: 10 });
});
