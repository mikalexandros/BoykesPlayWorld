import { BufferGeometry, CatmullRomCurve3, Color, Float32BufferAttribute, IcosahedronGeometry, Quaternion, Vector3 } from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { part } from '../world/geo';

/** Ronde bouwstenen voor hoofdrolspelers: gladde bollen, taps toelopende slierten en opgebolde vormen. */
export type V3 = [number, number, number];
export const TAU = Math.PI * 2;

const balls = new Map<number, BufferGeometry>();
const ball = (d: number) => { let g = balls.get(d); if (!g) balls.set(d, g = mergeVertices(new IcosahedronGeometry(1, d).deleteAttribute('uv').deleteAttribute('normal'), 1e-3)); return g; };

/** Gladde ellipsoïde met een kleurverloop van onder naar boven. `d` = verfijning. */
export const orb = (p: V3, s: V3 | number, lo: number, hi = lo, d = 5, r?: V3) => part(ball(d), lo, hi, { p, s, r });

/** Overal even dik, met mooi ronde uiteinden; `a` → `b` over de lengte. */
export const taper = (a: number, b: number, round = 9) => (t: number) => (a + (b - a) * t) * Math.sqrt(Math.max(0, 1 - Math.abs(2 * t - 1) ** round));
/** Blad- of druppelvorm: dikste punt op `peak`. */
export const bud = (r: number, peak = 0.45, tip = 0.75) => (t: number) => r * Math.sin(Math.PI * t ** (Math.log(0.5) / Math.log(peak))) ** tip;

interface SweepOptions { colors: number[]; w?: number; h?: number; up?: V3; seg?: number; rad?: number }

/** Sliert langs een vloeiende lijn. `up` staat haaks op de brede kant (`w`), `h` is de dikte. */
export function sweep(points: V3[], radius: (t: number) => number, o: SweepOptions): BufferGeometry {
  const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p))), seg = o.seg ?? 14, rad = o.rad ?? 10, up = new Vector3(...(o.up ?? [0, 0, 1]));
  const pos: number[] = [], col: number[] = [], idx: number[] = [], stops = o.colors.map((c) => new Color(c)), c = new Color();
  const p = new Vector3(), t = new Vector3(), b = new Vector3(), n = new Vector3(), v = new Vector3();
  for (let i = 0; i <= seg; i++) {
    const u = 0.5 - 0.5 * Math.cos(Math.PI * i / seg), r = Math.max(1e-4, radius(u)), k = Math.min(u * (stops.length - 1), stops.length - 1.001), j = Math.max(0, Math.floor(k));
    curve.getPoint(u, p); curve.getTangent(u, t); b.crossVectors(up, t).normalize(); n.crossVectors(t, b);
    if (stops.length > 1) c.lerpColors(stops[j], stops[j + 1], k - j); else c.copy(stops[0]);
    for (let a = 0; a < rad; a++) {
      v.copy(p).addScaledVector(b, Math.cos(a / rad * TAU) * r * (o.w ?? 1)).addScaledVector(n, Math.sin(a / rad * TAU) * r * (o.h ?? 1));
      pos.push(v.x, v.y, v.z); c.toArray(col, col.length);
      if (i < seg) { const q = i * rad, a1 = (a + 1) % rad; idx.push(q + a, q + a1, q + rad + a, q + a1, q + rad + a1, q + rad + a); }
    }
  }
  return paintable(pos, col, idx);
}

function paintable(pos: number[], col: number[], idx: number[]) {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('color', new Float32BufferAttribute(col, 3));
  g.setAttribute('sway', new Float32BufferAttribute(new Float32Array(pos.length / 3), 1)); g.setIndex(idx);
  const m = mergeVertices(g, 1e-3); m.computeVertexNormals();
  return m;
}

/** Opgebold kussentje met een vrije omtrek in het xy-vlak (ster, bloesem, hart, mond). */
export function pillow(outline: (a: number) => number, depth: number, seg = 40, rings = 6): BufferGeometry {
  const pos: number[] = [0, 0, depth], idx: number[] = [], total = rings * 2;
  for (let i = 1; i < total; i++) {
    const a = i / total * Math.PI, s = Math.sin(a), z = Math.cos(a) * depth;
    for (let k = 0; k < seg; k++) { const q = k / seg * TAU, r = outline(q) * s; pos.push(Math.cos(q) * r, Math.sin(q) * r, z); }
  }
  pos.push(0, 0, -depth);
  const last = pos.length / 3 - 1;
  for (let k = 0; k < seg; k++) {
    const n = (k + 1) % seg; idx.push(0, 1 + k, 1 + n, last, last - seg + n, last - seg + k);
    for (let i = 0; i < total - 2; i++) { const q = 1 + i * seg; idx.push(q + k, q + seg + k, q + n, q + n, q + seg + k, q + seg + n); }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
export const star = (r: number, dent = 0.2, n = 5) => (a: number) => r * (1 - dent + dent * Math.cos(n * (a - Math.PI / 2)));
export const blossom = (r: number, n = 5) => (a: number) => r * (0.62 + 0.38 * Math.abs(Math.cos(n / 2 * (a - Math.PI / 2))) ** 0.55);

/** Kleur bijschilderen: `fn` krijgt de positie en de kleur van elk punt. */
export function paint(g: BufferGeometry, fn: (p: Vector3, c: Color) => void) {
  const pos = g.attributes.position, col = g.attributes.color, p = new Vector3(), c = new Color();
  for (let i = 0; i < pos.count; i++) { p.fromBufferAttribute(pos, i); c.fromBufferAttribute(col, i); fn(p, c); col.setXYZ(i, c.r, c.g, c.b); }
  return g;
}

/** Voorkant van een ellipsoïde: legt gezichtsdetails precies op het oppervlak. */
export class Skin {
  constructor(private c: V3, private s: V3) {}
  at(x: number, y: number, lift = 0): V3 {
    const u = (x - this.c[0]) / this.s[0], v = (y - this.c[1]) / this.s[1];
    return [x, y, this.c[2] + this.s[2] * Math.sqrt(Math.max(0.02, 1 - u * u - v * v)) + lift];
  }
  /** Zet een model dat naar +z kijkt op het oppervlak, meegedraaid met de welving. */
  put(g: BufferGeometry, x: number, y: number, lift = 0, roll = 0) {
    const p = this.at(x, y, lift), n = new Vector3((x - this.c[0]) / this.s[0] ** 2, (y - this.c[1]) / this.s[1] ** 2, (p[2] - lift - this.c[2]) / this.s[2] ** 2).normalize();
    return g.rotateZ(roll).applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), n)).translate(...p);
  }
}
