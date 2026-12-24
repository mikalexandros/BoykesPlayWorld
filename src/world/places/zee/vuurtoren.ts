import { Color, Mesh } from 'three';
import type { Kit } from '../../kit';
import { MAT } from '../../materials';
import { crate, deck, IRON, pole, RED, ROPE, sack, TEAL, WHITE, YELLOW } from '../../props';
import { SPOTS } from '../../setpieces';
import { V } from '../../sculpt';
import { Joiner, rounded } from '../../stationKit';
import type { Foam } from './schuim';

/** Rond de vuurtoren: een steigertje waar de postboot aanlegt, een brievenbus, en de wachter op zijn galerij. */
export function buildLighthouse(kit: Kit, foam: Foam) {
  const [x, z] = SPOTS.tower, ground = kit.terrain.height(x, z), place = kit.place(x, z + 5, 7, { y: 2, far: 120 }), j = new Joiner(), rope = new Color(ROPE);
  deck(j, { x, y: 0.86, z: z + 5.7, ry: Math.PI / 2 }, 4.2, 1.9, 2.6);
  for (const s of [-1, 1]) { pole(j, 1.75, { x: x + s * 0.86, y: 0, z: z + 7.5 }, 0.17); const rim = foam.rim(0.55, 0.55); rim.x = x + s * 0.6; rim.z = z + 7.4; }
  j.tube((t) => { const a = t * Math.PI * 4; return V(x + 0.86 + Math.sin(a) * 0.2, 1.3 + t * 0.2, z + 7.5 + Math.cos(a) * 0.2); }, () => 0.055, () => rope, 20, 6);
  // Brievenbus met een vlaggetje: er is post
  j.at({ x: x - 0.55, y: 0.86, z: z + 6.6, ry: 0.35 }, () => { j.turned([[0.2, 0], [0.2, 0.08], [0.09, 0.12], [0.09, 0.8]], IRON, {}, 10); j.at({ y: 1.02 }, () => { j.slab(rounded(0.52, 0.56, 0.22), 0.74, RED, {}, 0.05); j.slab(rounded(0.34, 0.09, 0.04), 0.04, WHITE, { y: 0.08, z: 0.37 }, 0.01); j.block(0.06, 0.4, 0.06, IRON, { x: 0.3, y: 0.24, z: 0.1 }, 0.02); j.block(0.06, 0.18, 0.26, YELLOW, { x: 0.3, y: 0.38, z: 0.2 }, 0.03); }); });
  crate(j, { x: x + 0.5, y: 0.86, z: z + 5.2, ry: 0.2 }, { w: 0.8, h: 0.62, d: 0.66 }); j.block(0.42, 0.34, 0.4, TEAL, { x: x + 0.5, y: 1.66, z: z + 5.2, ry: -0.2 }, 0.05); sack(j, { x: x - 0.45, y: 0.86, z: z + 4.7 }, WHITE, 0.8);
  const m = new Mesh(j.build(), MAT.solid); m.castShadow = m.receiveShadow = true; place.add(m);
  kit.life.add('pinguin', { at: [x + 0.5, ground + 8.3, z + 1.18], yaw: 0.4, act: 'wave', hat: 'pet', hold: 'lantaarn', busy: true });
}
