import { Color, type BufferGeometry } from 'three';
import { makeRandom } from '../../core/rng';
import { merge } from '../geo';
import { PAL } from '../palette';
import { blend, blossom, crook, curl, GOLD, lathe, LIT, orb, petal, put, ring, scallop, skin, smooth, TAU, tube, type V3 } from './craft';

/** Strand- en paddecor: alles rond gedraaid, met de huiskrul als terugkerend motief. */
const GOLDS = PAL.gold;

/** Schelpenhut: bolle pot met drie lagen dikke bloembladen als dak en een slakkenhuis als top. */
export function shellHut(): BufferGeometry {
  const parts = [
    lathe([[3.2, -0.9], [3.35, 0.02], [3.2, 0.24], [2.9, 0.28], [0, 0.3]], [PAL.stone[1], PAL.shell, PAL.pearl], { seg: 44, rows: 10 }),
    lathe([[2.05, 0.2], [2.5, 0.7], [2.62, 1.5], [2.35, 2.4], [1.7, 3.0], [0.9, 3.3]], [PAL.coral[1], PAL.coral[2], PAL.shell, PAL.pearl], { seg: 48, rows: 14 }),
    ring(2.47, 0.09, GOLDS, { p: [0, 0.66, 0], seg: 44, sides: 7, kind: GOLD }),
  ];
  const R = PAL.rose, C = PAL.coral, A = PAL.apricot;
  const rows = [{ n: 15, r: 1.35, y: 3.05, len: 1.95, w: 0.52, tones: [R[1], R[1], R[0]], alt: [C[1], C[1], C[0]] },
    { n: 12, r: 0.85, y: 3.62, len: 1.5, w: 0.5, tones: [C[2], C[1], C[0]], alt: [A[1], A[1], A[0]] },
    { n: 9, r: 0.45, y: 4.12, len: 1.1, w: 0.42, tones: [A[2], A[1], A[0]], alt: [PAL.gold[2], PAL.gold[1], A[1]] }];
  rows.forEach(({ n, r, y, len, w, tones, alt }, k) => {
    for (let i = 0; i < n; i++) { const a = (i + k * 0.4) / n * TAU; parts.push(petal(len, w, i % 2 ? tones : alt, { n: 8, thick: 0.15, peak: 0.62, droop: 0.95 - k * 0.12, lift: 0.2, rib: 0.05, p: [Math.cos(a) * r, y - (i % 2) * 0.05, -Math.sin(a) * r], r: [0, a, 0] })); }
  });
  // Top: krul met parel
  const tip = curl(0.5, -0.5, 1.15, 0.3, 0.09, 26).map(([x, y]) => [y + 0.75, x, 0] as V3);
  parts.push(orb([PAL.apricot[1], PAL.gold[2]], { n: 10, p: [0, 4.3, 0], s: [0.6, 0.34, 0.6] }), tube(tip, (t) => 0.13 - 0.07 * t, [PAL.apricot[1], PAL.gold[2], PAL.pearl], { sides: 9, p: [-0.1, 4.62, 0] }));
  // Ronde deur met gouden krul, en twee patrijspoorten van zeeglas
  const door = 2.52;
  parts.push(orb([PAL.lagoon[0], PAL.lagoon[1], PAL.mint[1]], { n: 14, p: [0, 1.3, door], s: [0.88, 1.0, 0.17] }), ring(0.92, 0.13, GOLDS, { p: [0, 1.3, door + 0.04], r: [Math.PI / 2, 0, 0], s: [1, 1, 1.12], seg: 40, sides: 9, kind: GOLD }));
  for (const s of [-1, 1]) parts.push(tube(curl(0.3, 0.1, 1.05, 0.15, 0.045, 24).map(([x, y]) => [x * s, y, -0.16 * (x * x + (y - 0.3) ** 2)] as V3), (t) => 0.045 - 0.02 * t, GOLDS, { sides: 6, kind: GOLD, p: [0, 1.55, door + 0.185] }));
  parts.push(orb([PAL.shell, 0xffffff], { n: 8, p: [0, 1.62, door + 0.2], s: 0.11 }));
  for (const [a, y] of [[0.88, 1.65], [-0.92, 1.6]]) {
    const at = (r: number): V3 => [Math.sin(a) * r, y, Math.cos(a) * r];
    parts.push(put(orb([PAL.lagoon[1], PAL.mint[1], PAL.gold[2]], { n: 10, s: [0.36, 0.36, 0.12], kind: LIT * 0.8 }), { p: at(2.52), r: [0, a, 0] }), put(ring(0.4, 0.09, [PAL.coral[1], PAL.pearl], { r: [Math.PI / 2, 0, 0], seg: 26, sides: 8 }), { p: at(2.56), r: [0, a, 0] }));
    for (let i = -1; i <= 1; i++) parts.push(put(blossom(0.24, i ? PAL.rose : [PAL.lilac[0], PAL.lilac[1], PAL.lilac[2]], [PAL.gold[1], PAL.gold[2]], { p: [i * 0.27, -0.5 + Math.abs(i) * 0.08, 0.16], r: [1.0, 0, i * 0.3] }), { p: at(2.5), r: [0, a, 0] }));
  }
  parts.push(scallop(0.72, [PAL.pearl, PAL.mint[2]], [PAL.mint[1], PAL.mint[2]], { ribs: 7, seg: 35, rows: 5, p: [0, 2.32, 2.36], r: [-0.45, 0, 0] }));
  for (const [x, z, s] of [[-1.75, 2.75, 0.3], [1.7, 2.7, 0.22], [2.05, 2.4, 0.15]]) parts.push(orb([PAL.mint[0], PAL.mint[1], PAL.mint[2]], { n: 9, p: [x, 0.28 + s * 0.8, z], s: [s, s * 0.9, s] }));
  return merge(parts);
}

/** Bolle parasol: opgepofte banen met een geschulpte zoom, een kromme steel en een rond ligkussen eronder. */
export function shellParasol(a: readonly number[], b: readonly number[]): BufferGeometry {
  const gores = 10, c = new Color(), pa = [PAL.shell, 0xffffff];
  const dome = skin(gores * 6, 10, (u, v) => {
    const q = u * gores % 1, puff = Math.sin(q * Math.PI) ** 0.6, th = v * 1.42, k = Math.min(1, v * 1.6), r = Math.sin(th) * 1.95 * (0.95 + 0.07 * puff * k);
    return [Math.cos(u * TAU) * r, Math.cos(th) * 1.02 + 0.1 * puff * k * Math.sin(th) - (1 - puff) * 0.12 * v ** 6, Math.sin(u * TAU) * r];
  }, (u, v) => c.copy(blend(Math.floor(u * gores) % 2 ? a : pa, Math.floor(u * gores) % 2 ? 1 - v * 0.8 : 1 - v)));
  const parts = [put(dome, { p: [0, 2.3, 0], r: [0.1, 0, -0.12] }), tube(smooth([[-0.12, 0, 0], [0.02, 1, 0], [0.06, 2.1, 0], [0.12, 3.25, 0]], 12), (t) => 0.085 - 0.025 * t, [PAL.apricot[1], PAL.shell, PAL.pearl], { sides: 8 }),
    orb(GOLDS, { n: 8, p: [0.14, 3.42, 0.09], s: 0.14, kind: GOLD }), orb([PAL.shell, 0xffffff], { n: 7, p: [0.16, 3.6, 0.1], s: 0.09 })];
  // Zoomparels tussen de banen
  for (let i = 0; i < gores; i++) { const u = i / gores * TAU; parts.push(put(orb([b[1], b[2]], { n: 5, p: [Math.cos(u) * 1.86, 0.03, Math.sin(u) * 1.86], s: 0.075 }), { p: [0, 2.3, 0], r: [0.1, 0, -0.12] })); }
  parts.push(lathe([[0, 0.02], [0.95, 0.02], [1.12, 0.17], [1.0, 0.31], [0.55, 0.3], [0, 0.24]], [b[0], b[1], b[2], PAL.pearl], { seg: 48, rows: 12, lobes: 12, depth: 0.06, p: [1.25, 0, 0.75], r: [0, 0.4, 0] }), orb([a[1], a[2]], { n: 9, p: [1.45, 0.4, 0.35], r: [0.3, 0.5, 0], s: [0.46, 0.2, 0.26] }));
  return merge(parts);
}

/** Notendopbootje: geribde walnoothelft met een bol bloembladzeil aan een gebogen mast. Boeg naar +x. */
export function nutBoat(tones: readonly number[], sail: readonly number[]): BufferGeometry {
  const c = new Color(), hull = skin(48, 14, (u, v) => {
    const a = u * TAU, inner = v > 0.62, q = inner ? 1 - (v - 0.62) / 0.38 : v / 0.62, th = q * Math.PI / 2, rib = inner ? 0 : 0.035 * Math.sin(a * 12 + Math.sin(q * 6) * 1.4) * Math.sin(q * Math.PI), k = Math.sin(th) ** 0.85 * (inner ? 0.88 : 1 + rib), tip = 1 + 0.16 * Math.cos(a) ** 8;
    return [Math.cos(a) * k * 1.95 * tip, (inner ? -0.34 : -0.95) * Math.cos(th) + 0.32 * Math.cos(a) ** 4 * q * q, Math.sin(a) * k * 1.08];
  }, (u, v) => (v > 0.62 ? c.copy(blend([PAL.apricot[2], PAL.shell], (v - 0.62) * 2)) : c.copy(blend(tones, v / 0.62)).multiplyScalar(0.94 + 0.1 * Math.sin(u * TAU * 12))));
  const rim = tube(Array.from({ length: 61 }, (_, i) => { const a = i / 60 * TAU, k = 1 + 0.16 * Math.cos(a) ** 8; return [Math.cos(a) * 1.84 * k, 0.32 * Math.cos(a) ** 4 + 0.02, Math.sin(a) * 1.02] as V3; }), 0.095, [PAL.pearl], { ref: [0, 1, 0], sides: 8, cap: 1 });
  const parts = [put(hull, { p: [0, 0.8, 0] }), put(rim, { p: [0, 0.8, 0] }),
    tube(smooth([[0.1, 0.35, 0], [0.24, 1.6, 0], [0.14, 2.9, 0], [-0.22, 3.95, 0]], 14), (t) => 0.085 - 0.04 * t, [PAL.wood[0], PAL.wood[1], PAL.wood[2]], { sides: 8 }), orb(GOLDS, { n: 7, p: [-0.24, 4.02, 0], s: 0.12, kind: GOLD }),
    // Zeil: twee bolle bloembladen, groot achter en klein voor
    skin(18, 12, (u, v) => { const a = u * TAU, t = v, w = Math.sin(Math.PI * Math.min(1, t ** 0.62)) ** 0.7, s = 0.5 + 0.5 * Math.cos(a), belly = 0.55 * Math.sin(Math.PI * Math.min(1, t * 1.05)) ** 0.8; return [0.12 - s * 1.65 * w - 0.25 * t * t, 1.0 + t * 2.75, belly * Math.sin(s * Math.PI) + 0.04 * Math.sin(a) * w]; }, (u, v) => c.copy(blend(sail, v * 0.7 + 0.35 * (0.5 + 0.5 * Math.cos(u * TAU))))),
    skin(16, 10, (u, v) => { const a = u * TAU, t = v, w = Math.sin(Math.PI * Math.min(1, t ** 0.7)) ** 0.7, s = 0.5 + 0.5 * Math.cos(a), belly = 0.32 * Math.sin(Math.PI * t) ** 0.8; return [0.3 + s * 0.95 * w - 0.35 * t * t, 1.25 + t * 1.95, belly * Math.sin(s * Math.PI) + 0.035 * Math.sin(a) * w]; }, (_, v) => c.copy(blend([PAL.pearl, sail[1]], v)))];
  for (const s of [-1, 1]) parts.push(put(scallop(0.36, [PAL.pearl, tones[2]], [tones[1], tones[2]], { ribs: 5, seg: 25, rows: 4 }), { p: [1.15, 0.72, s * 0.9], r: [s * 0.35, s > 0 ? 0.5 : Math.PI - 0.5, 0] }));
  return merge(parts);
}

/** Wachter van gestapelde keien met een slaperig gezicht; `k` kiest gedaante, tinten en hoofddeksel. */
export function guardian(k: number): BufferGeometry {
  const fam = [[PAL.mint, PAL.lagoon, PAL.coral], [PAL.coral, PAL.apricot, PAL.mint], [PAL.lilac, PAL.peri, PAL.gold], [PAL.rose, PAL.orchid, PAL.mint]][k % 4], tall = [3, 2, 3, 2][k % 4], r = makeRandom(31 + k), parts: BufferGeometry[] = [];
  let y = 0;
  for (let i = 0; i < tall; i++) {
    const w = (tall === 3 ? [1.12, 0.92, 0.98] : [1.2, 1.05])[i], h = (tall === 3 ? [0.62, 0.52, 0.86] : [0.82, 0.95])[i], tone = i % 2 ? fam[1] : fam[0], x = (r() - 0.5) * 0.16, head = i === tall - 1;
    y += h * 0.93;
    parts.push(orb([tone[0], tone[1], tone[2], PAL.pearl], { n: 14, lump: 0.035, p: [x, y, 0], r: [0, r() * TAU, (r() - 0.5) * 0.1], s: [w, h, w * 0.94] }));
    if (!head) {
      // Inleg: parelkrans in de voeg en gouden krul op de buik
      for (let j = 0; j < 9; j++) { const a = (j - 4) * 0.27, q = j % 2 ? 0.07 : 0.1; parts.push(orb([PAL.shell, 0xffffff], { n: 6, p: [x + Math.sin(a) * w * 0.86, y + h * 0.52, Math.cos(a) * w * 0.82], s: q })); }
      if (i === 0) for (const s of [-1, 1]) parts.push(put(tube(curl(0.2, 0.1, 1.0, 0.11, 0.035, 22).map(([a, b]) => [a * s, b, -((a * 0.9) ** 2) * 0.35] as V3), (t) => 0.036 - 0.016 * t, GOLDS, { sides: 6, kind: GOLD }), { p: [x, y + 0.12, w * 0.945], r: [-0.05, 0, 0] }));
    } else {
      const z = (px: number, py: number) => Math.sqrt(Math.max(0, 1 - (px / w) ** 2 - (py / h) ** 2)) * w * 0.94;
      const arc = (cx: number, cy: number, rx: number, ry: number, from: number, to: number, t: number) => tube(Array.from({ length: 11 }, (_, q) => { const a = from + (to - from) * q / 10, px = cx + Math.cos(a) * rx, py = cy + Math.sin(a) * ry; return [x + px, y + py, z(px, py) + 0.012] as V3; }), (q) => t * (0.7 + 0.5 * Math.sin(q * Math.PI)), [PAL.plum], { sides: 7, cap: 2 });
      for (const s of [-1, 1]) {
        parts.push(arc(s * w * 0.36, h * 0.12, w * 0.16, h * 0.15, Math.PI * 1.08, Math.PI * 1.92, 0.042), orb([fam[2][1], fam[2][2]], { n: 7, p: [x + s * w * 0.58, y - h * 0.17, z(w * 0.58, h * 0.17) - 0.02], r: [0, s * 0.65, 0], s: [w * 0.13, h * 0.1, 0.05] }));
        if (k % 2) parts.push(orb([tone[0], tone[1], tone[2]], { n: 9, p: [x + s * w * 0.66, y + h * 0.78, 0], r: [0, 0, -s * 0.5], s: [w * 0.24, h * 0.32, w * 0.2] }));
      }
      parts.push(arc(0, -h * 0.12, w * 0.14, h * 0.15, Math.PI * 1.12, Math.PI * 1.88, 0.036), orb([tone[1], tone[2]], { n: 7, p: [x, y - h * 0.02, z(0, 0)], s: [0.09, 0.075, 0.07] }));
      // Hoofddeksel: spruit, bloesemkrans of schelp
      const top = y + h * 0.95;
      if (k % 4 === 2) parts.push(scallop(0.72, [PAL.pearl, PAL.gold[2]], [PAL.gold[1], PAL.apricot[2]], { ribs: 7, seg: 35, rows: 5, p: [x, top - 0.12, 0.1], r: [-0.15, 0, 0.1] }));
      else if (k % 2) for (let j = 0; j < 7; j++) { const a = j * 0.52 - 1.56; parts.push(blossom(0.2 + (j % 3 === 0 ? 0.08 : 0), j % 2 ? PAL.rose : [PAL.apricot[1], PAL.apricot[2], PAL.pearl], [PAL.gold[1], PAL.gold[2]], { p: [x + Math.sin(a) * w * 0.52, y + h * 0.88 - Math.abs(Math.sin(a)) * 0.05, Math.cos(a) * w * 0.42], r: [0.75, a, 0] })); }
      else { for (let j = 0; j < 4; j++) parts.push(petal(0.75 - j % 2 * 0.2, 0.2, [PAL.leaf[0], PAL.leaf[1], PAL.moss[2]], { n: 7, thick: 0.05, lift: 0.5, droop: 0.32, rib: 0.03, p: [x, top - 0.08, 0], r: [0, j * 1.7 + 0.5, 0] })); parts.push(orb([PAL.rose[1], PAL.rose[2]], { n: 7, p: [x, top + 0.08, 0], s: 0.12 })); }
    }
    y += h * 0.93;
  }
  // Moskussens en een bloem aan de voet
  for (let i = 0; i < 5; i++) { const a = i * 1.3 + k, s = 0.24 + r() * 0.2; parts.push(orb([PAL.leaf[0], PAL.moss[1], PAL.moss[2]], { n: 7, p: [Math.cos(a) * 1.1, s * 0.3, Math.sin(a) * 1.05], s: [s * 1.3, s * 0.75, s * 1.2] })); }
  parts.push(blossom(0.3, PAL.rose, [PAL.gold[1], PAL.gold[2]], { p: [0.85, 0.35, 0.95], r: [0.6, 0.3, 0] }), blossom(0.22, [PAL.lilac[1], PAL.lilac[2], PAL.pearl], [PAL.gold[1], PAL.gold[2]], { p: [0.5, 0.2, 1.2], r: [0.7, 0, 0] }));
  return merge(parts);
}

/** Lantaarn: een sierlijke krul met een glazen klokje waarin een lichtparel hangt. Licht hangt op LAMP. */
export const LAMP: V3 = [0.66, 1.72, 0];
export function bellLantern(): BufferGeometry {
  const stem = [...smooth([[0, -0.2, 0], [-0.1, 0.5, 0], [-0.13, 1.2, 0], [0.02, 1.95, 0]], 8), ...smooth([[0.02, 1.95, 0], [0.24, 2.36, 0], [0.62, 2.42, 0], [0.86, 2.14, 0], [0.68, 1.94, 0], [0.55, 2.08, 0], [0.62, 2.18, 0]], 18).slice(1)];
  const parts = [tube(stem, (t) => 0.085 - 0.05 * t, [PAL.mint[0], PAL.mint[1], PAL.mint[2], PAL.pearl], { sides: 7, cap: 2 }), lathe([[0.3, -0.12], [0.27, 0.05], [0.13, 0.15], [0.08, 0.28]], [PAL.mint[0], PAL.mint[1]], { seg: 14, rows: 5 }), ring(0.1, 0.03, GOLDS, { p: [-0.02, 0.27, 0], seg: 12, sides: 5, kind: GOLD }),
    petal(0.42, 0.12, [PAL.leaf[0], PAL.leaf[1], PAL.moss[2]], { n: 5, thick: 0.03, lift: 0.22, droop: 0.12, p: [-0.12, 1.0, 0], r: [0, 2.6, 0] }), petal(0.32, 0.1, [PAL.leaf[0], PAL.leaf[1], PAL.moss[2]], { n: 5, thick: 0.03, lift: 0.18, droop: 0.1, p: [-0.12, 1.25, 0], r: [0, 0.5, 0] }),
    // Klokje: vijf bolle bloembladen die naar beneden openen
    lathe([[0.03, 1.96], [0.16, 1.92], [0.23, 1.76], [0.26, 1.6], [0.36, 1.47]], [PAL.rose[0], PAL.rose[1], PAL.rose[2], PAL.pearl], { seg: 25, rows: 7, lobes: 5, depth: 0.22, ribs: (v) => v * v, p: [0.66, 0, 0] }),
    orb([PAL.gold[1], PAL.gold[2], 0xffffff], { n: 7, p: [0.66, 1.52, 0], s: 0.15, kind: LIT })];
  return merge(parts);
}

/** Wegwijzer: krulpaal met twee dikke bladpijlen, elk met een parel aan de punt. */
export function petalSign(): BufferGeometry {
  const parts = [tube(crook(2.15, 0.27, 0.07, 1.2, 28).map(([x, y]) => [x, y - 0.15, 0] as V3), (t) => 0.105 - 0.06 * t, [PAL.lilac[0], PAL.lilac[1], PAL.lilac[2], PAL.pearl], { sides: 7 })];
  for (const [y, s, tones, tilt] of [[1.7, 1, PAL.apricot, 0.1], [1.02, -1, PAL.mint, 0.05]] as const) {
    const plate = skin(30, 6, (u, v) => {
      const a = u * TAU, c = Math.cos(a), back = v > 0.5, q = (back ? 1 - v : v) * 2, point = c > 0 ? 1 + 0.42 * c ** 5 : 1 - 0.1 * Math.abs(c) ** 6, sy = Math.sin(a) * (c > 0 ? 1 - 0.36 * c * c : 1 + 0.06 * Math.cos(a * 5));
      return [c * 0.82 * q * point, sy * 0.33 * q, (back ? -1 : 1) * 0.085 * Math.sqrt(Math.max(0, 1 - q ** 3))];
    }, (u) => blend(tones, 0.35 + 0.5 * (0.5 + 0.5 * Math.sin(u * TAU))));
    const edge = tube(Array.from({ length: 37 }, (_, i) => { const a = i / 36 * TAU, c = Math.cos(a), point = c > 0 ? 1 + 0.42 * c ** 5 : 1 - 0.1 * Math.abs(c) ** 6; return [c * 0.82 * point, Math.sin(a) * (c > 0 ? 1 - 0.36 * c * c : 1 + 0.06 * Math.cos(a * 5)) * 0.33, 0] as V3; }), 0.045, [PAL.pearl], { sides: 5, cap: 1 });
    const vein = tube(smooth([[-0.5, 0, 0.09], [0.1, 0.03, 0.105], [0.72, 0, 0.09]], 10), (t) => 0.035 * Math.sin((0.12 + t * 0.8) * Math.PI), [tones[0], tones[1]], { sides: 6 });
    parts.push(put(merge([plate, edge, vein, orb(GOLDS, { n: 7, p: [1.12, 0, 0.05], s: 0.1, kind: GOLD })]), { p: [s * 0.42, y, 0.13], r: [0, 0, s * tilt], s: [s, 1, 1] }));
  }
  parts.push(orb([PAL.moss[0], PAL.moss[1], PAL.moss[2]], { n: 8, p: [0.05, 0.03, 0.05], s: [0.4, 0.2, 0.36] }), blossom(0.2, PAL.rose, [PAL.gold[1], PAL.gold[2]], { p: [0.24, 0.2, 0.25], r: [0.6, 0.2, 0] }));
  return merge(parts);
}

/** Pronkschelp met parel voor het menupodium. */
export function pearlShell(): BufferGeometry {
  return merge([scallop(1.7, [PAL.pearl, PAL.mint[2], PAL.mint[1], PAL.lagoon[1]], [PAL.lagoon[0], PAL.lagoon[1], PAL.mint[1]], { ribs: 9, seg: 72, rows: 9, bowl: 0.45, p: [0, 0.22, -0.5], r: [-0.28, 0, 0] }),
    scallop(1.6, [PAL.pearl, PAL.mint[2], PAL.mint[1], PAL.lagoon[1]], [PAL.lagoon[0], PAL.lagoon[1], PAL.mint[1]], { ribs: 9, seg: 72, rows: 9, bowl: 0.3, p: [0, 0.16, -0.45], r: [1.42, 0, 0], s: [1, 1, -1] }),
    orb([PAL.rose[2], PAL.pearl, 0xffffff], { n: 18, p: [0, 0.74, 0.25], s: 0.5 })]);
}

/** Kraterlip van de vulkaan: zachte deegrand met brede lobben. */
export const craterLip = () => lathe([[11.4, -4.2], [9.6, -1.6], [8.3, 1.0], [7.6, 2.7], [6.8, 3.3], [6.0, 2.9], [5.5, 1.6]], [0xa58bb8, 0xb07fb8, PAL.rose[0], PAL.rose[1], PAL.coral[1], PAL.apricot[1], PAL.coral[0]], { seg: 84, rows: 20, lobes: 9, depth: 0.09, ribs: (v) => Math.sin(Math.min(1, v * 1.25) * Math.PI) });

/** Pluizig wolkje uit een paar bollen; pruimenlila van onderen, room van boven. */
export function puffCloud(): BufferGeometry {
  return merge(([[0, 0, 0, 1], [0.82, -0.12, 0.1, 0.66], [-0.8, -0.1, 0.05, 0.7], [0.36, 0.5, -0.05, 0.66], [-0.36, 0.38, 0.15, 0.6], [0.1, -0.2, 0.55, 0.62]] as const).map(([x, y, z, s]) => orb([PAL.lilac[1], PAL.orchid[2], PAL.rose[2], PAL.shell], { n: 9, p: [x, y, z], s })));
}
