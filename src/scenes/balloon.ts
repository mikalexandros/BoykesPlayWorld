import { BufferGeometry, Float32BufferAttribute, type Color, type Shape } from 'three';

interface BalloonOptions {
  /** Laat de omtrek zoveel uitdijen; zo ontstaan kraag en gouden rand uit dezelfde letter. */
  grow?: number; step: number;
  /** Dwarsdoorsnede: hoogte bij straal r (0 aan de rand) en de afgeleide daarvan. */
  profile: (r: number) => [height: number, slope: number];
  color: (x: number, y: number, r: number, out: Color) => void; tint: Color;
  z?: number;
  /** Dikte naar achteren, met dichte achterkant. Weglaten = alleen de bolle voorkant. */
  depth?: number;
  /** Vlakke plaat: de rand rondt af op afstand van de omtrek, zonder vlies. Scheelt rekentijd. */
  flat?: boolean;
}

/**
 * Blaast een lettervorm op als een ballon. Lost een vlies op dat aan de omtrek vastzit (Poisson), dus zonder de naden,
 * kruisende hoeken en facetten van een gewone afschuining; dikke stukken worden vanzelf boller dan dunne.
 */
export function balloon(shapes: Shape[], o: BalloonOptions): BufferGeometry {
  const { step, grow = 0, z = 0 } = o, seg: number[] = [];
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const s of shapes) for (const ring of [s.getPoints(10), ...s.getPointsHoles(10)]) ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length]; seg.push(p.x, p.y, q.x, q.y);
    x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y);
  });
  const pad = grow + step * 2.5, w = Math.ceil((x1 - x0 + 2 * pad) / step) + 1, hh = Math.ceil((y1 - y0 + 2 * pad) / step) + 1;
  x0 -= pad; y0 -= pad;
  // Afstand tot de omtrek, positief van binnen
  const s = new Float32Array(w * hh), u = new Float32Array(w * hh);
  for (let j = 0; j < hh; j++) for (let i = 0; i < w; i++) {
    const x = x0 + i * step, y = y0 + j * step;
    let d = 1e9, inside = false;
    for (let k = 0; k < seg.length; k += 4) {
      const ax = seg[k], ay = seg[k + 1], bx = seg[k + 2] - ax, by = seg[k + 3] - ay, px = x - ax, py = y - ay;
      const t = Math.min(1, Math.max(0, (px * bx + py * by) / (bx * bx + by * by || 1)));
      d = Math.min(d, (px - bx * t) ** 2 + (py - by * t) ** 2);
      if (ay > y !== seg[k + 3] > y && x < (bx * (y - ay)) / by + ax) inside = !inside;
    }
    s[j * w + i] = (inside ? 1 : -1) * Math.sqrt(d) + grow;
  }
  /** Factor waarmee de waarde net buiten de omtrek volgt uit die net erbinnen. */
  const ghost = (c: number, n: number) => { const t = Math.max(0.12, s[c] / (s[c] - s[n])); return (t - 1) / t; };
  const near = [1, -1, w, -w];
  if (o.flat) for (let c = 0; c < s.length; c++) u[c] = Math.max(0, s[c]) ** 2 / 2;
  else for (let pass = 0; pass < 90; pass++) for (let c = w; c < w * (hh - 1); c++) if (s[c] > 0) {
    let sum = step * step, k = 4;
    for (const n of near) if (s[c + n] > 0) sum += u[c + n]; else k -= ghost(c, c + n);
    u[c] += 1.8 * (sum / k - u[c]);
  }

  const pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = [], ids = new Map<number, number>(), outer: number[] = [];
  const add = (x: number, y: number, r: number, gx: number, gy: number) => {
    const [h, m] = o.profile(r), nx = -m * gx, ny = -m * gy, nz = Math.max(r, 1e-4), l = Math.hypot(nx, ny, nz);
    pos.push(x, y, z + h); nor.push(nx / l, ny / l, nz / l);
    o.color(x, y, r, o.tint); o.tint.toArray(col, col.length);
    return pos.length / 3 - 1;
  };
  const node = (c: number) => {
    let v = ids.get(c * 4);
    if (v === undefined) {
      const at = (n: number) => (s[n] > 0 ? u[n] : u[c] * ghost(c, n));
      v = add(x0 + (c % w) * step, y0 + Math.floor(c / w) * step, Math.sqrt(2 * Math.max(0, u[c])), (at(c + 1) - at(c - 1)) / (2 * step), (at(c + w) - at(c - w)) / (2 * step));
      ids.set(c * 4, v);
    }
    return v;
  };
  const cross = (a: number, b: number) => {
    const key = Math.min(a, b) * 4 + (Math.abs(a - b) === 1 ? 1 : 2);
    let v = ids.get(key);
    if (v === undefined) {
      const t = s[a] / (s[a] - s[b]), g = (d: number) => { const e = (c: number) => s[Math.min(s.length - 1, c + d)] - s[Math.max(0, c - d)]; return e(a) * (1 - t) + e(b) * t; };
      v = add(x0 + ((a % w) * (1 - t) + (b % w) * t) * step, y0 + (Math.floor(a / w) * (1 - t) + Math.floor(b / w) * t) * step, 0, g(1), g(w));
      ids.set(key, v);
    }
    return v;
  };
  for (let j = 0; j < hh - 1; j++) for (let i = 0; i < w - 1; i++) {
    const c = j * w + i, q = [c, c + 1, c + w + 1, c + w], poly: number[] = [], rim: number[] = [];
    q.forEach((a, k) => {
      const b = q[(k + 1) % 4];
      if (s[a] > 0) poly.push(node(a));
      if (s[a] > 0 !== s[b] > 0) { const v = cross(a, b); poly.push(v); if (s[a] > 0) rim.push(v); else rim.unshift(v); }
    });
    // Eén contourlijntje per vakje: [ingang, uitgang]
    if (rim.length === 2) outer.push(...rim);
    for (let k = 1; k < poly.length - 1; k++) idx.push(poly[0], poly[k], poly[k + 1]);
  }
  if (o.depth) {
    const front = idx.length, n = pos.length / 3;
    for (let k = 0; k < n; k++) { pos.push(pos[k * 3], pos[k * 3 + 1], 2 * z - o.depth - pos[k * 3 + 2]); nor.push(nor[k * 3], nor[k * 3 + 1], -nor[k * 3 + 2]); col.push(col[k * 3] * 0.8, col[k * 3 + 1] * 0.7, col[k * 3 + 2] * 0.8); }
    for (let k = 0; k < front; k += 3) idx.push(idx[k] + n, idx[k + 2] + n, idx[k + 1] + n);
    for (let k = 0; k < outer.length; k += 2) { const [a, b] = [outer[k], outer[k + 1]]; idx.push(a, b, a + n, b, b + n, a + n); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new Float32BufferAttribute(col, 3)); g.setAttribute('sway', new Float32BufferAttribute(new Float32Array(pos.length / 3), 1));
  g.setIndex(idx);
  return g;
}
