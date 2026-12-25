import { FrontSide, MeshDepthMaterial, Vector3, type Color, type MeshToonMaterial } from 'three';
import { makeRandom } from '../../core/rng';
import { reducedMotion } from '../../core/settings';
import { clay, shared } from '../materials';
import { Sculpt, TAU, V, tone, type Family, type Paint } from '../sculpt';

/**
 * Het blad van de archipel. Alle planten komen uit dezelfde speelgoedwerkplaats: dikke bollen en uitgeknipte bladen, koel en diep van
 * onderen en licht van boven, met een heldere rand ertussen. Zo leest elke plant van veraf, zonder ruis en met weinig driehoeken.
 */
export const Y = V(0, 1, 0);
/** Stammen: warm hout met een koele voet. */
export const BARK: Family = [0x756049, 0xa68864, 0xd6b792], PALE: Family = [0x8c7660, 0xc5a782, 0xf1e8d9], DUSKY: Family = [0x3f4856, 0x857361, 0xc9b091];
export const PALM: Family = [0x205b70, 0x55985e, 0x79c87a], JUNGLE: Family = [0x174555, 0x357943, 0x82c885], PINE: Family = [0x254854, 0x577f5c, 0x70b56f], MINT: Family = [0x1e586d, 0x4d955d, 0xb1dfb5], MEADOW: Family = [0x296276, 0x67a86e, 0x96d497];

/** Richting op de kompasroos met een hellingshoek. */
export const aim = (a: number, el: number) => V(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el));
export const arc = (from: Vector3, mid: Vector3, to: Vector3) => (t: number) => from.clone().multiplyScalar((1 - t) ** 2).addScaledVector(mid, 2 * t * (1 - t)).addScaledVector(to, t * t);

/** Kracht van de wind: wie weinig beweging wil, krijgt alleen een zuchtje. */
const BREEZE = { value: 1 };
/**
 * Wind komt in vlagen van west naar oost over het land: alles buigt achter elkaar mee, veert terug en staat dan weer even stil.
 * `sway` is hoe ver een punt in een volle vlaag meegeeft; pas boven een kwart is het een bladpunt, en die ritselt ook.
 */
const WIND = /* glsl */ `{
  #ifdef USE_INSTANCING
    vec3 o = wm[3].xyz + mat3(wm)*vec3(position.x, 0., position.z)*.35;
  #else
    vec3 o = (wm*vec4(position, 1.)).xyz;
  #endif
  float w = uTime*.85 - o.x*.10 - o.z*.045, slow = sin(w)*.6 + sin(w*.41 + 1.7)*.4, gust = smoothstep(-.15, .85, slow);
  float tip = smoothstep(.24, .5, sway), quick = sin(uTime*5.2 + position.x*2.1 + position.z*2.7 + o.x)*tip;
  vec3 push = vec3(.90, -.10, .42)*(.12 + gust + .16*sin(w*5.)*gust) + vec3(-.10, .26, .16)*quick*(.10 + .34*gust)*uBreeze;
  transformed += (push*sway*uBreeze)*mat3(wm)/max(dot(wm[0].xyz, wm[0].xyz), 1e-4);
}`, LOOSE = 'attribute float sway; uniform float uBreeze;';

/** Bladmateriaal: licht valt door het blad, dus de achterkant wordt nooit donker. */
function foliage(glow: number, rim: number, cutaway = false): MeshToonMaterial {
  const m = clay({ glow, rim, cutaway, attributesGLSL: { vertex: LOOSE, assign: '', fragment: '' } }), base = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    base.call(m, s, r); s.uniforms.uBreeze = BREEZE;
    s.vertexShader = s.vertexShader.replace('vWP = (wm * vec4(transformed,1.)).xyz;', `${WIND} vWP = (wm * vec4(transformed,1.)).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  m.onBeforeRender = () => { BREEZE.value = reducedMotion() ? 0.22 : 1; };
  m.customProgramCacheKey = () => `flora${glow}${rim}${cutaway}`;
  return m;
}
/** Voor `customDepthMaterial`: de slagschaduw waait met het blad mee. */
export const FLORA_SHADE = new MeshDepthMaterial();
FLORA_SHADE.onBeforeCompile = (s) => {
  s.uniforms.uTime = shared.uTime; s.uniforms.uBreeze = BREEZE;
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
    ${LOOSE} uniform float uTime;`).replace('#include <begin_vertex>', `#include <begin_vertex>
    mat4 wm = modelMatrix;
    #ifdef USE_INSTANCING
      wm = modelMatrix * instanceMatrix;
    #endif
    ${WIND}`);
};
export const FLORA = foliage(0.1, 0.25);
/** Voor dichte vormen: tekent alleen de voorkant, en de slagschaduw komt van de achterkant zodat een kroon zichzelf niet vlekt. */
export const FLORA_SOLID = Object.assign(foliage(0.1, 0.25), { side: FrontSide });
/** Nachtplanten die van binnenuit licht geven. */
export const FLORA_GLOW = foliage(0.4, 0.6);
/** Begroeiing van de grotheuvel, die met het dak mee oplost. */
export const FLORA_HILL = foliage(0.1, 0.25, true);

/** Fijn van dichtbij, grof voor in de verte: zelfde omtrek en kleuren, een fractie van de driehoeken. */
export type Detail = 0 | 1;

/** Assenkruis met `axis` als bovenkant. */
export function basis(axis: Vector3): [Vector3, Vector3, Vector3] {
  const y = axis.clone().normalize(), x = Math.abs(y.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0);
  x.addScaledVector(y, -x.dot(y)).normalize();
  return [x, y, x.clone().cross(y)];
}

interface DomeOptions {
  /** Rijen en punten per rij, en tot welke hoek vanaf de top de kap doorloopt. */
  n?: number; m?: number; wrap?: number;
  /** Golft de onderrand: factor op `wrap` per hoek. */
  edge?: (a: number) => number;
  /** Punt waar de normalen deels vandaan wijzen, zodat losse bollen samen als één vorm belicht worden. */
  heart?: Vector3;
  sway?: number;
  /** Platter langs de as, of als ellipsoïde langs de wereldassen. */
  flat?: number; fit?: Vector3;
  /** Mag een punt verschuiven en geeft het dan zelf zijn kleur. */
  tuck?: (p: Vector3) => Color | null;
}
/** Bolkap rond `axis`, met verspringende rijen zodat ook een grove bol rond oogt. */
export function dome(g: Sculpt, c: Vector3, axis: Vector3, r: number, paint: Paint, k: DomeOptions = {}) {
  const { n = 4, m = 9, wrap = 1.95, edge, heart, sway = 0, flat = 1, fit, tuck } = k, [x, y, z] = basis(axis); let last = -1;
  for (let i = 0; i <= n; i++) {
    let first = -1;
    for (let j = 0; j < (i ? m : 1); j++) {
      const a = (j + (edge ? 0 : (i % 2) * 0.5)) / m * TAU, f = i / n * wrap * (edge && i === n ? edge(a) : 1);
      const d = y.clone().multiplyScalar(Math.cos(f) * flat).addScaledVector(x, Math.sin(f) * Math.cos(a)).addScaledVector(z, Math.sin(f) * Math.sin(a)), p = c.clone().addScaledVector(fit ? d.multiply(fit) : d, r);
      const nr = y.clone().multiplyScalar(Math.cos(f) / flat).addScaledVector(x, Math.sin(f) * Math.cos(a)).addScaledVector(z, Math.sin(f) * Math.sin(a)).normalize();
      if (heart) nr.lerp(p.clone().sub(heart).normalize(), 0.3).normalize();
      const v = g.vertex(p, nr, tuck?.(p) ?? paint(i / n, p), sway * (1.4 - 0.4 * i / n)); if (first < 0) first = v;
    }
    if (i === 1) for (let j = 0; j < m; j++) g.triangle(last, first + j, first + (j + 1) % m);
    else if (i && edge) g.strip(last, first, m, true);
    else if (i) for (let j = 0; j < m; j++) {
      const q = (j + 1) % m, up = i % 2;
      g.triangle(last + j, first + j, up ? last + q : first + q); g.triangle(up ? first + j : last + j, first + q, last + q);
    }
    last = first;
  }
}

/** Kransen van bollen: hoek vanaf de top, aantal, en straal ten opzichte van de kroon. */
export type Rows = readonly (readonly [tilt: number, count: number, size: number])[];
const ROUND: Rows = [[0, 1, 0.62], [0.98, 5, 0.55], [1.62, 6, 0.48], [2.15, 4, 0.42]], AFAR: Rows = [[0, 1, 0.66], [1.05, 4, 0.6], [1.75, 5, 0.52]];
export type Pad = readonly [center: Vector3, radii: readonly [number, number, number]];

export interface CrownOptions {
  q?: Detail; seed?: number; rows?: Rows;
  /** Laagste en hoogste punt van de hele plant: daarover loopt de kleur van diep naar licht. */
  span?: [lo: number, hi: number];
  /** Middelpunt waar het licht vandaan lijkt te stralen, zodat alle bollen samen één kroon zijn. */
  heart?: Vector3;
  /** Lichte bladkap over de bovenste bollen: tot welke hoek vanaf de top, en hoeveel golven in de rand. */
  cap?: number; waves?: number;
  /** Andere kronen van dezelfde boom: bollen die daarin verdwijnen, slaan we over. */
  beside?: readonly Pad[];
  sway?: number;
}

/** Kroon van dikke bladbollen, met over de bovenste een lichte kap met golvende rand. */
export function crown(g: Sculpt, [c, [rx, ry, rz]]: Pad, look: Family, k: CrownOptions = {}) {
  const { q = 1, seed = 1, rows = q ? ROUND : AFAR, span: [lo, hi] = [c.y - ry, c.y + ry], heart = c, cap = 1.3, waves = 4, beside = [], sway = 0.17 } = k, r = makeRandom(seed * 97 + 5), mean = (rx + ry + rz) / 3, lit = (y: number) => (y - lo) / (hi - lo);
  const balls: { p: Vector3; d: Vector3; up: Vector3; rad: number; wrap: number; hue: number; w0: number; w1: number }[] = [];
  for (const [tilt, count, size] of rows) {
    const turn = r() * TAU;
    for (let j = 0; j < count; j++) {
      const a = turn + (j + (r() - 0.5) * 0.3) / count * TAU, th = tilt + (r() - 0.5) * 0.16, s = size * (0.86 + r() * 0.3), d = V(Math.sin(th) * Math.cos(a), Math.cos(th), Math.sin(th) * Math.sin(a)), inner = 1 - s * 0.72, rad = s * mean;
      const p = V(c.x + d.x * rx * inner, c.y + d.y * ry * inner, c.z + d.z * rz * inner), ball = { p, d, rad, up: d.clone().multiplyScalar(0.6).add(Y).normalize(), wrap: tilt > cap ? 0 : 1.16 - tilt * 0.3, hue: (r() - 0.5) * 0.07, w0: r() * TAU, w1: r() * TAU };
      if (!beside.some(([o, [u, v, w]]) => o !== c && ((p.x + d.x * rad - o.x) / u) ** 2 + ((p.y + d.y * rad - o.y) / v) ** 2 + ((p.z + d.z * rad - o.z) / w) ** 2 < 0.8)) balls.push(ball);
    }
  }
  const to = V(0, 0, 0);
  // Donkere kern: tussen de bollen door kijk je nooit dwars door de kroon heen
  if (q) dome(g, c, Y, 1, () => tone(look, 0.03), { n: 4, m: 8, wrap: Math.PI, sway, fit: V(rx, ry, rz).multiplyScalar(0.6) });
  for (const ball of balls) {
    const { p, d, up, rad, wrap, hue, w0, w1 } = ball;
    const deep: Paint = (f, at) => tone(look, 0.05 + lit(at.y) * 0.4 + Math.max(0, at.y - p.y) / rad * 0.16 - (f > 0.74 ? 0.12 : 0) + hue), light: Paint = (f, at) => tone(look, 0.56 + lit(at.y) * 0.34 + (1 - f) * 0.08 + hue);
    // Wat net boven de kap van een buurbol zou uitsteken, duikt eronder en kleurt mee: geen losse vlekjes in het licht
    const tuck = (at: Vector3) => {
      for (const b of balls) if (b !== ball && b.wrap && to.copy(at).sub(b.p).lengthSq() < (b.rad * 1.28) ** 2 && to.normalize().dot(b.up) > Math.cos(b.wrap * 0.86)) { at.copy(b.p).addScaledVector(to, b.rad * 0.88); return light(1, at); }
      return null;
    };
    dome(g, p, d.clone().add(V(0, 0.25, 0)), rad, deep, { n: q ? 5 : 3, m: q ? Math.round(9 + rad * 5) : 8, wrap: 1.8, heart, sway, tuck });
    if (!wrap) continue;
    dome(g, p, up, rad * (q ? 1.05 : 1.07), light, { n: q ? 3 : 2, m: q ? waves * 7 : 12, wrap, edge: (b) => 1 + 0.15 * Math.sin(b * (q ? waves : 3) + w0) + 0.08 * Math.sin(b * 2 + w1), heart, sway: sway * 1.1 });
  }
}

export interface FrondOptions {
  q?: Detail;
  /** Vingers per kant, breedte ten opzichte van de lengte, en hoe ver de vingers naar de punt wijzen. */
  fingers?: number; width?: number; rake?: number;
  /** Doorhangen van het blad (negatief) en van de twee helften naast de nerf. */
  bend?: number; fold?: number;
  /** Meegeven bij de aanzet, en hoeveel de punt daar nog bij doet. */
  root?: number; sway?: number; heart?: Vector3;
  /** Lichter jong blad. */
  young?: number;
}

/** Geveerd blad als een dikke uitgeknipte vorm: brede vingers met inkepingen, twee helften als een dakje over een lichte nerf. */
export function frond(g: Sculpt, o: Vector3, a: number, el: number, len: number, look: Family, k: FrondOptions = {}) {
  const { q = 1, fingers = 6, width = 0.2, rake = 1.1, bend = -1.7, fold = 0.75, root = 0.05, sway = 0.42, heart = o.clone().addScaledVector(Y, -1.4), young = 0 } = k;
  const d = aim(a, el), u = aim(a, el + Math.PI / 2), side = d.clone().cross(u), n = q ? fingers : 3, give = (t: number) => root + sway * t * t;
  const at = (t: number) => o.clone().addScaledVector(d, len * Math.sin(bend * t) / bend).addScaledVector(u, len * (1 - Math.cos(bend * t)) / bend);
  const along = (t: number) => at(Math.min(1, t + 0.02)).sub(at(Math.max(0, t - 0.02))).normalize();
  const half = (t: number) => len * width * (0.5 + 0.5 * Math.sin(Math.PI * Math.min(1, 0.08 + t * 0.95))) * (1 - 0.3 * t);
  for (const s of [-1, 1]) {
    const out = side.clone().multiplyScalar(s); let spine = -1, notch = -1;
    for (let i = 0; i <= n; i++) {
      const t = i / n, p = at(t), up = side.clone().cross(along(t)), nr = up.clone().addScaledVector(out, fold * 0.8).normalize(), lit = 0.2 + t * 0.26 + young;
      const soft = (v: Vector3) => nr.clone().lerp(v.clone().sub(heart).normalize(), 0.35).normalize(), w = half(t), dip = p.clone().addScaledVector(out, w * 0.5).addScaledVector(up, -w * 0.5 * fold);
      const a1 = g.vertex(p, soft(p), tone(look, lit), give(t)), b1 = i === n ? a1 : g.vertex(dip, soft(dip), tone(look, lit + 0.06), give(t));
      if (spine >= 0) {
        // Vinger: van de vorige inkeping schuin naar voren, met een stompe punt, en terug naar deze
        const tf = (i - 0.5) / n, wf = half(tf), tip = (lead: number, wide: number) => { const v = at(Math.min(1, tf + lead * wf / len)).addScaledVector(out, wf * wide).addScaledVector(up, -wf * wide * fold); return g.vertex(v, soft(v), tone(look, lit + 0.34), give(t) + 0.04); };
        const c1 = tip(rake * 0.72, 0.98), c2 = q ? tip(rake * 1.12, 0.92) : c1;
        g.triangle(spine, notch, a1); g.triangle(notch, b1, a1); g.triangle(notch, c1, c2); g.triangle(notch, c2, b1);
      }
      spine = a1; notch = b1;
    }
  }
  if (!q) return;
  let last = -1;
  for (let i = 0; i <= 5; i++) {
    const t = i / 5 * 0.92, p = at(t), up = side.clone().cross(along(t)), w = 0.012 * len * (1.25 - t), c = tone(look, 0.9), first = g.vertex(p.clone().addScaledVector(side, -w).addScaledVector(up, 0.012 * len), up, c, give(t));
    g.vertex(p.clone().addScaledVector(side, w).addScaledVector(up, 0.012 * len), up, c, give(t));
    if (last >= 0) g.strip(last, first, 2);
    last = first;
  }
}
