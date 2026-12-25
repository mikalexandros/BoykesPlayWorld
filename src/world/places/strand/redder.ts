import { Color, Vector3 } from 'three';
import { clamp } from '../../../core/noise';
import type { Kit } from '../../kit';
import { BLUE, enamel, IRON, lampion, RED, shade, WHITE, YELLOW } from '../../props';
import { TAU, V } from '../../sculpt';
import { disc, rounded } from '../../stationKit';
import { Decor, near, passer, Round, track } from './decor';

const SEAT = 2.5, INK = 0x172130;

/**
 * De badmeester: een krab op een veel te hoge stoel die niet op de zee let, maar op jou. Zijn kijker draait mee met wie er langsloopt,
 * en in de lens zie je zijn oog, zo groot als een bord.
 */
export function redder(kit: Kit) {
  const X = -45.9, Z = 36.7, y = Math.min(kit.terrain.height(X - 0.8, Z), kit.terrain.height(X + 0.8, Z)), p = kit.place(X, Z, 4, { y: y + 2 }), d = new Decor(p), round = new Round(11, 1, 3), { big } = d;
  d.letters(256, { naam: { w: 256, h: 74, draw: enamel('REDDER', '#e55140') } });

  // Schragenstoel: vier zware poten die naar elkaar toe leunen, met een trap aan de voorkant
  const foot = { x: X, y, z: Z, ry: 0.16 };
  big.at(foot, () => {
    for (const x of [-1, 1]) for (const z of [-1, 1]) big.block(0.22, SEAT + 0.3, 0.22, WHITE, { x: x * 0.76, y: SEAT / 2 - 0.1, z: z * 0.62, rz: x * 0.13, rx: -z * 0.1 }, 0.05);
    for (const [h, w] of [[0.5, 1.72], [1.0, 1.58], [1.5, 1.44]]) big.block(w, 0.16, 0.17, RED, { y: h, z: 0.78 - h * 0.1 }, 0.05);
    for (const x of [-1, 1]) big.block(0.15, 0.15, 1.3, RED, { x: x * 0.86, y: 0.82 }, 0.05);
    big.block(1.62, 0.2, 1.42, WHITE, { y: SEAT - 0.12 }, 0.06); big.turned([[0.3, SEAT - 0.02], [0.3, SEAT + 0.1], [0, SEAT + 0.1]], IRON, {}, 14);
    big.block(1.5, 0.5, 0.1, WHITE, { y: SEAT - 0.36, z: 0.72 }, 0.04); d.text('naam', rounded(1.4, 0.4, 0.07), [foot, { y: SEAT - 0.36, z: 0.78 }]);
    // Reddingsboei aan de zijkant
    big.tube((t) => V(-0.98, 1.5 + Math.sin(t * TAU) * 0.36, 0.24 + Math.cos(t * TAU) * 0.36), () => 0.13, (t) => new Color(Math.floor(t * 8) % 2 ? RED : WHITE), 24, 8);
    // Vlag in twee banen, op een mast achter de stoel
    big.block(0.13, 3.1, 0.13, WHITE, { x: 0.7, y: SEAT + 1.2, z: -0.62, rz: -0.05 }, 0.04);
  });
  d.small.at(foot, () => { d.small.at({ x: 1.3, y: SEAT + 2.36, z: -0.62, ry: 0.3 }, () => { d.small.slab([[0.55, 0], [0.5, 0.36], [-0.42, 0.4], [-0.42, 0]], 0.07, RED, {}, 0.02, 0.09); d.small.slab([[0.5, -0.34], [0.55, 0], [-0.42, 0], [-0.42, -0.38]], 0.07, YELLOW, {}, 0.02, 0.09); }); });

  // Draaistoel met rugleuning, en de kijker op een gaffel ervoor
  const chair = d.part((j) => {
    // Geel achter een rode krab: zo leest hij ook van verre
    j.block(1.24, 0.16, 1.0, YELLOW, { y: 0.08 }, 0.06); for (const [x, h] of [[-0.42, 0.84], [0, 0.98], [0.42, 0.84]]) j.block(0.37, h, 0.17, x ? YELLOW : shade(YELLOW, 1.12), { x, y: 0.1 + h / 2, z: -0.46 - h * 0.05, rx: -0.14 }, 0.07);
    j.block(0.16, 1.0, 0.16, IRON, { x: 0, y: 0.5, z: 0.66 }, 0.04); j.block(0.6, 0.14, 0.2, IRON, { y: 0.06, z: 0.6 }, 0.04);
  }, { x: X, y: y + SEAT + 0.1, z: Z });
  const scope = d.part((j) => { j.turned([[0.13, -0.42], [0.17, -0.4], [0.17, -0.3], [0.2, -0.26], [0.24, 0.42], [0.28, 0.44], [0.28, 0.54], [0, 0.54]], [IRON, IRON, YELLOW, BLUE, BLUE, YELLOW, YELLOW, YELLOW], { rx: Math.PI / 2 }, 16); }, { y: 1.02, z: 0.66 }, chair);
  const lens = d.part((j) => { j.turned([[0.21, -0.5], [0.21, 0.3], [0.38, 0.38], [0.42, 0.5], [0.36, 0.52], [0.34, 0.44]], [YELLOW, YELLOW, BLUE, YELLOW, YELLOW, INK], { rx: Math.PI / 2 }, 20); j.slab(disc(0.36, 22), 0.05, 0xe0ecf5, { z: 0.42 }, 0.01); }, { z: 0.5 }, scope);
  const eye = d.part((j) => { j.blob(V(0, 0, 0), [0.29, 0.29, 0.07], () => new Color(WHITE), { n: 8, m: 18 }); j.blob(V(0, -0.01, 0.055), [0.13, 0.17, 0.035], () => new Color(INK), { n: 6, m: 14 }); j.blob(V(0.045, 0.06, 0.085), [0.04, 0.048, 0.02], () => new Color(WHITE), { n: 4, m: 8 }); }, { z: 0.47 }, lens);
  big.at(foot, () => big.block(0.7, 0.12, 0.12, WHITE, { x: -0.98, y: SEAT + 0.02, z: -0.5 }, 0.03)); lampion(d.small, d.lit, { x: X - 1.24, y: y + SEAT, z: Z - 0.3 }, YELLOW, 0.95);
  d.done();

  const crab = kit.life.add('krab', { on: chair, at: [0, 0.16, -0.02], act: 'sit', hat: 'pet', busy: true, scale: 0.96 });
  // Is er niemand, dan zoekt hij de zee af: kijken, wachten, verder kijken.
  const sweep = track(0, -1, 1.6, -1, 2.3, -0.2, 4.6, -0.2, 5.2, 0.9, 7.6, 0.9, 8.5, -1), zoom = track(3.2, 0, 3.4, -0.1, 3.65, 0.5, 3.8, 0.42, 6.6, 0.42, 6.8, 0.48, 7.05, 0), blink = track(1.0, 1, 1.07, 0.1, 1.18, 1, 4.4, 1, 4.47, 0.1, 4.6, 1, 4.68, 0.1, 4.8, 1, 9.1, 1, 9.17, 0.1, 9.3, 1);
  let yaw = 0, dip = 0; const here = new Vector3(X, y, Z);
  p.animate((dt, time) => {
    const t = round.tick(dt, time), seen = near(here, 15), dx = passer.x - X, dz = passer.z - Z, k = dt ? 1 - Math.exp(-dt * 5) : 1, goal = seen ? Math.atan2(dx, dz) : sweep(t);
    yaw += Math.atan2(Math.sin(goal - yaw), Math.cos(goal - yaw)) * k; dip += ((seen ? clamp(Math.atan2(y + SEAT - passer.y - 0.2, Math.hypot(dx, dz)), 0, 0.62) : 0.06) - dip) * k;
    chair.rotation.y = yaw; scope.rotation.x = dip; lens.position.z = 0.5 + zoom(t); eye.scale.set(1 + zoom(t) * 0.3, blink(t) * (1 + zoom(t) * 0.3), 1); eye.position.x = seen ? 0 : track(0, 0, 2, 0.05, 3, -0.05, 6, 0.05, 8, 0)(t);
    if (round.hits(3.6) && seen) crab.emote('uitroep', 1.3);
  });
}
