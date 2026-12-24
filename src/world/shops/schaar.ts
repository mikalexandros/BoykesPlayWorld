import { Color } from 'three';
import { audio } from '../../core/audio';
import { reducedMotion } from '../../core/settings';
import { GOLD, Toy } from '../goods/toy';
import { BLUE, crate, pole, RED, shade, TEAL, WHITE, WOOD, YELLOW } from '../props';
import { TAU, V } from '../sculpt';
import { disc, type Fit, type Joiner } from '../stationKit';
import { canopy, counter, EAVE, FLOOR, jar, lamp, shelf, skin, STEP, tin, type Bench, type Works } from './front';

/** De boot staat op zijn spiegel: `t` loopt van de grond (0) naar de punt van de boeg (1). */
const HIGH = 5.75, half = (t: number) => 3.05 * (1 - t ** 2.9) * (0.84 + 0.16 * Math.min(1, t / 0.4)), rim = (t: number) => -0.42 + 0.4 * t * t, deep = (t: number) => 1.6 * (1 - t ** 4);
const hull = (k: number) => (a: number, t: number) => V(half(t) * k * Math.sin(a), t * HIGH, rim(t) - deep(t) * k * Math.max(0, Math.cos(a)) ** 0.75);

/** Kokosnoot van de kapper: drie kiemgaatjes als gezicht, en haar naar keuze. */
function nut(j: Joiner, f: Fit, r: number, hair: 'woest' | 'kuif' | 'hanenkam' | 'bloempot') {
  const shell = new Color(hair === 'woest' ? 0x9a6238 : 0xb9794a), fur = new Color(0xc4793a), dark = new Color(0x4a2a1c), green = new Color(0x2fb457);
  j.at(f, () => {
    j.blob(V(0, r, 0), r, () => shell, { n: 9, m: 14 });
    for (const [x, y] of [[-0.36, 0.2], [0.36, 0.2], [0, -0.16]]) j.blob(V(x * r, r + y * r, r * 0.92), [r * 0.13, r * (y > 0 ? 0.18 : 0.12), r * 0.1], () => dark, { n: 4, m: 8 });
    // Ongeknipt: haar aan alle kanten, behalve voor zijn ogen.
    if (hair === 'woest') for (let i = 0; i < 26; i++) {
      const y = 0.95 - i / 26 * 1.35, a = i * 2.4, s = Math.sqrt(1 - y * y), n = V(Math.cos(a) * s, y, Math.sin(a) * s); if (n.z > 0.45 && y < 0.6) continue;
      j.blade(V(0, r, 0).addScaledVector(n, r * 0.93), n.clone().add(V(n.x, -0.35, n.z)), n, r * 0.9, r * 0.24, () => fur, { n: 2, bend: -0.9, flat: true });
    }
    if (hair === 'kuif') for (const q of [-0.5, 0, 0.5]) j.blade(V(q * r * 0.3, r * 1.96, 0), V(q, 1, 0.5), V(0, 0.4, 1), r * 1.1, r * 0.3, () => fur, { n: 3, bend: 1.3 });
    if (hair === 'hanenkam') for (let i = 0; i < 6; i++) { const a = 0.5 - i * 0.42, n = V(0, Math.cos(a), Math.sin(a)); j.blade(V(0, r, 0).addScaledVector(n, r * 0.95), n, V(1, 0, 0), r * 0.8, r * 0.28, () => green, { n: 2, flat: true }); }
    if (hair === 'bloempot') j.blob(V(0, r * 1.06, -r * 0.08), [r * 1.1, r * 1.04, r * 1.1], () => fur, { n: 6, m: 14, to: 0.46 });
  });
}

/** Kappersrol: wit met een rode en een blauwe slinger eromheen. */
function barber(j: Joiner, f: Fit, h: number) {
  j.at(f, () => {
    j.turned([[0.34, 0], [0.34, 0.12], [0.22, 0.2], [0.17, 0.32], [0.17, h - 0.22], [0.23, h - 0.14], [0.23, h], [0.12, h + 0.06]], [YELLOW, YELLOW, YELLOW, WHITE, WHITE, YELLOW, YELLOW, YELLOW], {}, 14);
    j.blob(V(0, h + 0.19, 0), 0.19, () => new Color(YELLOW), { n: 7, m: 12 });
    [RED, BLUE].forEach((hex, i) => { const c = new Color(hex); j.tube((t) => { const a = t * TAU * 1.7 + i * Math.PI; return V(Math.cos(a) * 0.115, 0.36 + t * (h - 0.64), Math.sin(a) * 0.115); }, () => 0.1, () => c, 30, 7); });
  });
}

/** Strandwinkel: een roeiboot die op zijn spiegel staat, met een gouden schaar die de gem vasthoudt. De krab knipt ook kokosnoten. */
export function schaar(b: Bench): Works {
  const { j, lit } = b, white = new Color(WHITE);
  // Overnaadse gangen, van binnen warm hout; de rand loopt om de luifel heen.
  for (let i = 0; i < 8; i++) { const a = -Math.PI / 2 + i * Math.PI / 8; skin(j, [a, a + Math.PI / 8 + 0.02], [0, 1], 2, 14, hull(1 - (i % 2) * 0.012), i % 7 ? shade(TEAL, i % 2 ? 1 : 0.92) : WHITE); }
  for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + i * Math.PI / 6; skin(lit, [a, a + Math.PI / 6 - 0.02], [0.08, 0.68], 2, 8, hull(0.94), shade(0xf0a95c, [1, 0.92, 1.06][i % 3]), -1); }
  for (const s of [-1, 1]) j.tube((t) => V(half(t) * s * 0.99, t * HIGH, rim(t)), () => 0.16, () => white, 30, 8);
  lit.block(4.3, 0.14, 1.5, 0xc98544, { y: FLOOR - 0.07, z: -0.72 });
  // Het voordek sluit de boot boven de luifel.
  for (let i = 0; i < 7; i++) skin(j, [-1 + i * 2 / 7, -1 + (i + 1) * 2 / 7 - 0.02], [0.64, 0.97], 1, 8, (u, t) => V(u * half(t) * 0.96, t * HIGH, rim(t) - 0.03), shade(WOOD, [1.06, 0.97, 1.1, 0.95, 1.04][i % 5]));
  // Roeibankjes als planken, vol kokosnoten met een nieuw kapsel.
  shelf(lit, { y: 1.78, z: -1.2 }, 4.3, [jar(0x5ec8e0), jar(YELLOW), tin(RED), jar(0xff9a6b), tin(BLUE), jar(TEAL), jar(0xff7ab0)]);
  shelf(lit, { y: 2.5, z: -1.2 }, 4.1, (['kuif', 'hanenkam', 'bloempot', 'kuif', 'hanenkam'] as const).map((h) => (o, f) => nut(o, f, 0.21, h)));
  counter(j, { hex: RED, front: TEAL }); canopy(lit, RED);
  for (const s of [-1, 1]) { pole(j, 2.5, { x: s * 2.2, y: STEP, z: 0.8 }, 0.09, WHITE); lamp(b, { x: s * 2.52, y: 2.86, z: 0.86 }, TEAL); }
  // De luifel hangt aan een roeispaan.
  j.tube((t) => V(-3 + t * 5.6, EAVE.y + 0.07, EAVE.z), () => 0.09, () => new Color(WOOD), 6, 8); j.slab(disc(0.3, 18).map(([x, y]) => [x * 1.8, y] as const), 0.1, YELLOW, { x: -3.35, y: EAVE.y + 0.07, z: EAVE.z }, 0.03);
  b.sign('De Gouden Schaar', { y: 4.2, z: 0.02, rx: -0.16 }, 3.4, 0.7, RED);
  barber(j, { x: -2.85, z: 1.15 }, 2.5);
  // Voor en na het knippen.
  crate(j, { x: -4.15, z: 0.75, ry: 0.12 }, { w: 1.9, h: 0.62, d: 0.9 }); nut(j, { x: -4.66, y: 0.62, z: 0.8, ry: 0.2 }, 0.42, 'woest'); nut(j, { x: -3.66, y: 0.62, z: 0.68, ry: 0.1 }, 0.36, 'kuif');
  b.note('voor', { x: -4.6, y: 0.3, z: 1.28, ry: 0.12, rz: -0.05 }, 0.72, 0.4); b.note('na', { x: -3.7, y: 0.31, z: 1.17, ry: 0.12, rz: 0.06 }, 0.58, 0.4);

  // Achter de boot vandaan knijpt een reuzenarm in de gem. De duim zit aan de hand vast, de vinger scharniert.
  const wrist = [2.85, 4.02, -0.55] as const, arm = new Toy(), finger = new Toy(); b.gem.position.set(wrist[0] + 0.02, wrist[1] + 1.02, wrist[2]);
  const swell = (t: number) => 0.2 + 0.17 * Math.sin(t * Math.PI) ** 0.8, teeth = (toy: Toy, at: readonly (readonly [number, number, number])[]) => { for (const [x, y, r] of at) toy.at({ p: [x, y, 0] }, () => toy.ball(r, GOLD, 10, 6)); };
  arm.sweep([[3.5, -0.2, -1.3], [4.05, 1.1, -1.2], [3.95, 2.3, -1]], swell, GOLD, { n: 10 }).sweep([[3.95, 2.3, -1], [3.65, 3.3, -0.8], [2.95, 3.95, -0.6]], swell, GOLD, { n: 10 });
  arm.at({ p: wrist }, () => { arm.at({ p: [-0.02, 0.32, 0] }, () => arm.ball([0.6, 0.56, 0.42], GOLD, 20, 12)); arm.sweep([[-0.3, 0.4, 0], [-0.86, 0.82, 0], [-0.98, 1.4, 0], [-0.62, 1.95, 0]], (t) => 0.38 - 0.31 * t ** 1.5, GOLD, { n: 14, sides: 12, flat: 0.75 }); teeth(arm, [[-0.68, 1.2, 0.12], [-0.68, 1.46, 0.11], [-0.58, 1.7, 0.09]]); });
  finger.ball(0.26, GOLD, 14, 8).sweep([[0, 0, 0], [0.42, 0.36, 0], [0.5, 0.86, 0], [0.26, 1.3, 0]], (t) => 0.27 - 0.21 * t ** 1.5, GOLD, { n: 12, sides: 12, flat: 0.75 }); teeth(finger, [[0.26, 0.62, 0.1], [0.26, 0.86, 0.09], [0.2, 1.08, 0.07]]);
  const snap = finger.mesh(); snap.position.set(wrist[0] + 0.42, wrist[1] + 0.52, wrist[2]); let last = 0;
  return {
    parts: [arm.mesh(), snap], chores: [
      { x: -1.3, yaw: Math.PI, act: 'work', for: 5 }, { x: 1.1, act: 'work', for: 6 }, { x: 0.2, act: 'idle', for: 5 }, { x: 1.5, yaw: Math.PI, act: 'work', for: 4 }, { x: -0.6, act: 'sleep', for: 11 }, { x: -0.6, act: 'idle', for: 3 },
    ],
    run(time, near) {
      // Twee keer knippen en dan een poos niets.
      const t = reducedMotion() ? 9 : time % 8.4, k = t < 0.62 ? t : t - 0.62, open = k < 0.24 ? 0.22 * Math.sin(k / 0.24 * Math.PI / 2) : k < 0.31 ? 0.22 - 0.36 * (k - 0.24) / 0.07 : -0.14 * Math.exp(-(k - 0.31) * 9);
      const beat = t < 0.31 ? 0 : t < 0.93 ? 1 : 2; if (beat !== last) { last = beat; if (beat && near) audio.play('tick', beat); }
      snap.rotation.z = -open;
    },
  };
}
