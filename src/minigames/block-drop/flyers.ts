import { Color, ConeGeometry, CylinderGeometry, DoubleSide, DynamicDrawUsage, Euler, Group, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, PlaneGeometry, Quaternion, ShaderMaterial, Shape, ShapeGeometry, SphereGeometry, Vector2, Vector3 } from 'three';
import { drawn } from '../kit';
import { bar, cityMaterial, INK, join, piece, ROLE, soft, ball } from './shapes';
import { FONT } from './signs';
import type { SkyUniforms } from './sky';
import { Pile } from './storeys';

/** Verkeer in de lucht: vogels laag, een vliegtuigje met een spandoek halverwege en luchtschepen in de avond. */
const airship = () => {
  const hull = Array.from({ length: 8 }, (_, i) => piece(new SphereGeometry(1, 3, 14, i * Math.PI / 4, Math.PI / 4), '#ffffff', { s: [1.15, 3.1, 1.15], r: [0, 0, Math.PI / 2], role: i % 2 ? ROLE.accent : ROLE.wall }));
  return join([...hull, ...[0, 1, 2, 3].map((i) => bar(0.95, 0.08, 1.1, '#ffffff', [-2.75, Math.sin(i * Math.PI / 2) * 0.72, Math.cos(i * Math.PI / 2) * 0.72], { r: [i * Math.PI / 2 + Math.PI / 2, 0, 0], role: ROLE.accent })),
    soft(1.5, 0.42, 0.62, 0.12, INK.navy, [0.2, -1.32, 0], { seg: 2 }), ...[-0.3, 0.05, 0.4, 0.75].map((x) => bar(0.2, 0.17, 0.66, '#fff3c8', [x, -1.28, 0], { role: ROLE.lamp })), ball(0.09, '#ff6a5a', [3.12, 0, 0], { role: ROLE.lamp }), bar(0.06, 0.3, 0.06, INK.navy, [-0.3, -1.1, 0]), bar(0.06, 0.3, 0.06, INK.navy, [0.7, -1.1, 0])]);
};
const plane = () => join([
  piece(new CylinderGeometry(0.3, 0.12, 2.1, 10), '#ffffff', { r: [0, 0, -Math.PI / 2], role: ROLE.wall }), soft(0.62, 0.09, 3.3, 0.04, '#ffffff', [0.3, 0.26, 0], { role: ROLE.accent }), soft(0.4, 0.07, 1.2, 0.03, '#ffffff', [-0.95, 0.08, 0], { role: ROLE.accent }), soft(0.4, 0.6, 0.07, 0.03, '#ffffff', [-0.98, 0.32, 0], { role: ROLE.accent }),
  ball(0.24, '#ffffff', [0.18, 0.24, 0], { role: ROLE.glass, d: 2 }), piece(new ConeGeometry(0.14, 0.26, 10), INK.navy, { p: [1.17, 0, 0], r: [0, 0, -Math.PI / 2] }), ...[-1, 1].map((s) => piece(new CylinderGeometry(0.13, 0.13, 0.08, 10), INK.navy, { p: [0.45, -0.42, s * 0.34], r: [Math.PI / 2, 0, 0] }))]);
/** Halve meeuw: een gebogen vleugel met donkere punt en het lijfje. Twee keer getekend, de tweede omgedraaid. */
const wing = () => {
  const blade = (points: [number, number][]) => new ShapeGeometry(new Shape(points.map(([x, y]) => new Vector2(x, y))));
  return join([piece(blade([[0, 0.05], [0.2, 0.17], [0.38, 0.17], [0.38, 0.08], [0.2, 0.06], [0, -0.05]]), '#fffaf2'), piece(blade([[0.38, 0.17], [0.52, 0.1], [0.68, -0.06], [0.5, 0.02], [0.38, 0.08]]), '#3a4675'), ball(0.09, '#fffaf2', [0, 0, 0], { s: [1, 1, 2.6], d: 1 })]);
};

interface Ship { x: number; y: number; z: number; v: number; s: number; wall: Color; accent: Color }

export class Flyers extends Group {
  private ships: Pile; private planes: Pile; private birds: InstancedMesh; private banner: Mesh; private fleet: Ship[]; private craft = { x: -34, y: 9.5, z: -12, v: 2.6 };
  private m = new Matrix4(); private k = new Matrix4(); private q = new Quaternion(); private e = new Euler(); private p = new Vector3(); private s = new Vector3(); private white = new Color('#fffaf2'); private orange = new Color('#ff8536');
  constructor(u: SkyUniforms, private span: number) {
    super();
    this.ships = new Pile(airship(), cityMaterial(u, false, 0.42), 3, false); this.planes = new Pile(plane(), cityMaterial(u, false, 0.18), 1, false);
    this.fleet = [
      { x: -16, y: 15, z: -34, v: 0.6, s: 1.3, wall: new Color('#fff0da'), accent: new Color('#e8573f') },
      { x: 24, y: 24, z: -44, v: -0.6, s: 1.7, wall: new Color('#ffd065'), accent: new Color('#3f6fd0') },
      { x: -32, y: 33, z: -40, v: 0.5, s: 1.5, wall: new Color('#dfe8ff'), accent: new Color('#5fb556') },
    ];
    this.birds = new InstancedMesh(wing(), new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }), 22); this.birds.instanceMatrix.setUsage(DynamicDrawUsage); this.birds.frustumCulled = false;
    const { map, redraw } = drawn(1024, 160, (g, w, h) => { g.fillStyle = '#fffaf2'; g.fillRect(0, 0, w, h); g.fillStyle = '#ff8536'; g.fillRect(0, 0, w, 14); g.fillRect(0, h - 14, w, 14); g.fillStyle = '#27325c'; g.font = `98px ${FONT}, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Bouw hoger, hoger!', w / 2, h / 2 + 5); });
    void document.fonts.load(`64px ${FONT}`).then(() => redraw());
    this.banner = new Mesh(new PlaneGeometry(9, 1.4, 40, 1).translate(-4.5, 0, 0), new ShaderMaterial({
      uniforms: { ...u, uMap: { value: map } }, side: DoubleSide,
      vertexShader: 'uniform float uTime; varying vec2 vP; varying float vS; void main(){ vP = uv; vec3 p = position; float k = smoothstep(0., 2., -p.x), a = p.x * 1.5 + uTime * 7.; p.y += sin(a) * .16 * k; p.z += cos(a * .8) * .3 * k; vS = .9 + .14 * cos(a) * k; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }',
      fragmentShader: 'uniform sampler2D uMap; uniform vec3 uLit; uniform float uNight; varying vec2 vP; varying float vS; void main(){ gl_FragColor = vec4(texture2D(uMap, vP).rgb * vS * mix(vec3(1.), uLit, .3 + .3 * uNight), 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
    }));
    this.add(this.ships, this.planes, this.birds, this.banner);
  }

  update(dt: number, time: number) {
    const edge = this.span / 2 + 24;
    this.ships.begin();
    for (const f of this.fleet) {
      f.x += f.v * dt; if (Math.abs(f.x) > edge) f.x = -Math.sign(f.x) * edge;
      this.ships.put(this.m.compose(this.p.set(f.x, f.y + Math.sin(time * 0.5 + f.z) * 0.35, f.z), this.q.setFromEuler(this.e.set(0, f.v > 0 ? -0.25 : Math.PI + 0.25, Math.sin(time * 0.4 + f.y) * 0.03)), this.s.setScalar(f.s)), f.wall, f.accent, 1, 1, 0.4);
    }
    this.ships.end();
    // Het vliegtuigje komt steeds een stukje hoger terug.
    const c = this.craft; c.x += c.v * dt; if (c.x > edge + 12) { c.x = -edge; c.y += 6; }
    this.p.set(c.x, c.y + Math.sin(time * 0.9) * 0.3, c.z);
    this.planes.begin(); this.planes.put(this.m.compose(this.p, this.q.setFromEuler(this.e.set(Math.sin(time * 0.8) * 0.12, 0, Math.cos(time * 0.9) * 0.05)), this.s.setScalar(1)), this.white, this.orange, 1, 0, 0.2); this.planes.end();
    this.banner.position.set(this.p.x - 1.5, this.p.y, this.p.z);
    const n = this.birds.count / 2;
    for (let i = 0; i < n; i++) {
      const group = i < 6 ? 0 : 1, k = group ? i - 6 : i, side = k % 2 ? 1 : -1, row = Math.ceil(k / 2), x = ((time * (1.5 + group * 0.4) + group * 31) % (edge * 2)) - edge, flap = Math.sin(time * 7.5 + i * 1.7) * 0.5 + 0.12;
      this.k.compose(this.p.set(x - row * 0.75, 6.4 + group * 7.5 + row * 0.34 * side * 0.5 + Math.sin(time * 0.8 + i) * 0.15, -7 - group * 6 + side * row * 0.7), this.q.setFromEuler(this.e.set(0.1, 0.65, 0)), this.s.setScalar(1.15));
      for (const w of [0, 1]) this.birds.setMatrixAt(i * 2 + w, this.m.multiplyMatrices(this.k, WING.makeRotationFromEuler(this.e.set(0, w * Math.PI, flap, 'YXZ'))));
    }
    this.e.order = 'XYZ'; this.birds.instanceMatrix.needsUpdate = true;
  }
}
const WING = new Matrix4();
