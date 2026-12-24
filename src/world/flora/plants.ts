import { Vector3 } from 'three';
import { makeRandom } from '../../core/rng';
import { PAL } from '../palette';
import { Sculpt, TAU, V, tone, type Family } from '../sculpt';
import { JUNGLE, MEADOW, Y, aim, arc, dome, frond, type Detail } from './leaf';

/** Alles onder de bomen: struiken, bladplanten, gras, bloemen en paddenstoelen. Steeds één duidelijke vorm in een of twee kleuren. */

/** Groot peddelblad op een steel: twee helften om een lichte nerf, met een paar scheuren in de rand. */
function paddle(g: Sculpt, o: Vector3, a: number, el: number, len: number, look: Family, k: { stalk?: number; width?: number; bend?: number; splits?: number; heart?: number; q?: Detail; young?: number } = {}) {
  const { stalk = 0.4, width = 0.24, bend = -1.5, splits = 3, heart = 0, q = 1, young = 0 } = k, d = aim(a, el), u = aim(a, el + Math.PI / 2), side = d.clone().cross(u), n = q ? 6 : 3;
  const at = (t: number) => o.clone().addScaledVector(d, len * Math.sin(bend * t) / bend).addScaledVector(u, len * (1 - Math.cos(bend * t)) / bend), give = (t: number) => 0.04 + 0.36 * t * t;
  g.tube((t) => at(t * (stalk + (q ? 0.5 : 0))), (t) => 0.055 * (1.2 - t * 0.7), () => tone(look, 0.86), q ? 5 : 2, q ? 5 : 3, (_, t) => give(t * stalk));
  for (const s of [-1, 1]) {
    let last = -1;
    for (let i = 0; i <= n; i++) {
      const f = i / n, t = stalk + (1 - stalk) * f, p = at(t), dir = at(Math.min(1, t + 0.02)).sub(at(t - 0.02)).normalize(), up = side.clone().cross(dir), out = side.clone().multiplyScalar(s);
      // Hartvormig blad begint achter de steel
      const w = len * width * Math.sin(Math.PI * Math.min(1, 0.12 + f * 0.9) ** (heart ? 0.62 : 0.9)) * (i === n ? 0 : 1), back = heart * len * 0.2 * (1 - f) ** 3, split = splits && i > 1 && i < n && i % 2 === (s > 0 ? 0 : 1) ? 0.66 : 1;
      const e = p.clone().addScaledVector(out, w * split).addScaledVector(up, -w * 0.34).addScaledVector(dir, -back), m = p.clone().addScaledVector(out, w * 0.5).addScaledVector(up, w * 0.1).addScaledVector(dir, -back * 0.4);
      const nr = (k2: number) => up.clone().addScaledVector(out, k2).normalize(), ink = 0.2 + f * 0.22 + young, a1 = g.vertex(p, nr(-0.25), tone(look, ink + 0.02), give(t));
      g.vertex(m, nr(0.2), tone(look, ink + 0.1), give(t)); g.vertex(e, nr(0.75), tone(look, ink + 0.3), give(t) + 0.04);
      if (last >= 0) g.strip(last, a1, 3);
      last = a1;
    }
  }
}

/** Bananenplant: een waaier van peddelbladen om een dikke schijnstam. */
export function bananaPlant(seed: number, look: Family = JUNGLE, flower: Family | null = PAL.apricot, q: Detail = 1) {
  const g = new Sculpt(), r = makeRandom(seed * 13 + 5), n = q ? 7 : 5, top = V(0.06, 0.85, 0);
  g.tube(arc(V(0, -0.1, 0), V(-0.08, 0.4, 0), top), (t) => 0.21 - 0.1 * t, (t) => tone(look, 0.3 + t * 0.36), q ? 4 : 1, q ? 8 : 5, (_, t) => 0.03 * t);
  for (let i = 0; i < n; i++) paddle(g, top.clone().addScaledVector(Y, -0.12 + (i % 2) * 0.12), (i + r() * 0.3) / n * TAU * (i % 2 ? 1 : 1.02), i % 2 ? 1.02 + r() * 0.15 : 0.55 + r() * 0.2, 1.75 + r() * 0.35, look, { q, stalk: 0.2, width: 0.2, young: i % 2 ? 0.16 : 0, bend: i % 2 ? -1.25 : -1.5 });
  if (flower && q) {
    const hang = arc(top, V(0.35, 1.55, 0.35), V(0.62, 0.95, 0.62)), end = hang(1);
    g.tube(hang, () => 0.05, () => tone(look, 0.75), 5, 5, (_, t) => 0.04 + 0.06 * t);
    g.blob(end.clone().add(V(0, -0.16, 0)), [0.15, 0.25, 0.15], (t) => tone(flower, 0.15 + t * 0.6), { n: 5, m: 8, sway: 0.1 });
  }
  return g.build();
}

/** Olifantsoor: hartvormige bladen op lange stelen, elk een andere kant op. */
export function taro(seed: number, look: Family = JUNGLE, q: Detail = 1) {
  const g = new Sculpt(), r = makeRandom(seed * 29 + 2), n = q ? 6 : 4;
  for (let i = 0; i < n; i++) paddle(g, V(0, -0.05, 0), (i + r() * 0.5) / n * TAU, 1.1 + (i % 2) * 0.18, 1.35 - (i % 3) * 0.16, look, { q, stalk: 0.52, width: 0.27, bend: -1.7, splits: 0, heart: 1, young: i % 2 ? 0.14 : 0 });
  return g.build();
}

/** Varen: een kelk van geveerde bladen. */
export function fern(seed: number, look: Family = JUNGLE, q: Detail = 1) {
  const g = new Sculpt(), r = makeRandom(seed * 11 + 3), n = q ? 8 : 5;
  for (let i = 0; i < n; i++) frond(g, V(0, 0.02, 0), (i + r() * 0.4) / n * TAU, i % 2 ? 1.12 : 0.78, (i % 2 ? 1.05 : 1.2) * (0.92 + r() * 0.16), look, { q, fingers: 5, width: 0.2, bend: -1.7, sway: 0.3, heart: V(0, -0.8, 0), young: i % 2 ? 0.2 : 0.08 });
  if (q) g.blob(V(0, 0.05, 0), [0.16, 0.12, 0.16], () => tone(look, 0.1), { n: 3, m: 7 });
  return g.build();
}

/** Agave: een roos van dikke, spitse goten met een lichte zoom. */
export function agave(seed: number, look: Family = [0x14706a, 0x36a383, 0xd8f39a], q: Detail = 1) {
  const g = new Sculpt(), r = makeRandom(seed * 7 + 9);
  for (const [n, el, len] of q ? [[7, 0.3, 0.98], [5, 0.74, 0.9], [3, 1.18, 0.74]] as const : [[6, 0.45, 0.95], [3, 1.1, 0.75]] as const) for (let i = 0; i < n; i++) {
    const a = (i + el * 1.7 + r() * 0.2) / n * TAU, L = len * (0.92 + r() * 0.16), d = aim(a, el), u = aim(a, el + Math.PI / 2), side = d.clone().cross(u); let last = -1;
    for (let j = 0; j <= 4; j++) {
      const t = j / 4, w = L * 0.17 * (1 - t) ** 0.55 * (0.7 + 0.6 * Math.sin(t * 2.2)), p = d.clone().multiplyScalar(L * t).addScaledVector(u, L * 0.16 * t * t), ink = 0.1 + el * 0.2 + t * 0.32, sway = 0.05 * t;
      const rim = (s: number) => p.clone().addScaledVector(side, s * w).addScaledVector(u, w * 0.55), nr = (s: number) => u.clone().addScaledVector(side, -s * 0.7).addScaledVector(d, -0.3).normalize();
      const first = g.vertex(rim(-1), nr(-1), tone(look, 0.9), sway); g.vertex(rim(-0.72).lerp(p, 0.1), nr(-1), tone(look, 0.9), sway); g.vertex(rim(-0.72).lerp(p, 0.1), nr(-1), tone(look, ink), sway); g.vertex(p, u, tone(look, ink + 0.06), sway);
      g.vertex(rim(0.72).lerp(p, 0.1), nr(1), tone(look, ink), sway); g.vertex(rim(0.72).lerp(p, 0.1), nr(1), tone(look, 0.9), sway); g.vertex(rim(1), nr(1), tone(look, 0.9), sway);
      if (last >= 0) g.strip(last, first, 7);
      last = first;
    }
  }
  return g.build();
}

/** Opbouw van een struik: [x, y, z, straal] van groot naar klein. Een kussen, een lage haag en een hoge bol met een kind. */
const HEAPS = {
  kussen: [[0, 0.42, -0.06, 0.74], [0.84, 0.24, 0.1, 0.5], [-0.68, 0.2, 0.24, 0.42], [0.3, 0.1, 0.62, 0.34]],
  haag: [[-0.28, 0.24, 0, 0.58], [0.6, 0.18, 0.06, 0.5], [-1.06, 0.14, 0.1, 0.42], [1.26, 0.08, 0.16, 0.32]],
  bol: [[0, 0.6, 0, 0.7], [0.62, 0.18, 0.28, 0.4]],
} as const;
/** Ronde struik met een lichte kap over elke bal; met `petal` bloeit hij in één kleur. */
export function bush(look: Family, seed: number, { petal, heap = 'kussen', q = 1 }: { petal?: Family; heap?: keyof typeof HEAPS; q?: Detail } = {}) {
  const g = new Sculpt(), r = makeRandom(seed * 5 + 8), side = seed % 2 ? 1 : -1, balls = HEAPS[heap].map(([x, y, z, R]) => [x * side, y, z, R] as const), high = balls[0][1] + balls[0][3];
  for (const [i, [x, y, z, R]] of balls.entries()) {
    const c = V(x, y, z), up = V(x * 0.3, 1, z * 0.3 + 0.12), w0 = r() * TAU, w1 = r() * TAU, sway = 0.05 + 0.04 * R, lit = (p: Vector3) => Math.max(0, p.y) / high;
    dome(g, c, up, R, (f, p) => tone(look, 0.02 + lit(p) * 0.42 - (f > 0.7 ? 0.08 : 0)), { n: q ? 5 : 2, m: q ? 18 - i * 2 : 8, wrap: 1.95, sway });
    dome(g, c, up, R * (q ? 1.05 : 1.08), (f, p) => tone(look, 0.6 + lit(p) * 0.3 + (1 - f) * 0.06), { n: q ? 3 : 2, m: q ? 30 : 10, wrap: 0.98, edge: (a) => 1 + (q ? 0.13 : 0.06) * Math.sin(a * 5 + w0) + 0.09 * Math.sin(a * 2 + w1), sway });
  }
  if (petal && q) for (const [i, x, y, z] of [[0, 0.3, 0.72, 0.8], [0, -0.42, 0.95, 0.42], [1, 0.25, 0.5, 0.82], [2, -0.2, 0.62, 0.75], [0, 0.55, 0.95, -0.2]] as const) if (balls[i]) {
    const [bx, by, bz, R] = balls[i], d = V(x * side, y, z).normalize();
    daisy(g, V(bx, by, bz).addScaledVector(d, R * 1.06), d.addScaledVector(Y, 0.2), i ? 0.17 : 0.22, petal, PAL.gold, 5, r() * TAU, 0.05 + 0.04 * R);
  }
  return g.build();
}

/** Bloem uit één stuk: ronde blaadjes om een hartje, als een knoop. */
function daisy(g: Sculpt, o: Vector3, axis: Vector3, r: number, petal: Family, heart: Family, petals: number, turn: number, sway: number, cup = 0.28) {
  const y = axis.clone().normalize(), x = Math.abs(y.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0); x.addScaledVector(y, -x.dot(y)).normalize(); const z = x.clone().cross(y), m = petals * 6, c = g.vertex(o, y, tone(petal, 0.3), sway), ring: number[] = [];
  for (let j = 0; j < m; j++) {
    const a = turn + j / m * TAU, k = 0.58 + 0.42 * Math.abs(Math.sin(j / 6 * Math.PI)) ** 0.6, out = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(z, Math.sin(a));
    ring.push(g.vertex(o.clone().addScaledVector(out, r * k).addScaledVector(y, r * cup * k), y.clone().addScaledVector(out, 0.35).normalize(), tone(petal, 0.3 + k * 0.55), sway));
  }
  ring.forEach((v, j) => g.triangle(c, v, ring[(j + 1) % m]));
  dome(g, o.clone().addScaledVector(y, r * 0.06), y, r * 0.3, () => tone(heart, 0.7), { n: 2, m: 7, wrap: 1.4, sway });
}

/** Hibiscus: bloeiende struik. De eerste twee kleuren zijn hart en rand van de bloem. */
export const hibiscus = (petal: number, tip: number, seed: number, leafs: Family = MEADOW) => bush(leafs, seed, { petal: [tip, petal, 0xffffff] });

const LAWN: Family = [0x137058, 0x36a850, 0xc4ec74];
/** Dikke grasspriet: een hoorn met een vouw in het midden, onderaan smal, halverwege op zijn breedst en met een ronde punt. */
function horn(g: Sculpt, o: Vector3, a: number, el: number, len: number, wide: number, bend: number, look: Family, give: number) {
  const d = aim(a, el), u = aim(a, el + Math.PI / 2), side = d.clone().cross(u); let last = -1;
  for (const t of [0, 0.22, 0.45, 0.68, 0.87, 1]) {
    const p = o.clone().addScaledVector(d, len * Math.sin(bend * t) / bend).addScaledVector(u, len * (1 - Math.cos(bend * t)) / bend), up = u.clone().multiplyScalar(Math.cos(bend * t)).addScaledVector(d, -Math.sin(bend * t));
    const w = t === 1 ? 0 : wide * (0.62 + 0.75 * t) * (1 - t ** 3) ** 0.7, ink = 0.06 + 0.88 * Math.min(1, Math.max(0, (t - 0.12) / 0.72)), sway = give * t * t;
    const first = g.vertex(p.clone().addScaledVector(side, -w).addScaledVector(up, w * 0.5), up.clone().addScaledVector(side, 0.6).normalize(), tone(look, ink), sway);
    g.vertex(p, up, tone(look, ink * 0.8), sway); g.vertex(p.clone().addScaledVector(side, w).addScaledVector(up, w * 0.5), up.clone().addScaledVector(side, -0.6).normalize(), tone(look, ink), sway);
    if (last >= 0) g.strip(last, first, 3);
    last = first;
  }
}
/** Graspol: een kelk van dikke sprieten om een paar rechte, met een kleintje ertegenaan. */
export function grassTuft(seed: number, look: Family = LAWN, { n = 6, tall = 0.62, lean = 0.62, wide = 0.085, pups = true }: { n?: number; tall?: number; lean?: number; wide?: number; pups?: boolean } = {}) {
  const g = new Sculpt(), r = makeRandom(seed * 3 + 1);
  for (const [x, z, s, m, core] of pups ? [[0, 0, 1, n, 3], [0.46, 0.2, 0.66, 4, 1]] as const : [[0, 0, 1, n, 3]] as const) {
    const turn = r() * TAU;
    for (let i = 0; i < m + core; i++) {
      const inner = i >= m, a = turn + (inner ? (i - m + 0.4) / core : (i + (r() - 0.5) * 0.35) / m) * TAU, off = (inner ? 0.035 : 0.1) * s;
      horn(g, V(x + Math.cos(a) * off, -0.04, z + Math.sin(a) * off), a, Math.PI / 2 - (inner ? 0.14 : lean * (0.85 + r() * 0.3)), tall * s * (inner ? 1.08 - (i - m) * 0.1 : 0.78 + r() * 0.14), wide * (0.35 + 0.65 * s), inner ? -0.45 : -0.95, look, 0.28 * s);
    }
  }
  return g.build();
}

/** Groepje bloemen van één kleur op dikke stelen: één grote, de rest eromheen. */
export function flowers(petal: Family, seed: number, k: { heart?: Family; petals?: number; tall?: number; size?: number; n?: number; leafs?: Family } = {}) {
  const { heart = PAL.gold, petals = 5, tall = 0.46, size = 0.17, n = 5, leafs = MEADOW } = k, g = new Sculpt(), r = makeRandom(seed * 17 + 11);
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + seed, d = i ? 0.22 + 0.13 * Math.sqrt(i) : 0, h = tall * (i ? 0.62 + r() * 0.3 : 1.05), x = Math.cos(a) * d, z = Math.sin(a) * d, top = V(x * 1.2, h, z * 1.2), s = i ? size * (0.78 + r() * 0.2) : size * 1.15;
    g.tube(arc(V(x * 0.7, -0.04, z * 0.7), V(x * 0.8, h * 0.6, z * 0.8), top), () => 0.022, (t) => tone(leafs, 0.2 + t * 0.4), 2, 4, (_, t) => 0.16 * t);
    daisy(g, top, V(x * 0.5, 1, z * 0.5 + 0.35), s, petal, heart, petals, r() * TAU, 0.16);
    for (const s2 of i % 2 ? [1] : [1, -1]) g.blade(V(x * 0.75, 0, z * 0.75), V(Math.cos(a + s2 * 1.3), 0.75, Math.sin(a + s2 * 1.3)), Y, 0.27, 0.075, (t) => tone(leafs, 0.15 + t * 0.6), { n: 2, bend: -0.8, flat: true, taper: 0 });
  }
  return g.build();
}

/** Heliconia: vlammende schutbladen om en om aan een rechte stengel, tussen smalle bladen. */
export function heliconia(petal: Family, seed: number, look: Family = JUNGLE) {
  const g = new Sculpt(), r = makeRandom(seed * 37 + 1);
  for (let i = 0; i < 5; i++) paddle(g, V(0, -0.05, 0), (i + 0.5 + r() * 0.3) / 5 * TAU, 1 + (i % 2) * 0.2, 1.05 + r() * 0.2, look, { stalk: 0.3, width: 0.15, bend: -1.2, splits: 0, young: i % 2 ? 0.14 : 0 });
  for (const [a, h, s] of [[0.4, 1.5, 1], [2.6, 1.12, 0.8]] as const) {
    const stem = arc(V(0, 0, 0), V(Math.cos(a) * 0.05, h * 0.6, Math.sin(a) * 0.05), V(Math.cos(a) * 0.3, h, Math.sin(a) * 0.3));
    g.tube(stem, () => 0.04, (t) => t > 0.5 ? tone(petal, 0.4) : tone(look, 0.6), 6, 5, (_, t) => 0.12 * t);
    // Schutbladen als dikke druppels, om en om en naar de top kleiner
    for (let i = 0; i < 5; i++) {
      const t = 0.46 + i * 0.13, w = i % 2 ? 1 : -1, k = s * (1 - i * 0.11), o = stem(t), out = V(w * Math.sin(a), 0, -w * Math.cos(a)), tip = o.clone().addScaledVector(out, 0.34 * k).addScaledVector(Y, 0.24 * k);
      g.tube(arc(o, o.clone().addScaledVector(out, 0.26 * k).addScaledVector(Y, -0.05 * k), tip), (u) => 0.115 * k * Math.sin(Math.PI * Math.min(1, 0.16 + u * 0.84) ** 0.8), (u) => tone(petal, 0.1 + u * 0.9), 6, 8, () => 0.1 + 0.04 * i);
    }
    dome(g, stem(1), Y, 0.06 * s, () => tone(petal, 0.8), { n: 2, m: 6, sway: 0.13 });
  }
  return g.build();
}

/** Eén grote kelkbloem op een sierlijke steel, met twee brede bladen. */
export function bloom(look: Family, inner: Family, seed: number) {
  const g = new Sculpt(), top = V(0.12, 1.1, 0.06), stem = arc(V(0, -0.05, 0), V(-0.12, 0.6, 0), top);
  g.tube(stem, (t) => 0.06 - 0.015 * t, (t) => tone(MEADOW, 0.2 + t * 0.5), 6, 7, (_, t) => 0.1 * t * t);
  for (const s of [-1, 1]) paddle(g, V(0, 0, 0), s > 0 ? 0.35 : 2.8, 0.72, 0.78, MEADOW, { stalk: 0.12, width: 0.2, bend: -1.1, splits: 0 });
  const axis = V(0.18, 1, 0.42).normalize();
  g.flower(top, axis, 0.44, 6, (t) => tone(look, 0.2 + t * 0.65), { open: 0.62, bend: -0.9, width: 0.42, round: 0.42, sway: 0.13, twist: seed * 0.3 });
  g.flower(top.clone().addScaledVector(axis, 0.03), axis, 0.27, 5, (t) => tone(inner, 0.35 + t * 0.6), { open: 0.42, bend: -0.6, width: 0.45, round: 0.42, sway: 0.13, twist: 0.5, heart: (t) => tone(PAL.gold, 0.4 + t * 0.5), heartSize: 0.3 });
  return g.build();
}

/** Laag bloementapijt: een handvol bloemen dicht bij de grond. */
export const carpet = (petal: Family, heart: Family, seed: number) => flowers(petal, seed, { heart, n: 7, tall: 0.24, size: 0.15 });

/** Trosje paddenstoelen: één grote met twee kinderen. */
export function mushroom(cap: number, capTop: number, dots = 0xfff6e0) {
  const g = new Sculpt(), look: Family = [cap, cap, capTop], stem: Family = [0xc9b6c8, 0xfff1dc, 0xffffff];
  for (const [x, z, h, r, tilt] of [[0, 0, 0.58, 0.34, 0.05], [0.42, 0.14, 0.34, 0.22, 0.3], [-0.3, 0.26, 0.24, 0.17, -0.25]] as const) {
    const top = V(x + tilt * 0.3, h, z), axis = V(tilt * 0.6, 1, 0.08).normalize();
    g.tube(arc(V(x, -0.04, z), V(x, h * 0.6, z), top), (t) => r * (0.36 - 0.1 * t), (t) => tone(stem, 0.25 + t * 0.5), 4, 8);
    g.lathe(top, axis, [[0.24, -0.02], [0.92, -0.14], [1, -0.06], [0.97, 0.06], [0.8, 0.36], [0.48, 0.6], [0, 0.72]].map(([a, b]) => [a * r, b * r]), (t) => t < 0.2 ? tone(stem, 0.2 + t) : tone(look, 0.2 + t * 0.7), 14);
    for (const [a, e] of [[1.2, 0.5], [2.7, 0.95], [4.2, 0.6], [5.4, 1], [0.1, 1]] as const) if (r > 0.3 || a > 1 && a < 3 || a > 5) { const d = V(Math.cos(a) * Math.sin(e), Math.cos(e) * 0.74, Math.sin(a) * Math.sin(e)); dome(g, top.clone().addScaledVector(d, r * 0.95), d.clone().addScaledVector(axis, 0.3), r * 0.19, () => tone([dots, dots, dots], 1), { n: 1, m: 8, wrap: 1.3, flat: 0.4 }); }
  }
  return g.build();
}

/** Zeegras: lange golvende linten vanaf de bodem. */
export const seagrass = (seed: number) => grassTuft(seed, [0x0d6f74, 0x1fa88f, 0x8be3b4], { n: 5, tall: 1.05, lean: 0.34, wide: 0.1 });

/** Hangende rank met bladen om en om; hangt vanaf de oorsprong omlaag. */
export function vine(length: number, seed: number, flower: Family | null = null) {
  const g = new Sculpt(), r = makeRandom(seed * 9 + 4), n = Math.max(3, Math.round(length * 3.2)), at = (t: number) => V(Math.sin(t * 3 + seed) * 0.12 * t, -length * t, Math.cos(t * 2.2 + seed) * 0.08 * t);
  g.tube(at, (t) => 0.045 - 0.015 * t, (t) => tone(JUNGLE, 0.3 + t * 0.2), Math.max(4, Math.round(length * 2)), 5, (_, t) => 0.02 + 0.34 * t * t);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.6) / n, a = i * 2.4 + r(), p = at(t);
    g.blade(p, V(Math.cos(a), -0.7, Math.sin(a)), V(Math.cos(a) * 0.4, 1, Math.sin(a) * 0.4), 0.3 + r() * 0.08, 0.13, (u) => tone(JUNGLE, 0.4 + u * 0.45), { n: 3, bend: -0.5, taper: 0.1, flat: true, sway: 0.03 + 0.38 * t * t });
  }
  if (flower) daisy(g, at(1), V(0.2, -0.35, 1), 0.22, flower, PAL.gold, 5, 0, 0.36);
  return g.build();
}

/** Zeester met dikke armen. */
export function starfish() {
  const g = new Sculpt(), look: Family = [0xd8562e, 0xff8a3c, 0xffd08a];
  g.blob(V(0, 0.03, 0), [0.16, 0.12, 0.16], (t) => tone(look, 0.3 + t * 0.5), { n: 4, m: 10 });
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + 0.2; g.tube((t) => V(Math.cos(a + t * 0.16) * t * 0.4, 0.05 - t * 0.02, Math.sin(a + t * 0.16) * t * 0.4), (t) => 0.115 * (1 - t * t * 0.72), (t) => tone(look, 0.62 - t * 0.3), 4, 7); }
  return g.build();
}

/** Schelp: een dikke geribbelde waaier. */
export function shell(seed: number) {
  const g = new Sculpt(), look = [PAL.coral, PAL.apricot, PAL.peri][seed % 3], n = 9, at = (a: number, t: number, top: number) => { const e = 0.32 * t * (1 + 0.07 * Math.cos(a * n)); return V(Math.sin(a * 1.15) * e, top * (0.16 * Math.sin(Math.min(1, t * 1.1) * Math.PI * 0.62) * (1 + 0.22 * Math.cos(a * n) * t)) + 0.01, 0.16 - Math.cos(a * 1.15) * e); };
  let last = -1; const m = n * 2 + 1;
  for (let i = 0; i <= 4; i++) { let first = -1; for (let j = 0; j < m; j++) { const a = (j / (m - 1) - 0.5) * 2.1, t = i / 4, p = at(a, t, 1), v = g.vertex(p, V(Math.sin(a) * 0.6, 1, -Math.cos(a) * (t - 0.4)).normalize(), tone(look, 0.95 - t * 0.35 - (j % 2 ? 0 : 0.16))); if (first < 0) first = v; } if (last >= 0) g.strip(last, first, m); last = first; }
  g.blob(V(0, 0.05, 0.17), [0.11, 0.06, 0.05], (t) => tone(look, 0.4 + t * 0.4), { n: 4, m: 8 });
  return g.build();
}

/** Koraal: dikke vingers die vanaf één voet omhoog reiken. */
export function coral(look: Family, seed: number) {
  const g = new Sculpt(), r = makeRandom(seed * 43 + 7);
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4 + seed, el = i ? 0.85 + r() * 0.35 : 1.5, h = i ? 0.55 + r() * 0.3 : 0.95, d = aim(a, el), end = d.clone().multiplyScalar(h);
    g.tube(arc(V(0, -0.05, 0), V(end.x * 0.75, end.y * 0.35, end.z * 0.75), end), (t) => 0.13 - 0.035 * t, (t) => tone(look, 0.12 + t * 0.6), 4, 7, (_, t) => 0.03 * t);
    dome(g, end, d.add(Y), 0.135, (f) => tone(look, 1 - f * 0.35), { n: 3, m: 9, wrap: 2, sway: 0.03 });
  }
  return g.build();
}
