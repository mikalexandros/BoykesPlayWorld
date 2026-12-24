import { BufferGeometry, Color, Float32BufferAttribute } from 'three';
import { makeRandom } from '../../core/rng';
import { merge } from '../geo';
import { gloss } from '../materials';
import { PAL } from '../palette';
import { blend, blossom, curl, GOLD, lathe, letters, LIT, orb, petal, put, ring, scallop, skin, TAU, tube, type V3 } from './craft';

const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const GOLDS = [PAL.gold[0], PAL.gold[1], PAL.gold[2]] as const;

export interface GateOptions { R: number; fat: number; word: string; letter: number; past?: number; turns?: number; r0?: number; r1?: number; shells: number; tones: readonly number[]; face: readonly number[]; shade: readonly number[]; shell: readonly number[]; vine: [from: number, to: number, count: number][]; petals: readonly (readonly number[])[]; seed: number }
export interface Gate { body: BufferGeometry; vine: BufferGeometry; /** Midden van de ring boven de grond. */ mid: number; /** Lichtpunten in de ogen van de krullen. */ eyes: V3[] }

/** Maanpoort: één vloeiende hoefijzerboog van parelmoer die onderaan in twee slakkenhuizen uitkrult. */
export function moonGate(o: GateOptions): Gate {
  const { R, fat } = o, half = curl(R, o.past ?? 0.16, o.turns ?? 1.3, o.r0 ?? R * 0.36, o.r1 ?? R * 0.075, 66);
  const thick = (s: number) => fat * (0.9 + 0.22 * ss(0, 0.5, s) - 0.78 * ss(0.55, 1, s));
  const low = Math.min(...half.map(([, y], i) => y - thick(i / 66))), lift = -low - 0.08, mid = lift - R;
  const path: V3[] = [...half.slice(1).reverse().map(([x, y]) => [-x, y + lift, 0] as V3), ...half.map(([x, y]) => [x, y + lift, 0] as V3)];
  const n = path.length - 1, far = (t: number) => Math.abs(2 * t - 1), rad = (t: number) => thick(far(t));
  // Punt op de huid van de boog: hoek 0 = binnenkant, 0,5 = buitenkant, 0,75 = voorkant.
  const on = (t: number, ang: number, out = 0) => {
    const i = Math.min(n - 1, Math.max(1, Math.round(t * n))), [ax, ay] = path[i - 1], [bx, by] = path[i + 1], L = Math.hypot(bx - ax, by - ay), nx = (by - ay) / L, ny = -(bx - ax) / L, r = rad(t) + out;
    return { p: [path[i][0] + nx * Math.cos(ang * TAU) * r, path[i][1] + ny * Math.cos(ang * TAU) * r, -Math.sin(ang * TAU) * r] as V3, turn: Math.atan2(-ny, -nx) - Math.PI / 2 };
  };
  const pearl = new Color(PAL.pearl), c = new Color();
  const body = [tube(path, rad, (u, t) => {
    const front = Math.max(0, -Math.sin(u * TAU)), s = far(t);
    c.copy(blend(o.tones, s * 1.02)); c.lerp(pearl, ss(0.86, 0.94, front) * (1 - ss(0.75, 1, s) * 0.5));
    return c.multiplyScalar(0.94 + 0.08 * ss(-1, 1, Math.cos(u * TAU + Math.PI)));
  }, { sides: 20, cap: 4 })];
  const line = (ang: number, r: number, from = 0.02) => body.push(tube(Array.from({ length: 96 }, (_, i) => on(from + (1 - 2 * from) * i / 95, ang).p), (t) => r * (1 - 0.55 * far(t)), GOLDS, { sides: 5, kind: GOLD, cap: 1 }));
  line(0.672, fat * 0.07); line(0.828, fat * 0.07); line(0.5, fat * 0.06, 0.3);
  // Parels, groot bovenin en steeds kleiner richting de krul
  const total = curlLength(path) / 2;
  for (const s of [-1, 1]) for (let d = s < 0 ? 0 : fat * 0.62, k = 0; d < total * 0.86; k++) {
    const q = d / total, size = fat * (0.24 - 0.17 * q) * (k % 3 ? 0.74 : 1.12), { p } = on(0.5 + s * q / 2, 0.75, -size * 0.25);
    body.push(orb(k % 3 ? [PAL.shell, PAL.pearl, 0xffffff] : o.shell, { n: k % 3 ? 4 : 6, p, s: [size, size, size * 0.9] }));
    d += size * 2.5;
  }
  // Schelpen waaieren langs de buitenrand uit; de grootste flankeren het woord
  const span = lettersAngle(o.word, R + fat, o.letter) / 2 + 0.16, top = R * TAU;
  let a = span;
  for (let k = 0; k < o.shells; k++) {
    const size = fat * (1.42 - k * 0.16); a += size * 0.62 / R;
    for (const s of [-1, 1]) {
      const q = a / TAU * top / total, { p, turn } = on(0.5 + s * q / 2, 0.5, -size * 0.16);
      body.push(scallop(size * (s < 0 ? 1.05 : 0.97), [PAL.pearl, o.shell[2], o.shell[1]], [o.shell[1], o.shell[2]], { ribs: 7, seg: fat > 0.6 ? 28 : 21, rows: fat > 0.6 ? 5 : 4, p: [p[0], p[1], 0.1 - k * 0.02], r: [-0.12, 0, turn + s * 0.1] }));
      const m = on(0.5 + s * (q + size * 0.58 / R / TAU * top / total) / 2, 0.5, size * 0.05);
      body.push(orb([PAL.shell, 0xffffff], { n: 6, p: m.p, s: size * 0.13 }));
    }
    a += size * 0.62 / R;
  }
  const eyes: V3[] = [path[0], path[n]].map(([x, y]) => [x, y, fat * 0.12]);
  for (const p of eyes) body.push(orb([o.shell[0], o.shell[1], o.shell[2]], { n: 10, p, s: fat * 0.4, kind: LIT * 0.85 }), ring(fat * 0.4, fat * 0.075, GOLDS, { p, r: [Math.PI / 2, 0, 0], seg: 20, sides: 7, kind: GOLD }));
  body.push(put(letters(o.word, R + fat + o.letter * 0.1, o.letter, o.face, o.shade), { p: [0, mid, fat * 0.22] }));
  return { body: merge(body), vine: vine(o, on), mid, eyes };
}
const curlLength = (p: V3[]) => p.reduce((s, q, i) => (i ? s + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0);
const lettersAngle = (word: string, R: number, size: number) => word.length * 0.8 * size / R;

/** Bloesemrank die langs één kant omhoog klimt: dik en vol onderaan, ijl aan het eind. */
function vine(o: GateOptions, on: (t: number, ang: number, out?: number) => { p: V3 }) {
  const r = makeRandom(o.seed), parts: BufferGeometry[] = [];
  for (const [from, to, count] of o.vine) {
    parts.push(tube(Array.from({ length: 64 }, (_, i) => on(from + (to - from) * i / 63, 0.62 + 0.07 * Math.sin(i * 0.3), 0.02).p), (t) => o.fat * (0.09 - 0.06 * t), [PAL.moss[0], PAL.leaf[1], PAL.moss[1]], { sides: 6, kind: 0 }));
    for (let i = 0; i < count; i++) {
      const k = (i + r() * 0.7) / count, big = (1 - k * 0.62) * o.fat, t = from + (to - from) * k, ang = 0.5 + r() * 0.36, { p } = on(t, ang, big * 0.05), yaw = (r() - 0.5) * 1.3;
      // Kussens van blad met daarop een bloem of knop
      for (let j = 0; j < 5; j++) parts.push(petal(big * (0.55 + r() * 0.35), big * 0.22, [PAL.leaf[0], PAL.leaf[1], PAL.moss[2]], { n: 4, thick: big * 0.07, droop: big * 0.22, lift: big * 0.2, kind: 0.02, p, r: [0.7 + r() * 0.5, r() * TAU, (r() - 0.5) * 0.9] }));
      if (i % 4 === 3) for (let j = 0; j < 3; j++) parts.push(orb([o.petals[0][0], o.petals[0][1], PAL.pearl], { n: 4, p: [p[0] + (r() - 0.5) * big * 0.5, p[1] + (r() - 0.5) * big * 0.5, p[2] + big * (0.18 + r() * 0.12)], s: big * (0.09 + r() * 0.06), kind: 0.02 }));
      else parts.push(blossom(big * (0.42 + r() * 0.24), o.petals[i % o.petals.length], [PAL.gold[1], PAL.gold[2]], { p: [p[0], p[1], p[2] + big * 0.14], r: [1.15 + (r() - 0.5) * 0.5, yaw, 0], sway: 0.02 }));
    }
  }
  return merge(parts);
}

/** Ronde treden van porselein, elk net een andere tint, met een gouden bies. */
export function steps(list: [x: number, y: number, z: number, r: number, tones: readonly number[]][]) {
  return merge(list.flatMap(([x, y, z, r, tones]) => [
    lathe([[r * 0.96, -1.1], [r * 1.0, -0.3], [r * 1.02, -0.12], [r * 0.97, 0], [r * 0.8, 0.02], [0, 0.04]], tones, { seg: 48, rows: 9, p: [x, y, z] }),
    ring(r * 0.84, 0.045, GOLDS, { seg: 48, sides: 5, squash: 0.6, kind: GOLD, p: [x, y + 0.03, z] }),
  ]));
}

/** Fontein: golvend bekken, kelk met schulprand en een enorme open schelp als troonhemel. */
export function fountain(): BufferGeometry {
  const parts = [
    lathe([[2.35, -0.6], [2.5, 0], [2.85, 0.28], [2.98, 0.62], [2.88, 0.86], [2.68, 0.84], [2.56, 0.62], [2.3, 0.42], [0, 0.4]], [PAL.rose[0], PAL.coral[1], PAL.coral[2], PAL.pearl, PAL.mint[2], PAL.lagoon[1]], { seg: 80, rows: 20, lobes: 16, depth: 0.045, ribs: (v) => ss(0, 0.2, v) * (1 - ss(0.55, 0.75, v)) }),
    ring(2.62, 0.05, GOLDS, { seg: 64, sides: 7, kind: GOLD, p: [0, 0.8, 0] }),
    lathe([[1.15, 0.3], [0.85, 0.55], [0.5, 1.0], [0.46, 1.3], [0.9, 1.52], [1.55, 1.74], [1.9, 2.02], [1.92, 2.16], [1.74, 2.14], [1.4, 1.98], [0, 1.94]], [PAL.rose[1], PAL.rose[2], PAL.pearl, PAL.coral[2], PAL.coral[1], PAL.pearl, PAL.mint[2]], { seg: 70, rows: 26, lobes: 14, depth: 0.09, ribs: (v) => ss(0.4, 0.6, v) * (1 - ss(0.75, 0.9, v)) }),
    ring(0.5, 0.09, GOLDS, { seg: 28, sides: 8, kind: GOLD, p: [0, 1.16, 0] }),
    scallop(3.35, [PAL.shell, PAL.rose[2], PAL.orchid[1], PAL.lilac[0], PAL.orchid[1]], [PAL.orchid[1], PAL.rose[1], PAL.coral[1]], { ribs: 11, seg: 88, rows: 9, bowl: 0.42, p: [0, 1.75, -1.15], r: [-0.2, 0, 0] }),
  ];
  // Parels op de schulprand, om en om groot en klein
  for (let i = 0; i < 16; i++) { const a = (i + 0.5) / 16 * TAU, s = i % 2 ? 0.1 : 0.15; parts.push(orb([PAL.shell, 0xffffff], { n: 7, p: [Math.cos(a) * 2.79, 0.92, Math.sin(a) * 2.79], s })); }
  return merge(parts);
}

/** Waterspiegels en gordijn, met uv zoals `fountainWater` verwacht. */
export function fountainSheets(): BufferGeometry {
  const seg = 72, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const sheet = (rows: [r: number, y: number, v: number][]) => {
    const start = pos.length / 3;
    for (const [r, y, v] of rows) for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, q = v >= 2 ? 1 + 0.035 * Math.cos(a * 14) : 1; pos.push(Math.cos(a) * r * q, y, Math.sin(a) * r * q); uv.push(i / seg, v); }
    for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < seg; i++) { const a = start + j * (seg + 1) + i, b = a + seg + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  };
  sheet([[1.75, 0.68, 0], [2.2, 0.68, 0.5], [2.6, 0.68, 1]]); sheet([[0, 2.08, 0.1], [0.9, 2.08, 0.5], [1.76, 2.08, 1]]);
  sheet([[1.80, 2.13, 2], [1.93, 2.08, 2.12], [2.02, 1.75, 2.35], [2.08, 1.3, 2.65], [2.12, 0.62, 3]]);
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}

/** Goud zoals je het zou schilderen: een lichte hemel, een donkere horizon en een warme vloer die erin weerspiegelen. Dag en nacht even begeerlijk. `sway` zegt wat goud is; de rest is glanzend blad. */
export const GILDED = (() => {
  const m = gloss(0.45, 0, { rim: 0.3, attributesGLSL: { vertex: 'attribute float sway; varying float vGold;', assign: 'vGold = sway;', fragment: 'varying float vGold;' } }), base = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    base.call(m, s, r);
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `if (vGold > .5) {
      vec3 gn = normalize(vWN), gv = normalize(cameraPosition - vWP); gn *= sign(dot(gn, gv) + 1e-4); float h = reflect(-gv, gn).y + .05*sin(gn.x*4.), edge = 1. - dot(gn, gv);
      vec3 au = mix(vec3(.60,.22,.02), vec3(1.,.57,.05), smoothstep(-.95, -.25, h)); au = mix(au, vec3(.66,.25,.02), smoothstep(-.20, -.04, h)); au = mix(au, vec3(1.,.70,.09), smoothstep(-.02, .10, h)); au = mix(au, vec3(1.,.90,.42), smoothstep(.45, .85, h));
      au *= .62 + .5*diffuseColor.rgb/max(.2, diffuseColor.r); au += vec3(1.,.55,.16)*edge*edge*edge*.5;
      outgoingLight = au*(.9 + .1*sunK) + vec3(1.,.96,.80)*(smoothstep(.90,.99, dot(gn, normalize(gv + vec3(-.5,.8,.45))))*.25 + smoothstep(.984,.990, dot(gn, normalize(gv + vec3(-.5,.8,.45))))*1.1); }
      #include <opaque_fragment>`);
  };
  return m;
})();
/** De gouden kokosnoot: een echte kokosnoot met drie brede ribben, drie ogen en een kroon van dik blad, maar dan van goud. */
export function goldenCoconut(): BufferGeometry {
  const c = new Color(), hi = new Color(PAL.gold[2]), H = 1.17, W = 1.12;
  const shape = (u: number, v: number): V3 => { const a = u * TAU, b = v * Math.PI, r = W * Math.sin(b) ** 0.9 * (1 + 0.09 * Math.cos(b)) * (1 + 0.05 * Math.cos(3 * (a - TAU / 4)) * Math.sin(b)); return [Math.cos(a) * r, H - Math.cos(b) * H, Math.sin(a) * r]; };
  const parts = [skin(66, 30, shape, (u, v) => c.set(0xffb21a).lerp(hi, 0.12 + 0.3 * v + 0.22 * Math.max(0, Math.cos(3 * (u - 0.25) * TAU)) ** 2), { kind: GOLD })];
  for (const [x, y, r] of [[-0.38, 1.5, 0.2], [0.38, 1.5, 0.2], [0, 0.98, 0.27]]) {
    const z = Math.sqrt(1 - (x / W) ** 2 - ((y - H) / H) ** 2) * W * 1.03, turn: V3 = [-(y - H) / H * 0.85, Math.atan2(x, z), 0];
    parts.push(put(merge([ring(r, r * 0.26, GOLDS, { r: [Math.PI / 2, 0, 0], seg: 26, sides: 8, kind: GOLD }), orb([0x4a1d0c, 0x6e3013], { n: 9, s: [r, r, 0.07] })]), { p: [x, y, z], r: turn }));
  }
  for (let i = 0; i < 9; i++) { const up = i > 5; parts.push(petal(up ? 0.95 : 1.5 - i % 2 * 0.2, up ? 0.24 : 0.36, [PAL.leaf[0], PAL.leaf[1], PAL.moss[2]], { n: 8, thick: 0.1, lift: up ? 1 : 0.85, droop: up ? 0.12 : 1.1, rib: 0.06, peak: 1.25, p: [0, H * 2 - 0.12, 0], r: [0, (up ? i / 3 + 0.12 : i / 6 + 0.083) * TAU, 0] })); }
  parts.push(orb(GOLDS, { n: 9, p: [0, H * 2 + 0.06, 0], s: [0.26, 0.2, 0.26], kind: GOLD }));
  return merge(parts);
}

/** Bloemenborder: losse bloesems en blad op de grond, op meegegeven plekken met hoogte. */
export function flowerDrift(spots: V3[], petals: readonly (readonly number[])[], seed: number): BufferGeometry {
  const r = makeRandom(seed);
  return merge(spots.flatMap(([x, y, z], i) => {
    const s = 0.75 + r() * 0.6, yaw = r() * TAU, parts = Array.from({ length: 4 }, (_, j) => petal(0.42 * s, 0.13 * s, [PAL.leaf[0], PAL.leaf[1], PAL.moss[2]], { n: 4, thick: 0.03, lift: 0.26 * s, droop: 0.12, kind: 0.03, r: [0, yaw + j * 1.6, 0], p: [x, y, z] }));
    parts.push(blossom(0.26 * s, petals[i % petals.length], [PAL.gold[1], PAL.gold[2]], { p: [x, y + 0.24 * s, z], r: [0.35 + r() * 0.4, yaw * 0.2, 0], sway: 0.04 }));
    return parts;
  }));
}
