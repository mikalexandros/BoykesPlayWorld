import { Color, type BufferGeometry } from 'three';
import { clamp } from '../../../core/noise';
import { clay } from '../../materials';
import { Sculpt, V } from '../../sculpt';

/** Wolk van een paar dikke bollen: wit met een koele onderkant, ongeveer twee en een half breed. */
export function cloudShape(n = 9): BufferGeometry {
  const g = new Sculpt(), low = new Color(0x9bc4e6), high = new Color(0xffffff);
  for (const [x, y, z, r] of [[0, 0, 0, 0.78], [0.78, -0.12, 0.1, 0.55], [-0.78, -0.14, 0.06, 0.56], [0.34, 0.38, -0.05, 0.6], [-0.36, 0.3, 0.12, 0.52], [0.08, -0.14, 0.44, 0.54]] as const) g.blob(V(x, y, z), [r, r * 0.86, r], (_, p) => low.clone().lerp(high, clamp((p.y + 0.6) * 1.7)), { n, m: Math.round(n * 1.5) });
  return g.build();
}
export const CLOUD = clay({ glow: 0.14, rim: 0.6 });
