import { Vector3 } from 'three';
import { makeRandom } from '../../core/rng';
import { Sculpt, TAU, V, tone, type Family } from '../sculpt';
import { BARK, DUSKY, JUNGLE, MINT, PALE, PALM, PINE, Y, arc, crown, dome, frond, type Detail, type Pad, type Rows } from './leaf';

/** Bomen, met de voet op y = 0. `q` = 0 geeft de grove uitvoering voor in de verte. Een speler is 2,2 hoog. */

/** Stam die onderaan uitloopt in ronde tenen. */
function trunk(g: Sculpt, path: (t: number) => Vector3, r: number, look: Family, k: { q?: Detail; top?: number; toes?: number; flare?: number; give?: number; turn?: number } = {}) {
  const { q = 1, top = 0.6, toes = 5, flare = 0.9, give = 0.17, turn = 0 } = k;
  g.tube(path, (t, a) => r * ((1 - (1 - top) * t) + flare * Math.exp(-t * 11) * (0.8 + 0.35 * Math.cos((a + turn) * toes))), (t) => tone(look, 0.14 + t * 0.5), q ? 9 : 3, q ? 12 : 6, (_, t) => give * t * t);
}

const NUT: Family = [0x593936, 0x937550, 0xd0ae84], SWING = 0.2;
/** Palm: stam van gestapelde kokers in een luie S, waaierkroon van dikke bladen en drie noten. */
export function palm(height: number, lean: number, seed: number, fruit: Family = NUT, q: Detail = 1) {
  const g = new Sculpt(), r = makeRandom(seed * 31 + 7), at = (t: number) => V(lean * (t * t * 1.25 - 0.25 * Math.sin(t * Math.PI)), height * t, Math.sin(t * 2.6) * height * 0.03), n = q ? Math.round(height * 1.5) : 3, m = q ? 12 : 6;
  for (let i = 0; i < n; i++) {
    const a = at(i / n), b = at((i + 1) / n), r0 = 0.3 - 0.13 * i / n + 0.2 * Math.exp(-i * 1.1), r1 = (0.3 - 0.13 * (i + 1) / n) * 1.16, give = (t: number) => SWING * t * t;
    g.tube((t) => a.clone().lerp(b, t), (t) => r0 + (r1 - r0) * t, (t) => tone(PALE, 0.12 + 0.3 * i / n + t * 0.42), 1, m, (_, t) => give((i + t) / n));
  }
  const o = at(1), low = 5, len = height * 0.3 + 1.15, heart = o.clone().addScaledVector(Y, -1.2);
  for (let i = 0; i < low; i++) frond(g, o, (i + r() * 0.35) / low * TAU, 0.12 + r() * 0.22, len * (0.92 + r() * 0.16), PALM, { q, heart, root: SWING, bend: -1.85, width: 0.23 });
  for (let i = 0; i < 3; i++) frond(g, o.clone().addScaledVector(Y, 0.06), (i + 0.5 + r() * 0.3) / 3 * TAU, 0.85 + r() * 0.2, len * 0.8, PALM, { q, heart, root: SWING, young: 0.2, bend: -1.6, width: 0.24 });
  dome(g, o.clone().addScaledVector(Y, -0.04), Y, 0.2, (f) => tone(PALM, 0.7 - f * 0.4), { n: 2, m: 7, sway: SWING });
  if (q) for (let i = 0; i < 3; i++) g.blob(o.clone().add(V(Math.cos(i * 2.1 + 0.5) * 0.3, -0.34 - (i % 2) * 0.12, Math.sin(i * 2.1 + 0.5) * 0.3)), 0.25, (t) => tone(fruit, 0.1 + t * 0.85), { n: 5, m: 7, sway: SWING * 1.1 });
  return g.build();
}

const SIDE: Rows = [[0, 1, 0.68], [1.1, 4, 0.58], [1.85, 4, 0.5]], SIDE_FAR: Rows = [[0, 1, 0.8], [1.5, 3, 0.62]];
/** Tak van de stam naar het hart van een kroon. */
const branch = (g: Sculpt, from: Vector3, to: Vector3, y: number, r: number, bark: Family) => g.tube(arc(from, V(to.x * 0.6, y, to.z * 0.6), to), (t) => r * (1 - 0.35 * t), (t) => tone(bark, 0.42 + t * 0.2), 4, 7, (_, t) => 0.07 + 0.1 * t);

/** Ronde loofboom: korte gedraaide stam met een grote bol en een kleine ernaast. */
export function roundTree(look: Family, seed: number, q: Detail = 1, { h = 2.3, wide = 1.7, bark = BARK } = {}) {
  const g = new Sculpt(), side = seed % 2 ? 1 : -1, top = V(side * 0.18, h + 1.15, 0), low = V(side * -wide * 0.86, h + 0.42, 0.3), pads: Pad[] = [[top, [wide, wide * 0.86, wide]], [low, [wide * 0.6, wide * 0.52, wide * 0.6]]], span: [number, number] = [h - 0.4, top.y + wide * 0.86];
  trunk(g, arc(V(0, -0.1, 0), V(side * -0.3, h * 0.5, 0), top), 0.27, bark, { q, turn: seed });
  if (q) branch(g, V(side * -0.1, h * 0.55, 0), low, h * 0.7, 0.14, bark);
  crown(g, pads[0], look, { q, seed, span, beside: pads });
  crown(g, pads[1], look, { q, seed: seed + 9, span, heart: top, beside: pads, rows: q ? SIDE : SIDE_FAR });
  return g.build();
}

/** Woudreus: plankwortels, een hoge kale stam en een getrapt bladerdak met lianen. */
export function giant(seed: number, q: Detail = 1) {
  const g = new Sculpt(), r = makeRandom(seed * 41 + 9), fins = 5, turn = r() * TAU, H = 7.4;
  const path = (t: number) => V(Math.sin(t * 2.4 + seed) * 0.35 * t, H * t - 0.1, Math.cos(t * 2 + seed) * 0.3 * t);
  // Plankwortels: hoge vinnen die tot heuphoogte uit de stam lopen
  g.tube(path, (t, a) => 0.62 * (1 - 0.36 * t) + 1.1 * Math.max(0, Math.cos((a + turn) * fins)) ** 1.1 * Math.exp(-t * 9) + 0.2 * Math.exp(-t * 14), (t) => tone(BARK, 0.08 + t * 0.62), q ? 13 : 4, q ? 40 : 10, (_, t) => 0.17 * t * t);
  const top = path(1), span: [number, number] = [H - 1.2, H + 2.5], heart = top.clone().add(V(0, -0.6, 0)), n = q ? 4 : 3, pads: Pad[] = [[top.clone().add(V(0, 0.75, 0)), [2.5, 1.3, 2.5]]];
  for (let i = 0; i < n; i++) { const a = turn + (i + r() * 0.3) / n * TAU, d = 2.5 + r() * 0.5, s = 1.45 + r() * 0.35; pads.push([V(top.x + Math.cos(a) * d, H - 0.35 + (i % 2) * 0.75, top.z + Math.sin(a) * d), [s, s * 0.52, s]]); }
  for (const [i, pad] of pads.entries()) {
    const [p] = pad, out = V(p.x - top.x, 0, p.z - top.z).normalize();
    crown(g, pad, JUNGLE, { q, seed: seed + i * 3, span, heart, beside: pads, rows: q ? (i ? [[0, 1, 0.74], [1.1, 5, 0.56]] : [[0, 1, 0.68], [0.95, 5, 0.58], [1.6, 7, 0.46]]) : i ? [[0.2, 1, 1.05]] : [[0, 1, 0.8], [1.25, 5, 0.6]] });
    if (!q || !i) continue;
    branch(g, path(0.62), p, H * 0.7, 0.26, BARK);
    if (i > 3) continue;
    // Liaan met bladeren om en om
    const from = p.clone().addScaledVector(out, 0.5), end = from.clone().addScaledVector(out, 0.15).addScaledVector(Y, -2 - r() * 1.4), hang = arc(from, V(end.x, from.y - 0.8, end.z), end);
    g.tube(hang, () => 0.055, () => tone(JUNGLE, 0.36), 4, 5, (_, t) => 0.17 + 0.35 * t);
    for (let k = 0; k < 6; k++) for (const face of [1, -1]) {
      const t = 0.34 + k * 0.13, s = k % 2 ? 1 : -1;
      g.blade(hang(t), V(s * 0.9, -0.75, 0.25), V(s * 0.3, 0.5, 1).multiplyScalar(face), 0.5 - k * 0.025, 0.17, (u) => tone(JUNGLE, 0.36 + u * 0.5), { n: 4, bend: -0.5 * face, sway: 0.17 + 0.35 * t, flat: true, taper: -0.4, round: 0.75 });
    }
  }
  return g.build();
}

/** Den: scheve stapel rokken met golvende zoom; de lichte schouder van elke rok komt net onder de vorige uit. */
export function pine(height: number, seed: number, look: Family = PINE, q: Detail = 1) {
  const g = new Sculpt(), r = makeRandom(seed * 23 + 1), tiers = q ? 4 : 3, lean = (seed % 2 ? 1 : -1) * 0.5, at = (y: number) => V(lean * (y / height) ** 2, y, 0), foot = height * 0.15;
  trunk(g, (t) => at(t * height * 0.4 - 0.1), 0.2 + height * 0.012, BARK, { q, flare: 0.7, give: 0.02 });
  for (let i = 0; i < tiers; i++) {
    const k = i / (tiers - 1), R = height * (0.3 - 0.155 * k), H = R * (1.35 + 0.35 * k), rim = foot + (height - foot - H) * k ** 0.92, sway = 0.03 + 0.15 * k, waves = 7 - i, m = q ? waves * 6 : 7, w0 = r() * TAU, hue = (r() - 0.5) * 0.05;
    const skirt = (rows: number[], swell: number, ink: (f: number, y: number) => number, wave: number, down = false) => {
      let last = -1;
      for (const f of rows) {
        const edge = f === rows[rows.length - 1] ? wave : 0; let first = -1;
        for (let j = 0; j < (f ? m : 1); j++) {
          const a = j / m * TAU, w = edge * Math.sin(a * waves + w0), c = at(rim + H * (1 - f) * (down ? 0.3 : 1)), rad = (R * f ** 1.2 + swell) * (1 + w * 0.6), p = V(c.x + Math.cos(a) * rad, c.y + (down ? -0.02 : swell) - w * H * 0.5, c.z + Math.sin(a) * rad);
          const v = g.vertex(p, down ? V(0, -1, 0) : V(Math.cos(a), f ? 0.62 : 3, Math.sin(a)).normalize(), tone(look, ink(f, (p.y - foot) / (height - foot)) + hue), sway); if (first < 0) first = v;
        }
        if (last >= 0) { if (rows[0] || f !== rows[1]) g.strip(last, first, m, true); else for (let j = 0; j < m; j++) g.triangle(last, first + j, first + (j + 1) % m); }
        last = first;
      }
    };
    skirt(q ? [0, 0.5, 1] : [0, 1], 0, (f, y) => 0.1 + y * 0.34 - f * 0.06, q ? 0.14 : 0);
    skirt(q ? [0, 0.34, 0.68] : [0, 0.62], 0.05, (f, y) => 0.5 + y * 0.4 - f * 0.05, q ? 0.2 : 0);
    skirt([0, 0.98], 0, () => 0.02, q ? 0.14 : 0, true);
  }
  return g.build();
}

/** Parasolden: kale kromme stam met een paar platte kussens in de lucht, voor op een rotsrand. */
export function parasol(seed: number, q: Detail = 1, look: Family = PINE) {
  const g = new Sculpt(), side = seed % 2 ? 1 : -1, top = V(side * 1.1, 4.3, 0.1), path = arc(V(0, -0.1, 0), V(-side * 0.5, 2.6, 0), top), span: [number, number] = [2.9, 5.3], heart = V(side * 0.6, 3, 0);
  const pads = ([[0.5, 4.5, 0, 1.75], [-1.15, 3.7, 0.5, 1.15], [1.9, 3.5, -0.4, 0.95]] as const).map(([x, y, z, s]): Pad => [V(side * x, y, z), [s, s * 0.42, s]]);
  trunk(g, path, 0.27, BARK, { q, top: 0.55 });
  for (const [i, pad] of pads.entries()) {
    if (i && q) branch(g, path(0.55), pad[0], 3, 0.13, BARK);
    crown(g, pad, look, { q, seed: seed + i, span, heart, beside: pads, rows: q ? [[0, 1, 0.8], [1.15, 6, 0.55]] : [[0, 1, 0.9], [1.2, 4, 0.6]] });
  }
  return g.build();
}

/** Mangrove: boogt op steltwortels boven het ondiepe water. */
export function mangrove(seed: number, q: Detail = 1) {
  const g = new Sculpt(), r = makeRandom(seed * 19 + 4), n = q ? 7 : 4, knee = V(0, 1.35, 0), top = V(0.3, 3.1, 0.1), span: [number, number] = [2.2, 4.6];
  for (let i = 0; i < n; i++) {
    const a = (i + r() * 0.4) / n * TAU, d = 0.95 + r() * 0.45, foot = V(Math.cos(a) * d, -0.55, Math.sin(a) * d);
    g.tube(arc(foot, V(Math.cos(a) * d * 0.95, 0.95 + r() * 0.3, Math.sin(a) * d * 0.95), knee), (t) => 0.085 + 0.09 * t, (t) => tone(BARK, 0.1 + t * 0.5), q ? 6 : 2, q ? 7 : 4);
  }
  g.tube(arc(knee, V(-0.15, 2, 0), top), (t) => 0.27 - 0.08 * t, (t) => tone(BARK, 0.5 + t * 0.2), q ? 4 : 1, q ? 9 : 5, (_, t) => 0.17 * t);
  const pads: Pad[] = [[top.clone().add(V(0, 0.35, 0)), [1.75, 1.05, 1.6]], [V(-1.4, 2.75, 0.4), [0.95, 0.72, 0.95]]];
  for (const [i, pad] of pads.entries()) crown(g, pad, MINT, { q, seed: seed + i * 5, span, beside: pads, rows: i ? (q ? SIDE : SIDE_FAR) : undefined });
  return g.build();
}

export const BLOSSOM: Family = [0x3f7f4b, 0x74b777, 0xb4dfae], CORAL: Family = [0xc14133, 0xf0705f, 0xfbd3ca];
/** Bloesemboom met donkere, gedraaide stam. `shape` 0 is rond, 1 waait breed uit naar één kant. */
export function blossom(look: Family, seed: number, shape: 0 | 1 = 0, q: Detail = 1) {
  const g = new Sculpt(), span: [number, number] = [1.9, shape ? 4.7 : 5], fork = V(shape ? 0.35 : 0.05, 1.45, 0), heart = V(shape ? 0.5 : 0, 2.9, 0);
  trunk(g, arc(V(0, -0.1, 0), V(-0.28, 0.8, 0.05), q ? fork : fork.clone().setY(3)), 0.3, DUSKY, { q, top: 0.75, give: 0.07, flare: 0.75, turn: seed });
  const pads = (shape ? [[0.7, 3.5, 0, 1.45, 0.72], [2.05, 2.75, 0.35, 1.05, 0.68], [-0.95, 2.95, 0.2, 1.05, 0.72], [0.5, 2.75, -1.1, 0.95, 0.7]] : [[0.05, 3.75, 0, 1.4, 0.82], [1.2, 2.85, 0.35, 1.05, 0.8], [-1.2, 2.95, 0.25, 1.12, 0.8], [0.1, 2.75, -1.15, 1, 0.78]]).map(([x, y, z, s, f]): Pad => [V(x, y, z), [s, s * f, s]]);
  for (const [i, pad] of pads.entries()) {
    if (q) branch(g, fork.clone().addScaledVector(Y, -0.15), pad[0], 1.9, 0.17, DUSKY);
    crown(g, pad, look, { q, seed: seed + i * 7, span, heart, beside: pads, cap: i ? 0.5 : 1.3, rows: i ? (q ? SIDE : SIDE_FAR) : undefined });
  }
  return g.build();
}

/** Reuzenpaddenstoel: dikke steel, bolle hoed met grote ingelegde stippen en een lichte onderkant. */
export function toadstool(height: number, lean: number, look: Family, dots: number, q: Detail = 1) {
  const g = new Sculpt(), top = V(lean, height, 0), R = height * 0.42 + 0.25, STEM: Family = [0x83a9c8, 0xe5eff7, 0xffffff];
  g.tube(arc(V(0, -0.1, 0), V(lean * 0.1, height * 0.6, 0), top), (t) => R * (0.24 + 0.12 * Math.exp(-t * 6) + 0.04 * t), (t) => tone(STEM, 0.15 + t * 0.5), q ? 7 : 2, q ? 12 : 6, (_, t) => 0.09 * t * t);
  const axis = V(lean * 0.12, 1, 0.04).normalize(), m = q ? 20 : 9, cap: [number, number][] = q ? [[0.93, -0.13], [1, -0.08], [0.99, 0.02], [0.86, 0.26], [0.62, 0.52], [0.34, 0.68], [0, 0.74]] : [[0.93, -0.12], [1, 0], [0.6, 0.53], [0, 0.74]];
  g.lathe(top, axis, cap.map(([a, b]) => [a * R, b * R]), (t) => tone(look, 0.12 + t * 0.8), m, () => 1, 0.09);
  // Lamellen: licht en gegolfd, zodat de hoed ook van onderen een onderkant heeft
  g.lathe(top, axis, [[0.22 * R, -0.02 * R], [0.55 * R, -0.03 * R], [0.93 * R, -0.13 * R]], (t) => tone(STEM, 0.08 + t * 0.35), m, () => 1, 0.09);
  if (q) for (const [a, f, s] of [[0.4, 0.38, 0.2], [2.3, 0.72, 0.17], [3.6, 0.3, 0.14], [4.7, 0.8, 0.2], [5.7, 0.86, 0.13], [1.4, 0.95, 0.15]] as const) {
    const [x, y, z] = [Math.cos(a), 0, Math.sin(a)], e = f * 1.35, d = V(x * Math.sin(e), Math.cos(e) * 0.78, z * Math.sin(e)), nr = V(x * Math.sin(e) * 0.78, Math.cos(e), z * Math.sin(e)).normalize().addScaledVector(V(lean * 0.12, y, 0), 1).normalize();
    dome(g, top.clone().addScaledVector(d, R * 0.965), nr, R * s, () => tone(STEM, 0.9).lerp(tone([dots, dots, dots], 1), 0.35), { n: 2, m: 10, wrap: 1.4, sway: 0.09, flat: 0.34 });
  }
  return g.build();
}
