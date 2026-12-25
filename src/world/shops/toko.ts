import { Color, Vector3 } from 'three';
import { audio } from '../../core/audio';
import { clamp } from '../../core/noise';
import { reducedMotion } from '../../core/settings';
import { Toy, matte } from '../goods/toy';
import { bowl, lampions, ORANGE, RED, shade, stool, WOOD, YELLOW } from '../props';
import { TAU, V } from '../sculpt';
import { disc } from '../stationKit';
import { canopy, counter, EAVE, FLOOR, jar, shelf, skin, STEP, type Bench, type Thing, type Works } from './front';

const BARK = 0x876943, HIGH = 4.5;
/** Omtrek van de stam: dikke plooien, en onderaan lopen ze uit in wortels. `a` = 0 is de voorkant. */
const girth = (a: number, y: number) => 2.62 + 0.13 * Math.cos(a * 9) + 0.75 * Math.exp(-y * 1.9) * (0.45 + 0.55 * Math.cos(a * 5 + 0.6)) - 0.1 * y;
const stump = (k = 1) => (a: number, y: number) => V(Math.sin(a) * girth(a, y) * k * 1.06, y, Math.cos(a) * girth(a, y) * k * 0.86 - 0.62);
/** De holte is de hele voorkant tussen deze hoeken. */
const MOUTH = 1.02;

/** Fruit voor op de plank. */
const pineapple: Thing = (j, f) => j.at(f, () => { j.turned([[0.11, 0], [0.19, 0.06], [0.21, 0.2], [0.16, 0.34], [0, 0.38]], [0xc5883d, 0xf7efe0, 0xf7efe0, 0xf7efe0, 0xc5883d], {}, 9); for (let i = 0; i < 7; i++) j.blade(V(0, 0.33, 0), V(Math.sin(i * 0.9) * (i ? 0.7 : 0), 1, Math.cos(i * 0.9) * (i ? 0.7 : 0)), V(Math.cos(i * 0.9), 0, -Math.sin(i * 0.9)), 0.26, 0.11, () => new Color(i % 2 ? 0x468951 : 0x6bac74), { n: 2, bend: 0.5, flat: true }); });
const bananas: Thing = (j, f) => j.at(f, () => { for (let i = 0; i < 4; i++) j.tube((t) => { const a = -1.35 + t * 2.3; return V(Math.sin(a) * (0.3 - i * 0.035), 0.36 - Math.cos(a) * (0.28 - i * 0.05), 0.12 - i * 0.07); }, (t) => 0.035 + 0.045 * Math.sin(t * Math.PI), (t) => new Color(t > 0.9 || t < 0.06 ? 0x735837 : 0xf7efe0), 7, 7); });
const melon: Thing = (j, f) => { const half = (r: number) => [...Array.from({ length: 13 }, (_, i) => [Math.cos(Math.PI + i / 12 * Math.PI) * r, Math.sin(Math.PI + i / 12 * Math.PI) * r + 0.3] as const)]; j.at({ ...f, rz: 0.06 }, () => { j.slab(half(0.3), 0.16, 0x458851, {}, 0.02); j.slab(half(0.265), 0.17, 0xe7f3e7, { y: 0.004 }, 0.01); j.slab(half(0.235), 0.18, 0xeb7a6e, { y: 0.008 }, 0.01); for (const [x, y] of [[-0.11, 0.21], [0.02, 0.15], [0.12, 0.22], [-0.02, 0.25]]) j.blob(V(x, y, 0.09), [0.016, 0.026, 0.012], () => new Color(0x3e2d2a), { n: 3, m: 6 }); }); };
const oranges: Thing = (j, f) => j.at(f, () => { for (const [x, y, z] of [[-0.14, 0.13, 0], [0.13, 0.13, 0.04], [0, 0.13, -0.16], [0, 0.34, -0.02]]) j.blob(V(x, y, z), 0.135, (t) => new Color(0xe15647).lerp(new Color(0xe15647), t), { n: 6, m: 10 }); });

/** Holle boomstronk met een dak van bananenblad. De gem ligt als een ei in een nest, en het personeel komt door een gat hoog in de stam. */
export function toko(b: Bench): Works {
  const { j, lit } = b, leaf = [[0x428b4e, 0x89c892], [0x377e44, 0x68b274], [0x5da167, 0xa3d9a6]].map(([a, c]) => { const from = new Color(a), to = new Color(c); return (t: number) => from.clone().lerp(to, t); }), nerve = new Color(0xc1e6c3);
  const edge = (a: number) => HIGH + 0.24 * Math.sin(a * 3 + 1) + 0.16 * Math.sin(a * 7);
  for (let i = 0; i < 18; i++) { const w = (TAU - MOUTH * 2) / 18, a = MOUTH + i * w; skin(j, [a, a + w + 0.004], [0, 1], 3, 9, (q, t) => stump()(q, t * edge(q)), shade(BARK, [1, 0.9, 1.08][i % 3])); }
  for (let i = 0; i < 9; i++) { const w = (TAU - MOUTH * 2) / 9, a = MOUTH + i * w; skin(lit, [a, a + w - 0.02], [0.1, 0.96], 3, 5, (q, t) => stump(0.88)(q, t * HIGH), shade(0xe15647, [1, 0.93, 1.06][i % 3]), -1); }
  // Dikke lip van gegroeide bast rond de holte
  for (const s of [-1, 1]) j.tube((t) => { const p = stump(0.97)(s * MOUTH, t * 3.72); return p.setZ(p.z - 0.25 * t * t); }, (t, a) => 0.3 + 0.16 * (1 - t) ** 3 + 0.03 * Math.sin(a * 3 + t * 9), (t) => new Color(shade(BARK, 1.05 + 0.12 * Math.sin(t * 17))), 14, 9);
  lit.block(4.3, 0.14, 1.9, 0xba905e, { y: FLOOR - 0.07, z: -0.95 });
  shelf(lit, { y: 1.78, z: -1.5 }, 3.7, [pineapple, melon, oranges, bananas, melon, pineapple]);
  shelf(lit, { y: 2.5, z: -1.5 }, 3.5, [jar(0x6ba4d3), oranges, jar(ORANGE), bananas, jar(RED)]);

  counter(j, { hex: ORANGE, wood: 0xcca473, front: null });
  // De voorkant van de toonbank is een liggende stam met schors.
  j.at({ y: 0.36, z: 1.06, rz: Math.PI / 2 }, () => { j.turned([[0, -2.3], [0.3, -2.3], [0.36, -2.26], [0.37, 2.26], [0.3, 2.3], [0, 2.3]], [0xe7c9a5, 0xe7c9a5, BARK, BARK, 0xe7c9a5, 0xe7c9a5], {}, 14); });
  j.block(4.4, 0.62, 0.7, shade(BARK, 0.8), { y: 0.32, z: 0.6 }, 0.1);
  canopy(lit, ORANGE);
  // Boven de luifel is de stam nog heel; daar hangt het bord, en daar zit de personeelsingang op toekanhoogte.
  for (let i = 0; i < 7; i++) skin(j, [-2.25 + i * 0.643, -2.25 + (i + 1) * 0.643 + 0.004], [0, 1], 3, 4, (x, t) => V(x, 3.66 + t * (edge(x * 0.4) - 3.66), -0.2 + 0.12 * Math.cos(x * 0.7) + 0.07 * Math.cos(x * 9.7)), shade(BARK, [1, 0.9, 1.08][i % 3]));
  for (const s of [-1, 1]) j.tube((t) => V(s * (2.2 + 0.05 * Math.sin(t * 8)), STEP + t * 2.55, 0.82), () => 0.085, () => new Color(shade(WOOD, 0.94)), 8, 7);
  j.tube((t) => V(-3.1 + t * 6.2, EAVE.y + 0.06 + 0.07 * Math.sin(t * 9), 0.02), (t) => 0.13 + 0.03 * Math.sin(t * 23), () => new Color(shade(BARK, 1.14)), 16, 8);
  lampions(j, lit, V(-3, 3.72, 0.1), V(-2.85, 2.9, 1), { n: 1, sag: 0, colors: [YELLOW] }); lampions(j, lit, V(3, 3.72, 0.1), V(2.8, 2.9, 1), { n: 1, sag: 0, colors: [YELLOW] });
  b.sign('Toekan Toko', { x: 0.55, y: 4.16, z: 0.62, rx: -0.2, rz: 0.015 }, 2.8, 0.72, YELLOW, '#543d21'); for (const x of [-0.45, 1.55]) j.tube((t) => V(x, 3.98, 0.05 + t * 0.55), () => 0.08, () => new Color(shade(BARK, 1.14)), 2, 7);
  const door = { x: -1.5, y: 4.3, z: 0.02, rx: -0.06 }; j.at(door, () => { j.slab(disc(0.42, 20), 0.18, shade(WOOD, 1.1), {}, 0.05); j.slab(disc(0.31, 18), 0.2, 0x3c2e1e, {}, 0.01); });

  // Dak: twee kransen grote bladeren, scheef en ongelijk, en bovenop het nest.
  for (let i = 0; i < 17; i++) {
    const low = i < 10, n = low ? 10 : 7, a = (i % 10) / n * TAU + (low ? 0.31 : 0.1), front = Math.cos(a) > 0.5; if (low && front) continue;
    const long = (low ? 3 : front ? 1.45 : 2.1) + 0.25 * Math.sin(i * 3.1), d = V(Math.sin(a), low ? 0.18 : 0.42, Math.cos(a) * 0.85);
    j.blade(V(d.x * 0.5, low ? 4.66 : 4.92, d.z * 0.5 - 0.7), d, V(0, 1, 0), long, low ? 1.75 : 1.5, leaf[(i * 2) % 3], { n: 6, bend: low ? -0.8 : -0.95, cup: 0.3, round: 0.55, taper: 0.3, sway: 0.04, vein: nerve });
  }
  for (let i = 0; i < 3; i++) { const c = new Color([0xad8a5f, 0xcaa87e, 0x9c784c][i]); j.tube((t) => V(Math.cos(t * TAU + i) * (0.62 + 0.05 * i), 5.02 + i * 0.13 + 0.05 * Math.sin(t * TAU * 3 + i * 2), Math.sin(t * TAU + i) * (0.6 + 0.05 * i) - 0.6), () => 0.11, () => c, 20, 7); }
  j.turned([[0, 0], [0.55, 0.04], [0.6, 0.1]], 0x82643f, { y: 5, z: -0.6 }, 14); b.gem.position.set(0, 5.2, -0.6);
  b.note('hier kloppen', { x: -1.5, y: 3.98, z: 0.16, rz: 0.05, rx: -0.1 }, 0.94, 0.26, 0xf8f3ea);

  // Fruit tussen de wortels, en paddenstoelen
  bowl(j, { x: -3.3, y: 0, z: 1.15 }, 0.52, 0x427c4d); for (let i = 0; i < 6; i++) j.blob(V(-3.3 + Math.sin(i * 2.4) * 0.26, 0.42 + (i % 2) * 0.16, 1.15 + Math.cos(i * 2.4) * 0.26), 0.2, () => new Color([ORANGE, 0xf7efe0, 0xe86253][i % 3]), { n: 6, m: 10 });
  stool(j, { x: -4.05, z: 0.55 }, RED, 0.5);
  for (const [x, z, r] of [[2.95, -0.35, 0.34], [3.35, -0.75, 0.24], [2.62, -0.05, 0.18]]) { j.turned([[r * 0.42, 0], [r * 0.34, r * 1.3], [0, r * 1.4]], 0xfcf9f5, { x, z }, 9); j.blob(V(x, r * 1.25, z), [r, r * 0.66, r], () => new Color(0xe65545), { n: 5, m: 12, to: 0.56 }); }

  // De houten koekoek van de zaak is natuurlijk een toekan.
  const bird = new Toy(); const ink = matte(0x273346), sun = matte(0xf7efe0), bill = matte(0xe15647), cream = matte(0xfcf9f5);
  bird.sweep([[0, -0.04, -0.5], [0, 0, 0]], 0.05, matte(0xbd9c73), { n: 2, sides: 7 }).ball([0.2, 0.22, 0.22], ink, 14, 9).at({ p: [0, -0.04, 0.09] }, () => bird.ball([0.15, 0.14, 0.15], sun, 12, 7)).sweep([[0, 0.05, 0.14], [0, 0.07, 0.36], [0, -0.03, 0.55]], (t) => 0.12 - 0.07 * t, bill, { n: 6, sides: 9, flat: 1.15 });
  for (const s of [-1, 1]) bird.at({ p: [s * 0.14, 0.09, 0.13] }, () => bird.ball(0.06, cream, 9, 6).at({ p: [s * 0.025, 0, 0.03] }, () => bird.ball(0.036, ink, 8, 5)));
  const cuckoo = bird.mesh(), home = new Vector3(door.x, door.y, door.z), out = new Vector3(0, 0, 1); let last = 0;
  return {
    parts: [cuckoo], chores: [
      { x: 1.3, act: 'work', for: 6 }, { x: -1.2, yaw: Math.PI, act: 'work', for: 5 }, { x: 0.2, act: 'dance', for: 5 }, { x: -0.4, act: 'sleep', for: 11 }, { x: 1.4, yaw: Math.PI, act: 'work', for: 5 }, { x: 0, act: 'idle', for: 4 },
    ],
    run(time, near) {
      // Drie keer roepen, dan weer een poos binnen blijven.
      const t = reducedMotion() ? 0.4 : time % 11, n = Math.floor(t / 0.8), k = t < 2.4 ? t % 0.8 : 9, far = k < 0.12 ? k / 0.12 : k < 0.5 ? 1 + 0.12 * Math.exp(-(k - 0.12) * 9) * Math.cos((k - 0.12) * 34) : clamp(1 - (k - 0.5) / 0.16);
      cuckoo.position.copy(home).addScaledVector(out, -0.32 + far * 0.62); cuckoo.rotation.x = far > 0.9 ? Math.sin(k * 26) * 0.1 : 0;
      const call = t < 2.4 ? n + 1 : 0; if (call !== last) { last = call; if (call && near) audio.play('chirp', 9); }
    },
  };
}
