import { BoxGeometry, BufferGeometry, CapsuleGeometry, ConeGeometry, CylinderGeometry, IcosahedronGeometry, LatheGeometry, OctahedronGeometry, SphereGeometry, TorusGeometry, Vector2 } from 'three';
import { leaf, merge, part } from './geo';

/** Handgemaakte modellen van de archipel. Eenheid: een vakje is ±3 breed, een personage ±1,8 hoog. */
const ball = (d = 2) => new IcosahedronGeometry(1, d);
const TAU = Math.PI * 2;

export { palm, bananaPlant, fern, hibiscus, rock, grassTuft, mushroom, crystal, starfish } from './flora';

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
