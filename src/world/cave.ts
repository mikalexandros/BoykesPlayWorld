import { BufferGeometry, CatmullRomCurve3, Color, Float32BufferAttribute, InstancedMesh, Mesh, Object3D, Vector3, type Material } from 'three';
import { clamp, noise2, noise3, smoothstep } from '../core/noise';
import { makeRandom } from '../core/rng';
import { merge, placed } from './geo';
import type { Kit } from './kit';
import { MAT } from './materials';
import { skin, TAU } from './models/craft';
import { PAL } from './palette';
import * as F from './flora';
import { CYAN, Crystals, HILL_CRYSTAL, MAGENTA, VIOLET } from './places/grot/kristal';
import { landMaterial } from './terrain';

const WHITE = new Color(0xffffff);
const { sin, cos, abs, sign, sqrt, min, max, PI } = Math;
const pill = (x: number) => 1 - (1 - clamp(x)) ** 2;

/**
 * Bloesemheuvel over het pad met een indigo grot erin; hij lost op rond de actieve speler (zie uCut in materials).
 * Van buiten: drie mollige rotslagen met een mosrand, ronde schouders naar twee poorten van keien, ranken, kristallen en bomen.
 */
export function buildCave(kit: Kit) {
  const { positions: pos } = kit.map, from = 32.6, to = 39.3, rows = 132, cols = 92, inner = 32;
  const line = new CatmullRomCurve3(pos.slice(30, 43)), at = (t: number) => line.getPoint((t - 30) / 12);
  const heading = (t: number) => at(min(to, t + 0.5)).sub(at(max(from, t - 0.5))).setY(0).normalize();
  const arch = (p: Vector3, u: number, wide = 0) => { const a = u * PI, r = 1 + noise3(p.x * 0.3, sin(a) * 1.4, u * 3) * 0.07; return [cos(a) * (5.7 + wide) * r, sin(a) ** 0.8 * (6.1 + wide) * r - 0.9]; };
  // Elke doorsnede loopt van de noordvoet over de heuvel naar de zuidvoet, en binnendoor weer terug.
  const out: number[] = [], hull: number[] = [], outIdx: number[] = [], hullIdx: number[] = [];
  const grid = (idx: number[], c: number, flip: boolean) => {
    for (let i = 0; i < rows; i++) for (let j = 0; j < c; j++) { const v = i * (c + 1) + j, w = v + c + 1; idx.push(...(flip ? [v, v + 1, w, v + 1, w + 1, w] : [v, w, v + 1, v + 1, w, w + 1])); }
  };
  for (let i = 0; i <= rows; i++) {
    const t = from + (to - from) * i / rows, p = at(t), d = heading(t);
    // Naar de monden toe zakt de heuvel met ronde schouders tot op de poort.
    const e = min(i, rows - i) / rows * (to - from) * 4.4, lip = sqrt(1 - (1 - min(1, e / 6.5)) ** 2), mouth = smoothstep(2, 0, e) * 0.5;
    const wander = noise2(p.x * 0.24 + 1, 4.2) * 1.5 + noise2(p.x * 0.55, 9.1) * 0.4;
    for (let j = 0; j <= cols; j++) {
      const [aw, ah] = arch(p, j / cols, mouth), s = cos(j / cols * PI), south = s < 0, w = sign(s) * abs(s) ** 0.8 * (south ? 10 + max(-0.8, wander) : 9.2), q = abs(s) ** 0.8;
      const x0 = p.x - d.z * w, z0 = p.z + d.x * w, base = max(kit.terrain.height(x0, z0), -2.6) - 0.35;
      const hill = p.y + 7.6 + 1.1 * sin(i / rows * PI) + noise2(p.x * 0.17 + 3, p.z * 0.16 + w * 0.12) * 1.5;
      // Drie lagen: voet, terras en koepel. De terrassen slingeren in en uit, dus nergens een rechte richel.
      const k = q + noise2(x0 * 0.24 + 7, w > 0 ? 3 : 8) * 0.075 * smoothstep(1, 0.9, q), bell = 0.42 * pill((1.03 - k) / 0.12) + 0.33 * pill((0.80 - k) / 0.15) + 0.25 * pill((0.60 - k) / 0.5);
      const top = base > hill ? base : base + (hill - base) * bell, w2 = aw + (w - aw) * lip;
      out.push(p.x - d.z * w2, p.y + ah + 0.02 + (top - p.y - ah) * lip, p.z + d.x * w2);
    }
    for (let j = 0; j <= inner; j++) { const [w, h] = arch(p, j / inner, mouth); hull.push(p.x - d.z * w, p.y + h, p.z + d.x * w); }
  }
  grid(outIdx, cols, false); grid(hullIdx, inner, true);
  const roof = new BufferGeometry();
  roof.setAttribute('position', new Float32BufferAttribute(out, 3)); roof.setIndex(outIdx); roof.computeVertexNormals();
  const n = roof.attributes.normal, high = (i: number, j: number) => out[(i * (cols + 1) + clamp(j, 0, cols)) * 3 + 1];
  kit.terrain.paint(roof, (v) => {
    // Bolling langs de doorsnede: mos hangt over de randen, aan de voet van elke laag ligt luwte.
    const i = Math.floor(v / (cols + 1)), j = v % (cols + 1), up = max(0.12, abs(n.getY(v))), hollow = (high(i, j - 3) + high(i, j + 3)) / 2 - high(i, j);
    return [sqrt(1 - min(1, up * up)) / up, clamp(0.12 - hollow * 0.6, 0, 0.4), clamp(hollow * 0.9 + 0.05, -0.35, 0.9)];
  }, false);
  const land = landMaterial(true), cover = new Mesh(roof, land); cover.receiveShadow = true;
  const vault = new BufferGeometry(), white = new Float32Array(hull.length).fill(1);
  vault.setAttribute('position', new Float32BufferAttribute(hull, 3)); vault.setAttribute('color', new Float32BufferAttribute(white, 3)); vault.setIndex(hullIdx); vault.computeVertexNormals();
  kit.scene.add(cover, new Mesh(vault, MAT.roof));
  const on = (i: number, j: number) => new Vector3().fromArray(out, (Math.round(i * rows) * (cols + 1) + j) * 3);
  /** Buitenste punt van een mosrand: waar de doorsnede het bolst is. */
  const edge = (u: number, lo: number, hi: number) => {
    const i = Math.round(u * rows); let best = 0, at = 0;
    for (let j = Math.round(lo * cols); j <= hi * cols; j++) { const k = high(i, j) - (high(i, j - 3) + high(i, j + 3)) / 2; if (k > best) { best = k; at = j; } }
    return on(u, at + 1);
  };
  dress(kit, at, heading, arch, from, to, (u, v) => on(u, Math.round(v * cols)), edge, land);
}

/** Aankleding van de buitenkant. Alles gebruikt een oplossend materiaal, zodat er niets blijft zweven als het dak opengaat. */
function dress(kit: Kit, at: (t: number) => Vector3, heading: (t: number) => Vector3, arch: (p: Vector3, u: number, wide?: number) => number[], from: number, to: number, on: (u: number, v: number) => Vector3, edge: (u: number, lo: number, hi: number) => Vector3, land: Material) {
  const r = makeRandom(19), vines: BufferGeometry[] = [], gems = new Crystals(), looks = [CYAN, MAGENTA, VIOLET];
  // Poorten: een dikke, bultige rotsboog in dezelfde lagen als het land, met ranken en een kristal op de sluitsteen
  for (const [k, t] of [from, to].entries()) {
    const p = at(t), d = heading(t), out = k ? 1 : -1, yaw = Math.atan2(d.x * out, d.z * out);
    const spot = (u: number, wide: number, fwd: number) => { const [w, h] = arch(p, u, wide); return new Vector3(p.x - d.z * w + d.x * out * fwd, p.y + h, p.z + d.x * w + d.z * out * fwd); };
    const rim = skin(18, 60, (a, u) => {
      const v = -0.09 + u * 1.18, lump = 1 + noise3(cos(a * TAU) * 0.9 + k * 9, sin(a * TAU) * 0.9, u * 11) * 0.3, q = (1.12 + 0.35 * (2 * u - 1) ** 2) * lump;
      const c = spot(clamp(v), 0.8 + cos(a * TAU) * q, sin(a * TAU) * q * 1.15 - 0.25 - smoothstep(0.62, 1.05, u) * 1.3); return [c.x, c.y + Math.min(0, 0.5 - abs(v - 0.5)) * 62, c.z];
    }, () => WHITE), nr = rim.attributes.normal;
    kit.terrain.paint(rim, (i) => { const up = max(0.1, nr.getY(i)); return [sqrt(1 - min(1, up * up)) / up * 0.8, 0.28, clamp(-nr.getY(i) * 0.7, 0, 0.7)]; }, false);
    kit.scene.add(new Mesh(rim, land));
    for (const [i, u] of [0.3, 0.41, 0.6, 0.72].entries()) vines.push(placed(F.vine(0.8 + r() * 0.8, i + k * 20, i % 2 ? PAL.rose : PAL.gold), spot(u, 0.35, 0.95).toArray(), yaw));
    gems.cluster(spot(0.47, 1.5, 0.1), 2.6, looks[k], k + 21, { side: VIOLET, axis: new Vector3(d.x * out * 0.35, 1, 0.2) });
  }
  // Zuidwand: ranken over de mosranden, kristallen en struikjes op de terrassen
  for (let i = 0; i < 18; i++) {
    const u = 0.13 + (i + r() * 1.6) / 18 * 0.72, p = edge(u, i % 3 ? 0.62 : 0.76, i % 3 ? 0.76 : 0.9);
    vines.push(placed(F.vine(1.3 + r() * 2.2, 40 + i, [PAL.rose, PAL.apricot, PAL.lilac][i % 3]), [p.x, p.y + 0.12, p.z + 0.12], (r() - 0.5) * 0.5));
  }
  for (const [i, [u, v, s]] of [[0.2, 0.71, 1.0], [0.42, 0.83, 1.25], [0.47, 0.72, 0.75], [0.7, 0.72, 1.15], [0.85, 0.82, 0.8]].entries()) { gems.cluster(on(u, v).add(new Vector3(0, -0.15, 0)), s * 1.7, looks[i % 3], i + 31, { n: 4, axis: new Vector3(i % 2 ? 0.2 : -0.2, 1, 0.3) }); }
  kit.scene.add(new Mesh(merge(vines), F.FLORA_HILL), new Mesh(gems.build(), HILL_CRYSTAL));

  // Struiken en keien verzachten het rotstrapje naast de westpoort
  const bush = F.hibiscus(0xf7efe0, 0xe86556, 21), nook = new InstancedMesh(bush, F.FLORA, 4), o = new Object3D();
  [[-3.1, -10.1, 1], [-1.0, -10.5, 1.3], [0.9, -10.3, 1.05], [2.4, -9.9, 0.8]].forEach(([x, z, s], i) => { o.position.set(x, kit.terrain.height(x, z) - 0.1, z); o.rotation.y = i * 2.1; o.scale.setScalar(s); o.updateMatrix(); nook.setMatrixAt(i, o.matrix); });
  nook.castShadow = nook.receiveShadow = true; nook.computeBoundingSphere(); kit.scene.add(nook);

  // Weitje bovenop: vier bomen, struiken en bloementapijten
  const garden: [BufferGeometry, [number, number, number][]][] = [
    [F.blossomTree({ bloom: [0x669ac5, 0xdee7ef, 0xf3f7fa], accent: PAL.orchid, heart: PAL.rose }, 44), [[0.24, 0.52, 0.86], [0.66, 0.6, 1.0]]],
    [F.blossomTree({ bloom: [0x9db9d0, 0xf0f5f9, 0xffffff], accent: PAL.rose, heart: PAL.gold }, 45, 1), [[0.43, 0.55, 0.92], [0.82, 0.5, 0.74]]],
    [F.hibiscus(0xe0eaf2, 0x7a97af, 18), [[0.32, 0.6, 1.1], [0.55, 0.5, 1.2], [0.74, 0.44, 0.9], [0.6, 0.72, 0.9], [0.3, 0.73, 0.85]]],
    [F.carpet(PAL.peri, PAL.apricot, 15), Array.from({ length: 16 }, () => [0.14 + r() * 0.72, 0.36 + r() * 0.3, 0.9 + r() * 0.5])],
  ];
  for (const [geo, spots] of garden) {
    const m = new InstancedMesh(geo, F.FLORA_HILL, spots.length);
    spots.forEach(([u, v, s], i) => { o.position.copy(on(u, v)); o.position.y -= 0.1; o.rotation.y = i * 2.4; o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.computeBoundingSphere(); kit.scene.add(m);
  }
}
