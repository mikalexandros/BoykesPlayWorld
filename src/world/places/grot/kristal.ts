import { BufferGeometry, Color, Float32BufferAttribute, Vector3 } from 'three';
import { clamp, lerp } from '../../../core/noise';
import { makeRandom } from '../../../core/rng';
import { clay } from '../../materials';
import { TAU, V } from '../../sculpt';

/** Drie soorten kristal, elk in drie tinten: diep aan de voet, vol in het lijf, licht in de punt. */
export type Look = readonly [deep: number, full: number, light: number];
export const CYAN: Look = [0x155fa8, 0x2f97ea, 0xe2f2ff], CORAL: Look = [0xb23c2c, 0xf2705c, 0xffe4da], AQUA: Look = [0x12758c, 0x3cc3cf, 0xe4fbf8];

/** Zoveel pijpen kan het orgel hebben; 0 is een kristal dat niet meespeelt. */
export const PIPES = 10;
/** Hoe hard elke pijp nu zingt, en de golf licht die na het slotakkoord vanaf het orgel door de grot loopt: [x van het orgel, afstand, sterkte]. */
export const SONG = { value: new Float32Array(PIPES + 1) }, WAVE = { value: new Vector3(24, 0, 0) };

/**
 * Helder kristal met strakke facetten: elk vlak heeft één tint, de ribben zijn licht, en over de lichte vlakken schuift een schuine glans mee met de camera.
 * Geeft zelf licht; dichterbij de speler, op de muziek en in de golf wordt dat feller.
 */
function crystalMaterial(cutaway: boolean) {
  const m = clay({ rim: 0.15, cutaway,
    attributesGLSL: { vertex: `attribute vec4 facet; varying vec4 vF; uniform float uSong[${PIPES + 1}];`, assign: 'vF = vec4(facet.xyz, uSong[int(facet.w+.5)]); float rek = max(0., position.y-6.2)*.05*vF.w; transformed.y += rek; vWP.y += rek;', fragment: 'varying vec4 vF; uniform vec3 uWave;' },
    colorGLSL: `{ vec3 eye = normalize(cameraPosition-vWP), hue = diffuseColor.rgb; float shine = fract((vF.y+vF.x*.2-eye.x*1.1-eye.y*.5)*.75);
      vec3 c = hue+(hue*.42+.07)*vF.z*(crisp(shine-.42)*crisp(.62-shine)+crisp(shine-.68)*crisp(.73-shine));
      float near = 1.-smoothstep(3.5,9.,length(vWP.xz-uCut.xz)), ring = (abs(vWP.x-uWave.x)-uWave.y)*.45, wave = uWave.z*exp(-ring*ring);
      totalEmissiveRadiance += c*(.60+.22*near*smoothstep(1.,20.,uCutRadius)+.75*vF.w+.6*wave); diffuseColor.rgb = c*.42; }` }), base = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => { base.call(m, s, r); Object.assign(s.uniforms, { uSong: SONG, uWave: WAVE }); };
  return m;
}
export const CRYSTAL = crystalMaterial(false);
/** Voor buiten op de heuvel: verdwijnt samen met het dak. */
export const HILL_CRYSTAL = crystalMaterial(true);

const SUN = V(-0.5, 0.62, 0.6).normalize();

/** Bouwt kristallen tot één model: zeszijdige zuilen met afgeschuinde ribben en een punt die net niet in het midden zit. */
export class Crystals {
  private readonly pos: number[] = []; private readonly nor: number[] = []; private readonly col: number[] = []; private readonly facet: number[] = [];

  /** Zuil vanaf `at` in de richting `axis`, `h` lang en `r` dik. `pipe` 1 tot en met `PIPES` laat hem meezingen. */
  shard(at: Vector3, axis: Vector3, h: number, r: number, look: Look, seed = 1, pipe = 0) {
    const rnd = makeRandom(seed * 97 + 13), up = axis.clone().normalize(), u = V(0, 0, 1).cross(up).normalize(), w = up.clone().cross(u), [deep, full, light] = look.map((c) => new Color(c)), turn = rnd() * TAU, bevel = 0.13;
    const place = (a: number, rad: number, y: number) => at.clone().addScaledVector(u, Math.cos(a) * rad).addScaledVector(w, Math.sin(a) * rad).addScaledVector(up, y);
    // Donkere vlakken worden dieper van kleur en niet grijzer: hoogte en licht kiezen samen een plek op dezelfde verlooplijn.
    const ink = (y: number, tone: number) => { const t = clamp(y / h * 0.42 + tone); return t < 0.5 ? deep.clone().lerp(full, t / 0.5) : full.clone().lerp(light, (t - 0.5) / 0.5); };
    const rim = Array.from({ length: 6 }, (_, i) => ({ a: turn + (i + (rnd() - 0.5) * 0.24) * TAU / 6, r: r * (0.9 + rnd() * 0.2), y: h * (0.68 + rnd() * 0.12) })), lean = rnd() * TAU, tip = place(lean, r * 0.26, h);
    const face = (p: Vector3[], y: number[], uv: number[], rib = 0) => {
      const n = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).normalize(), lit = n.dot(SUN), tone = rib || 0.2 + 0.4 * lit;
      for (const i of p.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]) { const c = ink(y[i], tone); this.pos.push(p[i].x, p[i].y, p[i].z); this.nor.push(n.x, n.y, n.z); this.col.push(c.r, c.g, c.b); this.facet.push(uv[i * 2], uv[i * 2 + 1], rib ? 0 : clamp(lit * 1.6), pipe); }
    };
    for (let i = 0; i < 6; i++) {
      const p = rim[i], q = rim[(i + 1) % 6], b = q.a + (i === 5 ? TAU : 0), foot = 0.84, k = h / (r * 4);
      const lo = place(p.a + bevel, p.r * foot, 0), lo2 = place(b - bevel, q.r * foot, 0), hi = place(p.a + bevel, p.r, p.y), hi2 = place(b - bevel, q.r, q.y), lo0 = place(p.a - bevel, p.r * foot, 0), hi0 = place(p.a - bevel, p.r, p.y);
      face([lo, hi, hi2, lo2], [0, p.y, q.y, 0], [-1, 0, -1, p.y / h * k, 1, q.y / h * k, 1, 0]); face([lo0, hi0, hi, lo], [0, p.y, p.y, 0], [0, 0, 0, 1, 0, 1, 0, 0], 0.56);
      face([hi, tip, hi2], [p.y, h, q.y], [-1, 0, 0, 1, 1, 0]); face([hi0, tip, hi], [p.y, h, p.y], [0, 0, 0, 1, 0, 0], 0.66);
    }
  }
  /** Tros: één grote, en kleinere die er in een waaier omheen uit de rots breken. `axis` is de richting waarin de tros groeit. */
  cluster(at: Vector3, h: number, look: Look, seed: number, { n = 5, axis = V(0, 1, 0), wide = 0.17, side = look }: { n?: number; axis?: Vector3; wide?: number; side?: Look } = {}) {
    const rnd = makeRandom(seed * 31 + 7), a = axis.clone().normalize(), u = V(0, 0, 1).cross(a).normalize(), w = a.clone().cross(u);
    this.shard(at, a, h, h * wide, look, seed);
    for (let i = 1; i < n; i++) {
      const f = (i + rnd() * 0.5) / (n - 1) * TAU + seed, out = u.clone().multiplyScalar(Math.cos(f)).addScaledVector(w, Math.sin(f)), tall = h * lerp(0.7, 0.34, (i - 1) / Math.max(1, n - 2)) * (0.9 + rnd() * 0.2);
      this.shard(at.clone().addScaledVector(out, h * wide * 1.05), a.clone().addScaledVector(out, 0.42 + rnd() * 0.3), tall, tall * wide * 1.25, i % 3 === 2 ? side : look, seed * 7 + i);
    }
  }
  build(): BufferGeometry {
    const g = new BufferGeometry();
    for (const [name, data, size] of [['position', this.pos, 3], ['normal', this.nor, 3], ['color', this.col, 3], ['facet', this.facet, 4]] as const) g.setAttribute(name, new Float32BufferAttribute(data, size));
    g.computeBoundingSphere();
    return g;
  }
}
