import { BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, ShaderMaterial, Vector3, type Material, type PerspectiveCamera } from 'three';
import type { Engine, Pose } from '../../core/Engine';
import { makeRandom } from '../../core/rng';
import { reducedMotion } from '../../core/settings';
import { bloom, FLORA, grassTuft, rock, shell, starfish } from '../../world/flora';
import { merge, placed } from '../../world/geo';
import { GLSL_NOISE, MAT, shared } from '../../world/materials';
import { blend, GOLD, lathe, orb, petal, PORCELAIN, put, ring, scallop, skin, TAU, type V3 } from '../../world/models/craft';
import { PAL } from '../../world/palette';
import { SHAPE, type Particles } from '../Particles';
import { ARENA } from './view';

/** Decor dat Golfspringen en Palmklimmen delen: eilandjes, boeien, schuimranden, meeuwen en springende vissen. */

/** Vormen worden één keer geboetseerd en daarna in elke ronde hergebruikt. */
const store = new Map<string, BufferGeometry>();
export const once = (key: string, build: () => BufferGeometry) => { let g = store.get(key); if (!g) store.set(key, g = build()); return g; };

export function model(g: BufferGeometry, m: Material, at: V3 = [0, 0, 0], ry = 0, s = 1, shadow = true): Mesh {
  const o = new Mesh(g, m);
  o.position.set(...at); o.rotation.y = ry; o.scale.setScalar(s); o.castShadow = shadow; o.receiveShadow = true;
  return o;
}

export const damp = (from: number, to: number, rate: number, dt: number) => to + (from - to) * Math.exp(-rate * dt);

interface Margins { top?: number; right?: number; bottom?: number; /** Bij ruimte over: hoger (0) of lager (1) in beeld. */ low?: number }
/**
 * Camera die alle punten precies in het vrije deel van het scherm past: standaard tussen de standen bovenaan en de knoppen onderaan.
 * `points` liggen ten opzichte van ARENA, marges zijn schermpixels. Vult `pose` in, zodat de camera na het draaien van een telefoon meebeweegt.
 */
export function frame(pose: Pose, camera: PerspectiveCamera, points: V3[], pitch: number, { top = 78, right = 0, bottom = innerHeight < 480 ? 114 : 128, low = 0.5 }: Margins = {}): Pose {
  const t = Math.tan(camera.fov * Math.PI / 360), left = t * camera.aspect * 0.97, side = left * (1 - 2 * right / innerWidth), up = t * (1 - 2 * top / innerHeight), down = t * (1 - 2 * bottom / innerHeight);
  const cos = Math.cos(pitch), sin = Math.sin(pitch), eye = points.map(([x, y, z]) => [x, y * cos - z * sin, y * sin + z * cos]), far = (f: (e: number[]) => number) => Math.max(...eye.map(f));
  // Per rand telt het punt dat er het verst overheen dreigt te steken.
  const e = far(([x, , w]) => x + side * w), s = far(([x, , w]) => -x + left * w), n = far(([, y, w]) => y + up * w), d = far(([, y, w]) => -y + down * w);
  const w = Math.max((e + s) / (side + left), (n + d) / (up + down)), x = (e - side * w + left * w - s) / 2, y0 = down * w - d, y = y0 + (n - up * w - y0) * (1 - low);
  pose.pos.set(x, y * cos + w * sin, -y * sin + w * cos).add(ARENA);
  pose.look.set(x, y * cos, -y * sin).add(ARENA);
  return pose;
}

/** Winnaar groot in beeld naast (of op een staand scherm boven) de uitslagkaart in het midden. */
export function spotlight(pose: Pose, engine: Engine, [x, y, z]: V3, pitch: number): Pose {
  const { camera } = engine, wide = camera.aspect > 1.2;
  frame(pose, camera, [[x - 2.1, y - 0.5, z], [x + 1.6, y - 0.5, z], [x, y + 3.2, z]], pitch, wide ? { right: innerWidth / 2 + Math.min(240, innerWidth / 2 - 16), bottom: 24 } : { bottom: innerHeight / 2 + 130 });
  // Wie weinig beweging wil, krijgt een beeldwissel in plaats van een vlucht.
  if (reducedMotion()) engine.snap(pose);
  return pose;
}

const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
/** Ronde schuimschulpen, dezelfde als langs de kust van de archipel. */
export const GLSL_LOBES = /* glsl */ `float lobes(vec2 p){ vec2 i=floor(p), f=fract(p); float d=9.;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 o=vec2(x,y); float h=h21(i+o); vec2 q=o+.5+.34*sin(uTime*.35+6.28*vec2(h,fract(h*7.3)))-f; d=min(d,dot(q,q)); }
  return sqrt(d); }`;

let foamMaterial: ShaderMaterial | undefined;
/** Schuimkraag en lichte ondiepte rond alles wat in het water staat, als één vlak vlies. Plekken zijn [x, z, straal, breedte]. */
export function foam(spots: [number, number, number, number][]): Mesh {
  const pos: number[] = [], at: number[] = [], idx: number[] = [];
  spots.forEach(([x, z, r, w], i) => {
    const q = r + w * 1.6;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(x + a * q, 0.035 + i * 0.002, z + b * q); at.push(a * q, b * q, r, w); }
    idx.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4, i * 4 + 3, i * 4 + 2);
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('at', new Float32BufferAttribute(at, 4)); g.setIndex(idx);
  foamMaterial ??= new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: shared.uTime },
    vertexShader: 'attribute vec4 at; varying vec4 vAt; varying vec2 vW; void main(){ vAt=at; vec4 w=modelMatrix*vec4(position,1.); vW=w.xz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: /* glsl */ `varying vec4 vAt; varying vec2 vW; uniform float uTime; ${GLSL_NOISE} ${GLSL_LOBES}
      void main(){
        float d=(length(vAt.xy)-vAt.z)/vAt.w, lb=lobes(vW*1.15), tide=sin(uTime*.8+vW.x*.4), fw=fwidth(d)+.02;
        float e1=d-.16-.07*tide+(lb-.45)*.34, edge=1.-smoothstep(-fw,fw,e1), roll=fract(uTime*.16+vAt.z*.37), e2=d-mix(.25,1.1,roll)+(lb-.45)*.3;
        float wave=(1.-smoothstep(.02,.05+fw,abs(e2)))*sin(roll*3.14)*.75, halo=1.-smoothstep(0.,1.15,d);
        vec3 c=mix(vec3(.50,.98,.90),mix(vec3(1.,.93,.92),vec3(1.,.99,.95),smoothstep(.1,.6,lb)),max(edge,wave));
        gl_FragColor=vec4(c,max(max(edge*.96,wave),halo*halo*.55)); ${OUT} }`,
  });
  const m = new Mesh(g, foamMaterial);
  m.renderOrder = 2;
  return m;
}

/** Boei: strandbal van koraal en parelmoer met een gouden kraag, en een klokje in een ring. */
export const buoy = () => once('boei', () => {
  const gore = (u: number) => Math.floor(u * 8) % 2, parts = [
    skin(48, 18, (u, v) => { const a = u * TAU, b = v * Math.PI, q = u * 8 % 1, k = Math.sin(b) * (0.62 + 0.03 * Math.sin(q * Math.PI) ** 0.5); return [Math.cos(a) * k, 0.22 - Math.cos(b) * 0.56, Math.sin(a) * k]; },
      (u, v) => blend(gore(u) ? [PAL.rose[0], PAL.coral[0], PAL.coral[1], PAL.coral[2]] : [PAL.lilac[1], PAL.shell, 0xffffff, 0xffffff], v)),
    lathe([[0.3, 0.7], [0.27, 0.8], [0.14, 0.86], [0.07, 0.94]], PAL.gold, { seg: 20, rows: 6, kind: GOLD }),
    ring(0.3, 0.05, PAL.gold, { p: [0, 1.22, 0], r: [Math.PI / 2, 0, 0], seg: 26, sides: 8, kind: GOLD }),
    lathe([[0.03, 1.42], [0.11, 1.36], [0.14, 1.22], [0.21, 1.1]], [PAL.mint[2], PAL.mint[1], PAL.lagoon[1]], { seg: 16, rows: 6 }), orb([PAL.shell, 0xffffff], { n: 5, p: [0, 1.08, 0], s: 0.065 }),
  ];
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; parts.push(orb([PAL.shell, 0xffffff], { n: 5, p: [Math.cos(a) * 0.68, 0.1, Math.sin(a) * 0.68], s: 0.07 })); }
  return merge(parts);
});

/** Snoer van parels en schelpen dat op het water drijft, van (x0) naar (x1) langs z = 0. */
export const pearlString = (x0: number, x1: number) => once(`snoer${x0}:${x1}`, () => {
  const n = Math.round((x1 - x0) / 0.34), parts: BufferGeometry[] = [];
  for (let i = 0; i <= n; i++) {
    const x = x0 + (x1 - x0) * i / n, z = Math.sin(i * 0.6) * 0.07;
    parts.push(i % 5 === 2 ? orb([PAL.coral[1], PAL.coral[2]], { n: 6, p: [x, 0.08, z], s: [0.15, 0.13, 0.13] }) : orb([PAL.shell, 0xffffff], { n: 5, p: [x, 0.07, z], s: 0.11 }));
  }
  return merge(parts);
});

/** Zandeilandje met graspolletje bovenop: [stenen en zand, planten, glansstukken]. Straal 1 op de waterlijn. */
export function islet(seed: number, r: number, height: number): Group {
  const g = new Group(), key = `${seed}:${r}:${height}`, rnd = makeRandom(seed);
  const sand = once(`zand${key}`, () => merge([
    lathe([[r * 1.2, -0.9], [r * 1.04, -0.05], [r * 0.93, height * 0.45], [r * 0.7, height * 0.86], [r * 0.35, height], [0, height * 1.02]], [PAL.apricot[0], 0xf2b98c, PAL.apricot[2], PAL.shell, PAL.pearl], { seg: 44, rows: 16, lobes: 5, depth: 0.05, r: [0, rnd() * TAU, 0] }),
    ...[0, 1, 2].map((i) => { const a = 2.4 + i * 1.9 + rnd(), s = r * (0.16 + rnd() * 0.1); return placed(rock(seed + i), [Math.cos(a) * r * 0.82, height * 0.35, -Math.abs(Math.sin(a)) * r * 0.72], a, s); }),
  ]));
  const green = once(`groen${key}`, () => merge([0, 1, 2, 3, 4].map((i) => {
    const a = i * 1.31 + rnd(), d = r * (0.5 + rnd() * 0.25), s = 0.42 + rnd() * 0.25;
    return placed(i % 2 ? bloom(i > 2 ? PAL.lilac : PAL.rose, PAL.gold, seed + i) : grassTuft(seed + i), [Math.cos(a) * d, height * 0.8, Math.sin(a) * d * 0.8], a, s);
  })));
  const gems = once(`glans${key}`, () => {
    const a = 0.9 + rnd() * 0.5, b = 2.2 + rnd() * 0.4;
    return merge([scallop(r * 0.24, [PAL.pearl, PAL.rose[2]], [PAL.rose[1], PAL.rose[2]], { ribs: 7, seg: 35, rows: 5, p: [Math.cos(a) * r * 0.82, height * 0.5, Math.sin(a) * r * 0.82], r: [-0.7, 0.5, 0.2] }),
      orb([PAL.shell, 0xffffff], { n: 8, p: [Math.cos(b) * r * 0.84, height * 0.55, Math.sin(b) * r * 0.84], s: r * 0.07 })]);
  });
  const small = once(`strand${key}`, () => merge([placed(starfish(), [r * 0.12, height * 0.72, r * 0.72], 0.7, 0.8), placed(shell(seed), [-r * 0.5, height * 0.62, r * 0.62], 2, 0.7)]));
  g.add(model(sand, MAT.solid), model(green, FLORA, undefined, 0, 1, false), model(gems, PORCELAIN), model(small, MAT.prop, undefined, 0, 1, false));
  return g;
}

/** Ring in de kleur van een speler, met parels eromheen. */
export const colorRing = (color: string, r: number, thick: number) => once(`ring${color}${r}`, () => {
  const c = new Color(color), deep = c.clone().multiplyScalar(0.72).getHex(), lit = c.clone().lerp(new Color(0xffffff), 0.32).getHex();
  return ring(r, thick, [deep, c.getHex(), lit], { seg: 52, sides: 10, squash: 0.7 });
});

const gullBody = () => once('meeuw', () => merge([
  orb([PAL.sky[2], PAL.pearl, 0xffffff], { n: 10, s: [0.2, 0.17, 0.44] }), orb([PAL.pearl, 0xffffff], { n: 9, p: [0, 0.12, 0.4], s: 0.15 }),
  petal(0.2, 0.05, [PAL.apricot[1], PAL.apricot[0]], { n: 5, thick: 0.04, p: [0, 0.1, 0.5], r: [0, -Math.PI / 2, 0] }), petal(0.36, 0.13, [PAL.pearl, PAL.sky[2]], { n: 5, thick: 0.03, p: [0, 0.02, -0.34], r: [0, Math.PI / 2, 0] }),
  ...[-1, 1].map((s) => orb([PAL.plum], { n: 4, p: [s * 0.115, 0.16, 0.48], s: 0.028 })),
]));
/** Vleugels in een V; de hoogte schalen van plus naar min laat ze klappen. */
const gullWings = () => once('vleugels', () => merge([-1, 1].map((s) => put(petal(1.15, 0.2, [0xffffff, PAL.pearl, PAL.sky[1], PAL.peri[0]], { n: 9, thick: 0.035, peak: 1.3, lift: 0.34, droop: 0.02 }), { p: [s * 0.1, 0.06, 0.05], r: [0, s > 0 ? 0.12 : -0.12, 0], s: [s, 1, 1] }))));

const fishBody = () => once('vis', () => merge([
  orb([PAL.pearl, PAL.coral[2], PAL.coral[1]], { n: 12, s: [0.2, 0.27, 0.48] }), ring(0.22, 0.035, [PAL.pearl], { p: [0, 0, 0.12], r: [Math.PI / 2, 0, 0], s: [0.86, 1.18, 1], seg: 22, sides: 6 }),
  ...[-1, 1].flatMap((s) => [petal(0.42, 0.13, [PAL.apricot[1], PAL.gold[2]], { n: 5, thick: 0.03, p: [0, 0, -0.4], r: [0, Math.PI / 2, s * 0.7] }), orb([0xffffff], { n: 6, p: [s * 0.14, 0.08, 0.31], s: 0.07 }), orb([PAL.plum], { n: 5, p: [s * 0.19, 0.09, 0.335], s: 0.038 }), petal(0.26, 0.09, [PAL.apricot[1], PAL.gold[2]], { n: 5, thick: 0.02, p: [s * 0.16, -0.06, 0.06], r: [0, s > 0 ? 0.8 : Math.PI - 0.8, -0.3] })]),
  petal(0.4, 0.12, [PAL.apricot[1], PAL.gold[2]], { n: 5, thick: 0.02, p: [0, 0.2, 0.12], r: [Math.PI / 2, 0, 0.5 + Math.PI / 2] }),
]));

/** Leven in de verte: drie meeuwen op hun rondje en af en toe een vis die opspringt. `reach` = halve breedte van het speelveld. */
export class Wildlife extends Group {
  private gulls: { body: Group; wings: Mesh; r: number; y: number; at: number; pace: number }[] = [];
  private fish = model(fishBody(), PORCELAIN); private from = new Vector3(); private side = 1; private jump = -1; private next = 1.6;
  private at = new Vector3();

  constructor(private reach: number, height: number, private fx: Particles) {
    super();
    for (let i = 0; i < 3; i++) {
      const body = new Group(), wings = model(gullWings(), PORCELAIN, [0, 0, 0], 0, 1, false);
      body.add(model(gullBody(), PORCELAIN, [0, 0, 0], 0, 1, false), wings); body.scale.setScalar(0.85 + i * 0.12);
      this.gulls.push({ body, wings, r: reach * 0.8 + i * 3, y: height + i * 1.1, at: i * 2.3, pace: 0.24 - i * 0.03 }); this.add(body);
    }
    this.fish.visible = false; this.add(this.fish);
  }

  update(dt: number, time: number) {
    const calm = reducedMotion();
    for (const g of this.gulls) {
      const a = g.at + time * g.pace * (calm ? 0.3 : 1), glide = Math.max(0, Math.sin(time * 0.6 + g.at));
      g.body.position.set(Math.cos(a) * g.r, g.y + Math.sin(time * 0.7 + g.at) * 0.4, -13 + Math.sin(a) * 5);
      g.body.rotation.set(0, Math.atan2(-Math.sin(a) * g.r, Math.cos(a) * 5), 0);
      g.wings.scale.y = 0.25 + Math.sin(time * 9 + g.at) * (1 - glide * 0.85);
    }
    if (calm) return;
    if (this.jump < 0) {
      if ((this.next -= dt) > 0) return;
      this.side = -this.side; this.jump = 0; this.fish.visible = true;
      this.from.set(this.side * (this.reach + 1.5 + Math.random() * 2), 0, -5 - Math.random() * 4); this.splash(this.from);
    }
    this.jump += dt / 0.95;
    const t = Math.min(1, this.jump), f = this.fish;
    f.position.set(this.from.x + this.side * t * 2.6, 4 * t * (1 - t) * 1.9 - 0.25, this.from.z);
    f.rotation.set(0, this.side * Math.PI / 2, 0); f.rotateX((t - 0.5) * 2.1);
    if (this.jump >= 1) { this.jump = -1; this.next = 2.5 + Math.random() * 3; f.visible = false; this.splash(this.at.copy(f.position)); }
  }
  private splash(p: Vector3) { splash(this.fx, this.at.copy(p).setY(0).add(ARENA), 0.45); }
}

/** Plons met ronde druppels, schuim en rimpels. `at` in wereldmaten. */
export function splash(fx: Particles, at: Vector3, size = 1) {
  fx.ripple(at, PAL.pearl, 3.6 * size, 0.8); fx.ripple(at, PAL.lagoon[2], 5.6 * size, 1.1);
  fx.burst(at, [PAL.lagoon[2], PAL.sky[2], PAL.pearl], { count: Math.round(22 * size), speed: 3.4 * size, up: 7.5 * Math.sqrt(size), size: 0.3 * Math.sqrt(size), life: 0.85, gravity: 13, drag: 0.5, spread: 0.5 * size, shapes: [SHAPE.pearl, SHAPE.pearl, SHAPE.bubble] });
  fx.burst(at, [PAL.pearl, 0xffffff], { count: Math.round(12 * size), speed: 2.6 * size, up: 2.6 * size, size: 1.1 * size, life: 0.6, gravity: 3, drag: 2.4, grow: 0.8 * size, alpha: 0.75, spread: 0.5 * size, shapes: [SHAPE.puff] });
}

/** Ruimt wat per ronde gemaakt is op; vormen uit de voorraad en gedeelde materialen blijven. */
export function release(g: Group) {
  const kept = new Set(store.values());
  g.traverse((o) => { if (o instanceof Mesh && !kept.has(o.geometry)) o.geometry.dispose(); });
}
