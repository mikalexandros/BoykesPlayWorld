import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, DoubleSide, Euler, Float32BufferAttribute, Matrix4, Quaternion, Vector3 } from 'three';
import { merge } from '../geo';
import { gloss } from '../materials';

/** Draaischijf en boetseertafel voor de pronkstukken: ronde huiden, buizen, schelpen, bloembladen en krullen. */
export type V3 = [number, number, number];
export const TAU = Math.PI * 2;

/** Soort oppervlak, opgeslagen in het `sway`-kanaal van PORCELAIN: één materiaal voor porselein, goud en lichtgevend glas. */
export const GOLD = 1, LIT = 2;

/** Geglazuurd porselein; lichte tinten krijgen een parelmoeren weerschijn. */
export const PORCELAIN = (() => {
  const m = gloss(0.27, 0, {
    rim: 0.24,
    attributesGLSL: { vertex: 'attribute float sway; varying float vKind;', assign: 'vKind = sway;', fragment: 'varying float vKind;' },
    colorGLSL: /* glsl */ `
      float gold = clamp(vKind,0.,1.)*step(vKind,1.5), lit = smoothstep(1.5,2.,vKind);
      vec3 vd = normalize(cameraPosition - vWP);
      float pearl = smoothstep(.50,.82, min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b)))*(1.-gold)*(1.-lit);
      float veil = dot(normalize(vWN), vd)*1.15 + fbm(vWP.xy*.55+vWP.z*.3)*.9;
      vec3 ir = .5+.5*cos(6.2832*(veil + vec3(.02,.36,.68)));
      diffuseColor.rgb *= mix(vec3(1.), vec3(.79,.76,.80)+vec3(.27,.27,.26)*ir, pearl);
      // Volle glazuurkleur: verzadigd en iets dieper, want de hemelspiegeling maakt alles lichter
      float lum = dot(diffuseColor.rgb, vec3(.3,.59,.11));
      diffuseColor.rgb = max(vec3(0.), mix(vec3(lum), diffuseColor.rgb, 1.32 - .32*pearl)) * mix(.86, .97, pearl);
      diffuseColor.rgb *= .97 + .06*fbm(vWP.xz*1.3+vWP.y);`,
  });
  m.side = DoubleSide;
  const base = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    base.call(m, s, r);
    s.fragmentShader = s.fragmentShader
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = gold*.88; roughnessFactor = mix(roughnessFactor, .26, gold);')
      .replace('#include <opaque_fragment>', `if(gold>.01){ // Goud als geschilderd: amberen schaduw, warm hart, zachte vlek plus fel glimlichtje en een lichte rand
          vec3 gn=normalize(vWN), gv=normalize(cameraPosition-vWP); gn*=sign(dot(gn,gv)+1e-4); float nv=dot(gn,gv), up=gn.y*.5+.5, hs=dot(gn,normalize(gv+vec3(-.44,.78,.44)));
          vec3 au=mix(vec3(.40,.10,.02),vec3(.84,.46,.02),smoothstep(.10,.50,up)); au=mix(au,vec3(1.,.76,.17),smoothstep(.46,.82,up)); au*=mix(.62,1.,smoothstep(.05,.62,nv));
          au+=vec3(1.,.58,.28)*pow(1.-nv,3.)*.5;
          outgoingLight=mix(outgoingLight, au*(.60+.55*diffuseColor.rgb/max(.2,diffuseColor.r)), gold*.96)+gold*vec3(1.,.90,.58)*(smoothstep(.80,.985,hs)*.30+smoothstep(.978,.988,hs)*1.3); }
        outgoingLight += diffuseColor.rgb*lit*.8;
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'porselein';
  return m;
})();

const tmp = new Color(), tmp2 = new Color(), cache = new Map<number, Color>();
const col = (h: number) => cache.get(h) ?? cache.set(h, new Color(h)).get(h)!;
/** Kleur uit een verloop van tinten; `t` van 0 tot 1. Hergebruikt één object. */
export const blend = (stops: readonly number[], t: number) => {
  const f = Math.min(1, Math.max(0, t)) * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(f));
  return stops.length < 2 ? tmp.copy(col(stops[0])) : tmp.lerpColors(col(stops[i]), tmp2.copy(col(stops[i + 1])), f - i);
};
type Paint = (u: number, v: number) => Color;
interface Place { p?: V3; r?: V3; s?: V3 | number }

/** Zet een onderdeel op zijn plek; spiegelen met een negatieve schaal mag. */
export function put(g: BufferGeometry, { p = [0, 0, 0], r = [0, 0, 0], s = 1 }: Place): BufferGeometry {
  const k = typeof s === 'number' ? [s, s, s] : s;
  g.applyMatrix4(new Matrix4().compose(new Vector3(...p), new Quaternion().setFromEuler(new Euler(...r)), new Vector3(...k)));
  if (k[0] * k[1] * k[2] < 0) turn(g);
  return g;
}
function turn(g: BufferGeometry) {
  const i = g.index!;
  for (let k = 0; k < i.count; k += 3) { const a = i.getX(k); i.setX(k, i.getX(k + 1)); i.setX(k + 1, a); }
}

interface SkinOptions extends Place { kind?: number; wrap?: boolean; open?: boolean }
/** Gladde huid over een (u,v)-rooster. `wrap` sluit u, zodat er geen naad in de normalen zit. */
export function skin(nu: number, nv: number, at: (u: number, v: number) => V3, paint: Paint, o: SkinOptions = {}): BufferGeometry {
  const wrap = o.wrap ?? true, w = wrap ? nu : nu + 1, pos: number[] = [], c: number[] = [], idx: number[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i < w; i++) { pos.push(...at(i / nu, j / nv)); paint(i / nu, j / nv).toArray(c, c.length); }
  let vol = 0, cx = 0, cy = 0, cz = 0;
  for (let k = 0; k < pos.length; k += 3) { cx += pos[k]; cy += pos[k + 1]; cz += pos[k + 2]; }
  cx /= pos.length / 3; cy /= pos.length / 3; cz /= pos.length / 3;
  const tri = (a: number, b: number, d: number) => {
    idx.push(a, b, d);
    const [ax, ay, az, bx, by, bz, dx, dy, dz] = [a, b, d].flatMap((q) => [pos[q * 3] - cx, pos[q * 3 + 1] - cy, pos[q * 3 + 2] - cz]);
    vol += ax * (by * dz - bz * dy) + ay * (bz * dx - bx * dz) + az * (bx * dy - by * dx);
  };
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * w + i, b = j * w + (i + 1) % w; tri(a, a + w, b); tri(b, a + w, b + w);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  if (vol < 0) turn(g);
  g.computeVertexNormals();
  // Polen: alle samenvallende punten delen één normaal.
  const n = g.attributes.normal as BufferAttribute, v = new Vector3(), q = new Vector3();
  for (const j of [0, nv]) {
    const s = j * w * 3;
    if (Math.abs(pos[s] - pos[s + 3]) + Math.abs(pos[s + 1] - pos[s + 4]) + Math.abs(pos[s + 2] - pos[s + 5]) > 1e-4) continue;
    v.set(0, 0, 0); for (let i = 0; i < w; i++) v.add(q.fromBufferAttribute(n, j * w + i));
    v.normalize(); for (let i = 0; i < w; i++) n.setXYZ(j * w + i, v.x, v.y, v.z);
  }
  g.setAttribute('color', new Float32BufferAttribute(c, 3));
  g.setAttribute('sway', new BufferAttribute(new Float32Array(pos.length / 3).fill(o.kind ?? 0), 1));
  return put(g, o);
}

/** Zachte bol of kiezel, met kleurverloop van onder naar boven. */
export const orb = (stops: readonly number[], o: SkinOptions & { n?: number; lump?: number } = {}) => {
  const n = o.n ?? 12, k = o.lump ?? 0;
  return skin(Math.round(n * 1.5), n, (u, v) => {
    const a = u * TAU, b = v * Math.PI, r = 1 + k * (Math.sin(a * 2 + b * 2) * 0.5 + Math.sin(a * 3 - b) * 0.3);
    return [Math.sin(b) * Math.cos(a) * r, -Math.cos(b), Math.sin(b) * Math.sin(a) * r];
  }, (_, v) => blend(stops, (1 - Math.cos(v * Math.PI)) / 2), o);
};

/** Draaiwerk: een glad gebogen profiel rond de y-as, met optionele lobben (schulprand). */
export function lathe(profile: [number, number][], stops: readonly number[], o: SkinOptions & { seg?: number; rows?: number; lobes?: number; depth?: number; ribs?: (v: number) => number } = {}) {
  const c = new CatmullRomCurve3(profile.map(([x, y]) => new Vector3(x, y, 0)), false, 'centripetal'), rows = o.rows ?? profile.length * 3, pts = c.getSpacedPoints(rows);
  return skin(o.seg ?? 40, rows, (u, v) => {
    const q = pts[Math.round(v * rows)], a = u * TAU, r = Math.max(0, q.x) * (1 + (o.depth ?? 0) * (o.ribs?.(v) ?? 1) * (Math.abs(Math.cos(a * (o.lobes ?? 0) / 2)) - 0.6));
    return [Math.cos(a) * r, q.y, Math.sin(a) * r];
  }, (_, v) => blend(stops, v), o);
}

/** Vloeiende lijn door een paar punten. */
export const smooth = (pts: V3[], n: number) => new CatmullRomCurve3(pts.map((p) => new Vector3(...p)), false, 'centripetal').getSpacedPoints(n).map((p) => p.toArray() as V3);

interface TubeOptions extends SkinOptions { sides?: number; /** Dikte langs `ref` ten opzichte van de straal. */ flat?: number; ref?: V3; cap?: number }
/** Buis met ronde koppen. Hoek 0 = binnenbocht, 0,75 = richting `ref` (voorkant). `paint` krijgt (hoek, voortgang). */
export function tube(pts: V3[], radius: number | ((t: number) => number), paint: readonly number[] | Paint, o: TubeOptions = {}) {
  const n = pts.length - 1, K = o.cap ?? 3, rows = n + K * 2, ref = new Vector3(...(o.ref ?? [0, 0, 1])), P = pts.map((p) => new Vector3(...p));
  const rad = typeof radius === 'number' ? () => radius : radius, T = new Vector3(), N = new Vector3(), B = new Vector3();
  const frames = P.map((_, i) => {
    T.subVectors(P[Math.min(n, i + 1)], P[Math.max(0, i - 1)]).normalize(); N.crossVectors(T, ref).normalize(); B.crossVectors(T, N);
    return { T: T.clone(), N: N.clone(), B: B.clone() };
  });
  const color: Paint = typeof paint === 'function' ? paint : (_, t) => blend(paint, t);
  const row = (v: number) => {
    const k = Math.round(v * rows), i = Math.min(n, Math.max(0, k - K)), e = k < K ? -(1 - k / K) : k > rows - K ? 1 - (rows - k) / K : 0;
    return { i, e: e * Math.PI / 2 };
  };
  return skin(o.sides ?? 12, rows, (u, v) => {
    const { i, e } = row(v), f = frames[i], r = rad(i / n), a = u * TAU, c = Math.cos(e) * r;
    const x = Math.cos(a) * c, y = Math.sin(a) * c * (o.flat ?? 1), z = Math.sin(e) * r;
    return [P[i].x + f.N.x * x + f.B.x * y + f.T.x * z, P[i].y + f.N.y * x + f.B.y * y + f.T.y * z, P[i].z + f.N.z * x + f.B.z * y + f.T.z * z];
  }, (u, v) => color(u, row(v).i / n), o);
}
/** Ring rond de y-as (ruw rond, met zachte lobben). */
export const ring = (R: number, r: number, stops: readonly number[], o: SkinOptions & { lobes?: number; depth?: number; seg?: number; sides?: number; squash?: number } = {}) => skin(o.sides ?? 10, o.seg ?? 48, (u, v) => {
  const a = u * TAU, b = v * TAU, q = 1 + (o.depth ?? 0) * Math.abs(Math.cos(b * (o.lobes ?? 0) / 2)), k = r * q;
  return [(R + Math.cos(a) * k) * Math.cos(b), Math.sin(a) * k * (o.squash ?? 1), (R + Math.cos(a) * k) * Math.sin(b)];
}, (u) => blend(stops, 0.5 + 0.5 * Math.sin(u * TAU)), o);

/**
 * De huiskrul: een halve hoefijzerboog die in een slakkenhuis naar buiten eindigt. Begint bovenaan in (0,0) naar rechts.
 * Kromming wordt opgeteld, dus de overgang van boog naar krul is vloeiend als een pennenstreek.
 */
export function curl(R: number, past: number, turns: number, r0: number, r1: number, n: number): V3[] {
  const L1 = R * (Math.PI / 2 + past), mid = r0 * 1.5, ds = 0.01, out: V3[] = [];
  let x = 0, y = 0, a = 0, spun = 0, s = 0;
  while (spun < turns * TAU) {
    let k = -1 / R;
    if (s > L1) {
      const e = Math.min(1, (s - L1) / mid), q = spun / (turns * TAU);
      k += (e * e * (3 - 2 * e)) * (1 / R + 1 / (r0 + (r1 - r0) * q));
    }
    if (k > 0) spun += k * ds;
    out.push([x, y, 0]); a += k * ds; x += Math.cos(a) * ds; y += Math.sin(a) * ds; s += ds;
  }
  return Array.from({ length: n + 1 }, (_, i) => out[Math.round(i / n * (out.length - 1))]);
}

/** Kromstaf: rechte steel die bovenin naar rechts oprolt. */
export function crook(height: number, r0: number, r1: number, turns: number, n: number, lean = 0.05): V3[] {
  const out: V3[] = [], ds = 0.01; let x = 0, y = 0, a = Math.PI / 2 + lean, spun = 0;
  while (spun < turns * TAU) {
    const q = spun / (turns * TAU), k = y < height && !spun ? lean * 1.6 / height : 1 / (r0 + (r1 - r0) * q ** 0.7);
    if (y >= height || spun) spun += k * ds;
    out.push([x, y, 0]); a -= k * ds; x += Math.cos(a) * ds; y += Math.sin(a) * ds;
  }
  return Array.from({ length: n + 1 }, (_, i) => out[Math.round(i / n * (out.length - 1))]);
}

interface PetalOptions extends SkinOptions { n?: number; thick?: number; /** Plek van de breedste kant: >1 dicht bij de basis (spits blad), <1 bij de punt (rond bloemblad). */ peak?: number; lift?: number; droop?: number; cup?: number; notch?: number; rib?: number }
/** Mollig blad of bloemblad langs +x: overal dikte, nooit een plat velletje. */
export function petal(length: number, width: number, stops: readonly number[], o: PetalOptions = {}) {
  const n = o.n ?? 7, thick = o.thick ?? width * 0.35, peak = o.peak ?? 1;
  return skin(Math.round(n * 1.6), n, (u, v) => {
    const t = (1 - Math.cos(v * Math.PI)) / 2, a = u * TAU, w = Math.sin(Math.PI * Math.min(1, t ** (1 / peak))) ** 0.62 * (v > 0 && v < 1 ? 1 : 0);
    const side = Math.cos(a), y = Math.sin(a) * thick * w + (o.lift ?? 0) * Math.sin(t * Math.PI * 0.6) - (o.droop ?? 0) * t * t + (o.cup ?? 0) * side * side * w - (o.rib ?? 0) * Math.max(0, 1 - Math.abs(side) * 2.4) * Math.max(0, Math.sin(a)) * w;
    return [length * (t - (o.notch ?? 0) * Math.max(0, 1 - Math.abs(side) * 1.6) * t ** 8), y, side * width * w];
  }, (_, v) => blend(stops, (1 - Math.cos(v * Math.PI)) / 2), o);
}

/** Bloesem met vijf bolle blaadjes, open naar +y. `kind` als bij skin. */
export function blossom(size: number, petals: readonly number[], heart: readonly number[], o: Place & { n?: number; count?: number; sway?: number } = {}) {
  const c = o.count ?? 5, parts: BufferGeometry[] = [];
  for (let i = 0; i < c; i++) parts.push(petal(size, size * 0.42, petals, { n: o.n ?? 4, peak: 0.66, thick: size * 0.13, lift: size * 0.34, cup: size * 0.1, notch: 0.16, kind: o.sway, r: [0, i / c * TAU, 0] }));
  parts.push(orb(heart, { n: 4, p: [0, size * 0.12, 0], s: [size * 0.24, size * 0.2, size * 0.24], kind: o.sway }));
  return put(merge(parts), o);
}

/** Jakobsschelp: holte naar +z, scharnier in de oorsprong, waaier naar +y. Dichte schaal met echte dikte. */
export function scallop(size: number, inner: readonly number[], outer: readonly number[], o: SkinOptions & { ribs?: number; bowl?: number; seg?: number; rows?: number } = {}) {
  const ribs = o.ribs ?? 9, bowl = o.bowl ?? 0.38, nu = o.seg ?? ribs * 6, half = o.rows ?? 8, inside = blendCopy(inner), outside = blendCopy(outer);
  const shape = skin(nu, half * 2, (u, v) => {
    const back = v > 0.5, q = back ? (1 - v) * 2 : v * 2, k = q ** 0.85, a = (u - 0.5) * 2.75, wave = Math.cos(u * ribs * TAU);
    const len = size * k * (0.9 + 0.1 * Math.cos(a * 1.3) - (1 - wave) * 0.028 * k * k), dip = 1 - Math.abs(u - 0.5) ** 3 * 1.4;
    const z = size * bowl * (k * k * 1.25 - k * 0.9) - (wave * 0.5 + 0.5) * size * 0.05 * Math.sin(k * 2.2) - (back ? size * 0.055 * Math.sin(Math.min(1, k * 1.02) * Math.PI) ** 0.5 : 0);
    return [Math.sin(a) * len, Math.cos(a) * len * dip + size * 0.05, z];
  }, (u, v) => {
    const back = v > 0.5, q = back ? (1 - v) * 2 : v * 2, g = 0.9 + 0.1 * Math.cos(u * ribs * TAU);
    return tmp.copy((back ? outside : inside)(q)).multiplyScalar(g);
  }, { wrap: false, kind: o.kind });
  const ears = [-1, 1].map((s) => orb(outer.slice(0, 2), { n: 5, p: [s * size * 0.17, size * 0.02, -size * 0.03], r: [0, 0, s * 0.5], s: [size * 0.2, size * 0.1, size * 0.07] }));
  return put(merge([shape, ...ears]), o);
}
const blendCopy = (stops: readonly number[]) => (t: number) => blend(stops, t);

/** Letters als dikke deegrollen op een onzichtbaar skelet; alleen wat de borden nodig hebben. Hoogte 1. */
const STROKES: Record<string, { w: number; lines: V3[][] }> = {
  F: { w: 0.5, lines: [[[0, 0, 0], [-0.02, 0.5, 0], [0.02, 1, 0]], [[0.02, 1, 0], [0.3, 1.01, 0], [0.52, 0.96, 0]], [[0, 0.53, 0], [0.2, 0.54, 0], [0.4, 0.5, 0]]] },
  I: { w: 0.04, lines: [[[0.02, 0, 0], [0.04, 0.5, 0], [0.01, 1, 0]]] },
  N: { w: 0.58, lines: [[[0, 0, 0], [-0.02, 0.5, 0], [0.02, 1, 0]], [[0.02, 0.98, 0], [0.3, 0.52, 0], [0.57, 0.03, 0]], [[0.57, 0, 0], [0.61, 0.5, 0], [0.57, 1, 0]]] },
  S: { w: 0.5, lines: [[[0.5, 0.86, 0], [0.27, 1.01, 0], [0.02, 0.8, 0], [0.2, 0.55, 0], [0.47, 0.32, 0], [0.32, 0.01, 0], [0, 0.1, 0]]] },
  H: { w: 0.56, lines: [[[0.02, 0, 0], [-0.02, 0.5, 0], [0.01, 1, 0]], [[0.55, 0, 0], [0.58, 0.5, 0], [0.55, 1, 0]], [[0, 0.5, 0], [0.28, 0.54, 0], [0.57, 0.5, 0]]] },
  T: { w: 0.62, lines: [[[0, 0.95, 0], [0.3, 1.01, 0], [0.62, 0.97, 0]], [[0.31, 0.98, 0], [0.33, 0.5, 0], [0.3, 0, 0]]] },
  A: { w: 0.62, lines: [[[0, 0, 0], [0.12, 0.55, 0], [0.31, 1, 0], [0.5, 0.55, 0], [0.62, 0, 0]], [[0.12, 0.32, 0], [0.31, 0.35, 0], [0.5, 0.32, 0]]] },
  R: { w: 0.54, lines: [[[0.01, 0, 0], [-0.02, 0.5, 0], [0.01, 1, 0]], [[0.01, 0.99, 0], [0.34, 1, 0], [0.52, 0.76, 0], [0.34, 0.5, 0], [0.02, 0.47, 0]], [[0.26, 0.48, 0], [0.4, 0.26, 0], [0.55, 0, 0]]] },
};
/** Woord op een boog met straal `R` rond de oorsprong; de letters staan radiaal, voorkant +z. */
export function letters(word: string, R: number, size: number, face: readonly number[], shade: readonly number[], fat = 0.15): BufferGeometry {
  const adv = [...word].map((c) => (STROKES[c].w + fat * 2 + 0.17) * size), total = adv.reduce((a, b) => a + b, 0), parts: BufferGeometry[] = [];
  let s = -total / 2;
  [...word].forEach((c, i) => {
    const { w, lines } = STROKES[c], a = -(s + adv[i] / 2) / R, bob = (i % 2 ? 0.03 : -0.02) * size, tilt = [0.05, -0.04, 0.03, -0.05, 0.04, -0.03][i % 6];
    s += adv[i];
    for (const line of lines) {
      const pts = smooth(line.map(([x, y]) => [x - w / 2, y, 0]), 8);
      for (const back of [false, true]) {
        const stops = back ? shade : face, r = back ? fat * 1.5 : fat;
        parts.push(put(tube(pts, (t) => r * (0.96 + 0.1 * (2 * t - 1) ** 2), (_, t) => blend(stops, pts[Math.round(t * 8)][1]), { sides: back ? 7 : 9, flat: back ? 0.7 : 1.05, cap: 3, p: [0, 0, back ? -0.15 : 0.03] }),
          { p: [-Math.sin(a) * (R + bob), Math.cos(a) * (R + bob), 0], r: [0, 0, a + tilt], s: size }));
      }
    }
  });
  return merge(parts);
}
