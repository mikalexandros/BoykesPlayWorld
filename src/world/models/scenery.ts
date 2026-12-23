import { Color, type BufferGeometry } from 'three';
import { smoothstep } from '../../core/noise';
import { merge } from '../geo';
import { PAL } from '../palette';
import { blend, blossom, curl, GOLD, lathe, LIT, orb, petal, put, ring, scallop, skin, smooth, TAU, tube, type V3 } from './craft';

/** Blikvangers buiten het pad: vuurtoren, luchtballon, walvis, dolfijn, zandkasteel, schatkist, hangmat en waterlelie. */
const GOLDS = PAL.gold, { sin, cos, abs, PI } = Math;

/** Vuurtoren als een gedraaide zuurstok op een schelpenvoet. Het licht zit op LIGHT_Y. */
export const LIGHT_Y = 9.35;
export function lighthouse(): BufferGeometry {
  const c = new Color(), white = [PAL.shell, PAL.pearl, 0xffffff], red = [PAL.coral[0], PAL.coral[1], PAL.coral[2]];
  const wide = (y: number) => 1.0 + 0.75 * (1 - y) ** 1.8;
  const parts = [
    lathe([[3.1, -1], [3.0, 0.15], [2.55, 0.5], [2.0, 0.55], [1.7, 0.6]], [PAL.stone[1], PAL.shell, PAL.pearl], { seg: 40, rows: 8, lobes: 10, depth: 0.06 }),
    // Spiraalband: het rooster draait met de band mee, zodat de kleurgrens strak langs de hoekpunten loopt
    skin(56, 40, (u, y) => { const r = wide(y), a = (u - y * 1.7) * TAU; return [cos(a) * r, 0.4 + y * 7.6, sin(a) * r]; }, (u, y) => {
      const f = u * 2 % 1, k = f < 0.49 ? 1 : 0;
      return c.copy(blend(white, y)).lerp(blend(red, 0.35 + y * 0.5), k);
    }),
    lathe([[1.02, 7.8], [1.5, 8.15], [1.62, 8.4], [1.5, 8.5], [0.7, 8.5]], [PAL.mint[0], PAL.mint[1], PAL.pearl], { seg: 40, rows: 10, lobes: 12, depth: 0.08 }),
    ring(1.5, 0.055, GOLDS, { p: [0, 8.98, 0], seg: 40, sides: 6, kind: GOLD }),
    orb([PAL.gold[1], PAL.gold[2], 0xffffff], { n: 12, p: [0, LIGHT_Y, 0], s: [0.62, 0.74, 0.62], kind: LIT }),
    lathe([[1.5, 10.0], [1.42, 10.18], [0.95, 10.72], [0.4, 11.3], [0.12, 11.7]], [PAL.coral[0], PAL.coral[1], PAL.apricot[1], PAL.gold[2]], { seg: 48, rows: 12, lobes: 8, depth: 0.12, ribs: (v) => 1 - v }),
    orb(GOLDS, { n: 8, p: [0, 11.85, 0], s: 0.2, kind: GOLD }),
  ];
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; parts.push(tube([[cos(a) * 1.5, 8.45, sin(a) * 1.5], [cos(a) * 1.52, 8.7, sin(a) * 1.52], [cos(a) * 1.5, 8.98, sin(a) * 1.5]], 0.04, [PAL.pearl], { sides: 5, cap: 1 })); }
  for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * TAU; parts.push(tube([[cos(a) * 0.85, 8.5, sin(a) * 0.85], [cos(a) * 0.92, 9.3, sin(a) * 0.92], [cos(a) * 0.9, 10.1, sin(a) * 0.9]], 0.055, [PAL.pearl, 0xffffff], { sides: 5, cap: 1 })); }
  // Deur en patrijspoorten op de zuidkant
  parts.push(orb([PAL.lagoon[0], PAL.lagoon[1], PAL.mint[1]], { n: 10, p: [0, 1.2, 1.55], r: [-0.12, 0, 0], s: [0.46, 0.72, 0.12] }), ring(0.5, 0.09, GOLDS, { p: [0, 1.2, 1.56], r: [PI / 2 - 0.12, 0, 0], s: [1, 1, 1.45], seg: 28, sides: 7, kind: GOLD }));
  for (const [y, a] of [[3.5, -0.35], [5.3, 0.3], [6.9, -0.15]]) { const r = wide((y - 0.4) / 7.6); parts.push(put(merge([orb([PAL.lagoon[1], PAL.gold[2]], { n: 7, s: [0.24, 0.24, 0.08], kind: LIT * 0.8 }), ring(0.27, 0.065, [PAL.lagoon[1], PAL.pearl], { r: [PI / 2, 0, 0], seg: 20, sides: 6 })]), { p: [sin(a) * r, y, cos(a) * r], r: [0, a, 0] })); }
  for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.5; parts.push(blossom(0.34, i % 2 ? PAL.rose : [PAL.lilac[1], PAL.lilac[2], PAL.pearl], [PAL.gold[1], PAL.gold[2]], { p: [cos(a) * 2.35, 0.62, sin(a) * 2.35], r: [0.35, i, 0] })); }
  return merge(parts);
}

/** Luchtballon met bolle snoepbanen, een krans van bloesems en een gevlochten mandje. Onderkant mand op y = 0. */
export function balloon(): BufferGeometry {
  const gores = 12, c = new Color(), bands = [PAL.coral, PAL.gold, PAL.mint, PAL.sky, PAL.lilac, PAL.rose];
  const parts = [
    skin(gores * 5, 22, (u, v) => {
      const q = u * gores % 1, puff = sin(q * PI) ** 0.6, th = v * 2.62, r = sin(th) ** 0.86 * (th > 1.6 ? 1 - 0.1 * (th - 1.6) : 1) * 2.7 * (0.95 + 0.07 * puff);
      return [cos(u * TAU) * r, 5.4 + cos(th) * (th > 1.57 ? 3.4 : 2.65), sin(u * TAU) * r];
    }, (u, v) => { const i = Math.floor(u * gores); return c.copy(i % 2 ? blend([PAL.pearl, PAL.shell], v) : blend(bands[i / 2 % 6], 0.92 - v * 0.75)); }),
    ring(2.66, 0.11, GOLDS, { p: [0, 5.35, 0], seg: 48, sides: 6, kind: GOLD }),
    lathe([[1.36, 2.62], [1.3, 2.45], [1.12, 2.36], [1.05, 2.5]], [PAL.gold[1], PAL.gold[2]], { seg: 36, rows: 5, lobes: 12, depth: 0.12 }),
    skin(36, 10, (u, v) => { const th = v * PI / 2, r = sin(th) ** 0.55 * (0.72 + 0.1 * v) * (1 + 0.035 * sin(u * TAU * 12 + (Math.floor(v * 10) % 2) * PI)); return [cos(u * TAU) * r, 0.95 * v ** 2, sin(u * TAU) * r]; }, (_, v) => blend([PAL.wood[0], PAL.wood[1], PAL.wood[2]], 0.2 + v * 0.8)),
    ring(0.84, 0.11, [PAL.coral[0], PAL.coral[1], PAL.coral[2]], { p: [0, 0.97, 0], seg: 28, sides: 8 }), orb([PAL.wood[0], PAL.wood[1]], { n: 6, p: [0, 0.75, 0], s: [0.76, 0.08, 0.76] }),
    orb(GOLDS, { n: 7, p: [0, 8.12, 0], s: 0.2, kind: GOLD }),
  ];
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; parts.push(tube([[cos(a) * 0.82, 1, sin(a) * 0.82], [cos(a) * 0.95, 1.7, sin(a) * 0.95], [cos(a) * 1.22, 2.5, sin(a) * 1.22]], 0.028, [PAL.pearl], { sides: 4, cap: 0 })); }
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + 0.13; parts.push(put(blossom(0.34, i % 2 ? PAL.rose : [PAL.apricot[1], PAL.apricot[2], PAL.pearl], [PAL.gold[1], PAL.gold[2]], { r: [PI / 2, 0, 0], n: 3 }), { p: [sin(a) * 2.68, 5.35, cos(a) * 2.68], r: [0, a, 0] })); }
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.4; parts.push(orb([PAL.shell, PAL.pearl], { n: 6, p: [cos(a) * 0.98, 0.5, sin(a) * 0.98], s: [0.17, 0.24, 0.17] })); }
  return merge(parts);
}

/** Lijf van een zeedier: dikte langs de ruggengraat, buiklijn in een lichte tint. Neus naar +x. */
function body(len: number, high: (t: number) => number, wide: (t: number) => number, spine: (t: number) => number, back: readonly number[], belly: readonly number[], n = 30): BufferGeometry {
  const c = new Color();
  return skin(26, n, (u, v) => { const t = (1 - cos(v * PI)) / 2, a = u * TAU; return [len * (0.5 - t), spine(t) + sin(a) * high(t), cos(a) * wide(t)]; },
    (u, v) => { const y = sin(u * TAU); return c.copy(blend(back, 0.35 + y * 0.5)).lerp(blend(belly, 0.6 - y * 0.4), smoothstep(0.02, -0.2, y - 0.3 * smoothstep(0.35, 0.05, v))); });
}
/** Slaperig-vrolijk oog met glimlicht en blosje, gespiegeld aan beide zijden. */
const face = (x: number, y: number, z: number, s: number) => [-1, 1].flatMap((k) => [
  orb([PAL.plum], { n: 7, p: [x, y, z * k], s: [s, s * 1.15, s * 0.45] }), orb([0xffffff], { n: 4, p: [x + s * 0.3, y + s * 0.4, (z + s * 0.36) * k], s: s * 0.3 }),
  orb([PAL.rose[1], PAL.rose[2]], { n: 5, p: [x - s * 0.3, y - s * 1.5, (z + s * 0.12) * k], s: [s * 0.95, s * 0.55, s * 0.3] })]);

/** Mollige walvis: zwemt aan het oppervlak, y = 0 is de waterlijn. */
export function whale(): BufferGeometry {
  const spine = (t: number) => 0.2 - 0.35 * sin(t * PI) + 1.15 * smoothstep(0.62, 1, t) ** 1.3;
  const thick = (t: number) => 1.32 * (sin(PI * Math.min(1, t ** 0.62)) ** 0.62) * (1 - 0.35 * t);
  const parts = [body(6.0, (t) => thick(t) * 1.02, (t) => thick(t) * 1.12, spine, [PAL.peri[0], PAL.peri[1], PAL.sky[1]], [PAL.pearl, 0xffffff, PAL.shell]), ...face(1.45, 0.62, 1.14, 0.2)];
  // Staartvin en borstvinnen
  for (const s of [-1, 1]) {
    parts.push(petal(1.55, 0.5, [PAL.peri[0], PAL.peri[1], PAL.sky[1]], { n: 8, thick: 0.12, peak: 0.85, lift: 0.45, droop: -0.1, p: [-2.75, 1.27, 0], r: [0, PI - s * 0.95, 0.12] }));
    parts.push(petal(1.5, 0.42, [PAL.peri[0], PAL.peri[1], PAL.peri[2]], { n: 7, thick: 0.12, peak: 0.9, droop: 0.5, p: [0.9, -0.25, s * 1.15], r: [0, PI - s * 2.0, 0] }));
  }
  // Bloesem op de kop, pareltjes langs de rug en een spuitgat
  parts.push(blossom(0.46, PAL.rose, [PAL.gold[1], PAL.gold[2]], { p: [1.35, 1.08, 0.55], r: [0.45, 0.4, -0.2] }), tube(Array.from({ length: 11 }, (_, i) => { const a = (i / 10 - 0.5) * 1.7; return [1.45 + cos(a) * 1.36, 0.22 - 0.16 * cos(a), sin(a) * 1.36] as V3; }), 0.035, [PAL.peri[0]], { ref: [0, 1, 0], sides: 5, cap: 2 }));
  for (let i = 0; i < 5; i++) parts.push(orb([PAL.sky[2], PAL.pearl], { n: 5, p: [0.2 - i * 0.5, spine(0.47 + i * 0.076) + thick(0.47 + i * 0.076) * 1.0, 0], s: 0.13 - i * 0.014 }));
  parts.push(ring(0.16, 0.05, [PAL.peri[0], PAL.peri[1]], { p: [0.75, 1.14, 0], seg: 14, sides: 6 }));
  return merge(parts);
}

/** Fontein uit het spuitgat: gebogen waterstralen met druppels. Schaalt vanaf de onderkant. */
export function spout(): BufferGeometry {
  const parts = [tube([[0, 0, 0], [0, 0.7, 0], [0, 1.35, 0]], (t) => 0.13 - 0.03 * t, [PAL.lagoon[2], 0xffffff], { sides: 7 })];
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * TAU, x = cos(a), z = sin(a), h = 1.75 + (i % 3) * 0.16;
    parts.push(tube(smooth([[0, 1.2, 0], [x * 0.3, h, z * 0.3], [x * 0.75, h - 0.1, z * 0.75], [x * 0.98, h - 0.62, z * 0.98]], 9), (t) => 0.1 * (1 - t * 0.45), [PAL.lagoon[2], PAL.mint[2], 0xffffff], { sides: 6, cap: 2 }), orb([PAL.mint[2], 0xffffff], { n: 5, p: [x * 1.08, h - 0.98, z * 1.08], s: [0.1, 0.13, 0.1] }));
  }
  return merge(parts);
}

/** Dolfijn in een halve sprongbocht. Neus naar +x. */
export function dolphin(): BufferGeometry {
  const spine = (t: number) => 0.42 * sin(t * PI) - 0.1, thick = (t: number) => 0.36 * (sin(PI * Math.min(1, (0.06 + t * 0.94) ** 0.72)) ** 0.8), back = [PAL.lagoon[0], PAL.lagoon[1], PAL.lagoon[2]];
  const parts = [body(2.7, thick, (t) => thick(t) * 0.92, spine, back, [PAL.pearl, 0xffffff, PAL.shell], 24), orb([PAL.pearl, PAL.lagoon[1], PAL.lagoon[2]], { n: 8, p: [1.33, -0.12, 0], r: [0, 0, -0.25], s: [0.34, 0.11, 0.13] }), ...face(0.92, 0.06, 0.24, 0.055),
    petal(0.62, 0.2, back, { n: 7, thick: 0.05, peak: 0.95, droop: 0.12, p: [0.05, 0.6, 0], r: [PI / 2, 0, 2.2] })];
  for (const s of [-1, 1]) parts.push(petal(0.62, 0.17, back, { n: 6, thick: 0.05, droop: 0.2, p: [0.5, -0.02, s * 0.24], r: [0, PI - s * 2.1, -0.3] }), petal(0.66, 0.19, back, { n: 6, thick: 0.05, peak: 0.9, p: [-1.26, -0.08, 0], r: [0, PI - s * 0.8, 0.1] }));
  return merge(parts);
}

/** Zandkasteel: ronde torens met kantelen, schelpen en vlaggetjes, plus emmer en schep. */
export function sandcastle(): BufferGeometry {
  const sand = [0xd98e64, 0xf8c090, 0xffe6ba], parts = [lathe([[2.3, -0.3], [2.2, 0.08], [1.9, 0.3], [1.2, 0.36], [0, 0.4]], sand, { seg: 36, rows: 8, lobes: 7, depth: 0.05 })];
  const tower = (x: number, z: number, r: number, h: number, flag: readonly number[] | null) => {
    parts.push(lathe([[r * 1.1, 0.1], [r, 0.4], [r * 0.9, h - 0.1], [r * 1.14, h], [r * 1.14, h + 0.16], [r * 0.8, h + 0.18], [0, h + 0.1]], sand, { seg: 22, rows: 14, p: [x, 0, z] }));
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; parts.push(orb(sand.slice(1), { n: 5, p: [x + cos(a) * r * 0.98, h + 0.24, z + sin(a) * r * 0.98], s: [0.13, 0.15, 0.13] })); }
    if (!flag) return;
    parts.push(tube([[x, h, z], [x + 0.02, h + 0.6, z], [x, h + 1.15, z]], 0.03, [PAL.pearl], { sides: 5, cap: 1 }), petal(0.62, 0.2, flag, { n: 5, thick: 0.03, peak: 1.4, droop: 0.12, p: [x, h + 0.96, z], r: [PI / 2, 0, 0] }), orb(GOLDS, { n: 5, p: [x, h + 1.2, z], s: 0.065, kind: GOLD }));
  };
  tower(0, -0.35, 0.74, 1.75, [PAL.coral[0], PAL.coral[1], PAL.coral[2]]); tower(-1.15, 0.3, 0.46, 1.05, [PAL.lagoon[0], PAL.lagoon[1], PAL.mint[1]]); tower(1.15, 0.25, 0.46, 1.2, [PAL.lilac[0], PAL.lilac[1], PAL.lilac[2]]); tower(0.1, 1.05, 0.34, 0.6, null);
  parts.push(orb([PAL.plum, 0x7a4a6e], { n: 7, p: [0, 0.72, 0.36], s: [0.24, 0.36, 0.08] }), scallop(0.34, [PAL.pearl, PAL.rose[2]], [PAL.rose[1], PAL.rose[2]], { ribs: 5, seg: 25, rows: 4, p: [0, 1.22, 0.38], r: [-0.1, 0, 0] }));
  for (const [x, z, s] of [[-1.7, 0.9, 0.2], [0.75, 1.5, 0.17], [1.9, -0.3, 0.22]]) parts.push(orb([PAL.shell, 0xffffff], { n: 7, p: [x, 0.3, z], s }));
  // Emmer en schep
  parts.push(put(merge([lathe([[0.26, 0], [0.38, 0.62], [0.43, 0.66], [0.38, 0.7], [0.3, 0.2], [0, 0.1]], [PAL.sky[0], PAL.sky[1], PAL.sky[2]], { seg: 22, rows: 12 }), tube(Array.from({ length: 13 }, (_, i) => { const a = i / 12 * PI; return [cos(a) * 0.4, 0.62 + sin(a) * 0.4, 0] as V3; }), 0.03, [PAL.pearl], { sides: 5, cap: 1 })]), { p: [2.5, 0.05, 1.05], r: [0.12, 0.5, -0.1], s: 1.15 }),
    put(merge([tube([[0, 0.2, 0], [0, 0.65, 0], [0, 1.1, 0]], 0.05, [PAL.coral[1], PAL.coral[2]], { sides: 6 }), orb([PAL.coral[0], PAL.coral[1]], { n: 7, p: [0, 0.05, 0], s: [0.2, 0.3, 0.06] })]), { p: [-2.35, 0.1, 1.2], r: [0.2, 0.3, 0.28] }));
  return merge(parts);
}

/** Halfopen schatkist, half in het zand gezakt, met munten en edelstenen. */
export function treasure(): BufferGeometry {
  const wood = [PAL.wood[0], PAL.wood[1], PAL.wood[2]], box = (h: number, r: number, k: number, stops: readonly number[], o = {}) => skin(32, 12, (u, v) => {
    // Superellips: een kist met ronde hoeken
    const a = u * TAU, b = (v - 0.5) * PI, q = (x: number, e: number) => Math.sign(x) * abs(x) ** e, w = q(cos(b), 0.35); return [q(cos(a), 0.4) * w * k, q(sin(b), 0.45) * h, q(sin(a), 0.4) * w * r];
  }, (u, v) => blend(stops, v * 0.75 + 0.12 * sin(u * TAU * 8)), o);
  const parts = [box(0.42, 0.6, 1.0, wood, { p: [0, 0.35, 0] }), box(0.2, 0.62, 1.03, [PAL.coral[0], PAL.coral[1], PAL.coral[2]], { p: [0, 1.12, -0.55], r: [-1.05, 0, 0] })];
  for (const x of [-0.62, 0.62]) parts.push(box(0.45, 0.64, 0.09, GOLDS, { p: [x, 0.35, 0], kind: GOLD }), box(0.225, 0.65, 0.09, GOLDS, { p: [x, 1.12, -0.55], r: [-1.05, 0, 0], kind: GOLD }));
  parts.push(orb(GOLDS, { n: 7, p: [0, 0.5, 0.62], s: [0.16, 0.19, 0.07], kind: GOLD }));
  for (let i = 0; i < 17; i++) { const a = i * 2.4, d = 0.42 * Math.sqrt(i / 17); parts.push(orb(GOLDS, { n: 5, p: [cos(a) * d * 1.75, 0.86 - d * 0.22 + (i % 3) * 0.03, sin(a) * d], r: [0.3 * sin(i), i, 0.3 * cos(i * 2)], s: [0.19, 0.05, 0.19], kind: GOLD })); }
  for (const [x, y, z, s, f] of [[-0.35, 0.95, 0.12, 0.17, PAL.mint], [0.32, 0.97, 0.05, 0.19, PAL.lilac], [0.02, 0.95, 0.3, 0.14, PAL.rose], [1.35, 0.1, 0.5, 0.16, PAL.lagoon]] as const) parts.push(orb([f[0], f[1], f[2]], { n: 6, p: [x, y, z], s: [s, s * 1.15, s] }));
  for (const [x, z] of [[1.05, 0.85], [-1.2, 0.6], [0.5, 1.05]]) parts.push(orb(GOLDS, { n: 5, p: [x, 0.06, z], r: [0.2, 0, 0.15], s: [0.19, 0.05, 0.19], kind: GOLD }));
  return merge(parts);
}

/** Hangmat tussen twee kromstaven, met kussen en bloesems. Langs de x-as. */
export function hammock(): BufferGeometry {
  const c = new Color(), dip = (t: number) => 1.75 - 1.0 * (1 - (2 * t - 1) ** 2), half = 2.0, tones = [PAL.coral, PAL.gold, PAL.lagoon, PAL.rose];
  const cloth = skin(22, 26, (u, v) => {
    // Gesloten huid met dikte: bovenkant heen, onderkant terug
    const under = u > 0.5, q = (under ? 1 - u : u) * 4 - 1, t = v, w = 0.12 + 0.78 * sin(Math.min(1, Math.max(0, t)) * PI) ** 0.7;
    return [(t - 0.5) * 2 * half, dip(t) + 0.3 * q * q * sin(t * PI) - (under ? 0.07 : 0), q * w];
  }, (_, v) => { const f = v * 13, i = Math.floor(f); return c.copy(i % 2 ? blend([PAL.pearl, 0xffffff], 0.5) : blend(tones[(i / 2) % 4], 0.55)); });
  const parts = [cloth, orb([PAL.lilac[1], PAL.lilac[2], PAL.pearl], { n: 9, p: [-1.05, 1.24, 0], r: [0, 0, -0.55], s: [0.36, 0.17, 0.5] })];
  for (const s of [-1, 1]) {
    const post = curl(0.55, -0.4, 0.8, 0.2, 0.07, 14).map(([x, y]) => [s * (half + 0.42 + x), 2.55 + y, 0] as V3);
    parts.push(tube([...smooth([[s * (half + 0.75), -0.3, 0], [s * (half + 0.5), 1.0, 0], [s * (half + 0.4), 2.1, 0], [s * (half + 0.42), 2.55, 0]], 10), ...post.slice(1)], (t) => 0.13 - 0.07 * t, [PAL.mint[0], PAL.mint[1], PAL.mint[2], PAL.pearl], { sides: 8 }));
    for (let k = -1; k <= 1; k++) parts.push(tube([[s * (half - 0.02), dip(0) + 0.0, k * 0.1], [s * (half + 0.2), dip(0) + 0.12, k * 0.05], [s * (half + 0.44), dip(0) + 0.32, 0]], 0.026, [PAL.shell], { sides: 4, cap: 1 }));
    parts.push(blossom(0.3, PAL.rose, [PAL.gold[1], PAL.gold[2]], { p: [s * (half + 0.42), 2.1, 0.14], r: [1.1, 0, 0] }), blossom(0.2, [PAL.lilac[1], PAL.lilac[2], PAL.pearl], [PAL.gold[1], PAL.gold[2]], { p: [s * (half + 0.3), 1.82, 0.13], r: [1.2, 0, 0.3] }), orb([PAL.leaf[0], PAL.moss[1], PAL.moss[2]], { n: 7, p: [s * (half + 0.72), 0.04, 0.05], s: [0.42, 0.24, 0.38] }));
  }
  return merge(parts);
}

/** Drijvende lelie: drie ronde bladen met een parelrand en een open lotus. */
export function waterLily(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  for (const [x, z, s, a] of [[0, 0, 1.0, 0.6], [1.35, 0.55, 0.72, 2.4], [-0.85, 1.15, 0.6, 4.2]]) parts.push(skin(30, 6, (u, v) => {
    // Hap uit het blad: de rand trekt daar naar het hart toe
    const b = u * TAU, back = v > 0.5, q = (back ? 1 - v : v) * 2, r = s * q * (1 - 0.72 * Math.exp(-((Math.min(u, 1 - u) * 13) ** 2))); return [cos(b + a) * r, (back ? -0.03 : 0.05) + 0.07 * q ** 4 * s, sin(b + a) * r];
  }, (_, v) => blend([PAL.mint[0], PAL.leaf[1], PAL.moss[1], PAL.mint[2]], Math.min(v, 1 - v) * 2), { p: [x, 0, z] }));
  for (const [n, len, lift, tones] of [[8, 0.62, 0.12, PAL.rose], [6, 0.5, 0.36, [PAL.rose[1], PAL.rose[2], PAL.pearl]]] as const) for (let i = 0; i < n; i++) parts.push(petal(len, len * 0.3, tones, { n: 5, thick: 0.05, peak: 0.95, lift, cup: 0.08, p: [0, 0.1, 0], r: [0, (i + (n === 6 ? 0.5 : 0)) / n * TAU, 0.18] }));
  parts.push(orb([PAL.gold[1], PAL.gold[2]], { n: 6, p: [0, 0.26, 0], s: [0.15, 0.12, 0.15] }));
  return merge(parts);
}
