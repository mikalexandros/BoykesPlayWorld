import { InstancedMesh, Matrix4, Object3D } from 'three';
import { audio } from '../../core/audio';
import { clamp } from '../../core/noise';
import { reducedMotion } from '../../core/settings';
import { GOLD, Toy, TOY } from '../goods/toy';
import { BLUE, crate, pole, RED, shade, TEAL, WHITE, WOOD, YELLOW } from '../props';
import { TAU, V } from '../sculpt';
import { disc, type Fit, type Joiner } from '../stationKit';
import { canopy, counter, FLOOR, jar, lamp, shelf, skin, tin, type Bench, type Works } from './front';
import { Color } from 'three';

/** De boot staat op zijn spiegel: `t` loopt van de grond (0) naar de punt van de boeg (1). */
const HIGH = 4.9, half = (t: number) => 2.72 * (1 - t ** 2.6) ** 0.8 * (0.87 + 0.13 * Math.min(1, t / 0.3)), rim = (t: number) => -0.5 + 0.5 * t * t, deep = (t: number) => 1.75 * (1 - t ** 4) ** 0.5;
const hull = (k: number) => (a: number, t: number) => V(half(t) * k * Math.sin(a), t * HIGH, rim(t) - deep(t) * k * Math.max(0, Math.cos(a)) ** 0.75);

/** Kokosnoot van de kapper: drie kiemgaatjes als gezicht, en haar naar keuze. */
function nut(j: Joiner, f: Fit, r: number, hair: 'woest' | 'kuif' | 'hanenkam' | 'bloempot') {
  const shell = hair === 'woest' ? 0x9a6238 : 0xb9794a, c = new Color(0xc4793a), d = new Color(0x4a2a1c);
  j.at(f, () => {
    j.blob(V(0, r, 0), r, () => new Color(shell), { n: 9, m: 14 });
    for (const [x, y] of [[-0.36, 0.2], [0.36, 0.2], [0, -0.16]]) j.blob(V(x * r, r + y * r, r * 0.92), [r * 0.13, r * (y > 0 ? 0.18 : 0.12), r * 0.1], () => d, { n: 4, m: 8 });
    if (hair === 'woest') for (let i = 0; i < 26; i++) { const y = 0.95 - i / 26 * 1.35, a = i * 2.4, s = Math.sqrt(Math.max(0.02, 1 - y * y)); if (Math.sin(a) > 0.55 && y < 0.62) continue; const n = V(Math.cos(a) * s, y, Math.sin(a) * s); j.blade(V(0, r, 0).addScaledVector(n, r * 0.93), n.clone().add(V(Math.cos(a), -0.35, Math.sin(a))), n, r * 0.85, r * 0.2, () => c, { n: 2, bend: -0.9, flat: true }); }
    if (hair === 'kuif') for (const q of [-0.5, 0, 0.5]) j.blade(V(q * r * 0.3, r * 1.96, 0), V(q, 1, 0.5), V(0, 0.4, 1), r * 1.1, r * 0.26, () => c, { n: 3, bend: 1.3 });
    if (hair === 'hanenkam') for (let i = 0; i < 6; i++) { const a = -0.5 + i * 0.42, n = V(0, Math.cos(a), Math.sin(a) * -1); j.blade(V(0, r, 0).addScaledVector(n, r * 0.95), n, V(1, 0, 0), r * 0.75, r * 0.24, () => new Color(0x2fb457), { n: 2, flat: true }); }
    if (hair === 'bloempot') j.blob(V(0, r * 1.06, -r * 0.08), [r * 1.1, r * 1.04, r * 1.1], () => c, { n: 6, m: 14, to: 0.46 });
  });
}

/** Kappersrol: wit met een rode en een blauwe slinger eromheen. */
function barber(j: Joiner, f: Fit, h: number) {
  j.at(f, () => {
    j.turned([[0.3, 0], [0.3, 0.1], [0.19, 0.18], [0.15, 0.3], [0.15, h - 0.2], [0.2, h - 0.14], [0.2, h], [0.12, h + 0.06]], [YELLOW, YELLOW, YELLOW, WHITE, WHITE, YELLOW, YELLOW, YELLOW], {}, 14);
    j.blob(V(0, h + 0.17, 0), 0.16, () => new Color(YELLOW), { n: 7, m: 12 });
    [RED, BLUE].forEach((hex, i) => { const c = new Color(hex); j.tube((t) => { const a = t * TAU * 2.2 + i * Math.PI; return V(Math.cos(a) * 0.14, 0.34 + t * (h - 0.6), Math.sin(a) * 0.14); }, () => 0.055, () => c, 34, 6); });
  });
}

/** Strandwinkel: een roeiboot die op zijn spiegel staat, met een gouden schaar die de gem vasthoudt. De krab knipt ook kokosnoten. */
export function schaar(b: Bench): Works {
  const { j, lit } = b;
  // Overnaadse gangen: elke gang valt net over de volgende
  for (let i = 0; i < 8; i++) { const a0 = -Math.PI / 2 + i * Math.PI / 8; skin(j, [a0, a0 + Math.PI / 8 + 0.02], [0, 1], 2, 12, hull(1 - (i % 2) * 0.012), i === 0 || i === 7 ? WHITE : shade(TEAL, i % 2 ? 1 : 0.92)); }
  for (let i = 0; i < 6; i++) { const a0 = -Math.PI / 2 + i * Math.PI / 6; skin(lit, [a0, a0 + Math.PI / 6 - 0.02], [0.08, 0.84], 2, 8, hull(0.93), shade(0xf0a95c, [1, 0.93, 1.05][i % 3]), -1); }
  for (const s of [-1, 1]) j.tube((t) => V(half(t) * s * 0.98, t * HIGH, rim(t)), () => 0.13, () => new Color(WHITE), 26, 8);
  lit.block(4.3, 0.14, 1.6, 0xc98544, { y: FLOOR - 0.07, z: -0.7 });
  // Voordek boven de luifel
  for (let i = 0; i < 5; i++) skin(j, [-1 + i * 0.4, -1 + (i + 1) * 0.4 - 0.02], [0.79, 0.985], 1, 6, (u, t) => V(u * half(t) * 0.95, t * HIGH, rim(t) - 0.03), shade(WOOD, [1.06, 0.97, 1.1, 0.95, 1.04][i]));
  // Roeibankjes als planken, vol kokosnoten met een nieuw kapsel
  shelf(j, { y: 1.62, z: -1.22 }, 3.9, [jar(0x5ec8e0), jar(YELLOW), tin(RED), tin(BLUE), jar(0xff9a6b), jar(TEAL)]);
  shelf(j, { y: 2.32, z: -1.2 }, 3.5, (['kuif', 'hanenkam', 'bloempot', 'kuif'] as const).map((h) => (o, f) => nut(o, f, 0.2, h)));
  counter(j, { hex: RED, front: shade(TEAL, 0.98) }); canopy(j, RED);
  for (const s of [-1, 1]) { pole(j, 3.3, { x: s * 2.24, z: 1.27 }, 0.1, WHITE); lamp(b, { x: s * 1.9, y: 2.98, z: 0.6 }, TEAL); }
  // De luifel hangt aan een roeispaan
  j.tube((t) => V(-2.9 + t * 5.3, 4.08, -0.36), () => 0.09, () => new Color(WOOD), 6, 8); j.slab(disc(0.3, 18).map(([x, y]) => [x * 1.7, y] as const), 0.1, YELLOW, { x: -3.2, y: 4.08, z: -0.36 }, 0.03);
  b.sign('De Gouden Schaar', { y: 4.42, z: 0.02, rx: -0.16 }, 3.3, 0.66, RED);
  barber(j, { x: -2.72, z: 1.2 }, 2.5);
  // Voor en na
  crate(j, { x: -3.75, z: 0.75, ry: 0.12 }, { w: 1.5, h: 0.62, d: 0.8 }); nut(j, { x: -4.12, y: 0.62, z: 0.78, ry: 0.15 }, 0.3, 'woest'); nut(j, { x: -3.38, y: 0.62, z: 0.7, ry: 0.1 }, 0.27, 'kuif');
  b.note('voor', { x: -4.09, y: 0.3, z: 1.17, ry: 0.12, rz: -0.05 }, 0.6, 0.32); b.note('na', { x: -3.37, y: 0.31, z: 1.08, ry: 0.12, rz: 0.06 }, 0.46, 0.32);

  // De arm komt uit de boeg; zijn schaar houdt de gem vast.
  j.tube((t) => V(0, HIGH - 0.35 + t * 0.62, -0.06), (t) => 0.2 + 0.05 * t, () => new Color(RED), 4, 12); b.gem.position.set(0, HIGH + 0.42, -0.02);
  const jaw = new Toy(); jaw.sweep([[0.12, -0.1, 0], [0.66, 0.12, 0], [0.98, 0.62, 0], [0.78, 1.2, 0], [0.2, 1.5, 0]], (t) => 0.3 - 0.25 * t ** 1.5, GOLD, { n: 16, sides: 12, flat: 0.62 });
  const claw = new InstancedMesh(jaw.mesh().geometry, TOY, 2), pose = new Object3D(), m = new Matrix4(); claw.position.set(0, HIGH + 0.2, -0.02); claw.castShadow = true; let last = 0;
  return {
    parts: [claw], chores: [
      { x: -1.2, yaw: Math.PI, act: 'work', for: 5 }, { x: 0.9, act: 'work', for: 6 }, { x: 0.2, act: 'idle', for: 5 }, { x: 1.5, yaw: Math.PI, act: 'work', for: 4 }, { x: -0.5, act: 'sleep', for: 11 }, { x: -0.5, act: 'idle', for: 3 },
    ],
    run(time, near) {
      // Twee keer knippen, dan een poos niets; bij de tweede wipt de gem op.
      const t = reducedMotion() ? 9 : time % 8.4, snip = (from: number) => { const k = t - from; return k < 0 ? 0 : k < 0.24 ? 0.2 * Math.sin(k / 0.24 * Math.PI / 2) : k < 0.31 ? 0.2 - 0.46 * (k - 0.24) / 0.07 : -0.26 * Math.exp(-(k - 0.31) * 9); }, open = t < 0.62 ? snip(0) : snip(0.62);
      const beat = t < 0.31 ? 0 : t < 0.93 ? 1 : 2; if (beat !== last) { last = beat; if (beat && near) audio.play('tick', beat); }
      for (const [i, s] of [1, -1].entries()) { pose.rotation.set(0, i * Math.PI, -open); pose.updateMatrix(); claw.setMatrixAt(i, m.copy(pose.matrix)); void s; } claw.instanceMatrix.needsUpdate = true;
      const up = clamp((t - 0.95) / 0.7); b.gem.position.y = HIGH + 0.42 + Math.sin(up * Math.PI) * 0.0;
    },
  };
}
