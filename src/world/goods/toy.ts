import { Box3, BufferAttribute, BufferGeometry, Color, Euler, FrontSide, Matrix3, Matrix4, Mesh, Quaternion, ShapeUtils, Vector2, Vector3, type Object3D } from 'three';
import { clamp, lerp } from '../../core/noise';
import { clay } from '../materials';

/**
 * Werkbank van de speelgoedmaker van het Kokosfeest. Alles wat in de winkels ligt komt hiervandaan: mollige vormen,
 * zachte randen, vlakke matte kleuren en hooguit één glimmend accent.
 */
export type V3 = readonly [x: number, y: number, z: number];
export interface Place { p?: V3; r?: V3; s?: V3 | number }
/** Verf: lineaire kleur en hoe die glimt (0 = mat, 1 = lak, 2 = goud). */
export interface Paint { readonly r: number; readonly g: number; readonly b: number; readonly shine: number }
const mix = (hex: number, shine: number): Paint => { const { r, g, b } = new Color(hex); return { r, g, b, shine }; };
export const matte = (hex: number) => mix(hex, 0), enamel = (hex: number) => mix(hex, 1), metal = (hex: number) => mix(hex, 2);
export const GOLD = metal(0xf7efe0), CREAM = matte(0xfcf9f5), WHITE = matte(0xfffaf2), RED = matte(0xe55140), YELLOW = matte(0xf7efe0), TEAL = matte(0x2785a8), INK = matte(0x172130);
export const TAU = Math.PI * 2, HALF = Math.PI / 2;

/** Klei van de wereld, met glans per punt. Lak en goud spiegelen een getekende studio: scherpe vlakken in plaats van ruis, en in elk licht hetzelfde. */
export const TOY = clay({
  rim: 0.5,
  attributesGLSL: { vertex: 'attribute float shine; varying float vShine;', assign: 'vShine = shine;', fragment: 'varying float vShine;' },
  colorGLSL: /* glsl */ `if (vShine > .01) {
    vec3 tv = normalize(cameraPosition - vWP), tn = normalize(vWN), tr = reflect(-tv, tn);
    float gild = smoothstep(1.2, 1.8, vShine), lamp = dot(tr, vec3(-.47, .72, .51)), up = tr.y*.5 + .5;
    vec3 dark = diffuseColor.rgb*vec3(.72, .42, .22), pale = mix(diffuseColor.rgb, vec3(1., .96, .74), .72);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(mix(dark, diffuseColor.rgb, smoothstep(.26, .40, up)), pale, smoothstep(.70, .78, up)), gild);
    totalEmissiveRadiance += min(vShine, 1.)*(smoothstep(.945, .965, lamp)*.8 + smoothstep(.45, 1., lamp)*.10 + diffuseColor.rgb*gild*.12);
  }`,
});
TOY.side = FrontSide;

/** Punt van een omtrek met de richting naar buiten. */
export interface Rim { x: number; y: number; nx: number; ny: number }
/** Hoekpunt; het derde getal is de straal waarmee die hoek is afgerond. */
export type Corner = readonly [x: number, y: number, round?: number];

/** Omtrek van rechte stukken en ronde hoeken. Loopt tegen de klok in, of voor draaiwerk van onder naar boven. */
export function corners(points: readonly Corner[], loop = false, fine = 0.55): Rim[] {
  const n = points.length, out: Rim[] = [];
  points.forEach(([x, y, round = 0], i) => {
    const a = points[(i + n - 1) % n], b = points[(i + 1) % n], first = !loop && !i, last = !loop && i === n - 1;
    let ix = x - a[0], iy = y - a[1], ox = b[0] - x, oy = b[1] - y;
    if (first) { ix = ox; iy = oy; } if (last) { ox = ix; oy = iy; }
    const il = Math.hypot(ix, iy) || 1, ol = Math.hypot(ox, oy) || 1; ix /= il; iy /= il; ox /= ol; oy /= ol;
    const bend = Math.atan2(ix * oy - iy * ox, ix * ox + iy * oy), side = Math.sign(bend) || 1, tan = Math.tan(Math.abs(bend) / 2);
    const back = first || last ? 0 : Math.min(round * tan, il * 0.5, ol * 0.5), r = tan > 1e-4 ? back / tan : 0, steps = r > 1e-4 ? Math.max(1, Math.ceil(Math.abs(bend) / fine)) : 1;
    // Zonder straal en met een flauwe bocht hoort het punt bij een vloeiende lijn: één punt met de gemiddelde richting.
    const smooth = !round && Math.abs(bend) < 0.6, cx = x - ix * back - side * iy * r, cy = y - iy * back + side * ix * r;
    for (let k = 0; k <= (smooth ? 0 : steps); k++) {
      const q = smooth ? bend / 2 : bend * k / steps, c = Math.cos(q), s = Math.sin(q), nx = iy * c + ix * s, ny = iy * s - ix * c;
      out.push({ x: cx + side * nx * r, y: cy + side * ny * r, nx, ny });
    }
  });
  return out;
}

const gap = (q: readonly number[], w: readonly number[]) => Math.hypot(w[0] - q[0], w[1] - q[1], w[2] - q[2]);
/** Vloeiende lijn door punten; `t` (0-1) loopt gelijk op met de afstand. Schrijft plek en richting in `at` en `along`. */
function spline(points: readonly V3[], loop = false): { long: number; to: (t: number, at: Vector3, along: Vector3) => void } {
  const count = points.length, parts = loop ? count : count - 1, knots = [0]; for (let i = 0; i < parts; i++) knots.push(knots[i] + gap(points[i], points[(i + 1) % count]));
  const step = (i: number, k: number) => (points[(i + 1) % count][k] - points[i][k]) / (knots[i + 1] - knots[i]);
  const lean = points.map((_, i) => [0, 1, 2].map((k) => {
    if (!loop && (i === 0 || i === count - 1)) return step(Math.min(i, parts - 1), k);
    const h = (i + parts - 1) % parts, before = knots[h + 1] - knots[h], after = knots[i + 1] - knots[i]; return (step(h, k) * after + step(i, k) * before) / (before + after);
  }));
  // Aan een los eind loopt de bocht rustig uit in plaats van recht af te breken.
  if (!loop && count > 2) for (const [i, j] of [[0, 1], [count - 1, count - 2]]) lean[i] = lean[i].map((q, k) => q * 1.5 - lean[j][k] * 0.5);
  return { long: knots[parts], to(t, at, along) {
    const s = clamp(t) * knots[parts]; let i = 0; while (i < parts - 1 && s > knots[i + 1]) i++;
    const h = knots[i + 1] - knots[i], u = (s - knots[i]) / h, v = u * u, w = v * u, p0 = points[i], p1 = points[(i + 1) % count], m0 = lean[i], m1 = lean[(i + 1) % count];
    const mix = (k: number) => (2 * w - 3 * v + 1) * p0[k] + (w - 2 * v + u) * h * m0[k] + (3 * v - 2 * w) * p1[k] + (w - v) * h * m1[k], turn = (k: number) => (6 * v - 6 * u) / h * (p0[k] - p1[k]) + (3 * v - 4 * u + 1) * m0[k] + (3 * v - 2 * u) * m1[k];
    at.set(mix(0), mix(1), mix(2)); along.set(turn(0), turn(1), turn(2)).normalize();
  } };
}

/** Vloeiende omtrek door een paar punten, `n` stukjes lang; op de as staat hij recht. */
export function flow(points: readonly (readonly [number, number])[], n: number): Rim[] {
  const { to } = spline(points.map(([x, y]) => [x, y, 0] as const)), at = new Vector3(), t = new Vector3();
  return Array.from({ length: n + 1 }, (_, i) => { to(i / n, at, t); const pole = at.x < 1e-4; return { x: Math.max(0, at.x), y: at.y, nx: pole ? 0 : t.y, ny: pole ? Math.sign(i - 0.5) : -t.x }; });
}

/** Afstand tot een oppervlak, negatief binnenin. Vormen smelten met `melt` aan elkaar als warme klei. */
export type Field = (x: number, y: number, z: number) => number;
export const blob = ([cx, cy, cz]: V3, r: V3 | number): Field => {
  if (typeof r === 'number') return (x, y, z) => { const a = x - cx, b = y - cy, c = z - cz; return Math.sqrt(a * a + b * b + c * c) - r; };
  const [a, b, c] = r, low = Math.min(a, b, c);
  return (x, y, z) => {
    const px = (x - cx) / a, py = (y - cy) / b, pz = (z - cz) / c, k = Math.sqrt(px * px + py * py + pz * pz), qx = px / a, qy = py / b, qz = pz / c;
    return k < 0.05 ? -low : k * (k - 1) / Math.sqrt(qx * qx + qy * qy + qz * qz);
  };
};
export const rod = ([ax, ay, az]: V3, [bx, by, bz]: V3, ra: number, rb = ra): Field => {
  const dx = bx - ax, dy = by - ay, dz = bz - az, l = dx * dx + dy * dy + dz * dz;
  return (x, y, z) => {
    const px = x - ax, py = y - ay, pz = z - az, t = clamp((px * dx + py * dy + pz * dz) / l), qx = px - dx * t, qy = py - dy * t, qz = pz - dz * t;
    return Math.sqrt(qx * qx + qy * qy + qz * qz) - ra - (rb - ra) * t;
  };
};
export const brick = ([cx, cy, cz]: V3, [hx, hy, hz]: V3, round: number): Field => (x, y, z) => {
  const qx = Math.abs(x - cx) - hx + round, qy = Math.abs(y - cy) - hy + round, qz = Math.abs(z - cz) - hz + round, a = Math.max(qx, 0), b = Math.max(qy, 0), c = Math.max(qz, 0);
  return Math.sqrt(a * a + b * b + c * c) + Math.min(Math.max(qx, qy, qz), 0) - round;
};
const soft = (a: number, b: number, k: number) => { const h = k - Math.abs(a - b); return h > 0 ? Math.min(a, b) - h * h / (4 * k) : Math.min(a, b); };
export const melt = (k: number, ...all: Field[]): Field => (x, y, z) => { let d = all[0](x, y, z); for (let i = 1; i < all.length; i++) d = soft(d, all[i](x, y, z), k); return d; };
/** Hap eruit. */
export const bite = (k: number, from: Field, ...out: Field[]): Field => (x, y, z) => { let d = -from(x, y, z); for (const o of out) d = soft(d, o(x, y, z), k); return -d; };

/** Helling van `f` in een punt waar hij `here` is: wijst recht van het oppervlak af. */
const slope = (f: Field, { x, y, z }: Vector3, here: number, to: Vector3): Vector3 => to.set(f(x + 1e-3, y, z) - here, f(x, y + 1e-3, z) - here, f(x, y, z + 1e-3) - here).multiplyScalar(1e3);
/** Punt op de voorkant van `f`, recht achter (x, y). Schampt de straal langs de rand, dan telt de plek waar hij het dichtst bij was. */
export function hit(f: Field, x: number, y: number): V3 {
  let z = 0.6, near = 9;
  for (let i = 0, at = z; i < 40 && at > -0.4 && near > 5e-4; i++) { const q = Math.abs(f(x, y, at)); if (q < near) { near = q; z = at; } at -= q * 0.9; }
  return [x, y, z];
}
/** Plek op een lijn van rechte stukken, `v` van 0 tot 1. */
export function track(line: readonly (readonly number[])[], v: number): number[] { const at = clamp(v) * (line.length - 1), i = Math.min(line.length - 2, Math.floor(at)); return line[i].map((q, k) => lerp(q, line[i + 1][k], at - i)); }

type Coat = Paint | ((u: number, v: number) => Paint);
interface SweepOptions {
  /** Stukjes langs de lijn, punten rondom en ringen per ronde kop. */
  n?: number; sides?: number; caps?: number;
  /** Dikte in de richting `up` ten opzichte van de breedte. */
  flat?: number; up?: V3;
  /** Gesloten lus zonder koppen. */
  loop?: boolean;
}

const p = new Vector3(), n = new Vector3(), b = new Vector3(), c = new Vector3(), d = new Vector3();

/** Eén stuk speelgoed in wording. Alles wat erbij komt eindigt in één geometrie, dus in één tekenopdracht. */
export class Toy {
  private pos: number[] = []; private nor: number[] = []; private col: number[] = []; private gleam: number[] = []; private idx: number[] = [];
  private m = new Matrix4(); private nm = new Matrix3();

  /** Alles wat `make` toevoegt komt op deze plek; plaatsen mag in elkaar. */
  at({ p: move = [0, 0, 0], r = [0, 0, 0], s = 1 }: Place, make: () => void): this {
    const before = this.m.clone(), k = typeof s === 'number' ? [s, s, s] : s;
    this.m.multiply(new Matrix4().compose(new Vector3(...move), new Quaternion().setFromEuler(new Euler(...r)), new Vector3(...k))); this.nm.getNormalMatrix(this.m);
    make();
    this.m.copy(before); this.nm.getNormalMatrix(before);
    return this;
  }

  /** Voegt punt `p` met normaal `n` toe, op de plek van nu. */
  private vertex({ r, g, b: blue, shine }: Paint): number {
    const e = this.m.elements, w = this.nm.elements, { x, y, z } = p, i = n.x, j = n.y, k = n.z, u = w[0] * i + w[3] * j + w[6] * k, v = w[1] * i + w[4] * j + w[7] * k, t = w[2] * i + w[5] * j + w[8] * k, l = 1 / (Math.sqrt(u * u + v * v + t * t) || 1);
    this.pos.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]); this.nor.push(u * l, v * l, t * l); this.col.push(r, g, blue);
    return this.gleam.push(shine) - 1;
  }

  /** Rooster van `rows` ringen met `m` punten; `at` zet plek en normaal in `p` en `n`. Verf per vakje geeft scherpe kleurgrenzen: elke kleur krijgt dan zijn eigen punten. */
  private weave(m: number, rows: number, coat: Coat, at: (i: number, j: number) => void) {
    const { idx, pos, nor } = this, first = idx.length;
    if (typeof coat !== 'function') {
      const from = this.gleam.length; for (let j = 0; j < rows; j++) for (let i = 0; i < m; i++) { at(i, j); this.vertex(coat); }
      for (let j = 0; j < rows - 1; j++) for (let i = 0; i < m; i++) { const u = from + j * m, h = (i + 1) % m; idx.push(u + i, u + h, u + m + i, u + h, u + m + h, u + m + i); }
    } else {
      const pots = new Map<Paint, Int32Array>();
      for (let j = 0; j < rows - 1; j++) for (let i = 0; i < m; i++) {
        const paint = coat((i + 0.5) / m, (j + 0.5) / (rows - 1)); let own = pots.get(paint); if (!own) pots.set(paint, own = new Int32Array(m * rows).fill(-1));
        const corner = (h: number, k: number) => { const q = k * m + h; if (own[q] < 0) { at(h, k); own[q] = this.vertex(paint); } return own[q]; };
        const h = (i + 1) % m, u = corner(i, j), v = corner(h, j), w = corner(i, j + 1); idx.push(u, v, w, v, corner(h, j + 1), w);
      }
    }
    // Het hele rooster kijkt dezelfde kant op als zijn normalen.
    let side = 0;
    for (let i = first; i < idx.length; i += 3) {
      const u = idx[i] * 3, v = idx[i + 1] * 3, w = idx[i + 2] * 3, x = pos[u], y = pos[u + 1], z = pos[u + 2], ax = pos[v] - x, ay = pos[v + 1] - y, az = pos[v + 2] - z, bx = pos[w] - x, by = pos[w + 1] - y, bz = pos[w + 2] - z;
      side += (ay * bz - az * by) * nor[u] + (az * bx - ax * bz) * nor[u + 1] + (ax * by - ay * bx) * nor[u + 2];
    }
    if (side < 0) for (let i = first; i < idx.length; i += 3) { const q = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = q; }
  }

  /** Vrije huid: `u` loopt rondom, `v` in de lengte. `out` = -1 als de normaal de andere kant op moet. */
  skin(nu: number, nv: number, at: (u: number, v: number, to: Vector3) => void, coat: Coat, out = 1): this {
    const e = 1e-3;
    this.weave(nu, nv + 1, coat, (i, j) => {
      // Op een pool valt de rondgang samen; een haar ernaast bestaat de normaal wel.
      const u = i / nu, w = clamp(j / nv, 4e-3, 1 - 4e-3);
      at(u + e, w, c); at(u - e, w, d); c.sub(d); at(u, w + e, d); at(u, w - e, b); d.sub(b); n.crossVectors(c, d).normalize().multiplyScalar(out); at(u, j / nv, p);
    });
    return this;
  }

  /** Draaiwerk rond de y-as; `wave` tilt een punt op naar hoek (0-1) en hoogte. */
  turn(rim: Rim[], coat: Coat, seg = 20, wave?: (u: number, y: number) => number): this {
    this.weave(seg, rim.length, coat, (i, j) => {
      const { x, y, nx, ny } = rim[j], q = i / seg * TAU, cos = Math.cos(q), sin = Math.sin(q);
      p.set(x * cos, y + (wave ? wave(i / seg, y) : 0), x * sin); n.set(nx * cos, ny, nx * sin);
    });
    return this;
  }
  /** Bol of ei. */
  ball(r: V3 | number, coat: Coat, seg = 18, rows = 10): this {
    return this.at({ s: r }, () => this.turn(Array.from({ length: rows + 1 }, (_, i) => { const q = Math.PI * i / rows, x = i % rows ? Math.sin(q) : 0; return { x, y: -Math.cos(q), nx: x, ny: -Math.cos(q) }; }), coat, seg));
  }

  /** Knoopje: half bolletje dat uit het xy-vlak naar voren komt. */
  stud(r: V3, coat: Coat, seg = 12): this {
    return this.at({ r: [HALF, 0, 0], s: [r[0], r[2], r[1]] }, () => this.turn(Array.from({ length: 4 }, (_, i) => { const q = HALF * i / 3, x = i < 3 ? Math.cos(q) : 0; return { x, y: Math.sin(q), nx: x, ny: Math.sin(q) }; }), coat, seg));
  }

  /** Worst langs een vloeiende lijn, met ronde koppen. */
  sweep(path: readonly V3[], radius: number | ((t: number) => number), coat: Coat, o: SweepOptions = {}): this {
    const { n: steps = 12, sides = 12, flat = 1, up = [0, 0, 1], loop = false, caps = loop ? 0 : 3 } = o, line = spline(path, loop), thick = typeof radius === 'number' ? () => radius : radius, over = new Vector3(...up);
    const rows = Array.from({ length: steps + caps * 2 + 1 }, (_, i) => {
      const k = i - caps, t = clamp(k / steps), cap = k < 0 ? k / caps : k > steps ? (k - steps) / caps : 0, at = new Vector3(), along = new Vector3(); line.to(t, at, along);
      const side = new Vector3().crossVectors(over, along).normalize(); over.crossVectors(along, side);
      return { at, along, side, over: over.clone(), r: thick(t), out: Math.sin(cap * HALF), wide: Math.cos(cap * HALF), slope: cap ? 0 : (thick(Math.min(1, t + 0.02)) - thick(Math.max(0, t - 0.02))) / (0.04 * line.long) };
    });
    this.weave(sides, rows.length, coat, (i, j) => {
      const q = rows[j], w = i / sides * TAU, cos = Math.cos(w), sin = Math.sin(w);
      p.copy(q.at).addScaledVector(q.side, cos * q.r * q.wide).addScaledVector(q.over, sin * q.r * q.wide * flat).addScaledVector(q.along, q.out * q.r * Math.min(1, flat * 1.3));
      n.set(0, 0, 0).addScaledVector(q.side, cos * q.wide * flat).addScaledVector(q.over, sin * q.wide).addScaledVector(q.along, q.out - q.slope).normalize();
    });
    return this;
  }

  /** Uitgezaagde vorm in het xy-vlak met rondom een ronde schuine kant. Zonder `back` is het een applicatie: alleen de voorkant. */
  cut(rim: Rim[], depth: number, bevel: number, coat: Paint, back?: Paint): this {
    const steps = bevel > 0.03 ? 3 : 2, half = depth / 2;
    this.weave(rim.length, back ? steps * 2 + 2 : steps + 1, !back || back === coat ? coat : (_, v) => (v < 0.5 ? coat : back), (i, j) => {
      const { x, y, nx, ny } = rim[i], front = j <= steps, q = (front ? j : j - 1) / steps * HALF, inset = bevel * (1 - Math.sin(q));
      p.set(x - nx * inset, y - ny * inset, (front ? 1 : -1) * (half - bevel) + bevel * Math.cos(q)); n.set(nx * Math.sin(q), ny * Math.sin(q), Math.cos(q));
    });
    const flat = rim.map(({ x, y, nx, ny }) => new Vector2(x - nx * bevel, y - ny * bevel)), faces = ShapeUtils.triangulateShape(flat, []);
    for (const s of back ? [1, -1] : [1]) { n.set(0, 0, s); const ids = flat.map(({ x, y }) => { p.set(x, y, s * half); return this.vertex(s > 0 ? coat : back!); }); for (const [i, j, k] of faces) this.idx.push(ids[i], ids[s > 0 ? j : k], ids[s > 0 ? k : j]); }
    return this;
  }

  /** Drukt alles wat `make` toevoegt op het oppervlak van `f`, zodat losse delen tot één stuk versmelten. Wat dieper dan `deep` zit blijft binnenin, en vervalt als het toch niemand ziet. */
  press(f: Field, make: () => void, deep = 0.04): this {
    const { pos, nor, idx } = this, from = this.gleam.length, first = idx.length; make();
    const depth = new Float32Array(this.gleam.length - from);
    for (let i = from; i < this.gleam.length; i++) {
      p.fromArray(pos, i * 3); let q = depth[i - from] = f(p.x, p.y, p.z); if (q < -deep) continue;
      for (let k = 0; k < 3 && Math.abs(q) > 1e-3; k++) { slope(f, p, q, n); p.addScaledVector(n, -q / Math.max(0.25, n.lengthSq())); q = f(p.x, p.y, p.z); }
      slope(f, p, q, n).normalize(); p.toArray(pos, i * 3); n.toArray(nor, i * 3);
      // Kieren worden donkerder en koeler, nooit grijs.
      const k = clamp(f(p.x + n.x * 0.13, p.y + n.y * 0.13, p.z + n.z * 0.13) / 0.13); this.col[i * 3] *= lerp(0.6, 1, k); this.col[i * 3 + 1] *= lerp(0.55, 1, k); this.col[i * 3 + 2] *= lerp(0.72, 1, k);
    }
    let end = first;
    for (let i = first; i < idx.length; i += 3) if (Math.max(depth[idx[i] - from], depth[idx[i + 1] - from], depth[idx[i + 2] - from]) > -deep * 1.6) { idx[end] = idx[i]; idx[end + 1] = idx[i + 1]; idx[end + 2] = idx[i + 2]; end += 3; }
    idx.length = end;
    return this;
  }

  /** Plaatst `make` tegen de voorkant van `f`, boven punt (x, y): z wijst daar recht van het oppervlak af. */
  on(f: Field, x: number, y: number, make: () => void, roll = 0): this {
    const at = hit(f, x, y), { x: i, y: j, z: k } = slope(f, p.set(...at), f(...at), n).normalize();
    return this.at({ p: at, r: [-Math.atan2(j, k), Math.asin(i), 0] }, () => this.at({ r: [0, 0, roll] }, make));
  }

  /** Klaar: één mesh in speelgoedverf. Schaduw valt op de grond, nooit in vlekken op het speelgoed zelf. */
  mesh(name = ''): Mesh {
    const { pos, nor, idx } = this; let end = 0;
    // Platgeslagen driehoekjes op een pool vervallen.
    for (let i = 0; i < idx.length; i += 3) {
      const u = idx[i], v = idx[i + 1], w = idx[i + 2], o = u * 3, q = v * 3, r = w * 3, ax = pos[q] - pos[o], ay = pos[q + 1] - pos[o + 1], az = pos[q + 2] - pos[o + 2], bx = pos[r] - pos[o], by = pos[r + 1] - pos[o + 1], bz = pos[r + 2] - pos[o + 2];
      if ((ay * bz - az * by) ** 2 + (az * bx - ax * bz) ** 2 + (ax * by - ay * bx) ** 2 > 1e-14) { idx[end] = u; idx[end + 1] = v; idx[end + 2] = w; end += 3; }
    }
    idx.length = end;
    const g = new BufferGeometry(), set = (key: string, v: number[], size: number) => g.setAttribute(key, new BufferAttribute(new Float32Array(v), size));
    set('position', pos, 3); set('normal', nor, 3); set('color', this.col, 3); set('shine', this.gleam, 1); g.setIndex(idx);
    const m = new Mesh(g, TOY); m.name = name; m.castShadow = true;
    return m;
  }
}

/** Precieze maat van een model in zijn huidige stand, over alle punten. */
export function bounds(o: Object3D): Box3 {
  let [x0, y0, z0, x1, y1, z1] = [9, 9, 9, -9, -9, -9]; o.updateWorldMatrix(true, true);
  o.traverse((m) => {
    if (!(m instanceof Mesh)) return; const e = m.matrixWorld.elements, q = m.geometry.getAttribute('position').array;
    for (let i = 0; i < q.length; i += 3) {
      const u = q[i], v = q[i + 1], w = q[i + 2], x = e[0] * u + e[4] * v + e[8] * w + e[12], y = e[1] * u + e[5] * v + e[9] * w + e[13], z = e[2] * u + e[6] * v + e[10] * w + e[14];
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z;
    }
  });
  return new Box3(new Vector3(x0, y0, z0), new Vector3(x1, y1, z1));
}

/** Streep verf in reliëf over de voorkant van `f`: wenkbrauwen en monden. */
export const stroke = (t: Toy, f: Field, line: readonly (readonly [number, number])[], r: number, n = 3) => t.sweep(line.map(([x, y]) => hit(f, x, y)), r, INK, { n, sides: 8, caps: 2 });

/** Oog zoals bij de eilandbewoners: donker ovaal met één wit glimpje linksboven. */
export function eye(t: Toy, f: Field, x: number, y: number, size: number) {
  t.on(f, x, y, () => { t.stud([size, size * 1.35, size * 0.45], INK, 16); t.at({ p: [-size * 0.3, size * 0.5, size * 0.34] }, () => t.stud([size * 0.32, size * 0.36, size * 0.14], WHITE, 10)); });
}
