import { BufferAttribute, CatmullRomCurve3, Color, Euler, InstancedBufferGeometry, Quaternion, Vector3, type BufferGeometry } from 'three';
import { clamp, lerp } from '../../core/noise';

export type P3 = readonly [x: number, y: number, z: number];

/** Botten. De eerste acht zijn vrij voor het lijf; gezicht en spullen zitten bij elke soort op een vaste plek. */
export const BONE = { body: 0, head: 1, armL: 2, armR: 3, legL: 4, legR: 5, extraA: 6, extraB: 7, eyeL: 8, eyeR: 9, mouth: 10, hat: 11, handL: 12, handR: 13, front: 14 } as const;
export const BONES = 15;
/** Kleurvakken 1 tot en met 5 komen uit de kleurvariant van een bewoner; elk ander getal is een vaste kleur. */
export const SLOTS = 5;
const TAU = Math.PI * 2;

/** Bij welke twee botten een punt hoort, en hoe zwaar het eerste telt. */
type Hold = readonly [a: number, b: number, weight: number];
type Distance = (p: Vector3) => number;
interface Lump { pos: Vector3[]; nor: Vector3[]; tri: number[]; hold: (p: Vector3) => Hold; paint: number[]; glow: number; weld: number; loose: boolean; rope: boolean; morph: number; dist: Distance | null; mid: Vector3; reach: number }
interface ClayOptions {
  /** Afstand waarover deze klomp vastgroeit aan zijn buren, zodat een schouder één stuk klei lijkt. */
  weld?: number;
  /** Verfijning: punten rondom en ringen in de lengte. */
  m?: number; n?: number;
  /** Licht van zichzelf, in de schemer dubbel zo sterk; onder nul alleen in de schemer. */
  glow?: number;
  /** Beweegt los van zijn buren: verborgen vlakken moeten dan blijven. */
  loose?: boolean;
  /** Vloeiende overgang tussen twee botten binnen één klomp. */
  hold?: (p: Vector3) => Hold;
  /** Kleur per ring, van begin (0) naar eind (1). */
  paint?: (t: number) => number;
  /** Hangt tussen beide handen, zoals een slinger: x loopt over deze breedte van de rechterhand (−) naar de linker (+). */
  rope?: number;
}
interface SkinOptions extends ClayOptions {
  dist?: Distance;
  /** 0 = gesloten, 1 = open aan het begin, 2 = open aan beide kanten. */
  open?: 0 | 1 | 2;
  /** Punt aan de binnenkant, om te weten welke kant buiten is. */
  from?: Vector3;
  /** Onderdeel dat de shader zelf vervormt: 1 oog, 2 glimlicht, 3 mond, 4 tong. */
  morph?: number;
}

/** Plek op een bol gezicht: hoeken in radialen vanuit recht vooruit, halve breedte en hoogte. */
export interface Spot { at: P3; r: number; yaw: number; pitch: number; w: number; h: number }

const V = (p: P3) => new Vector3(p[0], p[1], p[2]);
const BEHIND = new Vector3(0, 0, -1);

/**
 * Boetseerbank voor bewoners. Een lijf bestaat uit klompen klei met elk een bot en een vlakke kleur.
 * `build` laat klompen met `weld` in elkaar overlopen (vorm, licht én beweging) en gooit weg wat binnenin zit.
 */
export class Body {
  private lumps: Lump[] = [];
  /** `fine` = 1 voor dichtbij; kleiner boetseert hetzelfde model met minder punten, voor in de verte. Wat uit `model` komt laat je dan zelf eenvoudiger. */
  constructor(readonly fine = 1) {}
  private less(n: number, least: number) { return Math.max(Math.min(n, least), Math.round(n * this.fine)); }

  /** Huid van `n` ringen met `points` punten; `at` krijgt de plek in de lengte (0-1) en de hoek rondom. */
  skin(bone: number, paint: number, n: number, points: number, at: (t: number, a: number, out: Vector3) => void, o: SkinOptions = {}) {
    const pos: Vector3[] = [], tri: number[] = [], ts: number[] = [], rows: number[] = [], open = o.open ?? 0, m = this.less(points, 5);
    for (let i = 0; i <= n; i++) {
      const t = i / n, count = (i === 0 && !open) || (i === n && open < 2) ? 1 : m;
      rows.push(pos.length);
      for (let j = 0; j < count; j++) { const v = new Vector3(); at(t, j / m * TAU, v); pos.push(v); ts.push(t); }
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const k = (j + 1) % m, a = rows[i], b = rows[i + 1];
      if (i === 0 && !open) tri.push(a, b + j, b + k); else if (i === n - 1 && open < 2) tri.push(a + j, b, a + k); else tri.push(a + j, b + j, a + k, a + k, b + j, b + k);
    }
    const mid = middle(pos), core = o.from ?? mid, a = new Vector3(), b = new Vector3(), c = new Vector3();
    let volume = 0;
    for (let i = 0; i < tri.length; i += 3) volume += a.subVectors(pos[tri[i]], core).cross(b.subVectors(pos[tri[i + 1]], core)).dot(c.subVectors(pos[tri[i + 2]], core));
    if (volume < 0) for (let i = 0; i < tri.length; i += 3) [tri[i + 1], tri[i + 2]] = [tri[i + 2], tri[i + 1]];
    const own: Hold = [bone, bone, 1], { rope } = o, hold = rope ? (p: Vector3): Hold => [BONE.handL, BONE.handR, clamp(p.x / rope + 0.5)] : o.hold ?? (() => own);
    this.lumps.push({ pos, nor: normals(pos, tri), tri, hold, paint: ts.map((t) => o.paint?.(t) ?? paint), glow: o.glow ?? 0, weld: o.weld ?? 0, loose: !!o.loose, rope: !!rope, morph: o.morph ?? 0, dist: o.dist ?? null, mid, reach: Math.max(...pos.map((p) => p.distanceTo(mid))) });
  }

  /** Bol of ei; `shape` boetseert hem na in zijn eigen assen. */
  ball(bone: number, paint: number, c: P3, r: P3 | number, o: ClayOptions & { rot?: P3; shape?: (p: Vector3) => void } = {}) {
    const [rx, ry, rz] = typeof r === 'number' ? [r, r, r] : r, q = new Quaternion().setFromEuler(new Euler(...(o.rot ?? [0, 0, 0]))), back = q.clone().invert(), centre = V(c), l = new Vector3();
    this.skin(bone, paint, this.less(o.n ?? 9, 4), o.m ?? 14, (t, a, v) => {
      const f = Math.PI * t; v.set(Math.sin(f) * Math.cos(a) * rx, -Math.cos(f) * ry, Math.sin(f) * Math.sin(a) * rz);
      o.shape?.(v); v.applyQuaternion(q).add(centre);
    }, { ...o, dist: (p) => {
      l.copy(p).sub(centre).applyQuaternion(back); l.set(l.x / rx, l.y / ry, l.z / rz);
      const k = l.length(); return k < 1e-4 ? -Math.min(rx, ry, rz) : k * (k - 1) / Math.hypot(l.x / rx, l.y / ry, l.z / rz);
    } });
  }

  /** Worst door punten `[x, y, z, dikte]` met ronde uiteinden. `flat` < 1 maakt hem plat in de richting `up`; `cap` = ringen per uiteinde, of [begin, eind]. */
  limb(bone: number, paint: number, nodes: readonly (readonly [number, number, number, number])[], o: ClayOptions & { flat?: number; up?: P3; cap?: number | readonly [number, number] } = {}) {
    const pts = nodes.map((p) => new Vector3(p[0], p[1], p[2])), curve = new CatmullRomCurve3(pts), k = nodes.length - 1, [head, tail] = (typeof o.cap === 'object' ? o.cap : [o.cap ?? 2, o.cap ?? 2]).map((c) => this.less(c, 1)), along = this.less(o.n ?? 4, 2), n = along + head + tail;
    const radius = (u: number) => { const s = clamp(u) * k, i = Math.min(k - 1, Math.floor(s)), f = s - i; return lerp(nodes[i][3], nodes[i + 1][3], f * f * (3 - 2 * f)); };
    const d = new Vector3(), side = new Vector3(), thin = new Vector3(), up = V(o.up ?? [0, 0, 1]), flat = o.flat ?? 1, w = new Vector3();
    this.skin(bone, paint, n, o.m ?? 9, (t, a, v) => {
      const i = Math.round(t * n), start = i <= head, end = i >= n - tail, u = start ? 0 : end ? 1 : (i - head) / along, bend = start ? i / head : end ? (n - i) / tail : 1;
      curve.getPoint(u, v); curve.getTangent(u, d);
      side.crossVectors(up, d); if (side.lengthSq() < 1e-3) side.set(1, 0, 0).addScaledVector(d, -d.x); side.normalize(); thin.crossVectors(d, side);
      const r = radius(u), s = Math.sin(bend * Math.PI / 2) * r;
      v.addScaledVector(d, (start ? -1 : end ? 1 : 0) * Math.cos(bend * Math.PI / 2) * r * (0.35 + 0.65 * flat)).addScaledVector(side, Math.cos(a) * s).addScaledVector(thin, Math.sin(a) * s * flat);
    }, { ...o, dist: (p) => {
      let best = 1e3;
      for (let i = 0; i < k; i++) { d.subVectors(pts[i + 1], pts[i]); w.subVectors(p, pts[i]); const f = clamp(w.dot(d) / d.lengthSq()); best = Math.min(best, w.addScaledVector(d, -f).length() - lerp(nodes[i][3], nodes[i + 1][3], f)); }
      return best;
    } });
  }

  /** Gedraaid lijf: `[straal, hoogte]` van onder naar boven, dat begint en eindigt op straal 0. `depth` maakt het smaller van opzij. */
  turn(bone: number, paint: number, profile: readonly (readonly [r: number, y: number])[], o: ClayOptions & { depth?: number; z?: number } = {}) {
    const curve = new CatmullRomCurve3(profile.map(([r, y]) => new Vector3(r, y, 0))), depth = o.depth ?? 1, z = o.z ?? 0, line = curve.getPoints(30), q = new Vector3();
    this.skin(bone, paint, this.less(o.n ?? 12, 6), o.m ?? 18, (t, a, v) => { curve.getPointAt(t, q); const r = Math.max(0, q.x); v.set(r * Math.cos(a), q.y, z + r * Math.sin(a) * depth); }, { ...o, dist: (p) => {
      const r = Math.hypot(p.x, (p.z - z) / depth); let best = 1e3, inside = false;
      for (let i = 0; i < line.length - 1; i++) {
        const a = line[i], b = line[i + 1], dx = b.x - a.x, dy = b.y - a.y, f = clamp(((r - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1));
        best = Math.min(best, Math.hypot(r - a.x - dx * f, p.y - a.y - dy * f));
        if (p.y >= Math.min(a.y, b.y) && p.y < Math.max(a.y, b.y) && r < a.x + dx * (p.y - a.y) / (dy || 1)) inside = true;
      }
      return inside ? -best : best;
    } });
  }

  /** Plat vlekje dat een bol gezicht volgt: wang, sproet, stip. */
  spot(bone: number, paint: number, f: Spot, side = 1, m = 10, lift = 0.01) {
    const c = V(f.at), turn = new Quaternion().setFromEuler(new Euler(-f.pitch, side * f.yaw, 0, 'YXZ'));
    this.skin(bone, paint, 2, m, (t, a, v) => {
      const s = 1 - t, x = Math.cos(a) * f.w * s, y = Math.sin(a) * f.h * s;
      v.set(x, y, Math.sqrt(Math.max(0, f.r * f.r - x * x - y * y)) + lift * Math.min(1, t * 2 + 0.2)).applyQuaternion(turn).add(c);
    }, { open: 1, from: c });
  }

  /** De ogen van de hele familie: inktzwarte, bolle ovalen met één glimlicht. Plek en maat komen van het bot. */
  eyes(ink: number) {
    for (const bone of [BONE.eyeL, BONE.eyeR]) {
      this.skin(bone, ink, 3, 18, (t, a, v) => { const f = (1 - t) * 1.75; v.set(Math.sin(f) * Math.cos(a), Math.sin(f) * Math.sin(a), Math.cos(f)); }, { open: 1, from: BEHIND, morph: 1 });
      this.skin(bone, 0xffffff, 2, 8, (t, a, v) => { const s = (1 - t) * 0.31; v.set(-0.27 + Math.cos(a) * s, 0.4 + Math.sin(a) * s * 0.8, 0); v.z = Math.sqrt(1 - v.x * v.x - v.y * v.y) + 0.03 + 0.05 * t; }, { open: 1, from: BEHIND, morph: 2, glow: 0.55 });
    }
  }
  /** Mond die dicht een streepje is en open een kuil met een tong. */
  mouth(line: number, tongue: number) {
    const disc = (t: number, a: number, v: Vector3) => { v.set(Math.cos(a) * (1 - t), Math.sin(a) * (1 - t), 0); };
    this.skin(BONE.mouth, line, 3, 14, disc, { open: 1, from: BEHIND, morph: 3 });
    this.skin(BONE.mouth, tongue, 2, 10, disc, { open: 1, from: BEHIND, morph: 4 });
  }

  /** Los model uit `part()` of `Sculpt`, bijvoorbeeld een huisje op een rug. Een `glow` onder nul brandt alleen in de schemer, zoals een raam. */
  model(bone: number, g: BufferGeometry, glow = 0) {
    const { position, normal, color } = g.attributes, read = (a: typeof position) => Array.from({ length: a.count }, (_, i) => new Vector3(a.getX(i), a.getY(i), a.getZ(i))), c = new Color(), own: Hold = [bone, bone, 1];
    const pos = read(position);
    this.lumps.push({ pos, nor: read(normal), tri: g.index ? Array.from(g.index.array) : Array.from({ length: position.count }, (_, i) => i), hold: () => own, paint: read(color).map((v) => c.setRGB(v.x, v.y, v.z).getHex()), glow, weld: 0, loose: true, rope: false, morph: 0, dist: null, mid: middle(pos), reach: 0 });
  }

  /** Laat klompen vastgroeien: wie dicht bij een buur komt, schuift naar het gezamenlijke oppervlak en deelt diens bot. */
  private grow() {
    const g = new Vector3(), q = new Vector3(), e = 0.004;
    return this.lumps.map((a) => {
      const pos = a.pos.map((p) => p.clone()), nor = a.nor.map((n) => n.clone()), hold = a.pos.map(a.hold), deep = new Float32Array(pos.length).fill(1);
      a.pos.forEach((p, i) => {
        let best: Lump | null = null, close = 0, at = 0;
        for (const b of this.lumps) {
          const k = Math.min(a.weld, b.weld); if (b === a || !b.dist || p.distanceTo(b.mid) > b.reach + k) continue;
          const d = b.dist(p), h = k ? 1 - Math.abs(d) / k : 0;
          if (!a.loose && !b.loose) deep[i] = Math.min(deep[i], d);
          if (h > close) { close = h; best = b; at = d; }
        }
        if (!best) return;
        const k = Math.min(a.weld, best.weld), f = best.dist!;
        g.set(f(q.copy(p).setX(p.x + e)), f(q.copy(p).setY(p.y + e)), f(q.copy(p).setZ(p.z + e))).subScalar(f(p)).normalize();
        nor[i].lerp(g, close / 2).normalize(); pos[i].addScaledVector(nor[i], k * close * close / 4);
        const mine = boss(hold[i]), theirs = boss(best.hold(p));
        if (mine !== theirs) hold[i] = [mine, theirs, at > 0 ? 1 - close / 2 : close / 2];
      });
      return { ...a, pos, nor, hold, deep };
    });
  }

  build(): InstancedBufferGeometry {
    const pos: number[] = [], nor: number[] = [], col: number[] = [], skin: number[] = [], spec: number[] = [], idx: number[] = [], c = new Color();
    for (const l of this.grow()) {
      const base = pos.length / 3;
      l.pos.forEach((p, i) => {
        const ink = l.paint[i], slot = ink > 0 && ink <= SLOTS ? ink : 0; if (slot) c.setRGB(1, 1, 1); else c.setHex(ink);
        pos.push(l.rope ? 0 : p.x, p.y, p.z); nor.push(l.nor[i].x, l.nor[i].y, l.nor[i].z); col.push(c.r, c.g, c.b); skin.push(...l.hold[i], slot); spec.push(l.morph, l.glow);
      });
      for (let i = 0; i < l.tri.length; i += 3) { const t = [l.tri[i], l.tri[i + 1], l.tri[i + 2]]; if (t.some((v) => l.deep[v] > -0.02)) idx.push(...t.map((v) => v + base)); }
    }
    const g = new InstancedBufferGeometry(), set = (name: string, a: number[], n: number) => g.setAttribute(name, new BufferAttribute(new Float32Array(a), n));
    set('position', pos, 3); set('normal', nor, 3); set('color', col, 3); set('skin', skin, 4); set('spec', spec, 2); g.setIndex(idx);
    return g;
  }
}

/** Het bot dat het zwaarst telt: daaraan groeit een buur vast. */
const boss = ([a, b, weight]: Hold) => (weight < 0.5 ? b : a);
const middle = (pos: readonly Vector3[]) => pos.reduce((s, p) => s.addScaledVector(p, 1 / pos.length), new Vector3());
/** Zachte normalen, gewogen naar oppervlak. */
function normals(pos: Vector3[], tri: number[]): Vector3[] {
  const out = pos.map(() => new Vector3()), a = new Vector3(), b = new Vector3();
  for (let i = 0; i < tri.length; i += 3) { a.subVectors(pos[tri[i + 1]], pos[tri[i]]); b.subVectors(pos[tri[i + 2]], pos[tri[i]]); a.cross(b); for (let k = 0; k < 3; k++) out[tri[i + k]].add(a); }
  for (const n of out) n.normalize();
  return out;
}
