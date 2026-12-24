import { Color } from 'three';
import { shade } from '../../props';
import { TAU, V } from '../../sculpt';
import type { Joiner } from '../../stationKit';
import { CHALK, CHALK_LOW } from './huis';

/** Straal en hoogte van boven naar beneden; de laatste drie ringen liggen onder water, waar het schuim tegenaan spoelt. */
const RINGS = [[0, 1.02], [0.55, 1.01], [0.8, 0.98], [0.9, 0.9], [0.96, 0.66], [0.94, 0.6], [1.06, 0.52], [1.12, 0.3]] as const, FOOT = [[1.14, 0.06], [1.17, -0.02], [1.34, -0.35], [1.75, -1.3]] as const;

/** Kalkrots in zee met een vlakke zitplek op hoogte `h` en een laag eronder die uitsteekt. Alleen voor `wet`-materiaal. */
export function islet(j: Joiner, x: number, z: number, r: number, h: number, seed: number, squash = 0.85) {
  const wob = (a: number) => 1 + 0.09 * Math.sin(a * 2 + seed) + 0.06 * Math.sin(a * 3 + seed * 2.3) + 0.035 * Math.sin(a * 5 + seed * 4.1), top = new Color(CHALK), low = new Color(CHALK_LOW), damp = new Color(shade(CHALK_LOW, 0.8)), m = 26;
  const rings = [...RINGS.map(([k, y]) => [k, y * h] as const), ...FOOT], at = ([k, y]: readonly [number, number], a: number) => V(x + Math.cos(a) * r * k * wob(a), y, z + Math.sin(a) * r * k * wob(a) * squash);
  let last: number[] = [];
  rings.forEach((ring, i) => {
    const row = Array.from({ length: m }, (_, k) => {
      const a = k / m * TAU, n = i ? at(ring, a + 0.05).sub(at(ring, a - 0.05)).cross(at(rings[Math.min(rings.length - 1, i + 1)], a).sub(at(rings[i - 1], a))).normalize() : V(0, 1, 0);
      return j.vertex(at(ring, a), n.y < -0.4 ? n.negate() : n, i < 4 ? top : i < 9 ? low : damp);
    });
    if (i) row.forEach((q, k) => { const t = (k + 1) % m; j.triangle(last[k], q, last[t]); j.triangle(last[t], q, row[t]); });
    last = row;
  });
}
