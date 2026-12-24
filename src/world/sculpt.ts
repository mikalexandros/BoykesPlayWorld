import { BufferGeometry, Color, Float32BufferAttribute, Vector3 } from 'three';

export type Family = readonly [number, number, number];
/** Kleur per plek op een onderdeel; `t` loopt van begin (of onderkant) naar eind (of bovenkant). */
export type Paint = (t: number, p: Vector3) => Color;
export const TAU = Math.PI * 2;
export const V = (x: number, y: number, z: number) => new Vector3(x, y, z);

/** Kleurfamilie van diep via vol naar licht. */
export function tone(f: Family, t: number): Color {
  const k = Math.min(1, Math.max(0, t)) * 2;
  return k < 1 ? new Color(f[0]).lerp(new Color(f[1]), k) : new Color(f[1]).lerp(new Color(f[2]), k - 1);
}
export const mixHex = (a: number, b: number, t: number) => new Color(a).lerp(new Color(b), t).getHex();

interface BladeOptions {
  n?: number; cup?: number; bend?: number;
  /** Rondheid van de omtrek (0.5 = ellips, hoger = spitser) en versmalling bij de aanzet. */
  round?: number; taper?: number;
  sway?: number | ((p: Vector3, t: number) => number);
  /** Middelpunt van de denkbeeldige bol die de normalen verzacht, zodat gebladerte als één wolk belicht wordt. */
  proxy?: Vector3; soft?: number;
  /** Zonder middennerf: half zoveel driehoeken. */
  flat?: boolean;
  /** Ingelegde lichte hoofdnerf. */
  vein?: Color;
}

/**
 * Boetseerbank voor ronde, organische modellen: buizen, bollen, bladen en gedraaide vormen met analytische normalen.
 * Levert dezelfde attributen als `part()`, dus de resultaten zijn met `merge()` te combineren.
 */
export class Sculpt {
  private pos: number[] = []; private nor: number[] = []; private col: number[] = []; private sw: number[] = []; private idx: number[] = [];

  vertex(p: Vector3, n: Vector3, c: Color, sway = 0): number {
    this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z); this.col.push(c.r, c.g, c.b); this.sw.push(sway);
    return this.sw.length - 1;
  }

  triangle(a: number, b: number, c: number) { this.idx.push(a, b, c); }

  /** Verbindt twee rijen van `m` punten; gesloten rijen sluiten rondom. */
  strip(a: number, b: number, m: number, closed = false) {
    for (let j = 0; j < (closed ? m : m - 1); j++) { const k = (j + 1) % m; this.idx.push(a + j, b + j, a + k, a + k, b + j, b + k); }
  }

  /** Buis langs een kromme, met vrije straal per hoogte (en eventueel per hoek). */
  tube(path: (t: number) => Vector3, radius: (t: number, a: number) => number, paint: Paint, n = 12, m = 8, sway: (p: Vector3, t: number) => number = () => 0) {
    const side = V(0, 0, 1), up = V(0, 0, 0), d = V(0, 0, 0), q = V(0, 0, 0);
    let last = -1;
    for (let i = 0; i <= n; i++) {
      const t = i / n, p = path(t);
      d.copy(path(Math.min(1, t + 0.01))).sub(path(Math.max(0, t - 0.01))).normalize();
      side.addScaledVector(d, -side.dot(d));
      if (side.lengthSq() < 1e-4) side.set(1, 0, 0).addScaledVector(d, -d.x);
      side.normalize(); up.crossVectors(d, side);
      const c = paint(t, p), s = sway(p, t), slope = (radius(Math.min(1, t + 0.02), 0) - radius(Math.max(0, t - 0.02), 0)) / Math.max(0.01, path(Math.min(1, t + 0.02)).distanceTo(path(Math.max(0, t - 0.02))));
      let first = -1;
      for (let j = 0; j < m; j++) {
        const a = j / m * TAU, r = radius(t, a);
        q.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a));
        const v = this.vertex(p.clone().addScaledVector(q, r), q.clone().addScaledVector(d, -slope).normalize(), c, s);
        if (!j) first = v;
      }
      if (last >= 0) this.strip(last, first, m, true);
      last = first;
    }
  }

  /** Zachte ellipsoïde; `wob` maakt haar licht onregelmatig zonder facetten. */
  blob(c: Vector3, r: [number, number, number] | number, paint: Paint, o: { n?: number; m?: number; wob?: number; seed?: number; sway?: number; proxy?: Vector3; soft?: number; from?: number; to?: number; edge?: (a: number) => number } = {}) {
    const [rx, ry, rz] = typeof r === 'number' ? [r, r, r] : r, n = o.n ?? 8, m = o.m ?? 12, from = o.from ?? 0, to = o.to ?? 1, seed = o.seed ?? 0;
    const at = (f: number, a: number) => {
      const s = Math.sin(f), x = s * Math.cos(a), y = Math.cos(f), z = s * Math.sin(a), k = 1 + (o.wob ? (Math.sin(x * 2.3 + seed * 1.7 + y) + Math.sin(z * 2.9 + seed * 2.3 - y * 1.4) + Math.sin((x - z) * 1.7 + seed)) * 0.4 * o.wob : 0);
      return V(c.x + x * rx * k, c.y + y * ry * k, c.z + z * rz * k);
    };
    let last = -1;
    for (let i = 0; i <= n; i++) {
      let first = -1;
      for (let j = 0; j < m; j++) {
        const a = j / m * TAU, f = (from + (to - from) * i / n * (o.edge ? o.edge(a) : 1)) * Math.PI, p = at(f, a);
        // Normaal uit de vervormde vorm zelf
        const nrm = V(Math.sin(f) * Math.cos(a) / rx, Math.cos(f) / ry, Math.sin(f) * Math.sin(a) / rz).normalize();
        if (o.wob && f > 0.05 && f < 3.09) {
          const u = at(f + 0.05, a).sub(at(f - 0.05, a)), w = at(f, a + 0.05).sub(at(f, a - 0.05)).cross(u).normalize();
          if (w.dot(nrm) < 0) w.negate(); nrm.copy(w);
        }
        if (o.proxy) nrm.lerp(p.clone().sub(o.proxy).normalize(), o.soft ?? 0.5).normalize();
        const v = this.vertex(p, nrm, paint(1 - f / Math.PI, p), o.sway ?? 0);
        if (!j) first = v;
      }
      if (last >= 0) this.strip(last, first, m, true);
      last = first;
    }
  }

  /** Blad of bloemblad: vertrekt in richting `d`, met bovenkant `u`, en krult volgens `bend` (positief = naar boven). */
  blade(o: Vector3, d: Vector3, u: Vector3, length: number, width: number, paint: Paint, k: BladeOptions = {}) {
    const n = k.n ?? 4, b = k.bend || 1e-4, cup = k.cup ?? 0.2, dir = d.clone().normalize(), up = u.clone().addScaledVector(dir, -u.dot(dir)).normalize(), side = dir.clone().cross(up);
    const cols = k.flat ? [-1, 1] : k.vein ? [-1, -0.09, -0.05, 0.05, 0.09, 1] : [-1, 0, 1];
    let last = -1;
    for (let i = 0; i <= n; i++) {
      const t = (1 - Math.cos(Math.PI * i / n)) / 2, w = width * (4 * t * (1 - t)) ** (k.round ?? 0.5) * (1 - (k.taper ?? 0.35) * (1 - t));
      const p = o.clone().addScaledVector(dir, length * Math.sin(b * t) / b).addScaledVector(up, length * (1 - Math.cos(b * t)) / b);
      const nr = up.clone().multiplyScalar(Math.cos(b * t)).addScaledVector(dir, -Math.sin(b * t)), c = paint(t, p);
      const s = typeof k.sway === 'function' ? k.sway(p, t) : k.sway ?? 0;
      let first = -1;
      for (const x of cols) {
        const q = p.clone().addScaledVector(side, x * w).addScaledVector(nr, Math.abs(x) * w * cup), nn = nr.clone().addScaledVector(side, -x * cup * 1.4).normalize();
        if (k.proxy) nn.lerp(q.clone().sub(k.proxy).normalize(), k.soft ?? 0.6).normalize();
        const v = this.vertex(q, nn, k.vein && Math.abs(x) < 0.06 ? k.vein : k.flat || x ? c : c.clone().multiplyScalar(1.08), s);
        if (first < 0) first = v;
      }
      if (last >= 0) this.strip(last, first, cols.length);
      last = first;
    }
  }

  /** Klein rond blaadje van zes driehoeken, voor kronen en slierten. */
  dab(p: Vector3, n: Vector3, d: Vector3, size: number, c: Color, light: Vector3, sway = 0) {
    const dir = d.clone().addScaledVector(n, -d.dot(n)).normalize(), side = dir.clone().cross(n), base = this.sw.length, w = [0.07, 0.35, 0.47, 0.26];
    for (const [i, t] of [0, 0.32, 0.72, 1].entries()) for (const s of [-1, 1]) this.vertex(p.clone().addScaledVector(dir, t * size).addScaledVector(side, s * w[i] * size).addScaledVector(n, (t * 0.1 + 0.05) * size), light, c, sway);
    for (let i = 0; i < 6; i += 2) this.idx.push(base + i, base + i + 1, base + i + 2, base + i + 1, base + i + 3, base + i + 2);
  }

  /** Gedraaide vorm om een vrije as: hoeden, klokken, druppels. `scallop` golft de omtrek. */
  lathe(o: Vector3, axis: Vector3, profile: [number, number][], paint: Paint, m = 14, scallop: (a: number, t: number) => number = () => 1, sway = 0) {
    const y = axis.clone().normalize(), x = (Math.abs(y.x) > 0.8 ? V(0, 0, 1) : V(1, 0, 0)), n = profile.length;
    x.addScaledVector(y, -x.dot(y)).normalize(); const z = x.clone().cross(y);
    let last = -1;
    for (let i = 0; i < n; i++) {
      const [r, h] = profile[i], a0 = profile[Math.max(0, i - 1)], a1 = profile[Math.min(n - 1, i + 1)], dr = a1[0] - a0[0], dh = a1[1] - a0[1], len = Math.hypot(dr, dh) || 1;
      let first = -1;
      for (let j = 0; j < m; j++) {
        const a = j / m * TAU, out = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(z, Math.sin(a)), p = o.clone().addScaledVector(out, r * scallop(a, i / (n - 1))).addScaledVector(y, h);
        const v = this.vertex(p, out.multiplyScalar(dh / len).addScaledVector(y, -dr / len).normalize(), paint(i / (n - 1), p), sway);
        if (!j) first = v;
      }
      if (last >= 0) this.strip(last, first, m, true);
      last = first;
    }
  }

  /** Ronde bloem om een as: `open` = 0 is een gesloten knop, 1 ligt vlak open. */
  flower(o: Vector3, axis: Vector3, r: number, petals: number, paint: Paint, k: { open?: number; bend?: number; width?: number; heart?: Paint; heartSize?: number; twist?: number; n?: number; sway?: number; flat?: boolean; round?: number; soft?: number } = {}) {
    const y = axis.clone().normalize(), x = (Math.abs(y.x) > 0.8 ? V(0, 0, 1) : V(1, 0, 0)), el = (1 - (k.open ?? 0.7)) * Math.PI / 2;
    x.addScaledVector(y, -x.dot(y)).normalize(); const z = x.clone().cross(y), root = o.clone().addScaledVector(y, -r * 0.35);
    for (let i = 0; i < petals; i++) {
      const a = (i + (k.twist ?? 0)) / petals * TAU, out = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(z, Math.sin(a));
      const d = out.clone().multiplyScalar(Math.cos(el)).addScaledVector(y, Math.sin(el)), u = y.clone().multiplyScalar(Math.cos(el)).addScaledVector(out, -Math.sin(el));
      this.blade(o.clone().addScaledVector(out, r * 0.08).addScaledVector(y, (i % 2) * r * 0.03), d, u, r, r * (k.width ?? 1.9 / petals), paint, { n: k.n ?? 3, bend: k.bend ?? -0.5, cup: 0.22, taper: 0.45, round: k.round ?? 0.45, sway: k.sway, flat: k.flat, proxy: root, soft: k.soft ?? 0.35 });
    }
    if (k.heart) this.blob(o.clone().addScaledVector(y, r * 0.1), r * (k.heartSize ?? 0.2), k.heart, { n: 4, m: 7, sway: k.sway });
  }

  build(): BufferGeometry {
    const { pos, nor, idx } = this, keep: number[] = [], a = V(0, 0, 0), b = V(0, 0, 0), c = V(0, 0, 0), n = V(0, 0, 0);
    // Draairichting volgt de normalen; platgevallen driehoeken verdwijnen.
    for (let i = 0; i < idx.length; i += 3) {
      const [p, q, r] = [idx[i], idx[i + 1], idx[i + 2]];
      a.fromArray(pos, p * 3); b.fromArray(pos, q * 3).sub(a); c.fromArray(pos, r * 3).sub(a); b.cross(c);
      if (b.lengthSq() < 1e-12) continue;
      n.fromArray(nor, p * 3).add(a.fromArray(nor, q * 3)).add(a.fromArray(nor, r * 3));
      if (b.dot(n) < 0) keep.push(p, r, q); else keep.push(p, q, r);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new Float32BufferAttribute(this.col, 3)); g.setAttribute('sway', new Float32BufferAttribute(this.sw, 1));
    g.setIndex(keep);
    return g;
  }
}
