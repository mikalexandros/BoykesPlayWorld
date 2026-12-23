import { BoxGeometry, CatmullRomCurve3, Group, Mesh, Quaternion, SphereGeometry, TorusGeometry, TubeGeometry, Vector3, type BufferGeometry, type Camera } from 'three';
import { blossom, orb, pillow, TAU } from './shapes';
import { ease, type Timeline } from '../core/tween';
import { merge, part } from '../world/geo';
import { gloss, MAT } from '../world/materials';
import { PAL } from '../world/palette';
import { SHAPE, SoftSprites } from './Particles';

const NORMAL: Record<number, Vector3> = { 1: new Vector3(0, 0, 1), 6: new Vector3(0, 0, -1), 2: new Vector3(0, 1, 0), 5: new Vector3(0, -1, 0), 3: new Vector3(1, 0, 0), 4: new Vector3(-1, 0, 0) };
const PIPS: Record<number, [number, number][]> = { 1: [[0, 0]], 2: [[-1, 1], [1, -1]], 3: [[-1, 1], [0, 0], [1, -1]], 4: [[-1, -1], [1, 1], [-1, 1], [1, -1]], 5: [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], 6: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]] };
const HALF = 0.74, POW = 4.6, FRONT = new Vector3(0, 0, 1);

/** Bolle kubus: |x|ⁿ+|y|ⁿ+|z|ⁿ = 1. Plek op het voorvlak en de bijbehorende normaal. */
const lift = (x: number, y: number) => new Vector3(x, y, Math.max(0, 1 - Math.abs(x) ** POW - Math.abs(y) ** POW) ** (1 / POW));
const normal = (p: Vector3) => new Vector3(...p.toArray().map((v) => Math.sign(v) * Math.abs(v) ** (POW - 1)) as [number, number, number]).normalize();
/** Zet een inlegstuk (kijkt naar +z) op het oppervlak bij `p`. */
const inlay = (g: BufferGeometry, p: Vector3, depth = 0) => g.applyQuaternion(new Quaternion().setFromUnitVectors(FRONT, normal(p))).translate(...p.clone().multiplyScalar(HALF).addScaledVector(normal(p), depth).toArray());

/** De bolle kubus zelf; `n` = verfijning. */
function cube(n: number) {
  const box = new BoxGeometry(2, 2, 2, n, n, n), pos = box.attributes.position, nor = box.attributes.normal, v = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).set(Math.tan(v.x * 0.785), Math.tan(v.y * 0.785), Math.tan(v.z * 0.785));
    v.multiplyScalar((Math.abs(v.x) ** POW + Math.abs(v.y) ** POW + Math.abs(v.z) ** POW) ** (-1 / POW));
    const m = normal(v); nor.setXYZ(i, m.x, m.y, m.z); pos.setXYZ(i, v.x * HALF, v.y * HALF, v.z * HALF);
  }
  return box;
}

/** Eenvoudige dobbelsteen met grote ogen, voor pictogrammen. `faces` = de kanten die in beeld zijn; `size` is de ribbe. */
export function miniDie(size: number, faces: readonly number[], body: readonly [number, number], pip: number): BufferGeometry {
  const parts = [part(cube(7), body[0], body[1], { sharp: true })], ball = new SphereGeometry(1, 12, 8);
  for (const f of faces) for (const [x, y] of PIPS[f]) parts.push(inlay(part(ball, pip, pip, { s: [0.18, 0.18, 0.05] }), lift(x * 0.44, y * 0.44)).applyQuaternion(new Quaternion().setFromUnitVectors(FRONT, NORMAL[f])));
  return merge(parts).scale(size / HALF / 2, size / HALF / 2, size / HALF / 2);
}

function build() {
  const glass = [part(cube(18), 0xffffff, 0xffffff, { sharp: true })], gold: BufferGeometry[] = [], berry = 0x7a1f5c, deep = 0x43144a;
  for (let f = 1; f <= 6; f++) {
    const q = new Quaternion().setFromUnitVectors(FRONT, NORMAL[f]), onFace = (g: BufferGeometry) => g.applyQuaternion(q);
    // Dun gouden kader, ingelegd rond elk vlak
    const frame = new CatmullRomCurve3(Array.from({ length: 48 }, (_, i) => { const a = i / 48 * TAU, c = Math.cos(a), s = Math.sin(a), r = 0.71 / (c ** 4 + s ** 4) ** 0.25; return lift(c * r, s * r).multiplyScalar(HALF); }), true);
    gold.push(onFace(part(new TubeGeometry(frame, 72, 0.017, 6, true), PAL.gold[1], PAL.gold[2])));
    if (f === 1) {
      // De één is een bloesem met een parel als hart
      const p = lift(0, 0), petals = blossom(0.3);
      gold.push(onFace(inlay(part(pillow(blossom(0.345), 0.05, 60, 4), PAL.gold[1], PAL.gold[2]), p)));
      glass.push(onFace(inlay(part(pillow(petals, 0.085, 60, 5), PAL.rose[0], PAL.coral[1]), p)));
      gold.push(onFace(inlay(part(new TorusGeometry(0.088, 0.02, 8, 24), PAL.gold[1], PAL.gold[2]), p, 0.085)));
      glass.push(onFace(orb([0, 0, HALF + 0.09], [0.08, 0.08, 0.055], PAL.shell, PAL.pearl, 3)));
      continue;
    }
    for (const [x, y] of PIPS[f]) {
      const p = lift(x * 0.4, y * (f === 6 ? 0.43 : 0.4));
      gold.push(onFace(inlay(part(new TorusGeometry(0.132, 0.026, 8, 28), PAL.gold[1], PAL.gold[2]), p, 0.004)));
      glass.push(onFace(inlay(part(new SphereGeometry(1, 20, 12), deep, berry, { s: [0.128, 0.128, 0.05] }), p)));
    }
  }
  // Pareltjes op de hoeken, in een gouden zetting
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
    const p = new Vector3(x, y, z).multiplyScalar(3 ** (-1 / POW));
    gold.push(inlay(part(new TorusGeometry(0.07, 0.022, 8, 20), PAL.gold[1], PAL.gold[2]), p));
    glass.push(inlay(orb([0, 0, 0.008], [0.066, 0.066, 0.05], PAL.shell, PAL.pearl, 3), p));
  }
  return [merge(glass), merge(gold)];
}

/** Opaal: melkachtig glas waarvan de kleur meeschuift met de kijkhoek. Ingelegde delen houden hun eigen kleur. */
const OPAL = gloss(0.12, 0, {
  rim: 0.6, glow: 0.14,
  attributesGLSL: { vertex: 'varying vec3 vOP;', assign: 'vOP = position;', fragment: `varying vec3 vOP;
    vec3 opal(float t){ t = fract(t)*4.; vec3 a=vec3(1.,.22,.44), b=vec3(1.,.46,.18), c=vec3(.16,.76,.66), d=vec3(.44,.26,.96);
      return t<1. ? mix(a,b,smoothstep(0.,1.,t)) : t<2. ? mix(b,c,smoothstep(0.,1.,t-1.)) : t<3. ? mix(c,d,smoothstep(0.,1.,t-2.)) : mix(d,a,smoothstep(0.,1.,t-3.)); }` },
  colorGLSL: /* glsl */ `if (min(vColor.r, min(vColor.g, vColor.b)) > .98) {
      vec3 V = normalize(cameraPosition - vWP); float f = saturate(dot(normalize(vWN), V)); vec3 q = abs(vOP)/${HALF};
      float top = max(q.x, max(q.y, q.z)); vec3 e = q*q*q*q; float side = pow(max(0., e.x+e.y+e.z - top*top*top*top), .25), band = smoothstep(.69,.73,side);
      float ph = vOP.y*.30 + vOP.x*.24 - vOP.z*.20 + f*.42 + vn(vOP.xy*1.7 + vOP.z*1.3 + uTime*.12)*.26;
      vec3 c = mix(opal(ph), vec3(1.,.95,.92), .30 + .20*vn(vOP.yz*2.6 + vOP.x*2.));
      c = mix(c, opal(ph + .16)*.80, band*.85);
      c += vec3(.26,.15,.10) * pow(f, 3.) * smoothstep(.75,.0,side);
      diffuseColor.rgb = c;
    }`,
});

let models: BufferGeometry[] | undefined;
const SPARKS = 9, HALO = SPARKS, ORIGIN = new Quaternion(), TILT = new Quaternion().setFromAxisAngle(new Vector3(-0.6, 0.8, 0).normalize(), -0.13);

/** Dobbelsteen die boven de speler zweeft. `reveal` laat hem landen op de worp die de spelregels bepaalden. */
export class Dice extends Group {
  /** Wordt aangeroepen op het moment dat de worp zichtbaar tot stilstand komt. */
  onSettle: () => void = () => {};
  private cube = new Group(); private sparks = new SoftSprites(SPARKS + 1);
  /** Twee stenen naast elkaar tuimelen en deinen elk op hun eigen maat. */
  private static made = 0; private readonly odd = Dice.made++ % 2;
  private rolling = false; private time = this.odd * 1.7; private energy = 1; private base = 0;
  private axis = new Vector3(); private turn = new Quaternion(); private p = new Vector3();
  constructor() {
    super();
    const [glass, gold] = (models ??= build()).map((g, i) => new Mesh(g, i ? MAT.gold : OPAL));
    glass.castShadow = true;
    this.cube.add(glass, gold); this.add(this.cube, this.sparks); this.visible = false;
    for (let i = 0; i < SPARKS; i++) this.sparks.tint(i, [PAL.gold[2], PAL.rose[2], PAL.mint[2]][i % 3]);
    this.sparks.tint(HALO, 0xffe9c0);
  }

  async appear(tl: Timeline, at: Vector3) {
    this.position.copy(at); this.base = at.y; this.visible = true; this.rolling = false; this.energy = 1; this.cube.scale.setScalar(1); this.cube.position.y = 0;
    this.cube.rotation.set(0.45, this.odd ? 0.75 : -0.6, this.odd ? -0.2 : 0.12);
    await tl.tween(0.35, (t) => this.scale.setScalar(Math.max(0.01, t)), ease.back);
  }

  async reveal(tl: Timeline, value: number) {
    // Vanaf de huidige stand twee slagen rond één as, precies uitkomend op de juiste kant
    const target = TILT.clone().multiply(new Quaternion().setFromUnitVectors(NORMAL[value], FRONT)), d = this.cube.quaternion.clone().multiply(target.clone().invert());
    if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w);
    const s = Math.sqrt(Math.max(0, 1 - d.w * d.w)), angle = 2 * Math.acos(Math.min(1, d.w)) + TAU * 2;
    if (s > 0.01) this.axis.set(d.x / s, d.y / s, d.z / s); else this.axis.set(0.8, 0.6, 0);
    const pose = (a: number) => this.cube.quaternion.setFromAxisAngle(this.axis, a).multiply(target);
    const squash = (k: number) => this.cube.scale.set(1 - k * 0.5, 1 + k, 1 - k * 0.5);
    this.rolling = true;
    await tl.tween(0.5, (t) => {
      const hop = Math.sin(t * Math.PI);
      pose(angle * (1 - t) ** 1.7 - 0.24 * t); squash(t < 0.12 ? -0.28 * (1 - t / 0.12) : hop * 0.12);
      this.position.y = this.base + hop * 0.95; this.scale.setScalar(1 + ease.out(t) * 0.16); this.energy = 1 + hop;
    }, ease.linear);
    this.onSettle();
    await tl.tween(0.3, (t) => { const w = Math.exp(-t * 4.5) * Math.cos(t * 11) * (1 - t); pose(-0.24 * w); squash(-0.2 * w); }, ease.linear);
    await tl.wait(0.25);
    await tl.tween(0.2, (t) => { this.scale.setScalar(Math.max(0.01, 1.16 * (1 - t))); });
    this.visible = false;
  }

  dispose() { this.sparks.dispose(); }

  update(dt: number, camera: Camera) {
    if (!this.visible) return;
    this.time += dt;
    this.lookAt(camera.position);
    const t = this.time;
    if (!this.rolling) {
      this.position.y = this.base + Math.sin(t * 1.9) * 0.11;
      this.cube.quaternion.premultiply(this.turn.setFromAxisAngle(this.axis.set(0.5 + Math.sin(t * 0.7) * 0.4, 0.85, 0.1).normalize(), dt * 1.15));
    }
    for (let i = 0; i < SPARKS; i++) {
      const a = i / SPARKS * TAU + (i % 3) * 0.17 + t * (0.9 + this.energy * 0.25), r = 1.24 + (i % 3) * 0.09, tw = 0.65 + 0.35 * Math.sin(t * 3.1 + i * 2.3);
      this.p.set(Math.cos(a) * r, Math.sin(a) * 0.42 + Math.cos(a) * 0.3, this.rolling ? -Math.abs(Math.sin(a)) * r : Math.sin(a) * r);
      this.sparks.put(i, i % 3 === 2 ? SHAPE.pearl : SHAPE.glint, this.p, ORIGIN, (i % 3 === 2 ? 0.1 : 0.34 + (i % 2) * 0.14) * tw * this.energy, 1);
    }
    this.sparks.put(HALO, SHAPE.puff, this.p.set(0, 0, -1), ORIGIN, 4.2 + Math.sin(t * 1.9) * 0.2, 0.62);
  }
}
