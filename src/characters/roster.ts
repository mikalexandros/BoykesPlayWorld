import { BoxGeometry, BufferGeometry, CapsuleGeometry, ConeGeometry, CylinderGeometry, IcosahedronGeometry, SphereGeometry, TorusGeometry } from 'three';
import { leaf, merge, part } from '../world/geo';

/** Bouwplan van een personage. Een nieuw personage toevoegen = één object in ROSTER. */
export interface CharacterDef {
  id: string; name: string; title: string; bio: string;
  /** Hoofdkleur voor UI en vakjesaccenten. */
  color: string;
  body: () => BufferGeometry[];
  eyes: { x: number; y: number; z: number; size: number } ;
  arm: { x: number; y: number; z: number; build: () => BufferGeometry };
  feet: number;
}

const ball = (d = 3) => new IcosahedronGeometry(1, d);
const TAU = Math.PI * 2;
const mitt = (lo: number, hi: number, hand = hi) => () => merge([
  part(new CapsuleGeometry(0.1, 0.3, 4, 8), hi, lo, { p: [0, -0.2, 0] }), part(ball(2), hand, hand, { p: [0, -0.44, 0.02], s: [0.15, 0.16, 0.15] })]);
const smile = (y: number, z: number, w = 0.16) => part(new TorusGeometry(w, 0.035, 6, 12, Math.PI), 0x3a1730, 0x3a1730, { p: [0, y, z], r: [0.1, 0, Math.PI] });
const cheeks = (x: number, y: number, z: number, c = 0xff7f8f) => [-1, 1].map((s) => part(ball(1), c, c, { p: [s * x, y, z], r: [0, s * 0.5, 0], s: [0.11, 0.075, 0.04] }));

export const ROSTER: CharacterDef[] = [
  {
    id: 'kokko', name: 'Kokko', title: 'De harde noot', bio: 'Viel uit de hoogste palm en heeft er sindsdien niet meer mee gelachen. Nou ja, tien seconden.', color: '#d9763a',
    eyes: { x: 0.21, y: 0.98, z: 0.58, size: 0.125 }, feet: 0x5a2f22,
    arm: { x: 0.68, y: 0.85, z: 0.05, build: mitt(0x7a4630, 0x9a5d3a) },
    body: () => [
      part(ball(4), 0x6b3a28, 0xa9683c, { p: [0, 0.9, 0], s: [0.72, 0.74, 0.68], wob: 0.05, freq: 5 }),
      part(ball(), 0xf6d3a0, 0xffecca, { p: [0, 0.86, 0.2], s: [0.55, 0.5, 0.5] }),
      ...Array.from({ length: 7 }, (_, i) => leaf({ at: [0, 1.55, 0], yaw: i / 7 * TAU + 0.3, length: 0.62, width: 0.15, droop: 0.32, rise: 0.42, teeth: 0.4, base: 0x1f8f4a, tip: 0xa8e04c })),
      part(new TorusGeometry(0.5, 0.11, 8, 22), 0xd62f4b, 0xff5f6a, { p: [0, 0.38, 0], r: [Math.PI / 2, 0, 0] }),
      part(new ConeGeometry(0.17, 0.42, 4), 0xff5f6a, 0xd62f4b, { p: [0.36, 0.28, 0.42], r: [0.2, 0, 0.5], s: [1, 1, 0.4] }),
      smile(0.76, 0.68), ...cheeks(0.36, 0.8, 0.59),
    ],
  },
  {
    id: 'tuka', name: 'Tuka', title: 'Snavel op scherp', bio: 'Weet altijd de kortste route, en vertelt dat ook. Aan iedereen. De hele tijd.', color: '#2f5fd0',
    eyes: { x: 0.24, y: 1.34, z: 0.42, size: 0.12 }, feet: 0xff9a2c,
    arm: { x: 0.56, y: 0.98, z: -0.05, build: () => merge([0, 1, 2].map((i) => part(new CapsuleGeometry(0.11, 0.5 - i * 0.1, 4, 8), 0x1a2f7a, 0x3f7af0, { p: [0, -0.28 + i * 0.03, -i * 0.12], r: [i * 0.22, 0, 0], s: [0.55, 1, 1] }))) },
    body: () => [
      part(ball(4), 0x1a2a6c, 0x3a6be0, { p: [0, 0.78, 0], s: [0.58, 0.68, 0.56] }), part(ball(4), 0x2c55c4, 0x4a86f5, { p: [0, 1.28, 0.02], s: [0.47, 0.44, 0.45] }),
      part(ball(), 0xffe9bd, 0xffffff, { p: [0, 0.86, 0.2], s: [0.43, 0.52, 0.42] }),
      ...[-1, 1].map((s) => part(ball(2), 0x6fe0e8, 0xb8f7f2, { p: [s * 0.23, 1.33, 0.3], s: [0.19, 0.2, 0.14] })),
      part(ball(), 0xff7a1f, 0xffc42e, { p: [0, 1.24, 0.72], r: [0.22, 0, 0], s: [0.2, 0.21, 0.5] }), part(ball(2), 0x2b1b4d, 0x3d2a66, { p: [0, 1.12, 1.12], s: [0.12, 0.13, 0.14] }),
      part(ball(2), 0xe0402f, 0xff6b4a, { p: [0, 1.11, 0.62], r: [0.26, 0, 0], s: [0.15, 0.09, 0.4] }),
      ...[-0.3, 0, 0.3].map((a, i) => leaf({ at: [0, 1.66, -0.05], yaw: Math.PI / 2 + a * 2, length: 0.45, width: 0.09, droop: -0.1, rise: 0.4, segments: 5, base: 0xf0437e, tip: i === 1 ? 0xffb32c : 0xff8fb0 })),
      ...[-0.2, 0, 0.2].map((a, i) => part(new CapsuleGeometry(0.1, 0.5, 4, 8), [0xf0437e, 0xffb32c, 0x35c9b9][i], 0x1a2a6c, { p: [a, 0.45, -0.68], r: [-1.0, a, 0], s: [1, 1, 0.45] })),
    ],
  },
  {
    id: 'krabbel', name: 'Krabbel', title: 'Kapitein Zijwaarts', bio: 'Loopt principieel zijwaarts, behalve als er iets te winnen valt.', color: '#ef4a3c',
    eyes: { x: 0.27, y: 1.36, z: 0.24, size: 0.12 }, feet: 0xc4332c,
    arm: { x: 0.8, y: 0.72, z: 0.15, build: () => merge([part(new CapsuleGeometry(0.09, 0.22, 3, 8), 0xc4332c, 0xff6b4a, { p: [0, -0.08, 0.02] }), part(ball(), 0xd63a30, 0xff8060, { p: [0, -0.36, 0.1], s: [0.24, 0.3, 0.2] }),
      ...[-1, 1].map((s) => part(new ConeGeometry(0.13, 0.42, 7), 0xffd0a8, 0xff6b4a, { p: [s * 0.13, -0.66, 0.14], r: [Math.PI, 0, s * 0.28], s: [1, 1, 0.8] }))]) },
    body: () => [
      part(ball(4), 0xc22f2b, 0xff7050, { p: [0, 0.68, 0], s: [0.86, 0.52, 0.62], wob: 0.04 }), part(ball(), 0xffc79a, 0xffe6c8, { p: [0, 0.56, 0.14], s: [0.7, 0.36, 0.52] }),
      ...[-1, 1].flatMap((s) => [
        part(new CylinderGeometry(0.08, 0.1, 0.4, 8), 0xd63a30, 0xff7050, { p: [s * 0.27, 1.14, 0.12] }), part(ball(2), 0xffffff, 0xffffff, { p: [s * 0.27, 1.36, 0.12], s: 0.2 }),
        ...[0, 1, 2].map((i) => part(new CapsuleGeometry(0.075, 0.42, 3, 7), 0x9c2430, 0xe04a3c, { p: [s * (0.82 + (i === 1 ? 0.08 : 0)), 0.28, 0.25 - i * 0.28], r: [0, 0, s * 0.75] }))]),
      part(new CylinderGeometry(0.36, 0.3, 0.2, 16), 0xe9f3f5, 0xffffff, { p: [0, 1.16, -0.2], r: [-0.12, 0, 0.1] }), part(new CylinderGeometry(0.31, 0.31, 0.09, 16), 0x2f5fd0, 0x2f5fd0, { p: [0, 1.08, -0.2], r: [-0.12, 0, 0.1] }),
      part(ball(2), 0xf0437e, 0xff8fb0, { p: [0, 1.32, -0.22], s: 0.09 }), smile(0.56, 0.66, 0.2), ...cheeks(0.46, 0.64, 0.55),
    ],
  },
  {
    id: 'lavi', name: 'Lavi', title: 'Kort lontje', bio: 'Een baby-vulkaan met grote gevoelens. Warm van binnen, héél warm van buiten.', color: '#8a4fd0',
    eyes: { x: 0.21, y: 0.82, z: 0.6, size: 0.125 }, feet: 0x3d2458,
    arm: { x: 0.64, y: 0.72, z: 0.05, build: mitt(0x4d2f70, 0x7a4fa8, 0xff9a3c) },
    body: () => [
      part(new CylinderGeometry(0.36, 0.78, 1.15, 18, 6), 0x4a2c6c, 0x9560c8, { p: [0, 0.76, 0], wob: 0.12, freq: 2.4 }), part(ball(), 0x4a2c6c, 0x5a377f, { p: [0, 0.32, 0], s: [0.77, 0.22, 0.77] }),
      part(new TorusGeometry(0.34, 0.11, 8, 18), 0xff5a1f, 0xffb52e, { p: [0, 1.34, 0], r: [Math.PI / 2, 0, 0], wob: 0.05 }),
      ...[0.2, 1.3, 2.5, 3.6, 4.9].map((a, i) => part(new CapsuleGeometry(0.095, 0.2 + (i % 3) * 0.13, 4, 8), 0xff7a1f, 0xffc42e, { p: [Math.sin(a) * 0.46, 1.17 - (i % 3) * 0.04, Math.cos(a) * 0.46], r: [Math.cos(a) * -0.33, 0, Math.sin(a) * 0.33] })),
      ...Array.from({ length: 6 }, (_, i) => leaf({ at: [0, 1.3, 0], yaw: i / 6 * TAU, length: 0.26, width: 0.2, droop: -0.42, rise: 0.36, segments: 5, base: 0xff5a1f, tip: 0xffef7a, sway: 0.3 })),
      smile(0.6, 0.73, 0.14), ...cheeks(0.37, 0.66, 0.62, 0xff8a5c),
    ],
  },
  {
    id: 'axel', name: 'Axel', title: 'Drijft overal op', bio: 'Zwemband aan, zorgen uit. Heeft nog nooit ergens haast mee gehad, wint toch.', color: '#f067a6',
    eyes: { x: 0.3, y: 1.12, z: 0.52, size: 0.11 }, feet: 0xe0558f,
    arm: { x: 0.56, y: 0.74, z: 0.12, build: mitt(0xe0558f, 0xff9cc4) },
    body: () => [
      part(ball(4), 0xe0669a, 0xff9cc4, { p: [0, 0.55, 0], s: [0.5, 0.48, 0.46] }), part(ball(4), 0xf583b2, 0xffc2dc, { p: [0, 1.1, 0.04], s: [0.68, 0.48, 0.55] }),
      ...[-1, 1].flatMap((s) => [0, 1, 2].map((i) => leaf({ at: [s * 0.58, 1.2 + (i - 1) * 0.12, -0.05], yaw: (s > 0 ? 0 : Math.PI) + s * 0.25, length: 0.52, width: 0.12, droop: 0.12 - (2 - i) * -0.02 - i * 0.2, rise: 0.12 + i * 0.16, teeth: 0.5, segments: 9, base: 0xe8447f, tip: 0xff6b8f }))),
      part(new TorusGeometry(0.53, 0.17, 10, 24), 0x17a3a5, 0x5fe5d6, { p: [0, 0.5, 0], r: [Math.PI / 2, 0, 0] }),
      ...[0.5, 1.75, 3, 4.3, 5.5].map((a) => part(ball(1), 0xfff4dc, 0xffffff, { p: [Math.sin(a) * 0.62, 0.6, Math.cos(a) * 0.62], s: [0.11, 0.08, 0.11] })),
      part(new ConeGeometry(0.2, 0.75, 8), 0xff9cc4, 0xe0669a, { p: [0, 0.42, -0.72], r: [-1.9, 0, 0], s: [0.5, 1, 1] }), smile(0.98, 0.57, 0.13), ...cheeks(0.46, 1.0, 0.47),
    ],
  },
  {
    id: 'ana', name: 'Ana', title: 'Zoet met stekels', bio: 'Draagt een zonnebril omdat haar toekomst zo zonnig is. En een beetje voor de show.', color: '#f2a51e',
    eyes: { x: 0.2, y: 1.08, z: 0.5, size: 0.02 }, feet: 0x2c8f47,
    arm: { x: 0.56, y: 0.82, z: 0.05, build: mitt(0xc9741c, 0xffb83c, 0x2c9f4f) },
    body: () => {
      const g = [part(ball(4), 0xe0801c, 0xffc638, { p: [0, 0.86, 0], s: [0.58, 0.72, 0.56] })];
      for (let k = 0; k < 7; k++) for (let i = 0; i < 11; i++) {
        const v = -0.72 + k * 0.23, a = (i + (k % 2) / 2) / 11 * TAU, c = Math.sqrt(1 - v * v);
        if (Math.cos(a) > 0.55 && k > 0 && k < 6) continue;
        g.push(part(new SphereGeometry(1, 6, 5), 0xb85c14, 0xffdf6a, { p: [Math.sin(a) * c * 0.58, 0.86 + v * 0.72, Math.cos(a) * c * 0.56], r: [0, a, 0], s: [0.1, 0.1, 0.06] }));
      }
      for (let i = 0; i < 13; i++) g.push(leaf({ at: [0, 1.5, 0], yaw: i * 2.4, length: 0.22 + (i % 3) * 0.16, width: 0.11, droop: (i % 3) * 0.12 - 0.12, rise: 0.75 - (i % 3) * 0.16, segments: 5, base: 0x1a7a45, tip: 0x9ee04c }));
      for (const s of [-1, 1]) g.push(part(ball(2), 0x2b1b4d, 0x5b3a9a, { p: [s * 0.2, 1.06, 0.5], r: [0, s * 0.3, 0], s: [0.2, 0.16, 0.07] }), part(new TorusGeometry(0.18, 0.035, 6, 18), 0xf0437e, 0xff8fb0, { p: [s * 0.2, 1.06, 0.52], r: [0, s * 0.3, 0], s: [1.08, 0.88, 1] }),
        part(ball(1), 0xffffff, 0xffffff, { p: [s * 0.2 - 0.06, 1.12, 0.575], s: [0.045, 0.028, 0.01] }));
      g.push(part(new BoxGeometry(0.12, 0.05, 0.06), 0xf0437e, 0xff8fb0, { p: [0, 1.09, 0.57] }), smile(0.8, 0.57, 0.14));
      return g;
    },
  },
];
export const characterById = (id: string) => ROSTER.find((c) => c.id === id) ?? ROSTER[0];
