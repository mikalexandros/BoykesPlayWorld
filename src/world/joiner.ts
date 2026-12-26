import { BufferGeometry, CanvasTexture, Color, Euler, Float32BufferAttribute, Matrix4, Quaternion, SRGBColorSpace, Vector3 } from 'three';
import { Sculpt, TAU, V } from './sculpt';

/** Plek van een onderdeel in het werkstuk eromheen: verschuiving en draaiing. */
export interface Fit { x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number }
type Outline = readonly (readonly [x: number, y: number])[];

const frame = ({ x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0 }: Fit) => new Matrix4().compose(V(x, y, z), new Quaternion().setFromEuler(new Euler(rx, ry, rz, 'YXZ')), V(1, 1, 1));
/** Rechthoek met ronde hoeken, tegen de klok in. */
export function rounded(w: number, h: number, r: number, n = 4): Outline {
  const out: [number, number][] = [];
  for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= n; i++) {
    const a = (a0 + i / n) * Math.PI / 2; out.push([sx * (w / 2 - r) + Math.cos(a) * r, sy * (h / 2 - r) + Math.sin(a) * r]);
  }
  return out;
}
export const disc = (r: number, n = 28): Outline => Array.from({ length: n }, (_, i) => [Math.cos(i / n * TAU) * r, Math.sin(i / n * TAU) * r] as const);

/** Timmerbank voor de hele wereld: dikke planken, borden en palen met zachte randen, elk in het assenstelsel van het werkstuk eromheen. */
export class Joiner extends Sculpt {
  private m = new Matrix4();
  private c = new Color();

  /** Alles wat `make` bouwt, staat op plek `f`. */
  at(f: Fit, make: () => void) { const outer = this.m; this.m = outer.clone().multiply(frame(f)); make(); this.m = outer; }
  override vertex(p: Vector3, n: Vector3, c: Color, sway = 0) { return super.vertex(p.clone().applyMatrix4(this.m), n.clone().transformDirection(this.m), c, sway); }

  /** Blok met zachte randen in 44 driehoeken: elk hoekpunt draagt de normaal van één vlak, dus de afschuining leest als een bolle rand. `top`: hoeveel breder (of smaller) de bovenkant is. */
  block(w: number, h: number, d: number, hex: number, f: Fit = {}, r = 0.05, foot = 0.88, top = 1) {
    this.at(f, () => {
      const Y = h / 2, ids: number[] = [], low = this.c.setHex(hex).clone().multiplyScalar(foot), high = this.c.setHex(hex).clone();
      for (let i = 0; i < 8; i++) {
        const sy = i & 2 ? 1 : -1, k = sy > 0 ? top : 1, X = w / 2 * k, Z = d / 2 * k, sx = i & 1 ? 1 : -1, sz = i & 4 ? 1 : -1, c = sy > 0 ? high : low;
        ids.push(this.vertex(V(sx * X, sy * (Y - r), sz * (Z - r)), V(sx, 0, 0), c), this.vertex(V(sx * (X - r), sy * Y, sz * (Z - r)), V(0, sy, 0), c), this.vertex(V(sx * (X - r), sy * (Y - r), sz * Z), V(0, 0, sz), c));
      }
      const bit = [1, 2, 4], quad = (a: number, b: number, c: number, e: number) => { this.triangle(a, b, c); this.triangle(b, e, c); };
      for (let k = 0; k < 3; k++) for (const s of [0, bit[k]]) { const [p, q] = [bit[(k + 1) % 3], bit[(k + 2) % 3]]; quad(ids[s * 3 + k], ids[(s | p) * 3 + k], ids[(s | q) * 3 + k], ids[(s | p | q) * 3 + k]); }
      for (let k = 0; k < 3; k++) for (const s of [0, bit[(k + 1) % 3]]) for (const t of [0, bit[(k + 2) % 3]]) {
        const a = (k + 1) % 3, b = (k + 2) % 3, one = s | t, two = one | bit[k]; quad(ids[one * 3 + a], ids[two * 3 + a], ids[one * 3 + b], ids[two * 3 + b]);
      }
      for (let i = 0; i < 8; i++) this.triangle(ids[i * 3], ids[i * 3 + 1], ids[i * 3 + 2]);
    });
  }

  /** Plaat met een vrije omtrek (bol van vorm) in het xy-vlak, dikte langs z. */
  slab(outline: Outline, d: number, hex: number, f: Fit = {}, r = 0.05, sway = 0) {
    this.at(f, () => {
      const n = outline.length, face = this.c.setHex(hex).clone(), side = face.clone().multiplyScalar(0.84), v = (x: number, y: number, z: number, nx: number, ny: number, nz: number, c: Color) => this.vertex(V(x, y, z), V(nx, ny, nz), c, sway);
      const out = outline.map(([x, y], i) => { const [ax, ay] = outline[(i + n - 1) % n], [bx, by] = outline[(i + 1) % n], l = Math.hypot(bx - ax, by - ay); return [x, y, (by - ay) / l, (ax - bx) / l]; });
      const rings = [1, -1].map((s) => [out.map(([x, y, nx, ny]) => v(x - nx * r, y - ny * r, s * d / 2, 0, 0, s, face)), out.map(([x, y, nx, ny]) => v(x, y, s * (d / 2 - r), nx, ny, 0, side))]);
      const strip = (a: number[], b: number[]) => a.forEach((p, i) => { const j = (i + 1) % n; this.triangle(p, b[i], a[j]); this.triangle(a[j], b[i], b[j]); });
      for (const [inner, edge] of rings) { for (let i = 1; i < n - 1; i++) this.triangle(inner[0], inner[i], inner[i + 1]); strip(inner, edge); }
      strip(rings[0][1], rings[1][1]);
    });
  }

  /** Ronde paal of knop: `profile` is [straal, hoogte] van onder naar boven. */
  turned(profile: [number, number][], hex: number | readonly number[], f: Fit = {}, m = 12) {
    const tones = (typeof hex === 'number' ? [hex] : hex).map((c) => new Color(c));
    this.at(f, () => this.lathe(V(0, 0, 0), V(0, 1, 0), profile, (t) => tones[Math.min(tones.length - 1, Math.floor(t * tones.length))], m));
  }
}

/** Opschrift: vak op het vel (in pixels) en hoe het getekend wordt, met de oorsprong in het midden. */
export interface Label { x: number; y: number; w: number; h: number; draw: (g: CanvasRenderingContext2D, w: number, h: number) => void }

/** Alle opschriften op één vel en in één model, zodat ze samen één tekenopdracht zijn. */
export class Print {
  private pos: number[] = []; private nor: number[] = []; private uv: number[] = []; private idx: number[] = [];
  readonly texture: CanvasTexture;
  constructor(private size: number, labels: Label[]) {
    const cv = document.createElement('canvas'), g = cv.getContext('2d')!;
    cv.width = cv.height = size;
    this.texture = new CanvasTexture(cv); this.texture.colorSpace = SRGBColorSpace; this.texture.anisotropy = 8;
    const draw = () => { for (const l of labels) { g.save(); g.beginPath(); g.rect(l.x, l.y, l.w, l.h); g.clip(); g.translate(l.x + l.w / 2, l.y + l.h / 2); g.textAlign = 'center'; g.textBaseline = 'middle'; l.draw(g, l.w, l.h); g.restore(); } this.texture.needsUpdate = true; };
    draw();
    // Bij een trage verbinding komt het letterbeeld pas na de wereld binnen.
    if (!document.fonts.check('40px "Cherry Bomb One"')) void document.fonts.load('40px "Cherry Bomb One"').then(draw, () => {});
  }

  /** Vlak met omtrek `outline` waarop het opschrift precies past, kijkend langs +z van `m`. */
  put(l: Label, outline: Outline, m: Matrix4) {
    const xs = outline.map((p) => p[0]), ys = outline.map((p) => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, base = this.pos.length / 3, n = V(0, 0, 1).transformDirection(m);
    for (const [x, y] of outline) { V(x, y, 0).applyMatrix4(m).toArray(this.pos, this.pos.length); n.toArray(this.nor, this.nor.length); this.uv.push((l.x + (x - x0) / w * l.w) / this.size, 1 - (l.y + (1 - (y - y0) / h) * l.h) / this.size); }
    for (let i = 1; i < outline.length - 1; i++) this.idx.push(base, base + i, base + i + 1);
  }
  build() {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new Float32BufferAttribute(this.nor, 3)); g.setAttribute('uv', new Float32BufferAttribute(this.uv, 2)); g.setIndex(this.idx);
    return g;
  }
}
export const spot = (...steps: Fit[]) => steps.reduce((m, f) => m.multiply(frame(f)), new Matrix4());
