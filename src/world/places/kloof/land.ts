import { BufferGeometry, Float32BufferAttribute, Mesh } from 'three';
import { clamp, noise2, smoothstep } from '../../../core/noise';
import type { Kit } from '../../kit';
import { TAU } from '../../sculpt';
import { landMaterial } from '../../terrain';

const M = 44, PAINT = landMaterial();
/** Van boven naar onder: hoe ver van het midden (1 = de rand), hoe diep onder de top (0 tot 1 over de wand) en hoe bol. */
const RINGS = [[0, 0], [0.5, 0], [0.84, 0], [0.95, 0.012], [1.01, 0.045], [1.03, 0.1], [1.0, 0.19], [0.965, 0.3], [0.975, 0.42], [0.945, 0.56], [0.96, 0.72], [0.98, 0.86], [1.06, 1]] as const;

/**
 * Los stuk land in de verf van de archipel: grasmat met een overhangende rand op dikke rotslagen. Staat in het water of klemt tussen twee wanden.
 * `top` en `foot` zijn hoogtes in de wereld, `w` en `d` de halve maten; met `waist` wordt het een zuil die naar onder en boven uitwaaiert.
 */
export function butte(kit: Kit, x: number, z: number, o: { top: number; foot: number; w: number; d: number; seed?: number; waist?: number }): Mesh {
  const { top, foot, w, d, seed = 0, waist = 0 } = o, pos: number[] = [], idx: number[] = [], drop = top - foot;
  for (const [out, deep] of RINGS) for (let i = 0; i < M; i++) {
    const a = i / M * TAU, c = Math.cos(a), s = Math.sin(a), lump = 1 + noise2(c * 1.3 + seed, s * 1.3 + deep * 1.1) * 0.13 + noise2(c * 2.9 + seed + 5, s * 2.9) * 0.05;
    // Tussen rond en vierkant in, zoals de rest van het land.
    const k = lump * (1 + waist * (2 * deep - 1) ** 2) / (Math.abs(c) ** 2.6 + Math.abs(s) ** 2.6) ** (1 / 2.6);
    pos.push(x + c * w * out * k, top - deep * drop + (out < 0.9 ? noise2(c * out * 2 + seed, s * out * 2) * 0.05 : 0), z + s * d * out * k);
  }
  for (let r = 0; r < RINGS.length - 1; r++) for (let i = 0; i < M; i++) { const j = (i + 1) % M, a = r * M + i, b = r * M + j; idx.push(a, b, a + M, b, b + M, a + M); }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  kit.terrain.paint(g, (v) => { const deep = RINGS[Math.floor(v / M)][1] * drop; return [deep > 0.02 ? 2.4 : 0, clamp(1 - deep * 2) * (RINGS[Math.floor(v / M)][0] > 0.9 ? 0.6 : 0), smoothstep(0.7, 1, RINGS[Math.floor(v / M)][1]) * 0.6, deep]; }, false);
  const m = new Mesh(g, PAINT); m.castShadow = m.receiveShadow = true;
  return m;
}
