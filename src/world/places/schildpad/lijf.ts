import { Color, Euler, Float32BufferAttribute, Mesh, Vector2, Vector3 } from 'three';
import { smoothstep } from '../../../core/noise';
import { TAU, V } from '../../sculpt';
import type { Terrain } from '../../terrain';
import { glide, loft, Shaper, type Skin } from '../eilanden/shaper';
import { wet } from '../eilanden/wet';

/** Ze kijkt naar +z en ligt met de waterlijn op y = 0; haar eigen links is +x, net als bij de bewoners. */
const SKIN = new Color(0x93cc5e), SCALE = new Color(0x4b9a58), THROAT = new Color(0xf6e7a6), PLATE = new Color(0xe58b45), SEAM = new Color(0x9c4b2f), LIP = new Color(0xf6c67c), BLUSH = new Color(0xff9a76), INK = new Color(0x141a33);
/** Nummers van haar lichaamsdelen; van peddels en poten is de linker de eerste. */
export const HEAD = 1, FORE = 2, HIND = 4, TAIL = 6;
const LIMBS = 7;

/** Het schild: `s` 0 = bovenop, 1 = de rand; `a` 0 = naar voren, een kwart slag = links. Bovenop bijna vlak, want daar staat een dorp. */
export const shell: Skin = (s, a) => {
  const f = Math.min(1, Math.max(0, s)) * Math.PI / 2, r = Math.sin(f) ** 0.833, c = Math.cos(a);
  return V(Math.sin(a) * r * 3.3 * (1 + 0.05 * c), 0.42 + 2 * Math.max(0, Math.cos(f)) ** 1.12, c * r * (c > 0 ? 3.78 : 4.1));
};
/** De dikke rand eromheen, die net in het water hangt: `s` loopt van bovenop naar onderlangs. */
const brim: Skin = (s, a) => {
  const f = 1.9 - s * 3.6, o = shell(1, a), out = V(Math.sin(a), 0, Math.cos(a) * 0.9).normalize();
  return V(o.x, 0.26 + 0.38 * Math.sin(f), o.z).addScaledVector(out, 0.06 + 0.44 * Math.cos(f));
};
const face = loft([
  [2.7, 0.3, 0.95, 0.62, 0.8], [3.5, 0.42, 0.88, 0.68, 0.82], [4.2, 0.7, 0.9, 0.74, 0.92], [4.8, 1.02, 1.16, 0.95, 1.08], [5.4, 1.2, 1.42, 1.14, 1.16],
  [6.05, 1.22, 1.44, 1.14, 1.1], [6.65, 1.12, 1.24, 0.98, 0.9], [7.1, 0.98, 0.9, 0.72, 0.64], [7.36, 0.88, 0.46, 0.38, 0.34], [7.46, 0.85, 0, 0, 0],
], 2.2);
/** Peddel van schouder tot punt: een platte buis langs een kromme, met de dikke kant voor. */
const paddle = (side: number, spine: readonly (readonly [number, number, number])[], wide: readonly number[], thick: readonly number[]): Skin => {
  const [x, y, z] = [0, 1, 2].map((k) => spine.map((p) => p[k])), at = (s: number) => V(side * glide(x, s), glide(y, s), glide(z, s));
  return (s, a) => {
    const d = at(Math.min(1, s + 0.02)).sub(at(Math.max(0, s - 0.02))).setY(0).normalize(), c = Math.cos(a), n = Math.sin(a), w = glide(wide, s) / 2;
    return at(s).addScaledVector(V(d.z, 0, -d.x), side * w * (c - 0.12 * (1 - c * c))).add(V(0, Math.sign(n) * Math.abs(n) ** 0.8 * glide(thick, s) / 2 * (1 + 0.45 * c * -side * side), 0));
  };
};
const fore = (side: number) => paddle(side, [[2.2, 0.12, 2.0], [3.3, 0.1, 2.75], [4.4, 0.04, 2.7], [5.25, -0.02, 1.95], [5.7, -0.06, 0.95]], [1.2, 1.42, 1.4, 1.08, 0.3], [0.56, 0.46, 0.34, 0.24, 0.1]);
const hind = (side: number) => paddle(side, [[1.7, 0.02, -2.7], [2.45, -0.04, -3.6], [2.8, -0.1, -4.5], [2.85, -0.12, -5.05]], [0.95, 1.2, 1.15, 0.35], [0.46, 0.36, 0.26, 0.1]);

/** Bijhouden waar het oog zit: (x, y) op het oog van -1 tot 1, en welk oog; de shader tekent er pupil, glimlicht en ooglid op. */
class Carver extends Shaper {
  readonly look: number[] = []; eye: readonly [number, number, number] = [0, 0, 0];
  override vertex(p: Vector3, n: Vector3, c: Color, sway = 0) { this.look.push(...this.eye); return super.vertex(p, n, c, sway); }
  /** Oog als een ovale knikker in het hoofd, met een dikke rand. `out` is de kijkrichting, `w` en `h` de halve maten. */
  marble(at: Vector3, out: Vector3, w: number, h: number, which: number) {
    const up = V(0, 1, 0).addScaledVector(out, -out.y).normalize(), left = up.clone().cross(out), m = 24, rings = 7, spot = (x: number, y: number, d: number) => at.clone().addScaledVector(left, x * w).addScaledVector(up, y * h).addScaledVector(out, d);
    let last: number[] = [];
    for (let i = 0; i <= rings; i++) {
      const f = i / rings * 1.6, r = Math.sin(f), row = Array.from({ length: m }, (_, j) => {
        const x = Math.cos(j / m * TAU) * r, y = Math.sin(j / m * TAU) * r, n = V(0, 0, 0).addScaledVector(left, x / w).addScaledVector(up, y / h).addScaledVector(out, Math.cos(f) / 0.24).normalize();
        this.eye = [x, y, which]; return this.vertex(spot(x, y, Math.cos(f) * 0.24 - 0.05), n, INK);
      });
      if (i) row.forEach((q, j) => { const t = (j + 1) % m; this.triangle(last[j], q, last[t]); this.triangle(last[t], q, row[t]); });
      last = row;
    }
    this.eye = [0, 0, 0];
    this.tube((t) => spot(Math.cos(t * TAU) * 1.07, Math.sin(t * TAU) * 1.07, 0.015), () => 0.075, () => SKIN, 26, 7);
  }
}

const part = (id: number, reach: (p: Vector3) => number) => (p: Vector3) => id + Math.min(1, Math.max(0, reach(p))) * 0.98;

function carve() {
  const j = new Carver();
  // Schild: voegen, tien grote platen, en een rand van twintig dikke kussens die in het water hangt
  j.skin(shell, 12, 48, SEAM, { side: -1, to: 0.99 }); j.skin(brim, 7, 60, SEAM, { side: -1 });
  for (let i = 0; i < 10; i++) j.plate(shell, 0.755, (i + 0.5) / 10 * TAU, 0.215, 0.282, 0.17, PLATE, { side: -1, taper: 0.1, m: 24 });
  for (let i = 0; i < 20; i++) j.plate(brim, 0.46, (i + 0.5) / 20 * TAU, 0.42, 0.142, 0.09, LIP, { side: -1, m: 16 });
  // Wat er van haar buik onder water nog te zien is
  j.skin((s, a) => { const o = brim(0.62, a), out = V(Math.sin(a), 0, Math.cos(a)); return o.setY(0.02 - s * 1.5).addScaledVector(out, -0.12 + s * 0.85); }, 3, 48, SEAM, { side: -1 });
  // Kop en hals: het buigen neemt langs de hals steeds verder toe
  j.limb = part(HEAD, (p) => smoothstep(3.3, 5.0, p.z));
  j.skin(face, 26, 20, SKIN, { arc: [-0.42, Math.PI + 0.42] }); j.skin(face, 26, 8, THROAT, { arc: [Math.PI + 0.42, TAU - 0.42] });
  for (const [s, a, ds, da] of [[0.6, 0, 0.09, 0.32], [0.47, 0, 0.06, 0.34], [0.36, 0, 0.048, 0.3], [0.735, 0, 0.045, 0.2]]) j.plate(face, s, Math.PI / 2 + a, ds, da, 0.09, SCALE, { square: 2.6, m: 16 });
  for (const k of [1, -1]) {
    const at = (a: number) => Math.PI / 2 - k * (Math.PI / 2 - a);
    for (const [s, a, ds, da] of [[0.655, 1.0, 0.052, 0.16], [0.53, 0.82, 0.055, 0.24], [0.41, 0.72, 0.046, 0.26], [0.555, 0.28, 0.04, 0.17]]) j.plate(face, s, at(a), ds, da, 0.08, SCALE, { square: 2.5, m: 14 });
    j.marble(face(0.71, at(0.5)).multiplyScalar(0.985), V(k * 0.7, 0.16, 0.72).normalize(), 0.33, 0.43, k > 0 ? 1 : 2);
    j.plate(face, 0.7, at(-0.12), 0.036, 0.13, 0.025, BLUSH, { square: 2, m: 16 });
    j.blob(face(0.95, at(1.05)), [0.05, 0.035, 0.05], () => INK, { n: 4, m: 7 });
  }
  // Mond: om de snuit heen en aan de uiteinden omhoog, een tevreden streep
  j.tube((t) => { const x = t * 2 - 1, u = Math.abs(x), a = -Math.PI / 2 + Math.sign(x) * (Math.min(1, u / 0.35) * 1.05 + Math.max(0, u - 0.55) ** 1.5 * 1.9); return face(0.975 - 0.17 * u ** 1.4, a).multiplyScalar(1.003); }, () => 0.034, () => INK, 34, 6);
  for (const k of [1, -1]) {
    const left = k > 0 ? 0 : 1, f = fore(k), h = hind(k);
    j.limb = part(FORE + left, (p) => (Math.abs(p.x) - 2.4) / 3.3);
    j.skin(f, 16, 16, SKIN, { side: k });
    for (let i = 0; i < 6; i++) j.plate(f, 0.26 + i * 0.125, 0.95, 0.05 - i * 0.004, 0.42, 0.05, SCALE, { side: k, square: 2.4, m: 12 });
    for (let i = 0; i < 4; i++) j.plate(f, 0.33 + i * 0.13, 1.95, 0.045 - i * 0.004, 0.34, 0.045, SCALE, { side: k, square: 2.4, m: 12 });
    j.limb = part(HIND + left, (p) => (-2.9 - p.z) / 2);
    j.skin(h, 10, 12, SKIN, { side: k });
    for (let i = 0; i < 3; i++) j.plate(h, 0.42 + i * 0.18, 1.4, 0.06, 0.5, 0.05, SCALE, { side: k, square: 2.4, m: 12 });
  }
  j.limb = part(TAIL, (p) => (-4.1 - p.z) / 1.2);
  j.skin(loft([[-3.6, 0.1, 0.42, 0.26, 0.3], [-4.4, 0.08, 0.36, 0.22, 0.26], [-5.0, 0.02, 0.2, 0.14, 0.16], [-5.4, -0.02, 0, 0, 0]], 2), 8, 10, SKIN, { side: -1 });
  j.limb = null;
  const g = j.build(); g.setAttribute('look', new Float32BufferAttribute(j.look, 3));
  return g;
}

/** Draait per lichaamsdeel om zijn eigen gewricht, met een eigen stand aan het begin en aan het eind: zo buigt een hals en zwiept een peddel na. */
const LIMB = /* glsl */ `
  { int k = int(sway); vLook = look;
    if (k > 0) { vec3 a = mix(uRoot[k], uTip[k], min(fract(sway)*1.0205, 1.)), c = cos(a), s = sin(a);
      mat3 r = mat3(c.y,0.,-s.y, 0.,1.,0., s.y,0.,c.y)*mat3(1.,0.,0., 0.,c.x,s.x, 0.,-s.x,c.x)*mat3(c.z,s.z,0., -s.z,c.z,0., 0.,0.,1.);
      transformed = uPivot[k]+r*(transformed-uPivot[k]); vNormal = normalize(normalMatrix*(r*normal)); vWN = normalize(mat3(wm)*(r*normal)); } }`;
/** Zelfde ogen als iedereen hier: een donker ovaal met één glimlicht. Het zware bovenlid zakt en sluit in een tevreden boog. */
const EYES = /* glsl */ `
  if (vLook.z > .5) {
    vec2 e = vLook.xy; float lid = mix(.52, -.62, uLid)-(.30-.62*uLid)*e.x*e.x, w = fwidth(e.y)*1.2;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.055,.075,.19), smoothstep(-.1,-.75,e.y)*smoothstep(1.,.6,length(e)));
    diffuseColor.rgb = mix(vec3(1.), diffuseColor.rgb, smoothstep(.20,.20+w,length((e-vec2(.18,.12)-uGaze*.2)*vec2(1.,.82))));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.012,.02,.05), smoothstep(lid-.13-w, lid-.13+w, e.y));
    diffuseColor.rgb = mix(diffuseColor.rgb, uSkin, smoothstep(lid-w, lid+w, e.y));
  }`;

const BENT = new Euler();
/** Haar lijf in één model. Hoeken als (knik, draai, kantel): `root` bij het gewricht, `tip` aan het uiteinde. */
export class Beast extends Mesh {
  readonly root: Vector3[]; readonly tip: Vector3[];
  /** Oogleden (0 = open, 1 = dicht) en waar het glimlicht heen trekt. */
  readonly lid: { value: number }; readonly gaze: { value: Vector2 };
  static readonly PIVOT = [V(0, 0, 0), V(0, 0.45, 3.7), V(2.5, 0.15, 2.1), V(-2.5, 0.15, 2.1), V(1.8, 0, -2.8), V(-1.8, 0, -2.8), V(0, 0.1, -4)];
  constructor(terrain: Terrain) {
    const angles = () => Array.from({ length: LIMBS }, () => V(0, 0, 0)), root = angles(), tip = angles(), lid = { value: 0 }, gaze = { value: new Vector2() };
    super(carve(), wet(terrain, {
      vertex: `attribute float sway; attribute vec3 look; varying vec3 vLook; uniform vec3 uPivot[${LIMBS}], uRoot[${LIMBS}], uTip[${LIMBS}];`, pose: LIMB,
      fragment: 'varying vec3 vLook; uniform float uLid; uniform vec2 uGaze; uniform vec3 uSkin;', color: EYES,
      uniforms: { uPivot: { value: Beast.PIVOT }, uRoot: { value: root }, uTip: { value: tip }, uLid: lid, uGaze: gaze, uSkin: { value: SKIN.clone().multiplyScalar(0.9) } },
    }));
    this.root = root; this.tip = tip; this.lid = lid; this.gaze = gaze;
    this.receiveShadow = true; this.frustumCulled = false;
  }
  /** Waar een punt van haar kop nu is, in de wereld. */
  onHead(p: Vector3): Vector3 { const { x, y, z } = this.tip[HEAD]; return this.localToWorld(p.sub(Beast.PIVOT[HEAD]).applyEuler(BENT.set(x, y, z, 'YXZ')).add(Beast.PIVOT[HEAD])); }
}
