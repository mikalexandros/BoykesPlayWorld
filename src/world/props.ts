import { BoxGeometry, BufferGeometry, CapsuleGeometry, Color, ConeGeometry, CylinderGeometry, IcosahedronGeometry, LatheGeometry, OctahedronGeometry, SphereGeometry, TorusGeometry, Vector2 } from 'three';
import { makeRandom } from '../core/rng';
import { leaf, merge, part } from './geo';

/** Handgemaakte modellen van de archipel. Eenheid: een vakje is ±3 breed, een personage ±1,8 hoog. */
const ball = (d = 2) => new IcosahedronGeometry(1, d);
const TAU = Math.PI * 2;
const lerpHex = (a: number, b: number, t: number) => new Color(a).lerp(new Color(b), t).getHex();

export function palm(height: number, lean: number, seed: number): BufferGeometry {
  const r = makeRandom(seed), parts: BufferGeometry[] = [], rings = Math.round(height * 1.7);
  const at = (t: number): [number, number] => [lean * t * t, height * t];
  for (let i = 0; i < rings; i++) {
    const t = i / rings, [x, y] = at(t), [x2, y2] = at((i + 1) / rings), rad = 0.33 - 0.15 * t + (i === 0 ? 0.14 : 0), len = Math.hypot(x2 - x, y2 - y);
    const ring = part(new CylinderGeometry(rad * 1.14, rad * 0.94, len * 1.3, 10), 0x8a5638, i % 2 ? 0xcf9560 : 0xbd8250, { r: [(r() - 0.5) * 0.06, r() * 3, 0] });
    parts.push(part(ring, 0, 0, { p: [(x + x2) / 2, (y + y2) / 2, 0], r: [0, 0, -Math.atan2(x2 - x, y2 - y)], sway: 0.05 * t * t, keepColor: true }));
  }
  const [tx, ty] = at(1), n = 9;
  for (let i = 0; i < n; i++) {
    const up = i % 3 === 0;
    parts.push(leaf({ at: [tx, ty, 0], yaw: i / n * TAU + r() * 0.35, length: up ? 2.6 : 3.3 + r() * 0.7, width: 0.62, droop: up ? 0.7 : 2.1 + r() * 0.8, rise: up ? 1.5 : 0.95,
      teeth: 0.5, segments: 13, base: 0x1f7f45, tip: up ? 0xb7e04a : 0x74c83f, sway: 0.3 }));
  }
  for (let i = 0; i < 3; i++) parts.push(part(ball(), 0x5a2f22, 0x9a5d34, { p: [tx + Math.cos(i * 2.1) * 0.3, ty - 0.18, Math.sin(i * 2.1) * 0.3], s: 0.23, sway: 0.05 }));
  return merge(parts);
}

export function jungleTree(seed: number): BufferGeometry {
  const r = makeRandom(seed), parts: BufferGeometry[] = [];
  parts.push(part(new CylinderGeometry(0.32, 0.62, 4.4, 10, 5), 0x5d3a33, 0x9a6848, { p: [0, 2.1, 0], wob: 0.22, seed }));
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * TAU + r();
    parts.push(part(new ConeGeometry(0.26, 1.7, 7), 0x5d3a33, 0x7d5140, { p: [Math.cos(a) * 0.55, 0.45, Math.sin(a) * 0.55], r: [Math.sin(a) * 0.75, 0, -Math.cos(a) * -0.75] }));
  }
  const crown: [number, number, number, number][] = [[0, 5.1, 0, 1.75], [1.35, 4.5, 0.3, 1.2], [-1.3, 4.6, 0.4, 1.3], [0.2, 4.4, 1.25, 1.1], [-0.2, 4.7, -1.2, 1.25], [0.3, 6.2, -0.1, 1.05]];
  for (const [x, y, z, s] of crown) parts.push(part(ball(3), 0x17694a, 0x7acb45, { p: [x, y, z], s: [s * 1.15, s * 0.78, s * 1.15], wob: 0.24, freq: 2.1, seed: seed + x, sway: 0.09 }));
  // Lianen en bloesem
  for (let i = 0; i < 5; i++) {
    const a = r() * TAU, len = 1.2 + r() * 1.4;
    parts.push(part(new CylinderGeometry(0.035, 0.05, len, 5), 0x9bd14b, 0x2c8a48, { p: [Math.cos(a) * 1.7, 4.3 - len / 2, Math.sin(a) * 1.7], sway: 0.16 }));
    parts.push(part(ball(1), 0xf0437e, 0xff9cba, { p: [Math.cos(a + 1) * 1.6, 5.1 + r() * 0.7, Math.sin(a + 1) * 1.6], s: 0.17, sway: 0.09 }));
  }
  return merge(parts);
}

export function bananaPlant(seed: number): BufferGeometry {
  const r = makeRandom(seed), parts = [part(new CylinderGeometry(0.12, 0.2, 1.5, 7), 0x6d8a3c, 0xa9c955, { p: [0, 0.7, 0] })];
  for (let i = 0; i < 7; i++) parts.push(leaf({ at: [0, 1.35, 0], yaw: i / 7 * TAU + r() * 0.5, length: 1.7 + r() * 0.8, width: 0.42, droop: 0.9 + r(), rise: 1.3, fold: 0.3, base: 0x2c8f47, tip: 0xa6dc4c, sway: 0.2 }));
  return merge(parts);
}

export function fern(seed: number): BufferGeometry {
  const r = makeRandom(seed);
  return merge(Array.from({ length: 8 }, (_, i) => leaf({ yaw: i / 8 * TAU + r() * 0.5, length: 0.9 + r() * 0.5, width: 0.2, droop: 0.35 + r() * 0.35, rise: 0.75, teeth: 0.55, segments: 11, base: 0x1d7a4c, tip: 0x8fd64a, sway: 0.12 })));
}

export function hibiscus(petal: number, tip: number, seed: number): BufferGeometry {
  const r = makeRandom(seed), parts: BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) parts.push(part(ball(2), 0x1f7a48, 0x56b548, { p: [Math.cos(i * 1.7) * 0.42, 0.32 + r() * 0.15, Math.sin(i * 1.7) * 0.4], s: [0.52, 0.42, 0.5], wob: 0.2, freq: 3, seed: seed + i, sway: 0.03 }));
  for (let k = 0; k < 4; k++) {
    const a = k * 1.65 + 0.4, x = Math.cos(a) * 0.48, z = Math.sin(a) * 0.48 + 0.12, y = 0.66 + r() * 0.15;
    for (let i = 0; i < 5; i++) parts.push(leaf({ at: [x, y, z], yaw: i / 5 * TAU, length: 0.3, width: 0.13, droop: 0.04, rise: 0.16, segments: 4, base: tip, tip: petal, sway: 0.03 }));
    parts.push(part(new CapsuleGeometry(0.028, 0.16, 2, 5), 0xffc23d, 0xffe27a, { p: [x, y + 0.12, z] }));
  }
  return merge(parts);
}

export const rock = (seed: number, dark = 0x7d5a5c, light = 0xd9a583) =>
  part(ball(3), dark, light, { p: [0, 0.35, 0], s: [1, 0.72, 0.86], wob: 0.42, freq: 1.25, seed });

export const grassTuft = (seed: number) => {
  const r = makeRandom(seed);
  return merge(Array.from({ length: 6 }, (_, i) => leaf({ yaw: i * 1.05 + r(), length: 0.28 + r() * 0.2, width: 0.06, droop: 0.05, rise: 0.5 + r() * 0.25, segments: 3, base: 0x4f9e45, tip: 0xd3ea6b, sway: 0.1 })));
};

export function mushroom(cap: number, capTop: number): BufferGeometry {
  const prof = [[0, 0.62], [0.3, 0.58], [0.48, 0.42], [0.5, 0.3], [0.4, 0.27], [0.12, 0.32]].map(([x, y]) => new Vector2(x, y));
  const parts = [part(new CylinderGeometry(0.1, 0.16, 0.8, 8), 0xf0dcc0, 0xfff4dc, { p: [0, 0.4, 0] }), part(new LatheGeometry(prof, 14), cap, capTop, { p: [0, 0.4, 0] })];
  for (let i = 0; i < 5; i++) parts.push(part(ball(1), 0xfff4dc, 0xffffff, { p: [Math.cos(i * 1.3) * 0.3, 0.92 - (i % 2) * 0.06, Math.sin(i * 1.3) * 0.3], s: [0.07, 0.04, 0.07] }));
  return merge(parts);
}

export function crystal(lo: number, hi: number, seed: number): BufferGeometry {
  const r = makeRandom(seed);
  return merge(Array.from({ length: 5 }, (_, i) => {
    const h = i === 0 ? 1.7 : 0.6 + r() * 0.8, a = i * 1.5;
    return part(new CylinderGeometry(0, 0.26, 1, 6).translate(0, 0.5, 0), hi, lerpHex(hi, 0xffffff, 0.55), { sharp: true, p: [i ? Math.cos(a) * 0.32 : 0, -0.1, i ? Math.sin(a) * 0.32 : 0], r: [i ? Math.sin(a) * 0.5 : 0, r() * 3, i ? -Math.cos(a) * 0.5 : 0], s: [0.8, h, 0.8] });
  }).concat(part(ball(1), lo, lo, { s: [0.5, 0.18, 0.5] })));
}

export function starfish(): BufferGeometry {
  return merge([...Array.from({ length: 5 }, (_, i) => part(new ConeGeometry(0.13, 0.42, 6), 0xff6b4a, 0xffa066, { p: [Math.cos(i * TAU / 5) * 0.2, 0.05, Math.sin(i * TAU / 5) * 0.2], r: [Math.PI / 2, 0, i * TAU / 5 - Math.PI / 2, ], s: [1, 1, 0.5] })), part(ball(1), 0xff6b4a, 0xffc29a, { p: [0, 0.06, 0], s: [0.17, 0.09, 0.17] })]);
}

export function parasol(a: number, b: number): BufferGeometry {
  const parts = [part(new CylinderGeometry(0.06, 0.07, 3, 7), 0xb57848, 0xe0b078, { p: [0, 1.5, 0] })];
  for (let i = 0; i < 8; i++) parts.push(part(new ConeGeometry(1.7, 0.75, 4, 3, true, i / 8 * TAU, TAU / 8), i % 2 ? a : b, i % 2 ? a : b, { p: [0, 2.95, 0], sway: 0.02 }));
  parts.push(part(ball(1), 0xffb32c, 0xffdf7a, { p: [0, 3.4, 0], s: 0.13 }), part(new BoxGeometry(1.1, 0.08, 2.1, 2, 1, 3), a, b, { p: [1.7, 0.06, 0.3], r: [0, 0.3, 0], wob: 0.05 }));
  return merge(parts);
}

export function lantern(): BufferGeometry {
  return merge([part(new CylinderGeometry(0.07, 0.1, 2, 7), 0x6b4234, 0xa87048, { p: [0, 1, 0], wob: 0.06 }), part(new CylinderGeometry(0.05, 0.05, 0.8, 6), 0x8a5a3e, 0xa87048, { p: [0.3, 1.95, 0], r: [0, 0, Math.PI / 2] }),
    part(ball(2), 0xff8a3c, 0xffe28a, { p: [0.6, 1.55, 0], s: [0.22, 0.27, 0.22] }), part(new CylinderGeometry(0.1, 0.24, 0.13, 8), 0x4a2f4f, 0x6b4568, { p: [0.6, 1.83, 0] })]);
}

/** Vakje: gedraaide steen met een opstaande, licht onregelmatige rand. Wit gekleurd, tint per instantie. */
export function tileStone(): BufferGeometry {
  const prof = [[0, 0.2], [0.98, 0.2], [1.06, 0.29], [1.27, 0.31], [1.42, 0.21], [1.48, 0], [1.36, -0.28]].map(([x, y]) => new Vector2(x, y));
  const g = part(new LatheGeometry(prof, 36), 0xffffff, 0xffffff, { wob: 0.035, freq: 2.3 });
  const p = g.attributes.position, c = g.attributes.color;
  for (let i = 0; i < p.count; i++) {
    const r = Math.hypot(p.getX(i), p.getZ(i));
    if (r > 1.03) { const k = r > 1.44 ? 0.62 : 1; c.setXYZ(i, 1 * k, 0.93 * k, 0.78 * k); }
  }
  return g;
}
/** Gekleurd hart van een vakje: hier komt de instantiekleur op. */
export const tileHeart = () => part(new CylinderGeometry(0.98, 1.0, 0.1, 30, 1), 0xe4e4e4, 0xffffff, { p: [0, 0.2, 0], wob: 0.03 });

/** Pijlpunt als reliëf op stroming- en glibbervakjes. */
export const chevron = () => merge([-1, 1].map((s) => part(new BoxGeometry(0.17, 0.09, 0.62), 0xfff4dc, 0xffffff, { p: [0, 0.29, s * 0.21], r: [0, s * -0.85 + Math.PI / 2 * 0, 0], sharp: true })));

export const plank = () => merge([
  part(new BoxGeometry(0.52, 0.13, 3.2, 1, 1, 6), 0xc9c0b8, 0xffffff, { wob: 0.06, freq: 1.1 }),
  ...[-1.25, 1.25].map((z) => part(ball(1), 0x6a5a66, 0x8a7a80, { p: [0, 0.07, z], s: [0.06, 0.035, 0.06] })),
]);
export const post = () => merge([part(new CylinderGeometry(0.13, 0.17, 1, 7, 1).translate(0, -0.5, 0), 0x6b4234, 0xb57848), part(new TorusGeometry(0.16, 0.045, 5, 9), 0xfff0c8, 0xffe0a0, { p: [0, -0.02, 0], r: [Math.PI / 2, 0, 0], s: [1, 1, 1] })]);

export function tikiTotem(seed: number): BufferGeometry {
  const parts: BufferGeometry[] = [], colors = [[0xc4553c, 0xff8a5c], [0x1c8f86, 0x4fd0ba], [0xd9922b, 0xffd061]];
  for (let k = 0; k < 3; k++) {
    const [lo, hi] = colors[(k + seed) % 3], y = 0.75 + k * 1.45, w = 0.86 - k * 0.1;
    parts.push(part(new CylinderGeometry(w, w * 0.92, 1.4, 10, 3), lo, hi, { p: [0, y, 0], wob: 0.1, seed: k }));
    for (const s of [-1, 1]) {
      parts.push(part(ball(2), 0xffecc4, 0xfffaf0, { p: [s * w * 0.4, y + 0.24, w * 0.82], s: [0.24, 0.27, 0.16] }), part(ball(1), 0x2b1b4d, 0x2b1b4d, { p: [s * w * 0.38, y + 0.2, w * 0.98], s: [0.1, 0.13, 0.07] }));
      parts.push(part(new CapsuleGeometry(0.08, 0.3, 3, 6), lo, lo, { p: [s * w * 0.42, y + 0.56, w * 0.8], r: [0, 0, Math.PI / 2 - s * 0.35] }));
    }
    parts.push(part(new BoxGeometry(w * 1.1, 0.28, 0.2, 4, 1, 1), 0x3a1f3f, 0x3a1f3f, { p: [0, y - 0.36, w * 0.8], wob: 0.05 }));
    for (let i = -1; i <= 1; i++) parts.push(part(new BoxGeometry(0.17, 0.18, 0.12), 0xfff4dc, 0xffffff, { p: [i * 0.27 * w, y - 0.3, w * 0.92], sharp: true }));
  }
  for (let i = 0; i < 7; i++) parts.push(leaf({ at: [0, 4.3, 0], yaw: i / 7 * TAU, length: 1.15, width: 0.24, droop: 0.4, rise: 1.0, base: 0x1f7f45, tip: 0xa6dc4c, sway: 0.08 }));
  return merge(parts);
}

export function beachHut(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  for (const [x, z] of [[-1.7, -1.3], [1.7, -1.3], [-1.7, 1.3], [1.7, 1.3]]) parts.push(part(new CylinderGeometry(0.13, 0.18, 3.6, 7), 0x7a4a34, 0xc78d58, { p: [x, 1.6, z], wob: 0.08 }));
  parts.push(part(new BoxGeometry(4.2, 0.25, 3.4, 5, 1, 4), 0xa87048, 0xe0b078, { p: [0, 0.65, 0], wob: 0.06 }), part(new BoxGeometry(3.7, 1.9, 0.18, 6, 3, 1), 0x1c8f86, 0x4fd0ba, { p: [0, 1.7, -1.25], wob: 0.06 }),
    part(new BoxGeometry(3.6, 0.9, 0.3, 6, 2, 1), 0xe0563f, 0xff8f5e, { p: [0, 1.15, 1.35], wob: 0.05 }), part(new BoxGeometry(4.1, 0.16, 0.75, 6, 1, 1), 0xe0b078, 0xffd9a0, { p: [0, 1.65, 1.5], wob: 0.05 }));
  // Rieten dak in lagen
  for (let k = 0; k < 4; k++) for (let i = 0; i < 18; i++) {
    const a = i / 18 * TAU + k * 0.17, rad = 0.35 + k * 0.62;
    parts.push(leaf({ at: [Math.cos(a) * rad, 5.1 - k * 0.52, -Math.sin(a) * rad * 0.85], yaw: a, length: 1.25, width: 0.34, droop: 0.95, segments: 4, base: 0xf3c766, tip: 0xc98a3c, sway: 0.03 }));
  }
  parts.push(part(ball(1), 0xf0437e, 0xff9cba, { p: [0, 5.2, 0], s: 0.24 }));
  for (const [i, c] of [0xffb32c, 0xf0437e, 0x35b8c9].entries()) parts.push(part(new CapsuleGeometry(0.34, 1.7, 4, 10), c, 0xfff4dc, { p: [2.5 + i * 0.35, 1.25, 0.9 - i * 0.75], r: [0.12, 0.4, -0.16], s: [1, 1, 0.22] }));
  return merge(parts);
}

export function boat(): BufferGeometry {
  const hull = new SphereGeometry(1, 18, 10, 0, TAU, Math.PI / 2, Math.PI / 2);
  const parts = [part(hull, 0xc4412f, 0xff7a52, { s: [2.3, 0.95, 0.95], p: [0, 0.7, 0] }), part(new TorusGeometry(1, 0.075, 6, 30), 0xffe9bd, 0xfffaf0, { r: [Math.PI / 2, 0, 0], s: [2.3, 0.95, 1.6], p: [0, 0.72, 0] }),
    part(new CylinderGeometry(1, 1, 0.08, 20), 0xb57848, 0xe0b078, { s: [2.1, 1, 0.85], p: [0, 0.45, 0] }), part(new CylinderGeometry(0.07, 0.1, 3.8, 7), 0x7a4a34, 0xc78d58, { p: [0.2, 2.4, 0] })];
  const sail = new ConeGeometry(1.5, 3, 3, 4).scale(1, 1, 0.06);
  parts.push(part(sail, 0xffb32c, 0xfff4dc, { p: [-0.55, 2.7, 0], sway: 0.04 }));
  return merge(parts);
}

/** Finishpoort: gestapelde stenen met slingers, plus de grote gouden kokosnoot op een sokkel. */
export function finishGate(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    for (let k = 0; k < 5; k++) parts.push(part(new BoxGeometry(1.7 - k * 0.1, 1.15, 1.7 - k * 0.1, 3, 2, 3), k % 2 ? 0xc99a6b : 0xb07f5c, k % 2 ? 0xffe0aa : 0xf2c78e, { p: [s * 4.2, 0.5 + k * 1.12, 0], r: [0, k * 0.14 * s, 0], wob: 0.13, seed: k + s }));
    parts.push(part(new CylinderGeometry(0.75, 0.4, 0.6, 9), 0x6b4568, 0x9a6a90, { p: [s * 4.2, 6.3, 0] }));
    for (let i = 0; i < 5; i++) parts.push(leaf({ at: [s * 4.2, 6.4, 0], yaw: i * 1.26, length: 0.35, width: 0.24, droop: -0.5, rise: 1.2, segments: 5, base: 0xff5a2c, tip: 0xffe066, sway: 0.22 }));
  }
  parts.push(part(new BoxGeometry(11, 1.1, 1.3, 14, 2, 2), 0xb8493a, 0xff8a5c, { p: [0, 5.55, 0], wob: 0.12 }));
  for (let i = 0; i < 11; i++) parts.push(part(new ConeGeometry(0.42, 0.85, 3), [0xffb32c, 0x35b8c9, 0xf0437e, 0xfff4dc][i % 4], [0xffb32c, 0x35b8c9, 0xf0437e, 0xfff4dc][i % 4], { p: [-3 + i * 0.6, 4.55 - Math.sin((i + 0.5) / 11 * Math.PI) * 0.55, 0.62], r: [Math.PI, 0, 0], s: [0.7, 1, 0.15], sway: 0.06 }));
  return merge(parts);
}

export function goldenCoconut(): BufferGeometry {
  const parts = [part(ball(4), 0xe08a12, 0xffe87a, { p: [0, 1.5, 0], s: [1.25, 1.35, 1.25], wob: 0.05 })];
  for (const [x, y] of [[-0.36, 1.85], [0.36, 1.85], [0, 1.35]]) parts.push(part(ball(2), 0x8a4a10, 0xa85c14, { p: [x, y, 1.12], s: [0.18, 0.2, 0.14] }));
  for (let i = 0; i < 8; i++) parts.push(leaf({ at: [0, 2.7, 0], yaw: i / 8 * TAU, length: 1.3, width: 0.26, droop: 0.8, rise: 0.9, base: 0xffb32c, tip: 0xfff2a0 }));
  return merge(parts);
}
export const pedestal = () => merge([3.4, 2.6, 1.8].map((w, i) => part(new CylinderGeometry(w * 0.94, w, 0.75, 8, 1), i % 2 ? 0x1c8f86 : 0xb07f5c, i % 2 ? 0x55d6bf : 0xffe0aa, { p: [0, 0.35 + i * 0.72, 0], wob: 0.1, seed: i, sharp: false })));

export const gem = () => part(new OctahedronGeometry(1, 0), 0xffffff, 0xffffff, { sharp: true });
