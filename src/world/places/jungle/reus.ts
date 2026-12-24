import type { BufferGeometry, Vector3 } from 'three';
import { arc, BARK, crown, JUNGLE, MEADOW, type Pad } from '../../flora/leaf';
import { PAL } from '../../palette';
import { Sculpt, TAU, tone, V, type Family } from '../../sculpt';
import type { Joiner } from '../../stationKit';

/** Hart van de stam op hoogte `y`: een luie bocht, zodat hij gegroeid is en niet gedraaid. */
export const core = (y: number) => V(25.4 + Math.sin(y * 0.24 - 0.6) * 0.42, y, 15.25 + y * 0.035);

/** Vijf plankwortels. Tussen de zuidelijke en de westelijke blijft de voet vrij: daar landt de lift. */
const FINS = 5, TURN = 0.23, FOOT = -1.2, NECK = 17.6;

/** Tak van de stam naar `to`; hij vertrekt laag en komt van onderen aan, want hij draagt iets. */
const limb = (j: Joiner, y: number, to: Vector3, r: number, dip = 0.35) => {
  const from = core(y), mid = from.clone().lerp(to, 0.5); mid.y = Math.min(from.y, to.y) + Math.abs(to.y - from.y) * dip;
  j.tube(arc(from, mid, to), (t) => r * (1.25 - 0.62 * t ** 0.7) + r * 0.5 * Math.exp(-t * 9), (t) => tone(BARK, 0.3 + t * 0.34), 9, 10);
};

/** Stam, wortels en de takken waar het dorp op rust. `ground` is het terrein, want de wortels volgen de helling. */
export function stam(j: Joiner, ground: (x: number, z: number) => number, holds: readonly (readonly [y: number, to: Vector3, r: number])[]) {
  // De grond ligt aan de noordkant drie meter lager dan aan de zuidkant: per richting begint de voet ergens anders.
  const sole = Array.from({ length: 48 }, (_, i) => ground(core(3).x + Math.sin(i / 48 * TAU) * 2.6, core(3).z + Math.cos(i / 48 * TAU) * 2.6)), at = (a: number) => sole[Math.round(a / TAU * 48) % 48];
  j.tube((t) => core(FOOT + (NECK - FOOT) * t), (t, a) => {
    const y = FOOT + (NECK - FOOT) * t, low = Math.min(1.4, Math.exp((at(a) - y) / 1.75)), fin = Math.max(0, Math.cos((a + TURN) * FINS / 2 % Math.PI)) ** 2;
    return 1.92 - y * 0.048 + low * (0.35 + 1.05 * fin) + Math.cos(a * 7 + y * 0.35) * 0.045 + Math.exp((y - NECK) / 1.6) * 0.5;
  }, (t) => tone(BARK, 0.06 + t * 0.62), 26, 40);
  for (let i = 0; i < FINS; i++) {
    const a = i / FINS * TAU - TURN, long = [4.6, 3.6, 3.2, 3.2, 3.4][i], bend = [0.35, -0.4, 0.3, -0.3, 0.4][i], hold = core(3), place = (d: number) => { const b = a + bend * (d / long) ** 2, x = hold.x + Math.sin(b) * d, z = hold.z + Math.cos(b) * d; return V(x, ground(x, z), z); };
    j.tube((t) => { const d = 1.5 + long * t, p = place(d); p.y += 0.95 * (1 - t) ** 2.2 - 0.12 - t * 0.2; return p; }, (t) => 0.62 * (1 - t) ** 0.7 + 0.1, (t) => tone(BARK, 0.32 - t * 0.14), 10, 9);
  }
  // Dikke banen schors draaien mee omhoog: van dichtbij reliëf, van veraf geen vlakke bruine zuil
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * TAU + 0.12, from = 4.6 + (i * 5 % 4) * 0.9, to = 13.6 + (i * 7 % 5) * 0.7, on = (y: number, out: number) => { const c = core(y), b = a + (y - 8) * 0.045, r = 1.92 - y * 0.048 + Math.min(1.4, Math.exp((at(((b % TAU) + TAU) % TAU) - y) / 1.75)) * 0.5 + out; return V(c.x + Math.sin(b) * r, y, c.z + Math.cos(b) * r); };
    j.tube((t) => on(from + (to - from) * t, -0.09), (t) => 0.3 * Math.sin(Math.PI * (0.08 + t * 0.84)) ** 0.6, (t) => tone(BARK, 0.42 + t * 0.32), 12, 7);
  }
  // Mos op de schouders van de wortels
  for (const [i, d] of [[0, 1.9], [1, 2.1], [4, 2]] as const) { const a = i / FINS * TAU - TURN, c = core(3), x = c.x + Math.sin(a) * d, z = c.z + Math.cos(a) * d; j.blob(V(x, ground(x, z) + 0.72, z), [0.62, 0.34, 0.62], (t) => tone(MEADOW, 0.3 + t * 0.6), { n: 6, m: 12, wob: 0.14, seed: i }); }
  for (const [y, to, r] of holds) limb(j, y, to, r);
}

/** Liaan met grote bladeren om en om; hangt aan een tak of een kussen. */
function vine(g: Sculpt, from: Vector3, long: number, lean: number) {
  const hang = arc(from, V(from.x + lean * 0.4, from.y - long * 0.5, from.z), V(from.x + lean, from.y - long, from.z + 0.2)), n = Math.round(long * 2.4);
  g.tube(hang, () => 0.075, () => tone(JUNGLE, 0.36), 6, 6, (_, t) => 0.05 + 0.22 * t);
  for (let k = 0; k < n; k++) { const t = 0.12 + k / n * 0.86, s = k % 2 ? 1 : -1; g.blade(hang(t), V(s * 0.9, -0.7, 0.3), V(s * 0.3, 0.5, 1), 0.62 - t * 0.14, 0.25, (u) => tone(JUNGLE, 0.44 + u * 0.42), { n: 3, bend: -0.5, sway: 0.06 + 0.2 * t, flat: true, taper: 0.2 }); }
}

/** Bladerdak in kussens. De onderrand blijft hoog genoeg voor wie op de hangbrug loopt, en ruim uit de buurt van de camera boven de grot. */
const PADS: readonly Pad[] = [
  [V(24.6, 21, 15.8), [3.7, 2.2, 3.3]], [V(19.2, 18.7, 15.4), [3.1, 1.9, 2.8]], [V(29.8, 18.9, 16.4), [2.9, 1.9, 2.6]],
  [V(22, 18.9, 19), [2.5, 1.6, 2.2]], [V(27.2, 19.2, 18.9), [2.5, 1.6, 2.1]], [V(24.2, 18.6, 13), [2.7, 1.6, 1.9]],
  [V(15.5, 15.3, 14.2), [1.8, 1.15, 1.6]], [V(33.4, 14.8, 14.6), [1.8, 1.15, 1.5]],
];
const FLOWER: readonly (readonly [x: number, z: number, y: number, petal: Family])[] = [[23.2, 17.8, 22.4, PAL.apricot], [27, 15.6, 22.2, PAL.orchid], [18.4, 17, 20.1, PAL.orchid], [30.6, 17.9, 20.1, PAL.apricot], [21.2, 20.4, 19.8, PAL.apricot], [28, 20.3, 20.1, PAL.orchid], [15.1, 15, 16.2, PAL.apricot]];

/** Takken naar de kussens toe, en de kroon zelf. */
export function kroon(j: Joiner): BufferGeometry {
  const g = new Sculpt(), span: [number, number] = [13.4, 23.2], heart = V(24.6, 15.5, 15.6);
  for (const [i, pad] of PADS.entries()) {
    if (i) limb(j, i > 5 ? 11.2 : 13.4 + (i % 3) * 0.9, pad[0], i > 5 ? 0.36 : 0.52, i > 5 ? 0.5 : 0.2);
    crown(g, pad, JUNGLE, { seed: 11 + i * 5, span: i > 5 ? [pad[0].y - 2.2, pad[0].y + 1.6] : span, heart, beside: PADS, waves: 4, sway: 0.12 });
  }
  for (const [x, y, z, long, lean] of [[16.4, 14.6, 15.4, 3.1, -0.3], [23.7, 16.4, 17.6, 1.5, 0.2], [32.6, 14.3, 15.6, 2.4, 0.4], [33.9, 14.2, 15.2, 3.4, 0.2]]) vine(g, V(x, y, z), long, lean);
  for (const [i, [x, z, y, petal]] of FLOWER.entries()) g.flower(V(x, y, z), V((x - heart.x) * 0.07, 1, (z - heart.z) * 0.07 + 0.35), 0.62, 5, (t) => tone(petal, 0.3 + t * 0.5), { open: 0.72, bend: -0.7, width: 0.46, round: 0.42, sway: 0.12, twist: i * 0.4, heart: (t) => tone(PAL.gold, 0.5 + t * 0.4), heartSize: 0.32 });
  return g.build();
}
