import { Color, Mesh, Vector3 } from 'three';
import { audio } from '../../core/audio';
import { reducedMotion } from '../../core/settings';
import { MAT } from '../materials';
import { pole, RED, shade, WHITE, WOOD, YELLOW } from '../props';
import { TAU, V } from '../sculpt';
import { Joiner, type Fit } from '../stationKit';
import { blocks, canopy, counter, inside, jar, lamp, shelf, skin, STEP, tin, type Bench, type Thing, type Works } from './front';

const CRIMSON = 0xd42f5c, PLUM = 0x8a5a8c, LAVA = 0xff8a2a, STEEL = 0xd7def2;

/** Ovenwant, ook te gebruiken om een duel mee uit te lokken. */
function mitt(j: Joiner, f: Fit, hex: number) {
  const c = new Color(hex), d = new Color(shade(hex, 0.86)); j.at(f, () => { j.blob(V(0, -0.5, 0), [0.24, 0.32, 0.13], () => c, { n: 7, m: 12 }); j.blob(V(0.22, -0.38, 0), [0.1, 0.19, 0.1], () => d, { n: 5, m: 8 }); j.block(0.36, 0.17, 0.22, WHITE, { y: -0.17 }, 0.05, 1); j.block(0.04, 0.12, 0.04, WHITE, { y: -0.04 }, 0.01); });
}

/** Klosje garen. */
const spool = (hex: number, s = 1): Thing => (j, f) => j.turned([[0.13, 0], [0.13, 0.05], [0.07, 0.06], [0.115, 0.09], [0.12, 0.17], [0.115, 0.25], [0.07, 0.28], [0.13, 0.29], [0.13, 0.34], [0, 0.34]].map(([r, h]) => [r * s, h * s] as [number, number]), [WOOD, WOOD, hex, hex, shade(hex, 1.12), hex, hex, WOOD, WOOD, shade(WOOD, 1.1)], f, 12);

/** Lavasmidse op de laatste helling: een dikbuikige oven waar alles vers van de naald komt. De blaasbalg houdt het vuur aan. */
export function naald(b: Bench): Works {
  const { j, lit, root, kit } = b;
  // Dikke buik van gestapelde keien; in de voegen gloeit het nog na.
  const belly = (a: number, t: number) => { const q = t * Math.PI * 0.5; return V(Math.sin(a) * 2.95 * Math.max(0, Math.cos(q)) ** 0.6 * (1 + 0.06 * Math.sin(t * 5)), 4.85 * Math.sin(q), -0.85 + Math.cos(a) * 1.75 * Math.max(0, Math.cos(q)) ** 0.6); }, MOUTH = 0.98;
  skin(lit, [MOUTH - 0.1, TAU - MOUTH + 0.1], [0, 0.97], 26, 8, (a, t) => belly(a, t).multiplyScalar(0.985), 0xe8562a); skin(lit, [-MOUTH, MOUTH], [0.62, 0.97], 8, 4, (a, t) => belly(a, t).multiplyScalar(0.985), 0xe8562a);
  const rows = [[0, 0.17], [0.17, 0.34], [0.34, 0.5], [0.5, 0.66], [0.66, 0.82], [0.82, 1]]; rows.forEach(([v0, v1], r) => {
    const n = [13, 12, 12, 11, 9, 6][r]; for (let i = 0; i < n; i++) {
      const a0 = (i + (r % 2) * 0.5) / n * TAU, a1 = a0 + TAU / n, mid = (a0 + a1) / 2, c = Math.atan2(Math.sin(mid), Math.cos(mid)); if (Math.abs(c) < MOUTH + 0.08 && v0 < 0.6) continue;
      const hex = shade([PLUM, 0x7a4e80, 0x9b6a98][(i * 5 + r * 2) % 3], 0.94 + ((i * 7 + r) % 4) * 0.05), e = 0.05, f = 0.012; skin(j, [0, 1], [0, 1], 4, 4, (u, v) => { const p = belly(a0 + e + (a1 - a0 - 2 * e) * u, v0 + f + (v1 - v0 - 2 * f) * v), bulge = (q: number) => Math.max(0, Math.sin(q * Math.PI)) ** 0.35, out = bulge(u) * bulge(v) * 0.2; return p.add(V(Math.sin(mid) * out, out * v0 * 0.9, Math.cos(mid) * out)); }, hex);
    }
  });
  inside(b, { hex: 0xe08a4a, seam: 0xff8a3c, w: 4.1, wall: blocks(7, 8, [0x8d5a90, 0x7b4c84, 0x9a689a, 0x84528a, 0x6f4479], 0.5, 0.045) });
  const vault = (r: number, h: number) => [[r, 0] as const, ...Array.from({ length: 11 }, (_, i) => [Math.cos(i / 10 * Math.PI) * r, h - r + Math.sin(i / 10 * Math.PI) * r] as const), [-r, 0] as const];
  lit.at({ x: -1.28, y: 1, z: -1.34 }, () => {
    lit.slab(vault(0.74, 1.5), 0.16, 0xb98ab4, {}, 0.05); lit.slab(vault(0.55, 1.28), 0.2, 0x3a1c3c, {}, 0.02);
    for (const [x, r, h, z, hex, lean] of [[-0.26, 0.19, 0.62, 0.12, 0xf2542d, 0.16], [0.27, 0.2, 0.74, 0.12, 0xf2542d, -0.12], [0, 0.26, 0.98, 0.13, LAVA, 0.05], [-0.14, 0.13, 0.42, 0.26, 0xffc23a, 0.1], [0.12, 0.15, 0.54, 0.26, 0xffc23a, -0.08], [0, 0.1, 0.26, 0.36, 0xfff0b0, 0]]) lit.turned([[0, 0], [r * 0.86, h * 0.1], [r, h * 0.28], [r * 0.6, h * 0.6], [r * 0.2, h * 0.87], [0, h]], hex, { x, z, rz: lean }, 12);
  }); for (const s of [-1, 1]) j.block(0.42, 3.6, 0.6, shade(PLUM, 0.86), { x: s * 2.3, y: 1.8, z: -0.2 }, 0.12, 1.1);
  shelf(lit, { x: 0.78, y: 1.78, z: -1.2 }, 2.4, [spool(CRIMSON), spool(0x1789e6, 1.2), jar(0xffd84a), spool(0x35b45a), spool(YELLOW, 1.15)]);
  shelf(lit, { x: 0.78, y: 2.6, z: -1.2 }, 2.4, [tin(LAVA, YELLOW), spool(WHITE), jar(LAVA), spool(0x7a5be0)]);
  counter(j, { hex: CRIMSON, wood: 0xdca061, front: shade(PLUM, 0.95) }); canopy(lit, CRIMSON); for (const s of [-1, 1]) pole(j, 2.5, { x: s * 2.2, y: STEP, z: 0.8 }, 0.09, WHITE); lamp(b, { x: 2.52, y: 2.86, z: 0.86 }, YELLOW); mitt(j, { x: -2.5, y: 2.9, z: 0.95, ry: 0.2 }, CRIMSON); mitt(j, { x: -2.56, y: 2.84, z: 0.72, ry: 0.5, rz: 0.1 }, CRIMSON);
  b.gem.position.set(-0.5, 5.12, -0.75);
  // Schoorsteen met een gloeiende mond
  const top = V(1.55, 5.6, -1.0); j.turned([[0.72, 0], [0.62, 0.5], [0.52, 1.25], [0.66, 1.32], [0.66, 1.56], [0.46, 1.58]], [PLUM, 0x7a4e80, 0x9b6a98, 0x7a4e80, 0x9b6a98], { x: top.x, y: 4, z: top.z }, 14); lit.turned([[0.47, 0], [0, 0.05]], 0xffb03a, { x: top.x, y: 5.53, z: top.z }, 12);

  // De naald, in een speldenkussen zo groot als een klant; de draad naait het bord aan de luifel vast.
  const from = V(-3.55, 0.75, 1), eye = V(-2.75, 4.95, 0.35), up = eye.clone().sub(from).normalize(), thread = () => new Color(CRIMSON);
  j.tube((t) => from.clone().lerp(eye, t), (t) => 0.05 + 0.1 * Math.min(1, t * 3), () => new Color(STEEL), 8, 10); j.tube((t) => { const a = t * TAU; return eye.clone().addScaledVector(up, 0.42 + Math.cos(a) * 0.46).add(V(Math.sin(a) * 0.24, 0, 0)); }, () => 0.1, () => new Color(STEEL), 18, 8);
  j.at({ x: from.x, z: from.z }, () => { const lobes = (a: number) => 1 + 0.07 * Math.cos(a * 6); skin(j, [0, TAU], [0, 1], 30, 8, (a, t) => { const q = t * Math.PI, w = 0.78 * Math.max(0, Math.sin(q)) ** 0.75 * lobes(a); return V(Math.sin(a) * w, 0.48 - Math.cos(q) * 0.48, Math.cos(a) * w); }, RED); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; j.blade(V(0, 0.95, 0), V(Math.sin(a), 0.1, Math.cos(a)), V(0, 1, 0), 0.5, 0.26, () => new Color(0x35b45a), { n: 3, bend: -0.6, flat: true }); } });
  for (const [x, z, hex] of [[-3.2, 1.35, YELLOW], [-3.95, 1.3, 0x1789e6]] as const) { j.tube((t) => V(x, 0.7, z).lerp(V(x + (x + 3.55) * 0.5, 1.3, z + 0.15), t), () => 0.025, () => new Color(STEEL), 2, 6); j.blob(V(x + (x + 3.55) * 0.5, 1.34, z + 0.15), 0.12, () => new Color(hex), { n: 5, m: 9 }); }
  const sew = [eye.clone().addScaledVector(up, 0.42), V(-2.5, 4.7, 0.8), V(-1.95, 4.62, 0.36)]; j.tube((t) => { const [a, m, c] = sew; return a.clone().lerp(m, t).lerp(m.clone().lerp(c, t), t); }, () => 0.055, thread, 12, 7);
  b.sign('Heet van de Naald', { y: 4.2, z: 0.24, rx: -0.2 }, 3.6, 0.66, CRIMSON); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) j.tube((t) => V(-1.72 + i * 0.86 + t * 0.12, 4.2 + s * (0.24 + 0.2 * t), 0.36 + 0.06 * Math.sin(t * Math.PI) - s * (0.05 + 0.04 * t)), () => 0.045, thread, 3, 6);
  b.note('niet blazen', { x: 4.6, y: 1.5, z: 0.4, rz: 0.05 }, 1.25, 0.44, YELLOW); pole(j, 1.5, { x: 4.6, z: 0.31 }, 0.06, WOOD);

  // Blaasbalg: de spits blijft op zijn plek, de rest gaat open en dicht.
  const bag = new Joiner(), leather = [0xb5713f, 0x9c5d33]; for (let i = 0; i < 5; i++) bag.block(0.78 - i * 0.02, 0.3 + i * 0.1, 0.16, leather[i % 2], { z: -0.42 - i * 0.15 }, 0.05, 1); for (const s of [-1, 1]) bag.at({ rx: s * 0.36 }, () => { bag.block(0.92, 0.09, 1.02, CRIMSON, { z: -0.7 }, 0.04, 1); bag.block(0.16, 0.09, 0.42, WOOD, { z: -1.36 }, 0.03, 1); });
  const balg = new Mesh(bag.build(), MAT.prop); balg.position.set(3.0, 1.15, -0.55); balg.rotation.y = -Math.PI / 2 - 0.12; balg.castShadow = true; j.turned([[0.16, 0], [0.12, 0.5], [0.08, 0.62]], 0x5a5f8c, { x: 3.14, y: 1.15, z: -0.55, rz: Math.PI / 2 }, 10); for (const z of [-0.95, -0.15]) j.block(0.14, 1.15, 0.14, WOOD, { x: 3.85, y: 0.55, z }, 0.03);
  let puffed = 0; const smoke = new Vector3();
  return {
    parts: [balg], chores: [
      { x: 0.9, act: 'work', hold: 'hamer', for: 7 }, { x: -1.2, yaw: Math.PI, act: 'work', for: 4 }, { x: -0.2, act: 'work', hold: 'hamer', for: 6 }, { x: -0.8, act: 'sleep', for: 10 }, { x: 1.3, act: 'idle', for: 4 }, { x: 0, act: 'dance', for: 4 },
    ],
    run(time, near) {
      // Langzaam open, in één stoot dicht: dan spuit de schoorsteen vonken.
      const calm = reducedMotion(), t = time % 4.2, open = calm ? 0.8 : t < 2.6 ? 0.35 + 0.65 * (0.5 - 0.5 * Math.cos(t / 2.6 * Math.PI)) : t < 2.85 ? 1 - 0.68 * (t - 2.6) / 0.25 : 0.32 + 0.03 * Math.exp(-(t - 2.85) * 5) * Math.cos((t - 2.85) * 30); balg.scale.set(1, open, 1);
      const beat = Math.floor((time + 1.4) / 4.2); if (beat !== puffed) {
        puffed = beat; if (near && !calm) audio.play('chug', -0.4); root.localToWorld(smoke.copy(top)); if (!calm) { kit.puffs.burst(smoke, { count: 3, size: 0.5, speed: 0.4, up: 1.3, life: 1.9, ring: 0.12, drag: 0.4, color: 0xe9dff2 }); kit.puffs.burst(smoke, { count: 5, size: 0.13, speed: 1.4, up: 3.4, life: 0.8, ring: 0.1, drag: 0.5, color: 0xffb23a }); }
      }
    },
  };
}
