import { Color, type PerspectiveCamera } from 'three';
import { BLUE, crate, RED, ROPE, WHITE } from '../../world/props';
import { V } from '../../world/sculpt';
import type { Joiner } from '../../world/stationKit';
import { Plein } from '../plein';

const FLOOR = -1.15, NAVY = 0x1c5d93, CORD = new Color(0xd9c3a0), PLANKS = [0xf6eee3, 0xf1e2cd, 0xfaf5ee, 0xf3e7d6];
type Spot = readonly [x: number, z: number];

/** Schuift elke zijde van een bolle veelhoek naar buiten (of naar binnen). */
function grow(ring: readonly Spot[], by: number): Spot[] {
  const n = ring.length, line = ring.map(([x, z], i) => { const [bx, bz] = ring[(i + 1) % n], l = Math.hypot(bx - x, bz - z), nx = (bz - z) / l, nz = (x - bx) / l, out = nx * x + nz * z > 0 ? 1 : -1; return [nx * out, nz * out, (nx * x + nz * z) * out + by] as const; });
  return line.map((b, i) => { const a = line[(i + n - 1) % n], det = a[0] * b[1] - a[1] * b[0]; return [(a[2] * b[1] - b[2] * a[1]) / det, (a[0] * b[2] - b[0] * a[2]) / det] as const; });
}
/** Hoeken afronden. */
function soft(ring: readonly Spot[], r: number): Spot[] {
  const n = ring.length;
  return ring.flatMap(([x, z], i) => {
    const to = ([ax, az]: Spot): Spot => { const l = Math.hypot(ax - x, az - z); return [x + (ax - x) / l * r, z + (az - z) / l * r]; }, a = to(ring[(i + n - 1) % n]), b = to(ring[(i + 1) % n]);
    return [0, 0.25, 0.5, 0.75, 1].map((t) => [(1 - t) ** 2 * a[0] + 2 * t * (1 - t) * x + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * z + t * t * b[1]] as const);
  });
}

/** Wit emaille tafelblad met een blauwe zijkant. Op de schuine hoeken zit het met touw vast, en er wappert een vlaggetje. */
function board(j: Joiner, field: readonly Spot[], rim: number, corners: readonly number[]) {
  const edge = soft(grow(field, rim - 0.13), 0.85), flat = (ring: readonly Spot[]) => { const out = ring.map(([x, z]) => [x, -z] as const); let area = 0; out.forEach(([x, y], i) => { const [a, b] = out[(i + 1) % out.length]; area += x * b - a * y; }); return area > 0 ? out : out.reverse(); };
  const lay = (ring: readonly Spot[], top: number, thick: number, hex: number, r: number) => j.slab(flat(ring), thick, hex, { y: top - thick / 2, rx: -Math.PI / 2 }, r);
  lay(edge, 0.03, 0.16, WHITE, 0.05); lay(soft(grow(field, rim), 0.9), 0, 0.2, BLUE, 0.06); lay(soft(grow(field, rim - 0.04), 0.9), -0.16, 0.52, NAVY, 0.06); lay(soft(grow(field, rim - 0.5), 0.9), -0.6, 0.5, 0x24334c, 0.04);
  const n = field.length, outer = grow(field, rim);
  for (const i of corners) {
    const h = (i + n - 1) % n, [ax, az] = field[h], [bx, bz] = field[i], [cx, cz] = outer[h], [dx, dz] = outer[i], ix = (ax + bx) / 2, iz = (az + bz) / 2, ox = (cx + dx) / 2, oz = (cz + dz) / 2, l = Math.hypot(ox - ix, oz - iz), ux = (ox - ix) / l, uz = (oz - iz) / l;
    for (const side of [-1, 1]) for (let q = 0; q < 3; q++) {
      const s = side * (0.72 + q * 0.17), x = ix - uz * s, z = iz + ux * s;
      j.tube((t) => { const k = 0.2 + t * (l - 0.16), down = Math.max(0, t - 0.88) / 0.12; return V(x + ux * k, 0.07 - down * 0.55, z + uz * k); }, () => 0.085, () => CORD, 12, 7);
    }
    const px = (ix + ox) / 2, pz = (iz + oz) / 2;
    // Alleen aan de overkant, want een vlag aan de voorkant hangt over het veld.
    if (pz > 0) continue;
    j.turned([[0.24, 0], [0.24, 0.06], [0.12, 0.12]], WHITE, { x: px, z: pz }, 14); j.turned([[0.055, 0.1], [0.055, 1.35], [0.1, 1.38], [0.1, 1.48], [0, 1.52]], BLUE, { x: px, z: pz }, 9);
    j.slab([[0, 0.26], [0, -0.26], [0.85, 0]], 0.05, RED, { x: px + 0.05, y: 1.08, z: pz, ry: 0.15 }, 0.015, 0.12);
  }
}

/** Planken van het perron, met een witte rand en paaltjes langs het water. */
function pier(j: Joiner, half: number) {
  const n = 18, w = half * 2 / n;
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * w - half; let z = -20 - (i * 7 % 5) * 1.3, k = i;
    while (z < 19) { const l = 7.5; j.block(w - 0.05, 0.16, l - 0.05, PLANKS[(k * 5 + (i >> 1)) % 4], { x, y: FLOOR - 0.08, z: z + l / 2 }, 0.03); z += l; k += 3; }
  }
  j.block(half * 2, 0.1, 42, 0xc7a985, { y: FLOOR - 0.24 });
  for (const s of [-1, 1]) {
    j.block(0.42, 0.3, 42, WHITE, { x: s * (half + 0.12), y: FLOOR + 0.02 }, 0.06); j.block(0.3, 1, 42, NAVY, { x: s * (half + 0.02), y: FLOOR - 0.6 });
    for (let z = -14; z <= 14; z += 5.6) { const at = { x: s * (half + 0.12), y: FLOOR, z: z + 0.6 }; j.turned([[0.3, 0], [0.26, 0.2], [0.2, 0.34], [0.2, 0.5], [0.34, 0.6], [0.34, 0.72], [0, 0.8]], [WHITE, WHITE, WHITE, WHITE, RED, RED, RED], at, 14); }
  }
}
function suitcase(j: Joiner, w: number, h: number, d: number, hex: number, x: number, y: number, z: number, ry: number) {
  j.at({ x, y, z, ry }, () => { j.block(w, h, d, hex, { y: h / 2 }, 0.08); for (const s of [-0.3, 0.3]) j.block(w * 0.1, h + 0.05, d + 0.05, WHITE, { x: w * s, y: h / 2 }, 0.04); });
}
/** Reddingsboei, plat op de grond. */
function buoy(j: Joiner, x: number, z: number, r = 0.75) { const a = new Color(RED), b = new Color(ROPE); j.tube((t) => V(x + Math.cos(t * 6.2832) * r, FLOOR + 0.2, z + Math.sin(t * 6.2832) * r), () => 0.24, (t) => (Math.floor(t * 8 + 0.5) % 2 ? a : b), 40, 10); }

/** Het perron waar de tafel op staat. `field` is de omtrek van het veld op de grond, `corners` de zijden zonder doel. */
export function layTable(camera: PerspectiveCamera, field: readonly Spot[], rim: number, corners: readonly number[]) {
  // Verder dan de planken is overal water.
  const half = 11.4, p = new Plein(camera, FLOOR, '-6.', 0.9);
  p.build((j) => board(j, field, rim, corners));
  p.build((j) => {
    pier(j, half);
    suitcase(j, 1.7, 0.7, 1.15, RED, -9.9, FLOOR, -2.7, 0.2); suitcase(j, 1.3, 0.55, 0.9, BLUE, -9.8, FLOOR + 0.7, -2.7, -0.25);
    crate(j, { x: 10, y: FLOOR, z: -2.2, ry: -0.2 }, { w: 1.3, h: 0.8, d: 1.1, hex: 0xe3cfae }); buoy(j, 9.7, 5.6);
    j.block(2, 0.62, 1.05, WHITE, { x: -9.9, y: FLOOR + 0.31, z: 5.6 }, 0.08); j.block(1.7, 0.1, 0.78, 0x8a6a4a, { x: -9.9, y: FLOOR + 0.6, z: 5.6 });
  });
  p.bush(-10.2, 5.6, 3, 0.42, 0.55); p.bush(-9.5, 5.65, 7, 0.38, 0.55);
  p.fan('kokko', -9.3, 0.6, { hat: 'conducteur' }); p.fan('pinguin', -9.2, 3.2, { look: 1 }); p.fan('kokko', 9.3, 0.6, { hat: 'strohoed', look: 1 }); p.fan('krab', 9.4, 3);
  p.fan('kokko', -3, -9.4, { hat: 'strohoed', look: 2 }); p.fan('pinguin', 2.4, -9.6); p.fan('krab', -2, 10.6); p.fan('kokko', 2, 10.8, { hat: 'pet' });
  return p;
}
