import { BoxGeometry, BufferAttribute, CircleGeometry, Color, Euler, IcosahedronGeometry, Matrix4, MeshLambertMaterial, Quaternion, Shape, ShapeGeometry, TorusGeometry, Vector3, type BufferGeometry } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Bouwdoos van de stad: gekleurde onderdelen met een rol, zodat één materiaal muren, ramen, neon en lampen kan tekenen. */
export const ROLE = { wall: 0, fixed: 1, glass: 2, accent: 3, neon: 4, lamp: 5 } as const;
export type V3 = [number, number, number];
export const INK = { cream: '#fff0da', stone: '#e8d9c2', navy: '#27325c', steel: '#8fa0bd', leaf: '#6dbb57', moss: '#3f8f4d', rose: '#ff7d8c', sun: '#ffd065', white: '#fffaf2', wood: '#a9683f', road: '#4a5478', path: '#d9cbb8' };

interface PieceOptions { p?: V3; r?: V3; s?: V3 | number; role?: number; /** Kleur aan de onderkant, voor een zacht verloop. */ low?: string }
/** Eén onderdeel met een vaste kleur (of een verloop van onder naar boven) en een rol. */
export function piece(source: BufferGeometry, color: string, o: PieceOptions = {}) {
  const g = source.index ? source.toNonIndexed() : source.clone(), n = g.attributes.position.count, hi = new Color(color), lo = new Color(o.low ?? color), c = new Color();
  g.deleteAttribute('uv');
  g.computeBoundingBox();
  const { min, max } = g.boundingBox!, colors = new Float32Array(n * 3), pos = g.attributes.position;
  for (let i = 0; i < n; i++) c.lerpColors(lo, hi, (pos.getY(i) - min.y) / (max.y - min.y || 1)).toArray(colors, i * 3);
  g.setAttribute('color', new BufferAttribute(colors, 3));
  g.setAttribute('role', new BufferAttribute(new Float32Array(n).fill(o.role ?? ROLE.fixed), 1));
  const s = typeof o.s === 'number' ? [o.s, o.s, o.s] : o.s ?? [1, 1, 1];
  return g.applyMatrix4(new Matrix4().compose(new Vector3(...(o.p ?? [0, 0, 0])), new Quaternion().setFromEuler(new Euler(...(o.r ?? [0, 0, 0]))), new Vector3(...s)));
}
export function join(parts: BufferGeometry[]) {
  const g = mergeGeometries(parts);
  if (!g) throw new Error('Onderdelen passen niet bij elkaar');
  parts.forEach((p) => p.dispose());
  return g;
}
/** Klein recht balkje; genoeg voor lijsten en spijlen. */
export const bar = (w: number, h: number, d: number, color: string, p: V3, o: PieceOptions = {}) => piece(new BoxGeometry(w, h, d), color, { p, ...o });
/** Blok met een zachte, afgeronde rand. */
export const soft = (w: number, h: number, d: number, r: number, color: string, p: V3, o: PieceOptions & { seg?: number } = {}) => piece(new RoundedBoxGeometry(w, h, d, o.seg ?? 1, r), color, { p, ...o });
export const ball = (r: number, color: string, p: V3, o: PieceOptions & { d?: number } = {}) => piece(new IcosahedronGeometry(r, o.d ?? 1), color, { p, ...o });

// ---- Gevels: per raamvak één model. Breedte 0,62, voorkant op z = 0, onderkant op y = 0.

const frame = (w: number, h: number, y: number, color: string, t = 0.045, d = 0.06) => [
  bar(w + t, t, d, color, [0, y + h / 2, 0]), bar(w + t, t, d, color, [0, y - h / 2, 0]), bar(t, h, d, color, [-w / 2, y, 0]), bar(t, h, d, color, [w / 2, y, 0])];
const pane = (w: number, h: number, y: number, z = 0.012, x = 0) => bar(w, h, 0.02, '#ffffff', [x, y, z], { role: ROLE.glass, low: '#8fa6cc' });
const greens = (n: number, w: number, y: number, z: number, r: number, bloom: string) => Array.from({ length: n }, (_, i) => {
  const x = (i / (n - 1) - 0.5) * w, k = (i * 7) % 3;
  return ball(r * (k ? 0.85 : 1.1), k === 1 ? bloom : i % 2 ? INK.leaf : INK.moss, [x, y + (k - 1) * r * 0.35, z + (i % 2) * r * 0.4], { d: 0 });
});

const classic = () => join([
  pane(0.3, 0.5, 0.66), ...frame(0.3, 0.5, 0.66, INK.cream), bar(0.018, 0.5, 0.035, INK.cream, [0, 0.66, 0.012]), bar(0.3, 0.018, 0.035, INK.cream, [0, 0.72, 0.012]),
  bar(0.085, 0.54, 0.035, '#ffffff', [-0.225, 0.66, 0.012], { role: ROLE.accent }), bar(0.085, 0.54, 0.035, '#ffffff', [0.225, 0.66, 0.012], { role: ROLE.accent }),
  bar(0.44, 0.09, 0.13, INK.wood, [0, 0.34, 0.07]), ...greens(6, 0.36, 0.42, 0.07, 0.05, INK.rose)]);
const balcony = () => join([
  pane(0.36, 0.72, 0.56), ...frame(0.36, 0.72, 0.56, INK.cream), bar(0.02, 0.72, 0.035, INK.cream, [0, 0.56, 0.012]),
  soft(0.64, 0.07, 0.38, 0.025, INK.cream, [0, 0.17, 0.19]), bar(0.62, 0.035, 0.035, '#ffffff', [0, 0.5, 0.355], { role: ROLE.accent }),
  ...Array.from({ length: 7 }, (_, i) => bar(0.018, 0.3, 0.018, '#ffffff', [-0.297 + i * 0.099, 0.34, 0.355], { role: ROLE.accent })),
  ...[-1, 1].flatMap((s) => [bar(0.035, 0.035, 0.34, '#ffffff', [s * 0.297, 0.5, 0.19], { role: ROLE.accent }), bar(0.018, 0.3, 0.018, '#ffffff', [s * 0.297, 0.34, 0.19], { role: ROLE.accent })]),
  ball(0.075, INK.leaf, [0.2, 0.32, 0.25], { d: 0 }), bar(0.09, 0.1, 0.09, INK.wood, [0.2, 0.24, 0.25])]);
const arched = () => {
  const arch = (w: number, h: number) => { const s = new Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - w / 2); s.absarc(0, h - w / 2, w / 2, 0, Math.PI, false); s.lineTo(-w / 2, 0); return s; };
  return join([
    piece(new ShapeGeometry(arch(0.47, 0.83), 7), INK.cream, { p: [0, 0.2, 0.018] }), piece(new ShapeGeometry(arch(0.34, 0.7), 7), '#ffffff', { p: [0, 0.26, 0.03], role: ROLE.glass, low: '#8fa6cc' }),
    bar(0.018, 0.68, 0.03, INK.cream, [0, 0.6, 0.03]), bar(0.34, 0.018, 0.03, INK.cream, [0, 0.76, 0.03]), soft(0.1, 0.13, 0.07, 0.02, '#ffffff', [0, 1.0, 0.03], { role: ROLE.accent }), soft(0.54, 0.06, 0.12, 0.02, INK.cream, [0, 0.22, 0.05])]);
};
const modern = () => join([
  pane(0.55, 0.8, 0.6), bar(0.62, 0.04, 0.05, INK.navy, [0, 1.01, 0.01]), bar(0.62, 0.04, 0.05, INK.navy, [0, 0.19, 0.01]), bar(0.55, 0.022, 0.035, INK.navy, [0, 0.42, 0.012]),
  bar(0.05, 0.94, 0.13, '#ffffff', [-0.31, 0.61, 0.04], { role: ROLE.accent }), bar(0.05, 0.94, 0.13, '#ffffff', [0.31, 0.61, 0.04], { role: ROLE.accent })]);
const cafe = () => join([
  pane(0.52, 0.5, 0.44), ...frame(0.52, 0.5, 0.44, INK.navy, 0.04), bar(0.6, 0.12, 0.05, '#ffffff', [0, 0.13, 0.01], { role: ROLE.accent }),
  ...Array.from({ length: 4 }, (_, i) => { const stripe = i % 2 ? { role: ROLE.accent } : {}, x = -0.2325 + i * 0.155; return [bar(0.155, 0.025, 0.4, i % 2 ? '#ffffff' : INK.white, [x, 0.84, 0.19], { r: [0.5, 0, 0], ...stripe }), piece(new CircleGeometry(0.0775, 8, Math.PI, Math.PI), i % 2 ? '#ffffff' : INK.white, { p: [x, 0.752, 0.368], ...stripe })]; }).flat(),
  ball(0.045, '#fff3c8', [0, 0.68, 0.2], { role: ROLE.lamp })]);
const garden = () => join([
  pane(0.32, 0.42, 0.74), ...frame(0.32, 0.42, 0.74, INK.cream), soft(0.62, 0.17, 0.3, 0.03, INK.cream, [0, 0.27, 0.13], { low: INK.stone }),
  ...greens(7, 0.54, 0.4, 0.14, 0.09, INK.sun), ...greens(3, 0.5, 0.28, 0.28, 0.065, INK.moss), ball(0.05, INK.leaf, [-0.24, 0.16, 0.29], { d: 0 }), ball(0.055, INK.moss, [0.17, 0.14, 0.29], { d: 0 })]);
/** Uithangbord met een ster van neonbuis. */
const neon = () => {
  const tube = Array.from({ length: 10 }, (_, i) => { const at = (k: number) => { const a = Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? 0.085 : 0.2; return [Math.cos(a) * r, 0.6 + Math.sin(a) * r]; }, [x, y] = at(i), [u, v] = at(i + 1); return bar(Math.hypot(u - x, v - y) + 0.02, 0.03, 0.03, '#ffffff', [(x + u) / 2, (y + v) / 2, 0.1], { r: [0, 0, Math.atan2(v - y, u - x)], role: ROLE.neon }); });
  return join([soft(0.56, 0.72, 0.08, 0.05, '#1c2347', [0, 0.6, 0.03]), piece(new TorusGeometry(0.29, 0.014, 5, 28), '#ffffff', { p: [0, 0.6, 0.085], role: ROLE.neon, s: [0.86, 1.08, 1] }), ...tube]);
};
const porthole = () => join([
  piece(new TorusGeometry(0.19, 0.035, 6, 20), INK.cream, { p: [0, 0.62, 0.02] }), piece(new ShapeGeometry(new Shape().absarc(0, 0, 0.18, 0, Math.PI * 2, false) as Shape, 10), '#ffffff', { p: [0, 0.62, 0.016], role: ROLE.glass, low: '#8fa6cc' }),
  bar(0.44, 0.05, 0.05, '#ffffff', [0, 0.27, 0.01], { role: ROLE.accent })]);
const door = () => join([
  soft(0.4, 0.86, 0.06, 0.03, '#ffffff', [0, 0.45, 0.01], { role: ROLE.accent }), pane(0.24, 0.34, 0.64, 0.045), ball(0.03, INK.sun, [0.13, 0.42, 0.06], { d: 0 }),
  soft(0.6, 0.06, 0.32, 0.02, INK.cream, [0, 0.95, 0.15]), ball(0.05, '#fff3c8', [0, 0.89, 0.2], { role: ROLE.lamp })]);

/** Laat weg wat naar achteren kijkt: dat zit toch in de muur. */
const front = (g: BufferGeometry) => {
  const n = g.attributes.normal, keep: number[] = [];
  for (let i = 0; i < n.count; i += 3) if (n.getZ(i) + n.getZ(i + 1) + n.getZ(i + 2) > -2.7) keep.push(i, i + 1, i + 2);
  g.setIndex(keep); return g.toNonIndexed();
};
const MAKE = { classic, balcony, arched, modern, cafe, garden, neon, porthole, door };
export type Bay = keyof typeof MAKE;
export const BAYS = Object.keys(MAKE) as Bay[];
export const bay = (kind: Bay) => front(MAKE[kind]());
export const BAY_W = 0.62;

/** Romp van een verdieping, één meter breed; de shader schuift de uiteinden naar de juiste breedte zodat de randen niet uitrekken. */
export function hull(level: number, depth: number) {
  const side = (s: number) => [-0.45, 0.35].flatMap((z) => [
    bar(0.02, 0.5, 0.42, '#ffffff', [s * 0.505, 0.64, z], { role: ROLE.glass, low: '#8fa6cc' }), bar(0.05, 0.05, 0.5, INK.cream, [s * 0.505, 0.9, z]), bar(0.07, 0.05, 0.5, INK.cream, [s * 0.505, 0.38, z])]);
  return join([
    soft(1, level - 0.12, depth, 0.05, '#ffffff', [0, 0.12 + (level - 0.12) / 2, 0], { role: ROLE.wall, low: '#cfc6d6' }),
    soft(1.12, 0.16, depth + 0.12, 0.045, INK.cream, [0, 0.085, 0], { low: '#cdbda8' }),
    bar(0.94, 0.05, depth - 0.06, INK.stone, [0, level - 0.018, 0]), ...side(1), ...side(-1)]);
}

// ---- Materiaal

export interface CityUniforms { uNight: { value: number }; uTime: { value: number }; uLow?: { value: Color }; uMid?: { value: Color } }

/**
 * Mat stadsmateriaal. Per exemplaar: `instanceColor` (muur), `accent` (luifels, hekjes) en `info` (breedte, licht aan, toevalsgetal).
 * `stretch` is voor de romp: schuift de uiteinden en laat lamplicht op de muur vallen. `haze` laat het in de verte wegvallen in de lucht.
 */
export function cityMaterial(u: CityUniforms, stretch = false, haze = 0) {
  const m = new MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute float role; attribute vec3 accent; attribute vec3 info; varying float vRole; varying vec3 vInfo; varying vec3 vAt; varying vec3 vFace;`)
      .replace('#include <color_vertex>', `vColor = vec4(color, 1.); vRole = role; vFace = normal;
#ifdef USE_INSTANCING
  vInfo = info; if (role < .5) vColor.rgb *= instanceColor; else if (role > 2.5 && role < 4.5) vColor.rgb *= accent;
#else
  vInfo = vec3(1., 1., .3);
#endif`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
${stretch ? 'transformed.x += sign(position.x) * (info.x - 1.) * .5;' : ''} vAt = transformed;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform float uNight; uniform float uTime; varying float vRole; varying vec3 vInfo; varying vec3 vAt; varying vec3 vFace;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  float on = 0.; vec3 warm = vec3(1., .74, .36);
  if (vRole > 1.5 && vRole < 2.5) {
    // Ramen: spiegelend met een schuine glans, of warm verlicht. Ook gewone verdiepingen hebben 's avonds hier en daar licht.
    float some = step(fract(vInfo.z * 7.13 + floor(vAt.z * 1.2) * .37), .38) * smoothstep(.35, .8, uNight) * .55; on = max(vInfo.y, some);
    float shine = smoothstep(.06, .0, abs(fract((vAt.x + vAt.y * .6 + vInfo.z) * 1.15) - .5) - .07);
    vec3 cold = mix(vec3(.13, .24, .44), vec3(.42, .66, .9), vColor.r * vColor.r) + shine * .16;
    diffuseColor.rgb = mix(cold * mix(1., .4, uNight), warm, on);
  }`)
      .replace('#include <emissivemap_fragment>', `
  if (vRole > 1.5 && vRole < 2.5) totalEmissiveRadiance += warm * on * mix(.42, .95, uNight) * (.4 + .65 * vColor.r) * (.86 + .14 * fract(vInfo.z * 5.3));
  else if (vRole > 4.5) totalEmissiveRadiance += warm * mix(.25, 1.3, uNight);
  else if (vRole > 3.5) totalEmissiveRadiance += vColor.rgb * mix(.5, 1.25, uNight) * (.9 + .1 * sin(uTime * 9. + vInfo.z * 40.));
  ${stretch ? `if (vRole < .5 && vFace.z > .5) { float n = max(1., floor(vInfo.x / .68 + .5)), bay = vInfo.x / n, q = (fract(vAt.x / bay + n * .5) - .5) * bay;
    totalEmissiveRadiance += warm * vColor.rgb * vInfo.y * mix(.12, .5, uNight) * smoothstep(.62, .16, length(vec2(q * 1.3, vAt.y - .62))); }` : ''}`);
    if (haze) s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uLow; uniform vec3 uMid;').replace('#include <opaque_fragment>', `outgoingLight = mix(outgoingLight, uLow * .5 + uMid * .5, ${haze.toFixed(2)});\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `blokstad${stretch}${haze}`;
  return m;
}
