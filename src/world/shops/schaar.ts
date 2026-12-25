import { Color, InstancedMesh, Object3D } from 'three';
import { audio } from '../../core/audio';
import { reducedMotion } from '../../core/settings';
import { GOLD, Toy, TOY } from '../goods/toy';
import { BLUE, crate, pole, RED, shade, TEAL, WHITE, WOOD, YELLOW } from '../props';
import { TAU, V } from '../sculpt';
import { disc, type Fit, type Joiner } from '../stationKit';
import { canopy, counter, EAVE, FLOOR, jar, lamp, shelf, skin, STEP, tin, type Bench, type Thing, type Works } from './front';

/** De boot staat op zijn spiegel: `t` loopt van de grond (0) naar de punt van de boeg (1). */
const HIGH = 5.75, half = (t: number) => 3.05 * (1 - t ** 2.9) * (0.84 + 0.16 * Math.min(1, t / 0.4)), rim = (t: number) => -0.42 + 0.4 * t * t, deep = (t: number) => 1.6 * (1 - t ** 4);
const hull = (k: number) => (a: number, t: number) => V(half(t) * k * Math.sin(a), t * HIGH, rim(t) - deep(t) * k * Math.max(0, Math.cos(a)) ** 0.75);

/** Kokosnoot van de kapper: drie kiemgaatjes als gezicht, en haar naar keuze. */
function nut(j: Joiner, f: Fit, r: number, hair: 'woest' | 'kuif' | 'hanenkam' | 'bloempot') {
  const shell = new Color(hair === 'woest' ? 0x927149 : 0xad8b60), fur = new Color(0xb48954), dark = new Color(0x463724), green = new Color(0x4a9957);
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

/** Klant van de kapper, op de plank: zo kan het ook. */
const model = (hair: Parameters<typeof nut>[3], r = 0.27): Thing => (j, f) => nut(j, f, r, hair);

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
  for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + i * Math.PI / 6; skin(lit, [a, a + Math.PI / 6 - 0.02], [0.08, 0.68], 2, 8, hull(0.94), shade(0xe15647, [1, 0.92, 1.06][i % 3]), -1); }
  for (const s of [-1, 1]) j.tube((t) => V(half(t) * s * 0.99, t * HIGH, rim(t)), () => 0.16, () => white, 30, 8);
  lit.block(4.3, 0.14, 1.5, 0xba905e, { y: FLOOR - 0.07, z: -0.72 });
  // Het voordek sluit de boot boven de luifel.
  for (let i = 0; i < 7; i++) skin(j, [-1 + i * 2 / 7, -1 + (i + 1) * 2 / 7 - 0.02], [0.64, 0.97], 1, 8, (u, t) => V(u * half(t) * 0.96, t * HIGH, rim(t) - 0.03), shade(WOOD, [1.06, 0.97, 1.1, 0.95, 1.04][i % 5]));
  // Roeibankjes als planken, vol kokosnoten met een nieuw kapsel.
  shelf(lit, { y: 1.78, z: -1.2 }, 4.3, [model('hanenkam'), model('kuif', 0.24), jar(YELLOW, WHITE, 1.3), model('bloempot'), model('woest', 0.24)]);
  shelf(lit, { y: 2.56, z: -1.2 }, 4.1, [tin(RED), jar(0xe4c094), tin(BLUE), jar(TEAL), jar(0xfcf9f5), tin(YELLOW)]);
  counter(j, { hex: RED, front: TEAL }); canopy(lit, RED);
  for (const s of [-1, 1]) { pole(j, 2.5, { x: s * 2.2, y: STEP, z: 0.8 }, 0.09, WHITE); lamp(b, { x: s * 2.52, y: 2.86, z: 0.86 }, TEAL); }
  // De luifel hangt aan een roeispaan.
  j.tube((t) => V(-3 + t * 5.6, EAVE.y + 0.07, EAVE.z), () => 0.09, () => new Color(WOOD), 6, 8); j.slab(disc(0.3, 18).map(([x, y]) => [x * 1.8, y] as const), 0.1, YELLOW, { x: -3.35, y: EAVE.y + 0.07, z: EAVE.z }, 0.03);
  b.sign('De Gouden Schaar', { y: 4.2, z: 0.02, rx: -0.16 }, 3.4, 0.7, RED);
  barber(j, { x: -2.85, z: 1.15 }, 2.5);
  // Voor en na het knippen.
  crate(j, { x: -4.15, z: 0.75, ry: 0.12 }, { w: 1.9, h: 0.62, d: 0.9 }); nut(j, { x: -4.66, y: 0.62, z: 0.8, ry: 0.2 }, 0.42, 'woest'); nut(j, { x: -3.66, y: 0.62, z: 0.68, ry: 0.1 }, 0.36, 'kuif');
  b.note('voor', { x: -4.6, y: 0.3, z: 1.28, ry: 0.12, rz: -0.05 }, 0.72, 0.4); b.note('na', { x: -3.7, y: 0.31, z: 1.17, ry: 0.12, rz: 0.06 }, 0.58, 0.4);

  // Achter de boot vandaan knijpt een reuzenkrab in de gem: een rode arm met een gouden schaar. Duim en vinger zijn hetzelfde gietsel.
  const wrist = V(2.85, 4.02, -0.55), red = new Color(shade(RED, 0.98)), swell = (t: number) => 0.2 + 0.18 * Math.sin(t * Math.PI) ** 0.8, bone = (...p: [number, number, number][]) => { const [a, m, c] = p.map((q) => V(...q)); j.tube((t) => a.clone().lerp(m, t).lerp(m.clone().lerp(c, t), t), swell, () => red, 12, 12); };
  bone([3.5, -0.3, -1.3], [4.35, 1, -1.2], [3.98, 2.3, -1]); bone([3.98, 2.2, -1], [3.7, 3.7, -0.8], [2.9, 4.1, -0.58]); j.blob(V(3.98, 2.26, -1), 0.24, () => red, { n: 6, m: 10 }); j.blob(V(2.85, 4.36, -0.55), [0.62, 0.52, 0.42], () => red, { n: 10, m: 16 });
  for (const [x, y] of [[2.55, 4.62], [2.85, 4.72], [3.15, 4.6]]) j.blob(V(x, y - 0.12, -0.18), 0.09, () => new Color(0xed887d), { n: 4, m: 7 });
  const pincer = new Toy(); pincer.ball(0.25, GOLD, 14, 8).sweep([[0, 0, 0], [0.44, 0.34, 0], [0.56, 0.88, 0], [0.28, 1.36, 0]], (t) => 0.29 - 0.22 * t ** 1.5, GOLD, { n: 14, sides: 12, flat: 0.75 }); for (const [x, y, r] of [[0.28, 0.62, 0.1], [0.3, 0.88, 0.09], [0.22, 1.12, 0.07]]) pincer.at({ p: [x, y, 0] }, () => pincer.ball(r, GOLD, 10, 6));
  const claw = new InstancedMesh(pincer.mesh().geometry, TOY, 2), pose = new Object3D(); claw.castShadow = true; b.gem.position.copy(wrist).add(V(0.02, 0.84, 0.04)); let last = 0;
  return {
    parts: [claw], chores: [
      { x: -1.3, yaw: Math.PI, act: 'work', for: 5 }, { x: 1.1, act: 'work', for: 6 }, { x: 0.2, act: 'idle', for: 5 }, { x: 1.5, yaw: Math.PI, act: 'work', for: 4 }, { x: -0.6, act: 'sleep', for: 11 }, { x: -0.6, act: 'idle', for: 3 },
    ],
    run(time, near) {
      // Twee keer knippen en dan een poos niets.
      const t = reducedMotion() ? 9 : time % 8.4, k = t < 0.62 ? t : t - 0.62, open = k < 0.24 ? 0.22 * Math.sin(k / 0.24 * Math.PI / 2) : k < 0.31 ? 0.22 - 0.36 * (k - 0.24) / 0.07 : -0.14 * Math.exp(-(k - 0.31) * 9);
      const beat = t < 0.31 ? 0 : t < 0.93 ? 1 : 2; if (beat !== last) { last = beat; if (beat && near) audio.play('tick', beat); }
      for (const s of [-1, 1]) { pose.position.copy(wrist).add(V(s * 0.4, 0.5, 0)); pose.rotation.set(0, s < 0 ? Math.PI : 0, s < 0 ? open * 0.4 : -open); pose.scale.setScalar(s < 0 ? 1.16 : 1); pose.updateMatrix(); claw.setMatrixAt(s < 0 ? 0 : 1, pose.matrix); } claw.instanceMatrix.needsUpdate = true;
    },
  };
}
