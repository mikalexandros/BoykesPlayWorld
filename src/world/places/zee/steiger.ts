import { Color, Vector3 } from 'three';
import type { Kit } from '../../kit';
import { BEAM, BLUE, boat, CREAM, deck, IRON, PILE, pole, RED, rope, shade, TEAL, WHITE, YELLOW } from '../../props';
import { TAU, V } from '../../sculpt';
import { rounded, type Fit, type Joiner } from '../../joiner';
import { Decor } from '../strand/decor';
import { parasol } from './reuzenrad';
import type { Foam } from './schuim';

const red = new Color(RED), cream = new Color(CREAM);
/** Reddingsboei in het xy-vlak, rood en wit. */
export const lifebuoy = (j: Joiner, f: Fit, r = 0.42) => j.at(f, () => j.tube((t) => V(Math.cos(t * TAU) * r, Math.sin(t * TAU) * r, 0), () => r * 0.29, (t) => (Math.floor(t * 8 + 0.5) % 2 ? red : cream), 32, 9));
/** Surfplank die rechtop staat, met een brede baan en een dunne in het midden. `f` is het midden van de staart. */
export function surfboard(j: Joiner, f: Fit, hex: number, band: number, h = 2.5) {
  const w = h * 0.145, half = Array.from({ length: 13 }, (_, i) => { const t = i / 12; return [w * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.84)) ** 0.62 * (t > 0.6 ? 1 : 0.94 + t * 0.1), t * h] as const; });
  const outline = [...half, ...half.slice(0, -1).reverse().map(([x, y]) => [-x, y] as const)], strip = (a: number, b: number) => outline.filter(([, y]) => y >= h * a && y <= h * b).map(([x, y]) => [x * 0.93, y] as const);
  j.at(f, () => { j.slab(outline, 0.13, hex, {}, 0.045); j.slab(strip(0.3, 0.52), 0.15, band, {}, 0.02); j.slab([[0.035, h * 0.06], [0.035, h * 0.94], [-0.035, h * 0.94], [-0.035, h * 0.06]], 0.146, band, {}, 0.01); });
}
/** Dikke meerpaal met een rode kraag en een witte kop. */
export const mooring = (j: Joiner, f: Fit, h: number, deep: number, r = 0.24) => j.turned([[r * 1.12, -deep], [r, h - 0.6], [r * 1.05, h - 0.6], [r * 1.05, h - 0.38], [r, h - 0.38], [r, h - 0.05], [r * 0.84, h], [0, h]], [shade(PILE, 0.72), PILE, RED, RED, WHITE, WHITE, WHITE], f, 12);

/** Het steigertje bij START: een roeibootje aan een touw, een visser die nog nooit iets ving, en op het zand surfplanken en een parasol. */
export function jetty(kit: Kit, foam: Foam) {
  const X = -49.6, Z = 50.7, Y = 1.3, p = kit.place(X, Z - 1.5, 9, { y: 1 }), d = new Decor(p), { big, small } = d, ground = (x: number, z: number) => kit.terrain.height(x, z);
  deck(big, { x: X, y: Y, z: Z }, 2.5, 6.4, 6);
  for (const [x, z] of [[-1.2, 2.9], [1.2, 2.9], [1.2, 0.1]]) mooring(big, { x: X + x, y: Y, z: Z + z }, 0.95, 6);
  pole(big, 1.9, { x: X - 1.2, y: Y - 0.2, z: Z - 2.7 }, 0.12, WHITE); lifebuoy(small, { x: X - 1.2, y: Y + 1.05, z: Z - 2.52 });
  // Een emmer en een touw dat al klaarligt
  small.turned([[0.17, 0], [0.24, 0.36], [0.27, 0.37], [0.27, 0.42], [0.2, 0.4], [0.16, 0.1], [0, 0.1]], [BLUE, BLUE, WHITE, WHITE, IRON, IRON], { x: X - 0.75, y: Y, z: Z + 1.5 }, 14);
  for (let i = 0; i < 3; i++) small.tube((t) => V(X + 0.6 + Math.cos(t * TAU) * (0.34 - i * 0.05), Y + 0.06 + i * 0.09, Z - 0.8 + Math.sin(t * TAU) * (0.34 - i * 0.05)), () => 0.06, () => cream, 18, 6);

  const row = d.part((j) => { boat(j, { ry: -Math.PI / 2 }, { l: 3.6, w: 1.6, h: 0.9, hex: RED }); j.block(0.12, 0.09, 2.3, BEAM, { x: 0.3, y: 0.62, ry: 0.16 }, 0.03); j.block(0.3, 0.07, 0.6, WHITE, { x: 0.12, y: 0.62, z: -1.2, ry: 0.16 }, 0.03); }, { x: X + 2.5, z: Z + 1.2 }), rim = foam.rim(1.5, 3.3);
  rim.x = X + 2.5; rim.z = Z + 1.2; rim.wide = 0.08; rope(small, V(X + 1.2, Y + 0.45, Z + 2.9), V(X + 2.45, 0.85, Z + 2.85), 0.16, 0.05);

  // Op het zand: drie surfplanken in een rek, en een parasol met een handdoek
  const rack = { x: X + 4.6, y: ground(X + 4.6, Z - 4.6) - 0.05, z: Z - 4.6, ry: -0.2 };
  big.at(rack, () => { for (const s of [-1, 1]) pole(big, 1.3, { x: s * 1.35, z: -0.2 }, 0.1); big.block(3, 0.16, 0.16, WHITE, { y: 1.12, z: -0.2 }, 0.05); ([[-0.85, WHITE, RED, 2.5], [0, BLUE, WHITE, 2.8], [0.85, RED, WHITE, 2.45]] as const).forEach(([x, hex, band, h]) => surfboard(big, { x, z: 0.16, rx: -0.12, rz: x * -0.05 }, hex, band, h)); });
  const spot = { x: X - 2.9, y: ground(X - 2.9, Z - 3.9), z: Z - 3.9 };
  pole(big, 2.1, { ...spot, y: spot.y - 0.1, rz: 0.08 }, 0.08, WHITE); parasol(big, { ...spot, x: spot.x - 0.17, y: spot.y + 2.1, rz: 0.12 }, 1.3, 0.6, RED); big.blob(V(spot.x - 0.17, spot.y + 2.15, spot.z), 0.12, () => cream, { n: 6, m: 10 });
  const towel: Fit = { x: X - 2.3, y: ground(X - 2.3, Z - 3.6) + 0.05, z: Z - 3.6, ry: 0.3 }; small.at(towel, () => { small.slab(rounded(1.1, 2, 0.12), 0.07, WHITE, { rx: -Math.PI / 2 }, 0.03); for (const z of [-0.6, 0, 0.6]) small.block(1.08, 0.085, 0.26, z ? BLUE : TEAL, { z }, 0.02); });
  small.block(0.5, 0.5, 0.4, YELLOW, { x: X - 3.9, y: ground(X - 3.9, Z - 4.6) + 0.22, z: Z - 4.6, ry: 0.4 }, 0.07); small.block(0.54, 0.12, 0.44, BLUE, { x: X - 3.9, y: ground(X - 3.9, Z - 4.6) + 0.5, z: Z - 4.6, ry: 0.4 }, 0.04);
  d.done();

  const angler = kit.life.add('kokko', { at: [X - 0.2, Y, Z + 2.7], yaw: -0.2, look: 3, hat: 'strohoed', act: 'work', hold: 'hengel' });
  kit.life.add('krab', { at: [X - 2.3, towel.y! + 0.02, Z - 3.6], yaw: 0.3, look: 1, act: 'sleep', busy: true }); kit.life.add('zaadje', { on: row, at: [0, 0.42, -0.2], yaw: 0.6, look: 1, act: 'sit' });
  let sigh = 6; const at = new Vector3();
  p.animate((dt, time) => {
    row.position.y = 0.05 + 0.05 * Math.sin(time * 1.1); row.rotation.set(0.03 * Math.sin(time * 0.9), 0.1 + 0.04 * Math.sin(time * 0.4), 0.05 * Math.sin(time * 1.3), 'YXZ');
    if ((sigh -= dt) < 0) { sigh = 9 + Math.random() * 6; angler.emote(Math.random() < 0.7 ? 'zzz' : 'vraag', 1.6); kit.puffs.burst(at.set(X - 0.6, 0.05, Z + 4.4), { count: 3, size: 0.12, speed: 0.6, up: 0.4, life: 0.4 }); }
  });
}
