import { BoxGeometry, Color, CylinderGeometry, DynamicDrawUsage, Euler, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, PlaneGeometry, Quaternion, ShaderMaterial, TorusGeometry, Vector3 } from 'three';
import { DROP, LEVEL, type Tower } from './rules';
import { bar, cityMaterial, INK, join, piece, ROLE, soft, type CityUniforms, type V3 } from './shapes';
import { DEPTH, Pile } from './storeys';

/** Plek van de mast ten opzichte van de toren: links achter, zodat er nooit iets doorheen zwaait. */
export const MAST = { x: -2.7, z: -1.6 };
const UP = new Vector3(0, 1, 0), ORANGE = new Color('#ff8536'), WHITE = new Color('#ffffff');

/** Staaf zonder kopse kanten; die verdwijnen toch in de andere staven. */
const strut = (w: number, h: number, d: number, p: V3, r: V3 = [0, 0, 0]) => {
  const g = new BoxGeometry(w, h, d), index = [...g.index!.array]; index.splice(w > h && w > d ? 0 : h > d ? 12 : 24, 12); g.setIndex(index);
  return piece(g, '#ffffff', { p, r, role: ROLE.wall });
};
const lattice = (len: number, w: number, step: number) => {
  // Vakwerkbalk langs y: vier stijlen met schoren.
  const r = w / 2, parts = [-1, 1].flatMap((a) => [-1, 1].map((b) => strut(0.075, len, 0.075, [a * r, len / 2, b * r])));
  for (let y = 0, i = 0; y < len - 0.01; y += step, i++) {
    const s = i % 2 ? 1 : -1, d = Math.hypot(w, step), a = Math.atan2(step, w);
    parts.push(strut(d, 0.045, 0.045, [0, y + step / 2, r], [0, 0, s * a]), strut(d, 0.045, 0.045, [0, y + step / 2, -r], [0, 0, -s * a]), strut(w, 0.045, 0.045, [0, y, r]));
    for (const x of [-r, r]) parts.push(strut(0.045, 0.045, d, [x, y + step / 2, 0], [s * a, 0, 0]));
  }
  return parts;
};
const mast = () => join(lattice(LEVEL, 0.5, LEVEL / 2));
/** Draaikrans, cabine, giek met tegengewicht en het raamwerk van het naambord. Oorsprong op de mast, onder de giek. */
const head = () => {
  const arm = join(lattice(6.1, 0.42, 0.61)); arm.rotateZ(-Math.PI / 2).translate(-0.9, 0.22, 0);
  return join([
    arm, soft(0.74, 0.22, 0.74, 0.06, INK.navy, [0, -0.02, 0]), soft(0.72, 0.8, 0.66, 0.1, '#ffffff', [0.12, -0.52, 0.42], { role: ROLE.accent, seg: 2 }), bar(0.6, 0.36, 0.03, '#ffffff', [0.12, -0.42, 0.76], { role: ROLE.glass, low: '#8fa6cc' }), bar(0.03, 0.36, 0.5, '#ffffff', [0.49, -0.42, 0.42], { role: ROLE.glass, low: '#8fa6cc' }),
    soft(0.75, 0.62, 0.62, 0.08, INK.navy, [-0.72, 0, 0], { seg: 2 }), bar(0.77, 0.12, 0.64, '#ffffff', [-0.72, 0.02, 0], { role: ROLE.accent }),
    bar(0.05, 0.62, 0.05, INK.navy, [1.6, 0.6, 0.2]), bar(0.05, 0.62, 0.05, INK.navy, [3.9, 0.6, 0.2]), piece(new CylinderGeometry(0.06, 0.06, 0.1, 8), '#ff5a4a', { p: [5.15, 0.5, 0], role: ROLE.lamp }),
  ]);
};
const trolley = () => join([soft(0.62, 0.2, 0.62, 0.05, '#ffffff', [0, 0, MAST.z], { role: ROLE.accent }), soft(0.3, 0.12, 1.75, 0.04, INK.navy, [0, -0.1, MAST.z / 2 - 0.05]), piece(new CylinderGeometry(0.14, 0.14, 0.34, 12), INK.steel, { p: [0, -0.12, 0], r: [0, 0, Math.PI / 2] })]);
const hook = () => join([soft(0.34, 0.3, 0.26, 0.07, '#ffffff', [0, 0.12, 0], { role: ROLE.accent, seg: 2 }), bar(0.35, 0.07, 0.27, INK.cream, [0, 0.12, 0]), piece(new TorusGeometry(0.1, 0.035, 6, 12, Math.PI * 1.4), INK.navy, { p: [0, -0.1, 0], r: [0, 0, Math.PI * 0.8] })]);

interface Rig { lift: number; /** Extra hoogte van de giek, zodat een winnaar op het dak past. */ raise: number; up: number; x: number; hookX: number; hookY: number; sag: number }

/** Alle kranen: masten, gieken, loopkatten, haken en kabels, plus de lichtbaan die laat zien waar het blok neerkomt. */
export class Cranes extends Group {
  readonly rigs: Rig[]; private masts: Pile; private heads: Pile; private trolleys: Pile; private hooks: Pile; private lines: Pile; private beams: Beams;
  private m = new Matrix4(); private q = new Quaternion(); private a = new Vector3(); private b = new Vector3(); private one = new Vector3(1, 1, 1);
  constructor(u: CityUniforms, private lanes: number[]) {
    super();
    const mat = cityMaterial(u), n = lanes.length;
    this.masts = new Pile(mast(), mat, n * 34, false); this.heads = new Pile(head(), mat, n, false); this.trolleys = new Pile(trolley(), mat, n, false); this.hooks = new Pile(hook(), mat, n, false); this.lines = new Pile(bar(0.035, 1, 0.035, INK.navy, [0, 0.5, 0]), mat, n * 4, false);
    this.beams = new Beams(n * 2);
    this.rigs = lanes.map(() => ({ lift: 0, raise: 0, up: 0, x: 0, hookX: 0, hookY: DROP + LEVEL + 0.8, sag: 0 }));
    this.add(this.masts, this.heads, this.trolleys, this.hooks, this.lines, this.beams);
  }
  /** Hoogte van de giek boven de straat. */
  jib(i: number) { const r = this.rigs[i]; return r.lift + r.up + DROP + LEVEL + 1.55; }

  private line(from: Vector3, to: Vector3) {
    const d = this.b.subVectors(to, from), len = d.length();
    this.m.compose(from, this.q.setFromUnitVectors(UP, d.divideScalar(len)), this.a.set(1, len, 1)); this.lines.put(this.m, WHITE, WHITE);
  }

  begin() { for (const p of [this.masts, this.heads, this.trolleys, this.hooks, this.lines]) p.begin(); this.beams.begin(); }
  /** `drop` is waar het blok nu zou landen: hoogte van de top en hoe ver ernaast; null als er niets hangt. */
  put(i: number, t: Tower, accent: Color, dt: number, block: { x: number; y: number; tilt: number; size: number } | null, drop: { y: number; gold: boolean; color: Color } | null, bottom: number) {
    const r = this.rigs[i], c = t.crane, x = this.lanes[i], ease = (rate: number) => 1 - Math.exp(-dt * rate), z = MAST.z, held = !!block;
    r.lift += (t.storeys.length * LEVEL - r.lift) * ease(3.2); r.up += (r.raise - r.up) * ease(2.5);
    const jib = this.jib(i), goal = held ? c.x * 0.72 : r.x * 0.96;
    r.x += (goal - r.x) * ease(held && c.stage === 'swing' ? 40 : 9);
    for (let k = Math.max(0, Math.floor(bottom / LEVEL)), n = Math.floor((jib + LEVEL) / LEVEL); k < n; k++) this.masts.put(this.m.makeTranslation(x + MAST.x, (k - 1) * LEVEL, z), ORANGE, accent);
    this.masts.put(this.m.makeTranslation(x + MAST.x, jib - LEVEL, z), ORANGE, accent);
    this.heads.put(this.m.makeTranslation(x + MAST.x, jib, z), ORANGE, accent, 1, 0.6, i * 0.3);
    this.trolleys.put(this.m.makeTranslation(x + r.x, jib - 0.16, 0), WHITE, accent);
    const topY = block ? block.y + LEVEL + 0.62 : jib - 1.15;
    r.hookY += (topY - r.hookY) * (held ? 1 : ease(7)); r.hookX += ((block ? block.x : r.x) - r.hookX) * (held ? 1 : ease(9));
    const hx = x + r.hookX, hy = r.hookY;
    this.hooks.put(this.m.compose(this.a.set(hx, hy, 0), this.q.setFromEuler(TILT.set(0, 0, (r.x - r.hookX) * 0.25)), this.one), WHITE, accent);
    this.line(V1.set(hx, hy + 0.25, 0), V2.set(x + r.x, jib - 0.3, 0));
    // Twee stroppen naar het blok; zonder blok bungelen ze.
    const half = block ? (c.w / 2 - 0.22) * block.size : 0.18;
    for (const s of [-1, 1]) this.line(V1.set(hx, hy - 0.12, 0), V2.set(held ? hx + s * half : hx + s * half, held ? block!.y + LEVEL - 0.03 + s * half * block!.tilt : hy - 0.66, 0));
    if (block && drop) this.beams.put(x + block.x, block.y, drop.y, c.w, drop.color, drop.gold);
  }
  end() { for (const p of [this.masts, this.heads, this.trolleys, this.hooks, this.lines]) p.end(); this.beams.end(); }
}
const V1 = new Vector3(), V2 = new Vector3(), TILT = new Euler();

/** Lichtbaan van het hangende blok naar de toren, met een heldere voetafdruk waar het neerkomt. */
class Beams extends InstancedMesh<PlaneGeometry, ShaderMaterial> {
  private look: InstancedBufferAttribute; private m = new Matrix4(); private c = new Color();
  constructor(room: number) {
    super(new PlaneGeometry(1, 1), new ShaderMaterial({
      transparent: true, depthWrite: false,
      vertexShader: 'attribute vec3 look; varying vec2 vP; varying vec3 vL; varying vec3 vC; void main(){ vP = uv; vL = look; vC = instanceColor; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
      // look: breedte, hoogte en soort (0 = baan, 1 = voetafdruk).
      fragmentShader: /* glsl */ `varying vec2 vP; varying vec3 vL; varying vec3 vC;
        void main(){ vec2 p = vP * vL.xy, e = min(p, vL.xy - p); float a; vec3 c = vC;
          if (vL.z < .5) { float down = 1. - vP.y, edge = smoothstep(.1, .06, e.x); a = max(edge * (.35 + .6 * down), .16 + .34 * down * down) * smoothstep(0., .3, down); c = mix(c, vec3(1., .98, .92), edge * .8); }
          else { float d = min(e.x, e.y); float rim = smoothstep(.16, .1, d); a = .6 + .4 * rim; c = mix(c, vec3(1., .98, .92), rim * .85); }
          gl_FragColor = vec4(c, a);
          #include <colorspace_fragment>
        }`,
    }), room);
    this.look = new InstancedBufferAttribute(new Float32Array(room * 3), 3); this.geometry.setAttribute('look', this.look.setUsage(DynamicDrawUsage)); this.instanceMatrix.setUsage(DynamicDrawUsage);
    this.setColorAt(0, new Color()); this.frustumCulled = false; this.renderOrder = 3; this.count = 0;
  }
  begin() { this.count = 0; }
  put(x: number, from: number, to: number, w: number, color: Color, gold: boolean) {
    const h = from - to, z = DEPTH / 2 + 0.05, tint = this.c.copy(color).lerp(WHITE, gold ? 0.2 : 0);
    this.setMatrixAt(this.count, this.m.makeScale(w, h, 1).setPosition(x, to + h / 2, z)); this.look.setXYZ(this.count, w, h, 0); this.setColorAt(this.count++, tint);
    this.setMatrixAt(this.count, this.m.makeRotationX(-Math.PI / 2).scale(V1.set(w, DEPTH, 1)).setPosition(x, to + 0.05, 0)); this.look.setXYZ(this.count, w, DEPTH, 1); this.setColorAt(this.count++, tint);
  }
  end() { this.instanceMatrix.needsUpdate = this.look.needsUpdate = this.instanceColor!.needsUpdate = true; }
}
