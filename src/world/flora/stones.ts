import { Color, Vector3 } from 'three';
import { makeRandom } from '../../core/rng';
import { Sculpt, TAU, V, tone, type Family } from '../sculpt';
import { type Detail } from './leaf';

/** Losse stenen en kristallen: dikke, afgeronde blokken met een lichte bovenkant en een koele voet. */

/** Kleurloze steen: licht, vol en donker als vermenigvuldiging, zodat elke streek hem met één tint tot de eigen rots maakt. */
export const PLAIN = [new Color(1.12, 1.24, 1.3), new Color(0.96, 0.96, 0.96), new Color(0.76, 0.66, 0.78)] as const;
type Shades = readonly [light: Color, full: Color, dark: Color];
const shades = (dark: number, light: number): Shades => [new Color(light), new Color(dark).lerp(new Color(light), 0.45), new Color(dark)];

/** Afgerond blok met een vlakke lichte kruin; `bands` tekent gesteentelagen in de flank. */
function stone(g: Sculpt, c: Vector3, [rx, ry, rz]: readonly [number, number, number], [light, full, dark]: Shades, seed: number, k: { q?: Detail; turn?: number; tilt?: number; bands?: boolean } = {}) {
  const { q = 1, turn = 0, tilt = 0, bands = false } = k, m = q ? 14 : 7, pow = (v: number) => Math.sign(v) * Math.abs(v) ** 0.68;
  const at = (th: number, a: number) => {
    const s = pow(Math.sin(th)), wob = 1 + 0.09 * Math.sin(a * 2 + seed) + 0.06 * Math.sin(a * 3 + seed * 2.3 + th * 2), x = pow(Math.cos(a)) * s * rx * wob, z = pow(Math.sin(a)) * s * rz * wob, y = pow(Math.cos(th)) * ry + x * tilt;
    return V(c.x + x * Math.cos(turn) - z * Math.sin(turn), c.y + y, c.z + x * Math.sin(turn) + z * Math.cos(turn));
  };
  // Elke rij hoort bij een kleurvlak; op een grens liggen twee rijen op dezelfde plek, dan is de rand messcherp
  const rows: [number, Color][] = [[0, light], [0.5, light], [0.86, light], [0.86, full]];
  if (bands && q) rows.push([1.14, full], [1.14, dark], [1.36, dark], [1.36, full], [1.72, full], [1.72, dark], [2.1, dark]); else rows.push([1.35, full], [2.1, dark]);
  let last = -1;
  for (const [i, [th, ink]] of rows.entries()) {
    let first = -1;
    for (let j = 0; j < (i ? m : 1); j++) {
      const a = j / m * TAU, e = th * (i === 2 || i === 3 ? 1 + 0.1 * Math.sin(a * 3 + seed * 1.7) + 0.05 * Math.sin(a * 5 + seed) : 1), p = at(e, a), u = at(e + 0.06, a).sub(at(Math.max(0.001, e - 0.06), a)), w = at(e, a + 0.08).sub(at(e, a - 0.08)), n = i ? w.cross(u).normalize() : V(0, 1, 0);
      const v = g.vertex(p, n.y < -0.9 ? V(0, 1, 0) : n, ink); if (first < 0) first = v;
    }
    if (i === 1) for (let j = 0; j < m; j++) g.triangle(last, first + j, first + (j + 1) % m); else if (i > 1) g.strip(last, first, m, true);
    last = first;
  }
}

/** Groepje keien: één grote, een schouder ertegenaan en een kleintje los. */
export function boulders(seed: number, ink: Shades = PLAIN, q: Detail = 1, bands = false) {
  const g = new Sculpt(), r = makeRandom(seed * 61 + 5), a = r() * TAU;
  stone(g, V(0, 0.34, 0), [0.82, 0.68, 0.7], ink, seed, { q, turn: a, tilt: 0.12, bands });
  stone(g, V(Math.cos(a + 0.9) * 0.92, 0.16, Math.sin(a + 0.9) * 0.92), [0.5, 0.4, 0.44], ink, seed + 3, { q, turn: a + 1, tilt: -0.1, bands });
  if (q) stone(g, V(Math.cos(a - 0.7) * 1.12, 0.06, Math.sin(a - 0.7) * 1.12), [0.27, 0.22, 0.25], ink, seed + 5, { q, turn: a + 2 });
  return g.build();
}
/** Eén kei met een kleintje ernaast, voor los gebruik. */
export function rock(seed: number, dark = 0x8d84b8, light = 0xe6e0f4) {
  const g = new Sculpt(), ink = shades(dark, light);
  stone(g, V(0, 0.32, 0), [0.86, 0.62, 0.72], ink, seed, { turn: seed, tilt: 0.1 });
  stone(g, V(Math.cos(seed) * 1.02, 0.08, Math.sin(seed) * 1.02), [0.34, 0.28, 0.3], ink, seed + 4, { turn: seed + 1 });
  return g.build();
}
/** Steenmannetje: drie of vier platte keien op elkaar, net niet recht. */
export function cairn(seed: number, ink: Shades = PLAIN, q: Detail = 1, bands = false) {
  const g = new Sculpt(), r = makeRandom(seed * 47 + 1);
  let y = 0;
  for (const [i, [w, h]] of ([[0.62, 0.3], [0.46, 0.26], [0.33, 0.2], [0.19, 0.15]] as const).entries()) { stone(g, V((r() - 0.5) * 0.18 * (i ? 1 : 0), y + h * 0.8, (r() - 0.5) * 0.14 * (i ? 1 : 0)), [w, h, w * 0.88], ink, seed + i * 2, { q, turn: r() * TAU, tilt: (r() - 0.5) * 0.16, bands: bands && !i }); y += h * 1.72; }
  return g.build();
}

/** Kristallen: zeskantige zuilen met een schuin geslepen punt, uit één voet. Elke zijde heeft één effen kleur. */
export function crystal(lo: number, hi: number, seed: number, q: Detail = 1) {
  const g = new Sculpt(), r = makeRandom(seed * 83 + 3), look: Family = [lo, new Color(lo).lerp(new Color(hi), 0.55).getHex(), hi];
  const list = [[0, 0, 0, 1.75, 0.3], [0.38, 0.15, 0.36, 1.15, 0.22], [-0.36, 0.2, -0.4, 0.95, 0.2], [0.1, 0.42, 0.55, 0.62, 0.15], [-0.28, -0.3, -0.5, 0.7, 0.17]].slice(0, q ? 5 : 3);
  for (const [x, z, lean, h, w] of list) {
    const o = V(x, -0.12, z), up = V(lean * 0.7, 1, z * 0.6).normalize(), sx = V(1, 0, 0).addScaledVector(up, -up.x).normalize(), sz = sx.clone().cross(up), turn = r() * 1.05, tip = o.clone().addScaledVector(up, h).addScaledVector(sx, w * 0.15);
    const ring = (y: number, s: number, j: number) => { const a = turn + j / 6 * TAU; return o.clone().addScaledVector(up, y + (y > h * 0.5 ? Math.cos(a) * w * 0.35 : 0)).addScaledVector(sx, Math.cos(a) * w * s).addScaledVector(sz, Math.sin(a) * w * s); };
    for (let j = 0; j < 6; j++) {
      const a = [ring(0, 0.82, j), ring(0, 0.82, j + 1), ring(h * 0.74, 1, j + 1), ring(h * 0.74, 1, j)], n = a[1].clone().sub(a[0]).cross(a[3].clone().sub(a[0])).normalize(), mid = a[0].clone().add(a[2]).multiplyScalar(0.5).sub(o);
      if (n.dot(mid.addScaledVector(up, -mid.dot(up))) < 0) n.negate();
      const shade = 0.34 + 0.3 * (j % 2) + 0.12 * n.z, v = a.map((p, i) => g.vertex(p, n, tone(look, shade - (i < 2 ? 0.28 : 0))));
      g.triangle(v[0], v[1], v[2]); g.triangle(v[0], v[2], v[3]);
      const nt = n.clone().add(up).normalize(), c = tone(look, 0.72 + 0.26 * (j % 2)); g.triangle(g.vertex(a[3], nt, c), g.vertex(a[2], nt, c), g.vertex(tip, nt, c));
    }
  }
  return g.build();
}
