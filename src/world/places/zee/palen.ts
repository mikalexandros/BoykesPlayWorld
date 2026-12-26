import { Bone, Color } from 'three';
import type { Kit } from '../../kit';
import { BLUE, IRON, PILE, RED, ROPE, shade, WHITE } from '../../props';
import { TAU, V } from '../../sculpt';
import type { Works } from '../../motion/works';
import type { Foam } from './schuim';

/** Meerpalen in ondiep water, op plekken die vanaf het pad te zien zijn. De hoogte is die van de hoogste paal: daar zitten de meeuwen graag. */
export const PILES: readonly (readonly [x: number, z: number, high: number, yaw: number])[] = [[-25.6, 28.4, 1.75, 0.4], [1.6, 22.6, 2.05, 2.1], [12, 21.8, 1.8, 3.4], [-26, -9, 1.7, 1.2], [-44.4, -7, 1.95, 5], [50.4, 13.6, 2.3, 4.2], [-39.6, 56.9, 3, 0.8], [-27.7, 57.4, 2.7, 2.6]];
/** Drie palen die tegen elkaar aan leunen, met een dik touw erom. De witte koppen zijn voor de schippers. */
export function piles(w: Works, foam: Foam, still: Bone) {
  const rope = new Color(ROPE);
  w.on(still);
  for (const [x, z, high, yaw] of PILES) w.at({ x, z, ry: yaw }, () => {
    for (let i = 0; i < 3; i++) {
      const a = i / 3 * TAU, h = high * [1, 0.76, 0.62][i], r = 0.27;
      w.turned([[r * 1.12, -2.4], [r, h - 0.62], [r, h - 0.6], [r * 1.04, h - 0.6], [r * 1.04, h - 0.42], [r, h - 0.42], [r, h - 0.4], [r, h - 0.05], [r * 0.86, h], [0, h]], [shade(PILE, 0.72), PILE, PILE, RED, RED, RED, WHITE, WHITE, WHITE], { x: Math.sin(a) * 0.27, z: Math.cos(a) * 0.27, rx: -Math.cos(a) * 0.05, rz: Math.sin(a) * 0.05 }, 12);
    }
    for (const y of [0.42, 0.58]) w.tube((t) => { const a = t * TAU, k = 0.56 + 0.05 * Math.cos(a * 3); return V(Math.sin(a) * k, high * y - 0.12, Math.cos(a) * k); }, () => 0.075, () => rope, 18, 6);
    const rim = foam.rim(1.3, 1.3); rim.x = x; rim.z = z; rim.wide = 0.07;
  });
}

/** Boeien die de vaargeul aanwijzen, om en om rood en blauw. Op het platte dak past precies één meeuw. */
export const BUOYS: readonly (readonly [x: number, z: number])[] = [[-44.6, 54], [-61, 48.4], [-19.5, 16], [-45, 19.4], [4.5, 51.4], [27, 56.5], [74, 20.5], [52, 63.5]];
export const FLAT = 1.5;
/** Hoe ver boei `i` nu is opgetild door de golven. */
export const lift = (i: number, time: number) => 0.09 * Math.sin(time * 1.15 + i * 1.9);
export function buoys(kit: Kit, w: Works, foam: Foam): Bone[] {
  const all = BUOYS.map(([x, z], i) => {
    const b = new Bone(), hex = i % 2 ? BLUE : RED, rim = foam.rim(1.5, 1.5); b.position.set(x, 0, z); rim.x = x; rim.z = z; rim.wide = 0.08;
    w.on(b).turned([[0.3, -0.6], [0.66, -0.4], [0.74, -0.05], [0.7, 0.24], [0.56, 0.36]], [shade(hex, 0.8), hex, hex, hex], {}, 18); w.turned([[0.76, -0.02], [0.8, 0.04], [0.8, 0.14], [0.74, 0.2]], WHITE, {}, 18);
    w.turned([[0.46, 0.34], [0.36, 0.7], [0.35, 0.7], [0.27, 1.06], [0.27, 1.06], [0.22, 1.3]], [WHITE, WHITE, hex, hex, WHITE], {}, 16); w.turned([[0.2, 1.28], [0.3, 1.34], [0.3, 1.44], [0.2, FLAT], [0, FLAT]], IRON, {}, 16);
    return b;
  });
  kit.animate((_, time) => all.forEach((b, i) => { b.position.y = lift(i, time); b.rotation.set(0.07 * Math.sin(time * 0.9 + i), i, 0.07 * Math.sin(time * 1.2 + i * 2.3)); }));
  return all;
}
