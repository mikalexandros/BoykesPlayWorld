import { Color, type Bone } from 'three';
import type { Works } from '../../motion/works';
import { disc, rounded } from '../../joiner';
import { BLUE, boat, CREAM, IRON, PILE, RED, shade, WHITE, WOOD, YELLOW } from '../../props';
import { TAU, V } from '../../sculpt';
import { sail } from './zeil';

/** Hoe hoog het dek boven water ligt. */
export const ABOARD = 1.9;
export const SIZE = { long: 8.6, wide: 3.2 };

const red = new Color(RED), cream = new Color(CREAM);
/** Reddingsboei, plat in het xy-vlak. */
const ring = (w: Works, x: number, y: number, z: number, ry: number, r = 0.4) => w.at({ x, y, z, ry }, () => w.tube((t) => V(Math.cos(t * TAU) * r, Math.sin(t * TAU) * r, 0), () => r * 0.3, (t) => (Math.floor(t * 8 + 0.5) % 2 ? red : cream), 28, 8));

/**
 * Het dikke jacht van de haven: hoge boeg, witte kajuit met een gekleurd dak en één groot zeil. De boeg wijst naar +z en y = 0 is het water.
 * Hetzelfde schip ligt aangemeerd bij het menu en vaart passagiers rond tijdens een race.
 */
export function yacht(w: Works, hull: Bone, boom: Bone, { hex, cloth, band }: { hex: number; cloth: number; band: number }) {
  const { long, wide } = SIZE, roof = hex === RED ? BLUE : RED;
  hull.add(boom); boom.position.set(0, 3.75, 0.55);
  w.on(hull); boat(w, { y: 0.35, ry: -Math.PI / 2 }, { l: long, w: wide, h: 3.4, hex, seats: 0 });
  // Dek van losse planken, smaller naar de boeg toe
  for (let i = 0; i < 9; i++) { const z = -3 + i * 0.72; w.block(Math.min(2.5, 3.4 - Math.max(0, z - 0.4) * 0.72), 0.14, 0.68, shade(WOOD, [1.08, 1, 1.13][i % 3]), { y: ABOARD - 0.07, z }, 0.03); }
  // Kajuit met patrijspoorten, een deur naar het voordek en een dak met een witte lijst
  const c = -1.75; w.block(2, 1.4, 2.3, WHITE, { y: ABOARD + 0.66, z: c }, 0.12, 0.92); w.block(2.34, 0.14, 2.66, WHITE, { y: ABOARD + 1.34, z: c }, 0.05); w.block(2.46, 0.2, 2.78, roof, { y: ABOARD + 1.47, z: c }, 0.08);
  for (const s of [-1, 1]) for (const z of [c - 0.6, c + 0.6]) { w.slab(disc(0.33, 20), 0.12, hex, { x: s * 1.02, y: ABOARD + 0.76, z, ry: Math.PI / 2 }, 0.04); w.slab(disc(0.22, 18), 0.18, 0x9acbef, { x: s * 1.02, y: ABOARD + 0.76, z, ry: Math.PI / 2 }, 0.03); }
  w.slab(rounded(0.74, 1.06, 0.2), 0.12, roof, { y: ABOARD + 0.55, z: c + 1.17 }, 0.03); w.slab(disc(0.15, 14), 0.18, 0x9acbef, { y: ABOARD + 0.8, z: c + 1.17 }, 0.02);
  // Reddingsboeien en stootkussens langs de romp
  for (const s of [-1, 1]) { ring(w, s * 1.63, 1.62, 1.1, Math.PI / 2 - s * 0.12); for (const z of [-0.3, -2]) { w.turned([[0, -0.5], [0.17, -0.42], [0.22, -0.2], [0.22, 0.1], [0.17, 0.3], [0.06, 0.38], [0.06, 0.7]], [WHITE, WHITE, WHITE, BLUE, BLUE, WHITE], { x: s * 1.7, y: 1.45, z }, 12); } }
  // Mast met een gouden knop en een wimpel, vlag op de spiegel
  w.turned([[0.19, 1.8], [0.17, 4], [0.11, 7]], [shade(PILE, 1.1), PILE, PILE], { z: 0.75 }, 12); w.turned([[0.22, 0], [0.22, 0.14], [0, 0.26]], YELLOW, { y: 6.96, z: 0.75 }, 12); w.slab([[0, 0], [0, 0.52], [-1, 0.24]], 0.08, RED, { y: 6.42, z: 0.66, ry: -Math.PI / 2 }, 0.025);
  w.turned([[0.06, 2.6], [0.05, 4]], IRON, { z: -4.1, rx: -0.16 }, 8); w.slab([[0, 0], [0, 0.56], [-0.86, 0.5], [-0.86, 0.06]], 0.07, RED, { y: 3.42, z: -4.72, ry: -Math.PI / 2 }, 0.03);
  sail(w, V(0, 3.9, 3.7), V(0, 3.3, 1.05), V(0, 6.3, 0.86), 0.45, cloth);
  w.on(boom).turned([[0.12, 0], [0.12, 3.5], [0, 3.58]], PILE, { rx: -Math.PI / 2 }, 10); sail(w, V(0, 0.18, -0.02), V(0, 0.18, -3.35), V(0, 3.05, 0.1), 0.6, cloth, band);
}
