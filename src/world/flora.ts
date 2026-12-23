import { Vector3, type BufferGeometry, type MeshToonMaterial } from 'three';
import { makeRandom } from '../core/rng';
import { clay } from './materials';
import { PAL } from './palette';
import { Sculpt, TAU, V, mixHex, tone, type Family, type Paint } from './sculpt';

/** De betoverde tuin: alle planten, stenen en schelpen van de archipel. Een personage is ±1,8 hoog. */
const Y = V(0, 1, 0);
const TRUNK: Family = [0x8a5c8c, 0xdba394, 0xfbdcbc];
const JADE: Family = [0x12806f, 0x3fc48c, 0xbdf08e];
const pearl: Paint = (t) => tone([PAL.lilac[1], PAL.shell, 0xffffff], t);
const golden: Paint = (t) => tone(PAL.gold, 0.2 + t * 0.8);
/** Richting op de kompasroos met een hellingshoek. */
const aim = (a: number, el: number) => V(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el));
const arc = (from: Vector3, mid: Vector3, to: Vector3) => (t: number) => from.clone().multiplyScalar((1 - t) ** 2).addScaledVector(mid, 2 * t * (1 - t)).addScaledVector(to, t * t);

/** Bladmateriaal: licht valt door het blad, dus de achterkant wordt nooit donker. */
function foliage(glow: number, rim: number, cutaway = false): MeshToonMaterial {
  const m = clay({ sway: true, glow, rim, cutaway, colorGLSL: 'diffuseColor.rgb *= .96 + .08*vn(vWP.xz*1.3 + vWP.y);' }), base = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    base.call(m, s, r);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  m.customProgramCacheKey = () => `flora${glow}${rim}${cutaway}`;
  return m;
}
export const FLORA = foliage(0.1, 0.4);
/** Nachtplanten die van binnenuit licht geven. */
export const FLORA_GLOW = foliage(0.4, 0.8);
/** Begroeiing van de grotheuvel, die met het dak mee oplost. */
export const FLORA_HILL = foliage(0.1, 0.4, true);

// ---------------------------------------------------------------- bomen

export function palm(height: number, lean: number, seed: number, fruit: Family = PAL.coral): BufferGeometry {
  const r = makeRandom(seed), g = new Sculpt(), rings = Math.round(height * 1.5), bow = lean * 0.25;
  const spine = (t: number) => V(lean * t * t + Math.sin(t * Math.PI) * -bow, height * t - 0.15, Math.sin(t * 2.4) * bow);
  g.tube(spine, (t) => (0.3 - 0.15 * t + 0.2 * (1 - t) ** 7) * (1 + 0.09 * Math.abs(Math.sin(t * rings * Math.PI)) ** 0.6),
    (t) => tone(TRUNK, 0.12 + t * 0.62 + 0.2 * Math.abs(Math.sin(t * rings * Math.PI))), rings * 4, 10, (_, t) => 0.05 * t * t);
  const top = spine(1), heart = top.clone().add(V(0, -1.5, 0)), n = 10;
  g.blob(top, [0.26, 0.24, 0.26], (t) => tone(JADE, t), { n: 5, m: 8, sway: 0.05 });
  for (let i = 0; i < n; i++) {
    const young = i >= 7, a = young ? i / 3 * TAU + 0.5 : i / 7 * TAU + r() * 0.3, len = (young ? 2.0 : 3.0 + r() * 0.5) * (0.8 + height * 0.04), el = young ? 1.12 : 0.55 + r() * 0.2, bend = young ? -1.35 : -1.75 - r() * 0.25;
    const d = aim(a, el), u = aim(a, el + Math.PI / 2), side = d.clone().cross(u), hue = r() * 0.12;
    const at = (t: number) => top.clone().addScaledVector(d, len * Math.sin(bend * t) / bend).addScaledVector(u, len * (1 - Math.cos(bend * t)) / bend);
    const paint = (t: number, tip: number) => tone(JADE, 0.08 + hue + t * 0.5 + tip * 0.34 + (young ? 0.16 : 0));
    const sway = (_: Vector3, s: number) => 0.06 + s * 0.02;
    g.blade(top.clone().addScaledVector(u, 0.07), d, u, len - 0.07 * bend, 0.045, (t) => tone([PAL.leaf[1], PAL.moss[2], PAL.gold[2]], t), { n: 6, bend, round: 0.2, cup: 0, flat: true, sway: (_, t) => 0.26 * t * t });
    for (let k = 1; k <= 12; k++) {
      const t = k / 12.4, p = at(t), f = at(Math.min(1, t + 0.02)).sub(at(t - 0.02)).normalize(), up = side.clone().cross(f), l = len * 0.3 * Math.sin(Math.PI * (0.16 + t * 0.7)) ** 0.8, s2 = 0.05 + 0.26 * t * t;
      for (const s of [-1, 1]) {
        const out = side.clone().multiplyScalar(s).addScaledVector(f, 0.42 + t * 0.9).addScaledVector(up, 0.12);
        g.blade(p, out, up, l, len * 0.058, (q) => paint(t, q), { n: 3, bend: -0.7, cup: 0, flat: true, round: 0.42, taper: 0.4, proxy: heart, soft: 0.5, sway: (v, q) => s2 + sway(v, q) });
      }
    }
  }
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + r() * 0.3, d = 0.3 + (i % 2) * 0.13; g.blob(top.clone().add(V(Math.cos(a) * d, -0.26 - (i % 3) * 0.12, Math.sin(a) * d)), 0.17 + r() * 0.05, (t) => tone(fruit, t * 1.1), { n: 6, m: 9, sway: 0.05 }); }
  return g.build();
}

interface TreeLook { bloom: Family; accent: Family; heart?: Family; trunk?: Family }
/** Wolkvormen: [x, y, z, straal]. Breed onderaan, één duidelijke top. */
const CROWNS: [number, number, number, number][][] = [
  [[0, 4.5, 0, 1.55], [1.45, 4.0, 0.35, 1.1], [-1.5, 3.85, 0.2, 1.2], [0.25, 3.75, 1.35, 1.05], [-0.2, 3.95, -1.3, 1.15], [0.45, 5.6, -0.1, 1.05], [2.15, 3.55, -0.5, 0.7], [-0.95, 5.0, 0.6, 0.8]],
  [[0.6, 4.9, 0, 1.45], [-1.2, 4.2, 0.2, 1.3], [1.9, 4.3, 0.4, 0.95], [0.1, 4.0, 1.25, 1.0], [0.2, 4.2, -1.25, 1.1], [-2.35, 3.7, -0.2, 0.75], [0.1, 5.9, 0.1, 0.85]],
];

/** Bloesemboom: gebogen stam, een kroon van zachte wolken met honderden losse blaadjes. */
export function blossomTree(look: TreeLook, seed: number, shape = 0): BufferGeometry {
  const r = makeRandom(seed), g = new Sculpt(), crown = CROWNS[shape % 2], mid = V(0, 3.1, 0), trunk = look.trunk ?? TRUNK, s = shape % 2 ? -1 : 1;
  const fork = V(0.12 * s, 2.55, 0), stem = (t: number) => V(Math.sin(t * 3.4) * 0.34 * s + 0.2 * s * t, 2.75 * t - 0.2, Math.sin(t * 2.6) * 0.14);
  g.tube(stem, (t, a) => (0.3 - 0.1 * t + 0.3 * (1 - t) ** 5) * (1 + 0.26 * Math.cos(a * 5 + 1) * (1 - t) ** 3), (t) => tone(trunk, 0.12 + 0.62 * Math.sin(Math.min(1, t * 1.25) * 2.5)), 11, 15);
  for (const [x, y, z, q] of crown.slice(0, 5)) g.tube(arc(fork.clone(), V(x * 0.25, 3.2, z * 0.25), V(x * 0.85, y - q * 0.3, z * 0.85)), (t) => 0.2 - 0.12 * t, (t) => tone(trunk, 0.28 - t * 0.1), 5, 7, (_, t) => t * 0.06);
  const lo = 2.7, hi = 6.5, shade = (p: Vector3, n: Vector3) => (p.y - lo) / (hi - lo) * 0.72 + n.y * 0.2 + 0.12;
  for (const [i, [x, y, z, q]] of crown.entries()) {
    const c = V(x, y, z);
    g.blob(c, [q * 0.94, q * 0.8, q * 0.94], (_, p) => tone(look.bloom, shade(p, p.clone().sub(c).normalize()) - 0.1), { n: 6, m: 11, wob: 0.06, seed: seed + i, sway: 0.09, proxy: mid, soft: 0.4 });
    const count = Math.round(q * q * 66);
    for (let k = 0; k < count; k++) {
      const h = 1 - (k + 0.5) / count * 1.72, a = k * 2.39996, w = Math.sqrt(1 - h * h), n = V(w * Math.cos(a), h, w * Math.sin(a)), p = V(x + n.x * q * 0.97, y + n.y * q * 0.84, z + n.z * q * 0.97);
      if (crown.some(([u, v, e, f], j) => j !== i && Math.hypot(p.x - u, (p.y - v) / 0.86, p.z - e) < f * 0.92)) continue;
      const lift = n.clone().addScaledVector(V(r() - 0.5, r() * 0.3, r() - 0.5), 0.9).normalize(), fall = V((r() - 0.5) * 0.9 + n.x * 0.5, -0.8, (r() - 0.5) * 0.9 + n.z * 0.5), light = n.clone().lerp(p.clone().sub(mid).normalize(), 0.45).addScaledVector(lift, 0.25).normalize();
      const odd = r(), c2 = odd > 0.93 ? tone(look.accent, 0.45 + shade(p, n) * 0.6) : tone(look.bloom, shade(p, n) + (odd - 0.4) * 0.24);
      g.dab(p, lift, fall, 0.37 + r() * 0.14, c2, light, 0.1);
    }
  }
  // Een handvol grote, leesbare bloemen op de zonkant
  for (let i = 0, k = 0; i < 60 && k < 15; i++) {
    const [x, y, z, q] = crown[Math.floor(r() * crown.length)], n = aim(r() * TAU, r() * 1.2 - 0.15), p = V(x + n.x * q * 1.03, y + n.y * q * 0.9, z + n.z * q * 1.03);
    if (crown.some(([u, v, e, f]) => Math.hypot(p.x - u, (p.y - v) / 0.86, p.z - e) < f * 1.0)) continue;
    k++; g.flower(p, n, 0.27 + r() * 0.09, 5, (t) => tone(look.heart ?? look.accent, 0.45 + t * 0.55), { open: 0.85, bend: 0.5, width: 0.46, n: 3, flat: true, heart: golden, heartSize: 0.2, sway: 0.1 });
  }
  return g.build();
}

/** Blauweregen-wilg: platte kroon waar lange bloesemslierten uit neerhangen. */
export function willow(look: TreeLook, seed: number): BufferGeometry {
  const r = makeRandom(seed), g = new Sculpt(), mid = V(0.5, 3.6, 0), trunk = look.trunk ?? TRUNK;
  const stem = (t: number) => V(Math.sin(t * 4.2) * 0.42 + t * 0.45, 4.1 * t - 0.2, Math.sin(t * 3) * 0.2);
  g.tube(stem, (t, a) => (0.29 - 0.12 * t + 0.3 * (1 - t) ** 5) * (1 + 0.26 * Math.cos(a * 5) * (1 - t) ** 3), (t) => tone(trunk, 0.1 + t * 0.6), 14, 15);
  const crown: [number, number, number, number][] = [[0.3, 4.75, 0, 1.35], [1.5, 4.4, 0.3, 1.0], [-0.9, 4.4, 0.35, 1.05], [0.5, 4.3, 1.1, 0.95], [0.1, 4.4, -1.1, 1.0]];
  for (const [x, y, z] of crown.slice(1)) g.tube(arc(V(0.35, 3.4, 0.1), V(x * 0.4, 4, z * 0.4), V(x, y, z)), (t) => 0.17 - 0.1 * t, () => tone(trunk, 0.6), 4, 6);
  for (const [i, [x, y, z, q]] of crown.entries()) {
    const c = V(x, y, z);
    g.blob(c, [q, q * 0.6, q], (t) => tone(look.accent, 0.15 + t * 0.75 - (i ? 0.08 : 0)), { n: 6, m: 12, wob: 0.06, seed: seed + i, sway: 0.09, proxy: mid, soft: 0.4 });
    for (let k = 0; k < 34; k++) {
      const h = 1 - (k + 0.5) / 34 * 1.2, a = k * 2.39996 + i, w = Math.sqrt(1 - h * h), n = V(w * Math.cos(a), h, w * Math.sin(a)), p = V(x + n.x * q, y + n.y * q * 0.6, z + n.z * q);
      g.dab(p, n.clone().add(V(r() - 0.5, 0.2, r() - 0.5)).normalize(), V(n.x, -0.6, n.z), 0.32 + r() * 0.12, tone(look.accent, 0.35 + h * 0.4 + r() * 0.25), n, 0.1);
    }
  }
  for (let i = 0; i < 30; i++) {
    const a = i / 30 * TAU + r() * 0.2, rad = (i % 3 === 0 ? 0.95 : 1.55) + r() * 0.45, len = 1.1 + r() * 1.5 + (i % 3 === 1 ? 0.5 : 0), x = 0.35 + Math.cos(a) * rad * 1.2, z = Math.sin(a) * rad, y = 4.5, n = Math.round(len * 5.2);
    for (let k = 0; k < n; k++) {
      const t = k / (n - 1), sw = 0.08 + t * 0.4, q = 0.26 * (1 - t * 0.55) + 0.03;
      for (let j = 0; j < 2; j++) {
        const b = k * 1.9 + j * Math.PI + i, out = V(Math.cos(b), 0.25, Math.sin(b)).normalize();
        g.dab(V(x + Math.cos(b) * 0.05, y - t * len, z + Math.sin(b) * 0.05), V(0, 0.75, 0).add(out).normalize(), out.clone().add(V(0, -0.7, 0)), q * 1.15, tone(look.bloom, 0.12 + t * 0.62 + r() * 0.26), V(Math.cos(a), 0.3, Math.sin(a)).addScaledVector(out, 0.6).normalize(), sw);
      }
    }
  }
  return g.build();
}

// ---------------------------------------------------------------- struiken en bladplanten

/** Reuzenblad: hartvormige bladen op gebogen stelen rond één orchidee. */
export function bananaPlant(seed: number, look: Family = JADE, flower: Family = PAL.orchid): BufferGeometry {
  const r = makeRandom(seed), g = new Sculpt(), mid = V(0, 0.2, 0), n = 8;
  for (let i = 0; i < n; i++) {
    const inner = i > 4, a = i / (inner ? 3 : 5) * TAU + r() * 0.4 + (inner ? 0.5 : 0), reach = inner ? 0.35 : 0.75 + r() * 0.2, h = inner ? 1.55 + r() * 0.3 : 0.85 + r() * 0.35, tip = V(Math.cos(a) * reach, h, Math.sin(a) * reach), size = inner ? 0.95 : 1.15 + r() * 0.25;
    g.tube(arc(V(0, -0.1, 0), V(Math.cos(a) * reach * 0.2, h * 0.9, Math.sin(a) * reach * 0.2), tip), (t) => 0.065 - 0.03 * t, (t) => tone([look[0], PAL.moss[1], PAL.moss[2]], t), 5, 5, (_, t) => t * 0.06);
    const d = aim(a, inner ? 0.5 : 0.12), u = aim(a, (inner ? 0.5 : 0.12) + Math.PI / 2), o = tip.clone().addScaledVector(d, -size * 0.16), hue = r() * 0.14;
    g.blade(o, d, u, size, size * 0.42, (t) => tone(look, 0.12 + hue + t * 0.62 + (inner ? 0.16 : 0)), { n: 10, bend: -1.1, cup: 0.3, round: 0.55, taper: -0.35, proxy: mid, soft: 0.35, vein: tone([look[1], look[2], PAL.gold[2]], 0.7), sway: (_, t) => 0.06 + t * 0.14 });
  }
  for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.6, p = V(Math.cos(a) * 0.32, 1.45 + i * 0.22, Math.sin(a) * 0.32); g.tube(arc(V(0, 0, 0), V(0, p.y, 0), p), () => 0.03, () => tone(PAL.moss, 0.5), 4, 4, (_, t) => t * 0.06); g.flower(p, V(Math.cos(a), 0.9, Math.sin(a)), 0.3, 6, (t) => tone(flower, 0.2 + t * 0.8), { open: 0.62, bend: -0.8, width: 0.4, heart: golden, sway: 0.07 }); }
  return g.build();
}

/** Krulvaren: open waaiers met jonge spiralen die zich nog moeten ontrollen. */
export function fern(seed: number, look: Family = [0x1a8f7c, 0x58d1a0, 0xd8f79a]): BufferGeometry {
  const r = makeRandom(seed), g = new Sculpt(), mid = V(0, -0.5, 0);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU + r() * 0.4, len = 0.95 + r() * 0.35, el = 0.95, bend = -1.7, d = aim(a, el), u = aim(a, el + Math.PI / 2), side = d.clone().cross(u);
    const at = (t: number) => V(0, 0, 0).addScaledVector(d, len * Math.sin(bend * t) / bend).addScaledVector(u, len * (1 - Math.cos(bend * t)) / bend);
    for (let k = 1; k <= 8; k++) {
      const t = k / 8.3, p = at(t), f = at(t + 0.02).sub(at(t - 0.02)).normalize(), up = side.clone().cross(f), l = len * 0.3 * Math.sin(Math.PI * (0.25 + t * 0.68));
      for (const s of [-1, 1]) g.blade(p, side.clone().multiplyScalar(s).addScaledVector(f, 0.5 + t), up, l, l * 0.3 + 0.012, (q) => tone(look, 0.05 + t * 0.6 + q * 0.3), { n: 3, bend: -0.5, cup: 0, flat: true, proxy: mid, soft: 0.5, sway: 0.03 + t * 0.12 });
    }
  }
  for (let i = 0; i < 3; i++) {
    const a = i * 2.2 + r(), h = 0.85 + i * 0.22, R = 0.17 + r() * 0.04, out = V(Math.cos(a), 0, Math.sin(a)), c = out.clone().multiplyScalar(0.22 + R).add(V(0, h, 0));
    const curl = (t: number) => {
      if (t < 0.35) { const q = t / 0.35; return out.clone().multiplyScalar(0.22 * q).add(V(0, h * q, 0)); }
      const q = (t - 0.35) / 0.65, w = Math.PI - q * TAU * 1.55, k = R * (1 - q * 0.82); return c.clone().addScaledVector(out, Math.cos(w) * k).add(V(0, Math.sin(w) * k, 0));
    };
    g.tube(curl, (t) => 0.05 - 0.022 * t, (t) => tone(look, 0.25 + t * 0.7), 24, 5, (_, t) => t * 0.07);
    g.blob(c, 0.055, golden, { n: 4, m: 6, sway: 0.07 });
  }
  return g.build();
}

/** Bloesemstruik: zacht bladkussen met grote open bloemen. */
export function hibiscus(petal: number, tip: number, seed: number, leafs: Family = JADE): BufferGeometry {
  const r = makeRandom(seed), g = new Sculpt(), mid = V(0, -0.2, 0), fam: Family = [tip, petal, mixHex(petal, 0xffffff, 0.55)];
  const puffs: [number, number, number, number][] = [[0, 0.42, 0, 0.62], [0.55, 0.28, 0.12, 0.45], [-0.5, 0.3, 0.2, 0.48], [0.05, 0.24, -0.5, 0.45]];
  for (const [i, [x, y, z, q]] of puffs.entries()) {
    g.blob(V(x, y, z), [q, q * 0.8, q], (t, p) => tone(leafs, p.y * 0.55 + t * 0.15), { n: 6, m: 11, wob: 0.06, seed: seed + i, sway: 0.03, proxy: mid, soft: 0.4 });
    const count = Math.round(q * q * 165);
    for (let k = 0; k < count; k++) {
      const h = 1 - (k + 0.5) / count * 1.15, a = k * 2.39996, w = Math.sqrt(1 - h * h), n = V(w * Math.cos(a), h, w * Math.sin(a)), p = V(x + n.x * q, y + n.y * q * 0.8, z + n.z * q);
      if (puffs.some(([u, v, e, f], j) => j !== i && Math.hypot(p.x - u, (p.y - v) / 0.8, p.z - e) < f * 0.9)) continue;
      g.dab(p, n.clone().add(V(r() - 0.5, 0.3, r() - 0.5)).normalize(), V(n.x + r() - 0.5, -0.5 + r(), n.z + r() - 0.5), 0.15 + r() * 0.07, tone(leafs, p.y * 0.6 + r() * 0.3), n, 0.04);
    }
  }
  const spots: [number, number, number][] = [[0.2, 1.15, 0.3], [1.5, 0.75, 0.24], [2.9, 0.6, 0.27], [4.3, 0.8, 0.22], [5.35, 0.5, 0.29], [2.1, 1.3, 0.2]];
  for (const [a, el, q] of spots) {
    const n = aim(a + r() * 0.3, el), p = V(n.x * 0.86, 0.3 + n.y * 0.66, n.z * 0.86);
    g.flower(p, n, q, 5, (t) => tone(fam, 0.1 + t * 0.85), { open: 0.72, bend: -0.7, width: 0.48, n: 4, heart: golden, heartSize: 0.17, sway: 0.05 });
  }
  return g.build();
}

export const grassTuft = (seed: number, look: Family = [0x2f9f78, 0x86d977, 0xf4f7a0]) => {
  const r = makeRandom(seed), g = new Sculpt();
  for (let i = 0; i < 9; i++) g.blade(V((r() - 0.5) * 0.16, -0.04, (r() - 0.5) * 0.16), aim(i * 0.75 + r(), 1.25 - r() * 0.25), Y, 0.4 + r() * 0.3, 0.05, (t) => tone(look, t), { n: 3, bend: -0.5 - r() * 0.7, cup: 0, flat: true, taper: 0, round: 0.4, proxy: V(0, -1, 0), soft: 0.8, sway: (_, t) => t * 0.1 });
  return g.build();
};

// ---------------------------------------------------------------- bloemen

/** Reuzenbloem: dubbele krans bloembladen met een parelhart, op één gebogen steel. */
export function bloom(look: Family, inner: Family, seed: number): BufferGeometry {
  const r = makeRandom(seed), g = new Sculpt(), top = V(0.14, 1.12, 0.1), sway = (_: Vector3, t: number) => t * 0.07, face = V(0.12, 1, 0.42);
  g.tube(arc(V(0, -0.1, 0), V(-0.16, 0.6, 0), top), (t) => 0.075 - 0.02 * t, (t) => tone(JADE, 0.1 + t * 0.6), 7, 7, sway);
  for (let i = 0; i < 4; i++) g.blade(V(0, 0, 0), aim(i * 1.6 + r() * 0.5, 0.75), Y, 0.75 + r() * 0.2, 0.2, (t) => tone(JADE, 0.1 + t * 0.75), { n: 5, bend: -1.2, cup: 0.3, sway: (_, t) => t * 0.05 });
  g.flower(top, face, 0.74, 9, (t) => tone(look, t * 0.95), { open: 0.86, bend: 0.45, width: 0.34, n: 7, sway: 0.07 });
  g.flower(top.clone().addScaledVector(face.clone().normalize(), 0.05), face, 0.5, 7, (t) => tone(inner, 0.15 + t * 0.85), { open: 0.55, bend: 0.5, width: 0.36, n: 6, twist: 0.5, sway: 0.07 });
  const f = face.clone().normalize(), c = top.clone().addScaledVector(f, 0.12);
  g.blob(c, 0.17, golden, { n: 5, m: 10, sway: 0.07 });
  const x = V(1, 0, 0).addScaledVector(f, -f.x).normalize(), z = x.clone().cross(f);
  for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; g.blob(c.clone().addScaledVector(x, Math.cos(a) * 0.17).addScaledVector(z, Math.sin(a) * 0.17).addScaledVector(f, 0.07), 0.045, pearl, { n: 3, m: 5, sway: 0.07 }); }
  return g.build();
}

/** Bosje tulpen in twee tinten. */
export function tulips(a: Family, b: Family, seed: number): BufferGeometry {
  const r = makeRandom(seed), g = new Sculpt();
  for (let i = 0; i < 6; i++) {
    const an = i * 1.13 + r() * 0.5, d = i ? 0.24 + r() * 0.22 : 0, h = (i ? 0.48 : 0.72) + r() * 0.2, foot = V(Math.cos(an) * d, -0.05, Math.sin(an) * d), top = foot.clone().add(V(Math.cos(an) * 0.12, h, Math.sin(an) * 0.12)), fam = i % 3 === 1 ? b : a;
    g.tube(arc(foot, foot.clone().add(V(0, h * 0.6, 0)), top), () => 0.026, (t) => tone(JADE, 0.2 + t * 0.6), 4, 5, (_, t) => t * 0.06);
    const ax = V(Math.cos(an) * 0.2, 1, Math.sin(an) * 0.2);
    g.flower(top, ax, 0.32, 3, (t) => tone(fam, 0.05 + t * 0.95), { open: 0.42, bend: 1.0, width: 0.52, n: 5, soft: 1, sway: 0.06 });
    g.flower(top, ax, 0.33, 3, (t) => tone(fam, 0.12 + t * 0.95), { open: 0.36, bend: 0.95, width: 0.5, n: 5, soft: 1, twist: 0.5, sway: 0.06 });
    g.blade(foot, aim(an + 0.8, 1.05), Y, h * 0.95, 0.075, (t) => tone(JADE, t * 0.85), { n: 4, bend: -0.8, cup: 0.4, sway: (_, t) => t * 0.05 });
  }
  return g.build();
}

/** Klokjes aan een sierlijke boog; elk klokje draagt een parel. */
export function bells(look: Family, seed: number): BufferGeometry {
  const r = makeRandom(seed), g = new Sculpt();
  for (let k = 0; k < 3; k++) {
    const a = k * 2.1 + r() * 0.5, out = V(Math.cos(a), 0, Math.sin(a)), h = 1.25 - k * 0.24, path = arc(V(0, -0.1, 0), V(0, h * 1.5, 0), out.clone().multiplyScalar(0.72).add(V(0, h * 0.72, 0)));
    g.tube(path, (t) => 0.04 - 0.02 * t, (t) => tone([PAL.lagoon[0], PAL.mint[1], PAL.mint[2]], t), 10, 6, (_, t) => t * 0.1);
    for (let i = 0; i < 4; i++) {
      const t = 0.52 + i * 0.155, s = 1.1 - i * 0.16, p = path(t).add(V(0, -0.05, 0)), sw = t * 0.12;
      g.lathe(p, V(0, -1, 0), [[0.01, 0], [0.07 * s, 0.015 * s], [0.118 * s, 0.1 * s], [0.13 * s, 0.18 * s], [0.195 * s, 0.26 * s]], (q) => tone(look, 0.1 + q * 0.95), 12, (b, q) => 1 + 0.13 * Math.cos(b * 6) * Math.max(0, q - 0.5), sw);
      g.blob(p.clone().add(V(0, -0.27 * s, 0)), 0.04 * s, golden, { n: 4, m: 6, sway: sw });
    }
  }
  for (let i = 0; i < 6; i++) g.blade(V(0, -0.03, 0), aim(i * 1.05 + 0.4, 0.85), Y, 0.55 + r() * 0.2, 0.12, (t) => tone([PAL.lagoon[0], PAL.mint[0], PAL.mint[1]], t * 1.1), { n: 4, bend: -1.2, cup: 0.3, sway: (_, t) => t * 0.04 });
  return g.build();
}

/** Bloementapijt: laag kruipend groen vol kleine ronde bloemetjes. */
export function carpet(a: Family, b: Family, seed: number): BufferGeometry {
  const r = makeRandom(seed), g = new Sculpt();
  for (let i = 0; i < 26; i++) {
    const an = i * 2.39996, d = 1.05 * Math.sqrt((i + 0.6) / 26), x = Math.cos(an) * d + (r() - 0.5) * 0.12, z = Math.sin(an) * d * 0.8, q = 0.1 + r() * 0.06, h = 0.06 + r() * 0.12 + (1 - d) * 0.07;
    for (let k = 0; k < 1 + (i % 2); k++) g.dab(V(x, 0.01, z), V(0, 1, 0).add(V(r() - 0.5, 0, r() - 0.5)).normalize(), V(r() - 0.5, 0, r() - 0.5), 0.17 + r() * 0.08, tone(JADE, 0.25 + r() * 0.5), Y, 0.01);
    if (i % 4 === 3) continue;
    // Eén golvende schijf leest als vijf bloemblaadjes
    const fam = i % 5 < 3 ? a : b, c = V(x, h, z), n = V((r() - 0.5) * 0.5, 1, 0.25 + (r() - 0.5) * 0.4).normalize(), rot = r() * 6;
    g.lathe(c, n, [[q * 1.12, 0.045], [0, 0]], (t) => tone(fam, 1 - t * 0.75), 15, (s, t) => 1 + 0.24 * Math.cos(s * 5 + rot) * (1 - t), 0.03);
    g.blob(c.clone().addScaledVector(n, 0.02), q * 0.32, golden, { n: 2, m: 6, to: 0.5, sway: 0.03 });
  }
  return g.build();
}

export function mushroom(cap: number, capTop: number): BufferGeometry {
  const g = new Sculpt(), fam: Family = [cap, mixHex(cap, capTop, 0.65), mixHex(capTop, 0xffffff, 0.35)];
  for (const [x, z, s, lean] of [[0, 0, 1, 0.1], [0.46, 0.2, 0.55, 0.32], [-0.28, 0.36, 0.38, -0.3]]) {
    const ax = V(lean, 1, z * 0.3).normalize(), foot = V(x, -0.05, z), top = foot.clone().add(V(lean * 0.35 * s, 0.6 * s, 0));
    g.tube(arc(foot, foot.clone().add(V(0, 0.35 * s, 0)), top), (t) => s * (0.12 + 0.07 * (1 - t) ** 3 + 0.03 * t ** 4), (t) => tone([PAL.lilac[1], PAL.shell, 0xffffff], 0.15 + t * 0.75), 6, 9);
    const dome: [number, number][] = [[0.14, 0], [0.3, -0.045], [0.44, -0.05], [0.505, 0.0], [0.5, 0.09], [0.43, 0.22], [0.31, 0.32], [0.16, 0.38], [0, 0.4]];
    g.lathe(top, ax, dome.map(([a, b]) => [a * s, b * s] as [number, number]), (t) => (t < 0.3 ? tone([fam[0], PAL.shell, 0xffffff], 0.35 + t) : tone(fam, (t - 0.3) * 1.35)), s < 0.6 ? 12 : 18, (a, t) => 1 + 0.02 * Math.cos(a * 6) * (1 - t));
    const u = V(1, 0, 0).addScaledVector(ax, -ax.x).normalize(), w = u.clone().cross(ax);
    for (const [a, f, q] of [[0.4, 0.9, 0.075], [1.7, 0.5, 0.06], [2.5, 1.0, 0.085], [3.7, 0.62, 0.05], [4.4, 1.02, 0.07], [5.4, 0.72, 0.06], [1.1, 1.12, 0.05], [3.1, 0.12, 0.08]]) {
      const dir = u.clone().multiplyScalar(Math.cos(a) * Math.sin(f)).addScaledVector(w, Math.sin(a) * Math.sin(f)).addScaledVector(ax, Math.cos(f) * 0.8);
      g.blob(top.clone().addScaledVector(dir, 0.485 * s), q * s, pearl, { n: 3, m: 7, to: 0.6 });
    }
  }
  return g.build();
}

// ---------------------------------------------------------------- stenen, glas en strand

/** Groepje gladgespoelde keien met een moskussentje op de grootste. */
export function rock(seed: number, dark = 0x8468c4, light = 0xf6cfe0): BufferGeometry {
  const r = makeRandom(seed), g = new Sculpt(), fams: Family[] = [[dark, mixHex(dark, light, 0.62), mixHex(light, 0xffffff, 0.3)], [PAL.coral[1], PAL.apricot[1], PAL.shell], [PAL.peri[1], PAL.sky[2], 0xffffff]];
  const an = r() * TAU, set: [number, number, number, number, number][] = [[0, 0, 0.92, 0.6, 0], [Math.cos(an) * 1.0, Math.sin(an) * 0.85, 0.46, 0.34, 1], [Math.cos(an + 1.1) * 1.08, Math.sin(an + 1.1) * 0.9, 0.3, 0.22, 2]];
  for (const [i, [x, z, w, h, f]] of set.entries()) {
    const c = V(x, h * 0.55, z), k = 0.85 + r() * 0.2;
    g.blob(c, [w, h, w * k], (t) => tone(fams[f], 0.02 + t * 1.02), { n: i ? 9 : 13, m: i ? 16 : 26, wob: 0.09, seed: seed * 3 + i });
    if (!i) {
      g.blob(c.clone().add(V(0, 0.025, 0)), [w * 1.04, h * 1.1, w * k * 1.04], (t) => tone([PAL.leaf[0], PAL.moss[1], PAL.moss[2]], (t - 0.55) * 2.3), { n: 6, m: 44, wob: 0.09, seed: seed * 3, to: 0.26, edge: (a) => 1 + 0.14 * Math.sin(a * 2 + seed) + 0.13 * Math.sin(a * 5 + seed) + 0.07 * Math.sin(a * 11 + seed * 2) });
      for (let q = 0; q < 3; q++) { const a = q * 2.2 + seed, n = V(Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3); g.flower(V(Math.cos(a) * w * 0.32, c.y + h * 1.03, Math.sin(a) * w * 0.3), n, 0.12, 5, (t) => tone(PAL.rose, 0.5 + t * 0.5), { open: 0.85, width: 0.45, flat: true, heart: golden, heartSize: 0.26 }); }
    }
  }
  return g.build();
}

/** Gestapelde kiezels: platte ronde stenen in balans, met een parel bovenop. */
export function cairn(seed: number): BufferGeometry {
  const r = makeRandom(seed), g = new Sculpt(), fams: Family[] = [[0x7566c8, 0xb9a4ea, 0xf0dcf4], [0xe0707c, 0xffb09a, 0xffe6cc], [0x4aa8b8, 0x9fe0d8, 0xf0fff4], [0xd98aa8, 0xffc8d4, 0xfff4ee]];
  let y = -0.06;
  for (const [i, w] of [0.58, 0.44, 0.31, 0.2].entries()) {
    const h = w * (0.4 + r() * 0.08);
    g.blob(V((r() - 0.5) * 0.14, y + h, (r() - 0.5) * 0.12), [w, h, w * (0.84 + r() * 0.14)], (t) => tone(fams[i], t * 1.05), { n: 8, m: 16, wob: 0.06, seed: seed + i * 3 }); y += h * 1.86;
  }
  g.blob(V(0.02, y + 0.07, 0), 0.085, pearl, { n: 6, m: 9 });
  for (const [a, w, f] of [[0.5, 0.24, 1], [1.5, 0.15, 3], [3.6, 0.2, 2]]) g.blob(V(Math.cos(a) * 0.76, w * 0.4, Math.sin(a) * 0.7), [w, w * 0.62, w * 0.86], (t) => tone(fams[f], t * 1.05), { n: 6, m: 11, seed: a, wob: 0.06 });
  return g.build();
}

/** Druppels van zeeglas: volle ronde voet, slanke top, bleek licht in de punt. */
export function crystal(lo: number, hi: number, seed: number): BufferGeometry {
  const r = makeRandom(seed), g = new Sculpt(), fam: Family = [mixHex(lo, hi, 0.1), hi, mixHex(hi, 0xffffff, 0.75)];
  const drop: [number, number][] = [[0.1, -0.05], [0.24, 0.06], [0.31, 0.22], [0.3, 0.38], [0.25, 0.58], [0.185, 0.77], [0.13, 0.9], [0.08, 0.965], [0.035, 0.995], [0, 1]];
  for (let i = 0; i < 6; i++) {
    const h = i === 0 ? 1.4 : 0.4 + r() * 0.65, w = i === 0 ? 1 : 0.5 + r() * 0.35, a = i * 1.32 + r() * 0.4, d = i ? 0.3 + r() * 0.12 : 0;
    g.lathe(V(Math.cos(a) * d, -0.04, Math.sin(a) * d), i ? V(Math.cos(a) * 0.42, 1, Math.sin(a) * 0.42) : V(0.06, 1, 0.04), drop.map(([x, y]) => [x * w, y * h] as [number, number]), (t, p) => tone(fam, 0.04 + t ** 1.5 * 0.96 + (p.x - Math.cos(a) * d) * 0.45), 16);
  }
  for (let i = 0; i < 5; i++) { const a = i * 1.3 + 0.7; g.blob(V(Math.cos(a) * 0.52, 0.03, Math.sin(a) * 0.52), 0.06 + r() * 0.06, (t) => tone(fam, 0.3 + t * 0.7), { n: 5, m: 8 }); }
  return g.build();
}

export function starfish(): BufferGeometry {
  const g = new Sculpt(), m = 40;
  const rad = (a: number, q: number) => q * (0.15 + 0.25 * (0.5 + 0.5 * Math.cos(a * 5)) ** 1.25);
  g.lathe(V(0, 0, 0), Y, [[1.0, -0.02], [0.99, 0.035], [0.84, 0.085], [0.55, 0.125], [0.25, 0.145], [0, 0.15]].map(([x, y]) => [x, y] as [number, number]),
    (t) => tone([PAL.coral[0], PAL.coral[1], PAL.apricot[2]], 0.1 + t * 0.9), m, (a) => rad(a, 1));
  for (let i = 0; i < 5; i++) for (let k = 0; k < 3; k++) { const a = i / 5 * TAU, d = 0.1 + k * 0.085; g.blob(V(Math.cos(a) * d, 0.13 - k * 0.024, -Math.sin(a) * d), 0.026 - k * 0.004, pearl, { n: 3, m: 5 }); }
  return g.build();
}

/** Schelpen: een waaier, een gedraaid slakkenhuis en een parel. */
export function shell(seed: number): BufferGeometry {
  const g = new Sculpt(), r = makeRandom(seed);
  // Waaier, half rechtop in het zand
  const n = 7, m = 37, grid: Vector3[][] = [];
  for (let i = 0; i <= n; i++) grid.push(Array.from({ length: m }, (_, j) => {
    const q = i / n, a = (j / (m - 1) - 0.5) * 2.5, rib = Math.cos(j / (m - 1) * TAU * 6.5 - Math.PI * 0.5 * 0), R = 0.5 * q * (1 + 0.05 * rib * q) * (1 - 0.1 * (a / 1.25) ** 4), z = 0.17 * Math.sin(q * 2.5) * Math.cos(a * 0.95) + 0.025 * rib * q;
    return V(Math.sin(a) * R, 0.02 + Math.cos(a) * R * 0.86 - z * 0.3, z);
  }));
  for (let i = 0; i < n; i++) for (let j = 0; j < m - 1; j++) {
    const nn = (a: number, b: number) => grid[a][Math.min(m - 1, b + 1)].clone().sub(grid[a][Math.max(0, b - 1)]).cross(grid[Math.min(n, a + 1)][b].clone().sub(grid[Math.max(0, a - 1)][b])).normalize();
    const put = (a: number, b: number) => g.vertex(grid[a][b], nn(a, b), tone([PAL.orchid[0], PAL.rose[1], PAL.shell], 0.12 + (a / n) * 0.8 + 0.1 * Math.sin(a * 2.4)));
    const q = [put(i, j), put(i + 1, j), put(i, j + 1), put(i + 1, j + 1)]; g.triangle(q[0], q[1], q[2]); g.triangle(q[2], q[1], q[3]);
  }
  // Slakkenhuis: buis langs een groeiende spiraal
  const o = V(0.62, 0.13, 0.3), turn = 2.6 * TAU;
  g.tube((t) => { const k = Math.exp((t - 1) * 2.7), a = t * turn; return V(o.x + Math.cos(a) * 0.2 * k, o.y + 0.32 * (1 - k) - 0.02, o.z + Math.sin(a) * 0.2 * k); }, (t) => 0.165 * Math.exp((t - 1) * 2.5), (t) => tone([PAL.apricot[0], PAL.apricot[1], PAL.pearl], 0.3 + 0.55 * Math.abs(Math.sin(t * 40)) * t), 54, 8);
  g.blob(V(0.1, 0.07, 0.42), 0.09, pearl, { n: 7, m: 10 }); g.blob(V(-0.42, 0.04, 0.3 + r() * 0.1), 0.055, pearl, { n: 5, m: 8 });
  return g.build();
}

/** Bubbelkoraal: vertakte ronde vingers met een bol op elke top. */
export function coral(look: Family, seed: number): BufferGeometry {
  const r = makeRandom(seed), g = new Sculpt();
  const grow = (from: Vector3, d: Vector3, len: number, rad: number, depth: number) => {
    const to = from.clone().addScaledVector(d, len), bend = V((r() - 0.5) * 0.2, 0.04, (r() - 0.5) * 0.2), path = arc(from, from.clone().lerp(to, 0.5).add(bend), to), lvl = (p: Vector3) => 0.02 + p.y * 0.72;
    g.tube(path, (t) => rad * (1 - 0.22 * t), (_, p) => tone(look, lvl(p)), 3, 7, (p) => p.y * 0.015);
    if (!depth) { g.blob(to, rad * 1.42, (t, p) => tone(look, lvl(p) + t * 0.45), { n: 5, m: 8, sway: to.y * 0.015 }); return; }
    g.blob(to, rad * 0.85, (_, p) => tone(look, lvl(p)), { n: 4, m: 7, sway: to.y * 0.015 });
    const k = 2 + (r() > 0.5 ? 1 : 0), a0 = r() * TAU;
    for (let i = 0; i < k; i++) grow(to, d.clone().add(aim(a0 + i / k * TAU, 0.25).multiplyScalar(0.75)).normalize(), len * (0.62 + r() * 0.2), rad * 0.76, depth - 1);
  };
  for (let i = 0; i < 4; i++) grow(V(Math.cos(i * 1.57) * 0.12, -0.1, Math.sin(i * 1.57) * 0.12), aim(i * 1.57 + r() * 0.5, 0.95 + r() * 0.3), 0.42 + r() * 0.12, 0.11, i < 2 ? 2 : 1);
  return g.build();
}

/** Hangrank: dunne steel met paren blaadjes en hier en daar een bloempje. Hangt vanaf de oorsprong omlaag. */
export function vine(length: number, seed: number, flower: Family = PAL.rose): BufferGeometry {
  const r = makeRandom(seed), g = new Sculpt(), at = (t: number) => V(Math.sin(t * 5 + seed) * 0.13 * t, -length * t, 0.1 + Math.sin(t * 2.6) * 0.16), n = Math.round(length * 3.6), sway = (_: Vector3, t: number) => t * 0.16;
  g.tube(at, (t) => 0.045 - 0.028 * t, (t) => tone([PAL.leaf[1], PAL.moss[1], PAL.moss[2]], t), 7, 5, sway);
  // Een toef blad verbergt de aanhechting
  for (let i = 0; i < 6; i++) g.blade(V(0, -0.02, 0), V(Math.cos(i * 1.05) * 0.9, 0.25 - (i % 2) * 0.4, Math.abs(Math.sin(i * 1.05)) + 0.15), V(0, 1, 0.4), 0.55, 0.2, (q) => tone(JADE, 0.15 + q * 0.75), { n: 4, bend: -1.1, cup: 0.2, flat: true });
  for (let k = 1; k <= n; k++) {
    const t = k / n, p = at(t), a = k * 2.2 + r() * 0.5;
    g.blade(p, V(Math.cos(a), -0.35, 0.45 + Math.sin(a) * 0.5), V(0, 0.5, 1), 0.46 - 0.2 * t, 0.18 - 0.07 * t, (q) => tone(JADE, 0.3 + q * 0.6 + r() * 0.1), { n: 3, bend: -0.7, cup: 0.15, flat: true, sway: () => t * 0.16 });
    if (k % 4 === 2) g.flower(p.clone().add(V(0, 0, 0.1)), V((r() - 0.5) * 0.6, 0.1, 1), 0.2, 5, (q) => tone(flower, 0.35 + q * 0.65), { open: 0.85, width: 0.46, n: 2, flat: true, heart: golden, heartSize: 0.28, sway: t * 0.16 });
  }
  return g.build();
}
