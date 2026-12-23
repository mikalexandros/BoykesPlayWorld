import { BoxGeometry, BufferAttribute, Color, ConeGeometry, CylinderGeometry, Group, Matrix4, Mesh, ShaderMaterial, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LEVEL } from './rules';
import { ball, bar, cityMaterial, INK, join, piece, ROLE, soft } from './shapes';
import type { SkyUniforms } from './sky';
import { Pile } from './storeys';

const STREET = -LEVEL;

/** Bouwterrein: een zwevend stuk stad met stoep, bomen, lantaarns en een bankje. De winkel op de begane grond tekent `Storeys`. */
const plot = () => {
  const tree = (x: number, z: number, s: number): BufferGeometry[] => [piece(new CylinderGeometry(0.06, 0.09, 0.7, 6), INK.wood, { p: [x, STREET + 0.35 * s, z], s }), ball(0.46, INK.leaf, [x, STREET + 0.98 * s, z], { s, low: INK.moss, d: s > 1 ? 2 : 1 }), ball(0.32, '#8ed069', [x + 0.24 * s, STREET + 1.26 * s, z + 0.1], { s, low: INK.leaf }), piece(new CylinderGeometry(0.26, 0.26, 0.06, 12), INK.stone, { p: [x, STREET + 0.02, z] })];
  const lamp = (x: number, z: number) => [piece(new CylinderGeometry(0.03, 0.045, 1.5, 6), INK.navy, { p: [x, STREET + 0.75, z] }), ball(0.13, '#fff3c8', [x, STREET + 1.56, z], { role: ROLE.lamp }), piece(new ConeGeometry(0.19, 0.12, 8), INK.navy, { p: [x, STREET + 1.7, z] })];
  const shrubs = [[2.2, 2.5, 0.2], [2.5, 2.42, 0.26], [2.84, 2.5, 0.19], [2.9, 0.4, 0.24]].map(([x, z, r], i) => ball(r, i % 2 ? INK.leaf : INK.moss, [x, STREET + r * 0.6, z], { low: INK.moss, d: 1 }));
  return join([
    soft(6.5, 0.34, 4.9, 0.14, INK.path, [0, STREET - 0.17, 0.35], { seg: 2 }), soft(6.2, 0.5, 4.6, 0.2, '#ffffff', [0, STREET - 0.55, 0.35], { role: ROLE.accent, seg: 2 }),
    piece(new CylinderGeometry(2.75, 1.2, 1.5, 8), '#7f8cb8', { p: [0, STREET - 1.5, 0.35], s: [1.05, 1, 0.75], low: '#3c4778' }), piece(new CylinderGeometry(1.2, 0.35, 1.1, 8), '#5a669a', { p: [0, STREET - 2.75, 0.35], low: '#2f3866' }),
    ...[-1.7, -0.6, 0.6, 1.7].map((x) => ball(0.09, '#fff3c8', [x * 1.35, STREET - 0.55, 2.68], { role: ROLE.lamp })),
    ...tree(2.8, -1.1, 1.25), ...tree(-2.75, 1.4, 0.85), ...lamp(-2.35, 2.35), ...lamp(1.45, 2.5), ...shrubs,
    soft(0.8, 0.07, 0.26, 0.03, INK.wood, [-1.2, STREET + 0.3, 2.35]), bar(0.8, 0.22, 0.05, INK.wood, [-1.2, STREET + 0.46, 2.24]), bar(0.06, 0.3, 0.22, INK.navy, [-1.5, STREET + 0.15, 2.35]), bar(0.06, 0.3, 0.22, INK.navy, [-0.9, STREET + 0.15, 2.35]),
    soft(0.62, 0.2, 0.3, 0.05, INK.cream, [0.75, STREET + 0.1, 2.45]), ...[0, 1, 2].map((i) => ball(0.13, [INK.rose, INK.sun, INK.leaf][i], [0.57 + i * 0.18, STREET + 0.28, 2.45], { d: 1 })),
  ]);
};

/** Verhoogde weg voor de terreinen langs, met strepen, reling en pijlers. */
function highway(span: number) {
  const n = Math.ceil(span / 4), parts: BufferGeometry[] = [soft(span, 0.36, 2.3, 0.1, INK.road, [0, STREET - 0.62, 4.55]), soft(span, 0.3, 0.16, 0.05, INK.cream, [0, STREET - 0.38, 5.68]), soft(span, 0.22, 0.12, 0.05, INK.cream, [0, STREET - 0.4, 3.42])];
  for (let i = 0; i < n; i++) { const x = (i + 0.5) / n * span - span / 2; parts.push(bar(1, 0.012, 0.07, INK.white, [x, STREET - 0.432, 4.55])); if (i % 2) parts.push(piece(new CylinderGeometry(0.3, 0.42, 6, 8), '#8f9ac4', { p: [x, STREET - 3.7, 4.6], low: '#59649a' }), ball(0.07, '#fff3c8', [x, STREET - 0.2, 5.68], { role: ROLE.lamp })); }
  return join(parts);
}
/** Bestelwagentje met een blok achterop, en een gewone auto; kijken naar +x. Hun schaduw is een donkere plaat op de weg. */
const wheels = (at: number[], z: number, r: number) => at.flatMap((x) => [-1, 1].map((s) => piece(new CylinderGeometry(r, r, 0.12, 10), '#232b4d', { p: [x, r, s * z], r: [Math.PI / 2, 0, 0] })));
const lights = (x: number, back: number, z: number, y: number) => [-1, 1].flatMap((s) => [ball(0.06, '#fff3c8', [x, y, s * z], { role: ROLE.lamp, d: 0 }), bar(0.03, 0.08, 0.1, '#ff4a4a', [back, y, s * z], { role: ROLE.lamp })]);
const truck = () => join([
  bar(2.1, 0.01, 0.95, '#363e60', [0.05, 0.004, -0.06]), soft(0.62, 0.66, 0.76, 0.1, '#ffffff', [0.72, 0.56, 0], { role: ROLE.wall, seg: 2 }), bar(0.3, 0.26, 0.7, '#ffffff', [0.9, 0.68, 0], { role: ROLE.glass, low: '#8fa6cc' }), soft(1.9, 0.14, 0.72, 0.04, INK.navy, [0.05, 0.24, 0]),
  soft(1.2, 0.56, 0.7, 0.05, '#ffffff', [-0.32, 0.62, 0], { role: ROLE.accent }), bar(1.24, 0.08, 0.74, INK.cream, [-0.32, 0.36, 0]), ...[-0.62, -0.32, -0.02].map((x) => bar(0.17, 0.24, 0.72, '#ffffff', [x, 0.66, 0], { role: ROLE.glass, low: '#8fa6cc' })), ...wheels([0.62, -0.62], 0.32, 0.17), ...lights(1.03, -0.94, 0.26, 0.36)]);
const car = () => join([
  bar(1.25, 0.01, 0.78, '#363e60', [0, 0.004, -0.06]), soft(1.15, 0.3, 0.6, 0.1, '#ffffff', [0, 0.3, 0], { role: ROLE.wall, seg: 2 }), soft(0.62, 0.3, 0.52, 0.1, '#ffffff', [-0.05, 0.54, 0], { role: ROLE.wall, seg: 2 }), bar(0.5, 0.17, 0.54, '#ffffff', [-0.05, 0.55, 0], { role: ROLE.glass, low: '#8fa6cc' }), ...wheels([0.34, -0.34], 0.26, 0.13), ...lights(0.57, -0.57, 0.2, 0.32)]);

/** Skyline: één model van dozen met een raampatroon uit de shader. */
function skyline(u: SkyUniforms, random: () => number, span: number) {
  const parts: BufferGeometry[] = [], r = (lo: number, hi: number) => lo + random() * (hi - lo), tints = ['#e9a987', '#d98f7d', '#f0c59b', '#9fb4dc', '#c9a0b8', '#e8d3b4'];
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, tint: string, seed: number, plain = false) => {
    const g = new BoxGeometry(w, h, d).translate(x, y + h / 2, z), uv = g.attributes.uv, col = new Float32Array(24 * 3), look = new Float32Array(24 * 2), c = new Color(tint);
    for (let i = 0; i < 24; i++) { const f = Math.floor(i / 4), side = f < 2 ? d : w, size = 1 - z / 55; uv.setXY(i, Math.max(1, Math.round(side / size / 0.72)) * uv.getX(i), uv.getY(i) * h / size); c.toArray(col, i * 3); look[i * 2] = plain || f === 2 || f === 3 ? 0 : 1; look[i * 2 + 1] = seed; }
    g.setAttribute('color', new BufferAttribute(col, 3)); g.setAttribute('look', new BufferAttribute(look, 2)); parts.push(g);
  };
  const house = (x: number, z: number, w: number, h: number) => {
    const seed = Math.floor(random() * 900), tint = tints[Math.floor(random() * tints.length)], kind = Math.floor(random() * 4), base = -9, d = w * 0.8;
    if (kind === 0) { box(x, base, z, w, h - base, d, tint, seed); box(x, h, z, w * 0.7, h * 0.18 + 0.5, d * 0.7, tint, seed + 1); box(x, h * 1.18 + 0.5, z, w * 0.4, 0.7, d * 0.4, tint, seed + 2); box(x, h * 1.18 + 1.2, z, 0.12, 1.8, 0.12, '#5a6690', 0, true); }
    if (kind === 1) { box(x, base, z, w, h - base, d, tint, seed); box(x, h, z, w * 1.06, 0.3, d * 1.06, '#f4e3cb', 0, true); box(x + w * 0.2, h + 0.3, z, w * 0.3, 0.7, d * 0.4, tint, 0, true); }
    if (kind === 2) { box(x - w * 0.2, base, z, w * 0.6, h - base, d, tint, seed); box(x + w * 0.28, base, z + 0.3, w * 0.5, h * 0.72 - base, d, tint, seed + 3); box(x - w * 0.2, h, z, w * 0.66, 0.24, d * 1.06, '#f4e3cb', 0, true); }
    if (kind === 3) { box(x, base, z, w, h - base, d, tint, seed); const roof = new ConeGeometry(w * 0.72, w * 0.7, 4, 1).rotateY(Math.PI / 4).translate(x, h + w * 0.35, z).toNonIndexed(), n = roof.attributes.position.count, c = new Color('#c86a5e'), col = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(col, i * 3); roof.setAttribute('color', new BufferAttribute(col, 3)); roof.setAttribute('look', new BufferAttribute(new Float32Array(n * 2), 2)); roof.setIndex([...Array(n).keys()]); parts.push(roof); }
  };
  for (const [z, n, lo, hi, w] of [[-17, 10, -3.4, 0.2, 2.3], [-28, 15, -1.6, 3.4, 2.9], [-44, 20, -0.5, 6.8, 3.6], [-68, 24, 0.5, 11.5, 4.8]] as const) {
    const half = span * 0.55 + 10 - z * 0.55;
    for (let i = 0; i < n; i++) { const x = ((i + r(0.2, 0.8)) / n - 0.5) * 2 * half; house(x, z + r(-3, 3), w * r(0.75, 1.25), lo + (hi - lo) * random() ** 1.4); }
  }
  const g = mergeGeometries(parts); parts.forEach((p) => p.dispose());
  return new Mesh(g, new ShaderMaterial({
    uniforms: { ...u }, vertexColors: true,
    vertexShader: 'attribute vec2 look; varying vec2 vUv; varying vec2 vLook; varying vec3 vC; varying vec3 vN; varying float vFar; varying float vY; void main(){ vUv = uv; vLook = look; vC = color; vN = normal; vY = position.y; vec4 v = modelViewMatrix * vec4(position, 1.); vFar = -v.z; gl_Position = projectionMatrix * v; }',
    fragmentShader: /* glsl */ `varying vec2 vUv; varying vec2 vLook; varying vec3 vC; varying vec3 vN; varying float vFar; varying float vY; uniform float uNight; uniform vec3 uLit, uShade, uLow, uMid, uTop;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 9173.7); }
      void main(){
        float l = .62 + .34 * vN.y + .28 * vN.x + .14 * vN.z; vec3 c = vC * mix(uShade, uLit, clamp(l, 0., 1.)) * mix(1., .62, uNight);
        float fog = clamp((vFar - 30.) / 85., 0., 1.); fog = .2 + .66 * fog;
        if (vLook.x > .5) { vec2 g = vUv / vec2(1., .92), f = fract(g), id = floor(g) + vLook.y; vec2 e = fwidth(g); float blur = clamp(max(e.x, e.y) * 1.6, 0., 1.);
          float w = smoothstep(.2 - e.x, .2 + e.x, f.x) * smoothstep(.8 + e.x, .8 - e.x, f.x) * smoothstep(.22 - e.y, .22 + e.y, f.y) * smoothstep(.78 + e.y, .78 - e.y, f.y); w = mix(w, .36, blur);
          float on = step(hash(id), mix(.05, .5, uNight)); c = mix(c, mix(c * .55, uTop, .4), w * .62 * (1. - on)); vec3 glow = mix(vec3(1., .7, .34), vec3(1., .88, .62), hash(id + 3.));
          c = mix(c, uLow * .6 + uMid * .4, fog * (1. - w * on * uNight * .55)); c = mix(c, glow * mix(.95, 1.15, uNight), w * on * mix(.18, .85, uNight) * (1. - fog * .6) * (1. - blur * .45)); }
        else c = mix(c, uLow * .6 + uMid * .4, fog);
        c = mix(c, uLit * .55 + uLow * .45, smoothstep(1.5, -5., vY) * .8);
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
}

interface Ride { x: number; z: number; v: number; truck: boolean; wall: Color; accent: Color }

/** Alles op en rond de straat: terreinen, weg met verkeer en de skyline erachter. */
export class City extends Group {
  private plots: Pile; private trucks: Pile; private cars: Pile; private rides: Ride[] = []; private m = new Matrix4(); private street = new Group();
  constructor(private u: SkyUniforms, lanes: { x: number; color: string }[], random: () => number, private span: number) {
    super();
    const mat = cityMaterial(u), white = new Color('#ffffff');
    this.plots = new Pile(plot(), mat, lanes.length); this.trucks = new Pile(truck(), mat, 8, false); this.cars = new Pile(car(), mat, 10, false);
    this.plots.begin(); for (const l of lanes) this.plots.put(this.m.makeTranslation(l.x, 0, 0), white, new Color(l.color).lerp(white, 0.1), 1, 1); this.plots.end();
    const road = new Mesh(highway(span + 130), mat); road.receiveShadow = true;
    const paint = ['#ff8a3c', '#fff0da', '#e8573f', '#3f8fe0', '#5fb556', '#f7b02f'];
    for (let i = 0; i < 12; i++) { const right = i % 2 === 0; this.rides.push({ x: (i / 12 - 0.5) * (span + 76), z: right ? 5.05 : 4.05, v: (right ? 1 : -1) * (1.7 + random() * 0.5), truck: i % 3 === 0, wall: new Color(paint[i % paint.length]), accent: new Color(paint[(i * 2 + 3) % paint.length]) }); }
    this.street.add(this.plots, road, this.trucks, this.cars); this.add(skyline(u, random, span), this.street);
  }
  /** Hangt de straat onder het beeld, dan hoeft er niets van getekend te worden. */
  update(dt: number, visible: boolean) {
    this.street.visible = visible;
    if (!visible) return;
    const edge = this.span / 2 + 40, time = this.u.uTime.value;
    this.trucks.begin(); this.cars.begin();
    this.rides.forEach((r, i) => {
      r.x += r.v * dt; if (r.x > edge) r.x = -edge; if (r.x < -edge) r.x = edge;
      this.m.makeRotationY(r.v > 0 ? 0 : Math.PI).setPosition(r.x, STREET - 0.43 + Math.abs(Math.sin(time * 9 + i)) * 0.02, r.z);
      (r.truck ? this.trucks : this.cars).put(this.m, r.wall, r.accent, 1, 0.5, i / 12);
    });
    this.trucks.end(); this.cars.end();
  }
}
