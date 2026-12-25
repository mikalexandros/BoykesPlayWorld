import { Color, type Bone } from 'three';
import { PILE, RED, ROPE, shade, WHITE } from '../../props';
import { TAU, V } from '../../sculpt';
import type { Works } from '../../train/works';
import type { Foam } from './schuim';

/** Meerpalen in ondiep water, op plekken die vanaf het pad te zien zijn. De hoogte is die van de hoogste paal: daar zitten de meeuwen graag. */
export const PILES: readonly (readonly [x: number, z: number, high: number, yaw: number])[] = [[-25.6, 28.4, 1.75, 0.4], [1.6, 22.6, 2.05, 2.1], [12, 21.8, 1.8, 3.4], [-26, -9, 1.7, 1.2], [-44.4, -7, 1.95, 5], [50.4, 13.6, 2.3, 4.2]];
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
