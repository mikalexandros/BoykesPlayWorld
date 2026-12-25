import { BackSide, BufferAttribute, BufferGeometry, CircleGeometry, Color, DirectionalLight, Fog, Group, HemisphereLight, IcosahedronGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, Scene, ShaderMaterial, SphereGeometry, TubeGeometry, CatmullRomCurve3, DoubleSide, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Actor } from '../characters/Actor';
import { ROSTER } from '../characters/roster';
import { LENS } from '../core/camera';
import type { Engine, Pose } from '../core/Engine';
import { noise2, smoothstep } from '../core/noise';
import { reducedMotion, settings } from '../core/settings';
import type { Screen, Stage } from '../ui/screens';

const HAZE = '#d6ece9', SKY = '#8fcfd6', SEA = '#2e9ca6', SHOAL = '#8bd3cd', SAND = '#ecd3a4', WET = '#d2b483', GRASS = '#8fb56a', LEAF = '#4f9a63', BARK = '#a98460', STONE = '#b9b3a6';
const matte = (color: string, more = {}) => new MeshStandardMaterial({ color, roughness: 1, ...more });

/** Hoogte van het eilandje; onder nul is het zee. */
const land = (x: number, z: number) => {
  const r = Math.hypot(x / 11.5, (z + 1.5) / 7.4) + noise2(x * 0.24 + 7, z * 0.24) * 0.09, edge = smoothstep(1.08, 0.74, r);
  return -0.5 + edge * 0.5 + smoothstep(-1.6, -5.4, z) * edge * (0.95 + noise2(x * 0.3, z * 0.3) * 0.35);
};
function island() {
  const rings = 34, around = 72, at: number[] = [], hue: number[] = [], index: number[] = [], c = new Color(), sand = new Color(SAND), wet = new Color(WET), grass = new Color(GRASS);
  for (let i = 0; i <= rings; i++) for (let k = 0; k < around; k++) {
    const r = i / rings * 1.35, a = k / around * Math.PI * 2, x = Math.cos(a) * r * 11.5, z = Math.sin(a) * r * 7.4 - 1.5, y = land(x, z);
    at.push(x, y, z); c.copy(wet).lerp(sand, smoothstep(-0.16, -0.03, y)).lerp(grass, smoothstep(0.42, 0.6, y + noise2(x * 0.7, z * 0.7) * 0.08)); hue.push(c.r, c.g, c.b);
    if (i < rings) { const n = (k + 1) % around, p = i * around; index.push(p + k, p + n, p + around + k, p + n, p + around + n, p + around + k); }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(hue), 3)); g.setIndex(index); g.computeVertexNormals();
  return new Mesh(g, matte('#ffffff', { vertexColors: true }));
}
/** Eén gebogen palmblad langs +x, met een V-vormige doorsnede. */
function frond(length: number) {
  const n = 9, at: number[] = [], index: number[] = [];
  for (let i = 0; i <= n; i++) { const t = i / n, x = length * t * (1 - 0.18 * t), y = 0.5 * Math.sin(t * 2.1) - 1.5 * t * t, w = 0.42 * Math.sin(Math.min(1, t * 1.12 + 0.1) * Math.PI) ** 0.7 + 0.01; at.push(x, y - w * 0.4, -w, x, y, 0, x, y - w * 0.4, w); if (i < n) { const p = i * 3; index.push(p, p + 3, p + 1, p + 1, p + 3, p + 4, p + 1, p + 4, p + 2, p + 2, p + 4, p + 5); } }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3)); g.setIndex(index); g.computeVertexNormals(); return g;
}

/** Decor achter titel, menu en alle schermen eromheen: de vier helden op hun eigen eilandje. Staat los van de kaarten, dus het laadt meteen. */
export class MenuScene implements Stage {
  readonly scene = new Scene();
  readonly sun = new DirectionalLight(0xfff0d8, 2.7);
  private cast = ROSTER.map((d) => new Actor(d));
  private order = [...settings.characters];
  private screen: Screen = 'title';
  private star = settings.characters[0];
  /** Kolommen waar de helden boven staan, hun middens in schermpunten, en hoelang die nog gemeten worden: het paneel schuift eerst nog in beeld. */
  private columns: HTMLElement[] = []; private row = { from: 0, step: 0, top: 0 }; private measure = 0; private gap = 2.2;
  private watcher = new ResizeObserver(() => { this.measure = 1; });
  private crowns: Group[] = []; private clouds = new Group();
  private water = { uTime: { value: 0 } };

  constructor(private engine: Engine) {
    const { scene, sun } = this;
    scene.background = new Color(HAZE); scene.fog = new Fog(HAZE, 45, 190);
    sun.position.set(-9, 15, 10); sun.castShadow = true; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03; sun.shadow.radius = 5;
    const c = sun.shadow.camera; c.left = -13; c.right = 13; c.top = 11; c.bottom = -9; c.near = 1; c.far = 45;
    const ground = island(); ground.receiveShadow = true;
    scene.add(new HemisphereLight(0xeaf7ff, 0xe2cfa6, 1), sun, sun.target, ground, this.sky(), this.sea(), this.clouds, ...this.cast);
    for (const [x, z, high, lean, turn] of [[7.7, -3.6, 3.3, -0.9, 0.4], [6.2, -5, 2.5, 0.5, 2]]) this.palm(x, z, high, lean, turn);
    const stone = matte(STONE);
    for (const [x, z, s] of [[-7.4, -2.6, 0.95], [-6.3, -2.1, 0.5], [9.3, -1.2, 0.55]]) { const m = new Mesh(new IcosahedronGeometry(s, 3), stone); m.scale.set(1.25, 0.72, 1); m.rotation.y = x; m.position.set(x, land(x, z) + s * 0.2, z); m.castShadow = m.receiveShadow = true; scene.add(m); }
    const hill = new SphereGeometry(1, 28, 12), far = new MeshBasicMaterial({ color: '#7fbab4' });
    for (const [x, z, w, h] of [[-62, -120, 26, 9], [-34, -128, 13, 5], [58, -112, 21, 7.5]]) { const m = new Mesh(hill, far); m.position.set(x, -1, z); m.scale.set(w, h, 9); scene.add(m); }
    const puff = new SphereGeometry(1, 20, 14), white = new MeshBasicMaterial({ color: '#f5fbf9', fog: false });
    for (const [x, y, s] of [[-44, 38, 1], [38, 45, 1.25], [4, 53, 0.7]]) { const g = new Group(); for (const [dx, r] of [[-6, 3], [0, 4.4], [6.2, 3.3]]) { const m = new Mesh(puff, white); m.position.set(dx, r * 0.35, 0); m.scale.set(r * 1.5, r * 0.8, r); g.add(m); } g.position.set(x, y, -150); g.scale.setScalar(s); this.clouds.add(g); }
    this.cast.forEach((a) => { const at = this.spot(a); a.position.set(at.x, 0, at.z); });
    engine.onResize.add(() => { this.measure = 1; });
  }

  private sky() {
    const g = new SphereGeometry(400, 24, 16), p = g.attributes.position, hue = new Float32Array(p.count * 3), low = new Color(HAZE), high = new Color(SKY), c = new Color();
    for (let i = 0; i < p.count; i++) c.copy(low).lerp(high, smoothstep(0, 0.62, p.getY(i) / 400)).toArray(hue, i * 3);
    g.setAttribute('color', new BufferAttribute(hue, 3));
    return new Mesh(g, new MeshBasicMaterial({ vertexColors: true, side: BackSide, fog: false }));
  }
  /** Zee die naar het strand toe lichter wordt, met twee rustige randen schuim. */
  private sea() {
    const m = new Mesh(new CircleGeometry(380, 96).rotateX(-Math.PI / 2), new ShaderMaterial({ uniforms: { ...this.water, uDeep: { value: new Color(SEA) }, uShoal: { value: new Color(SHOAL) }, uHaze: { value: new Color(HAZE) }, uFoam: { value: new Color('#f7fbf6') } },
      vertexShader: 'varying vec3 vP; void main(){ vec4 p = modelMatrix*vec4(position,1.); vP = p.xyz; gl_Position = projectionMatrix*viewMatrix*p; }',
      fragmentShader: `varying vec3 vP; uniform float uTime; uniform vec3 uDeep, uShoal, uHaze, uFoam;
        void main(){ vec2 q = vP.xz; float a = atan(q.y + 1.5, q.x), r = length(vec2(q.x/11.5, (q.y + 1.5)/7.4)) + .03*sin(a*5. + 1.) + .02*sin(a*11. - uTime*.35), breath = .022*sin(uTime*.7);
          vec3 c = mix(uShoal, uDeep, smoothstep(.95, 2.6, r)); float d = length(vP - cameraPosition);
          float w = sin(q.x*.55 + sin(q.y*.4 + uTime*.3)*1.6)*sin(q.y*1.5 - uTime*.5); c = mix(c, uShoal, smoothstep(.82, .98, w)*.35*smoothstep(1.2, 1.8, r)*smoothstep(60., 20., d));
          float e = fwidth(r); c = mix(c, uFoam, .85*(1. - smoothstep(.026, .026 + e, abs(r - .965 - breath))) + .4*(1. - smoothstep(.012, .012 + e, abs(r - 1.09 - breath*1.8))));
          gl_FragColor = vec4(mix(c, uHaze, smoothstep(35., 190., d)), 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` }));
    m.position.y = -0.2; return m;
  }
  private palm(x: number, z: number, high: number, lean: number, turn: number) {
    const y = land(x, z) - 0.15, top = new Vector3(x + lean, y + high, z), curve = new CatmullRomCurve3([new Vector3(x, y, z), new Vector3(x + lean * 0.2, y + high * 0.45, z), top]), trunk = new TubeGeometry(curve, 14, 0.24, 9), p = trunk.attributes.position, v = new Vector3(), mid = new Vector3();
    for (let i = 0; i < p.count; i++) { const t = Math.floor(i / 10) / 14; curve.getPointAt(t, mid); v.fromBufferAttribute(p, i).sub(mid).multiplyScalar(1.15 - 0.6 * t).add(mid); p.setXYZ(i, v.x, v.y, v.z); }
    const crown = new Group(), n = 8, leaves = new Mesh(mergeGeometries(Array.from({ length: n }, (_, i) => frond(2.7 + (i % 3) * 0.25).rotateZ((i % 2) * 0.32).rotateY(turn + i / n * Math.PI * 2))), matte(LEAF, { side: DoubleSide }));
    const nuts = new Mesh(mergeGeometries([0, 2.1, 4.2].map((a) => new SphereGeometry(0.2, 12, 10).translate(Math.cos(a) * 0.24, -0.2, Math.sin(a) * 0.24))), matte('#7a5638')), stem = new Mesh(trunk, matte(BARK));
    for (const m of [leaves, nuts, stem]) m.castShadow = true; leaves.receiveShadow = stem.receiveShadow = true;
    crown.add(leaves, nuts); crown.position.copy(top); this.crowns.push(crown); this.scene.add(stem, crown);
  }

  /** Plek van een held: op een rij boven de kolommen, of anders ontspannen bij elkaar. */
  private spot(a: Actor) {
    const i = this.order.indexOf(a.def.id);
    return this.lined ? { x: (i - 1.5) * this.gap, z: 0 } : { x: [-3, -1, 1, 3][i], z: [-0.5, 0.35, 0.35, -0.5][i] };
  }
  private get lined() { return this.screen === 'crew' || this.screen === 'room'; }

  /**
   * Camera die de voeten van de helden op een vast punt van het scherm zet (`x`, `y` van 0 tot 1) met `unit` schermpunten per meter.
   * `tilt` is hoe ver hij omlaag kijkt; staat de groep hoog in beeld, dan kijkt hij vanzelf verder omlaag.
   */
  private frame(x: number, y: number, unit: number, tilt = 0.08, at = { x: 0, z: 0 }): Pose {
    const half = Math.tan(LENS * Math.PI / 360), up = Math.atan((1 - 2 * y) * half), low = Math.max(tilt - up, 0.13), look = low + up, r = innerHeight / (2 * unit * half) / Math.cos(up);
    const pos = new Vector3(at.x - (x - 0.5) * innerWidth / unit, r * Math.sin(low), at.z + r * Math.cos(low));
    return { pos, look: pos.clone().add(new Vector3(0, -Math.sin(look), -Math.cos(look)).multiplyScalar(r)) };
  }
  private pose = (): Pose => {
    const w = innerWidth, h = innerHeight, tall = w / h < 1.15, { row } = this;
    switch (this.screen) {
      case 'crew': case 'room': if (row.step) return this.frame((row.from + row.step * 1.5) / w, (row.top - Math.min(26, h * 0.03)) / h, row.step / this.gap); break;
      case 'characters': { const at = this.spot(this.cast.find((a) => a.def.id === this.star)!); return tall ? this.frame(0.5, 0.45, h * 0.125, 0.08, at) : this.frame(0.72, 0.86, Math.min(h * 0.3, w * 0.17), 0.05, at); }
      case 'online': case 'settings': return tall ? this.frame(0.5, this.screen === 'online' ? 0.52 : 0.44, Math.min(h * 0.085, w * 0.12)) : this.frame(0.77, 0.8, Math.min(h * 0.155, w * 0.057));
      // Bij het kiezen van een kaart kijken we over het eiland heen naar de zee
      case 'setup': case 'minigames': return this.frame(0.5, 1.5, h * 0.12, 0.02);
      case 'title': return this.frame(0.5, tall ? 0.7 : 0.8, Math.min(h * 0.15, w * 0.12));
    }
    return tall ? this.frame(0.5, 0.36, Math.min(h * 0.085, w * 0.12)) : this.frame(w < 900 ? 0.74 : 0.69, 0.8, Math.min(h * 0.155, w * (w < 900 ? 0.066 : 0.078)));
  };

  enter(first: Screen) {
    const { engine } = this; this.screen = first;
    engine.use(this.scene, this.sun); engine.floor = () => -50; engine.look = { bloom: 0, tilt: 0, vignette: 0, water: 0 };
    engine.snap(this.pose()); engine.follow(this.pose, 5);
  }
  go(screen: Screen) {
    this.screen = screen; this.columns = []; this.row.step = 0; this.star = settings.characters[0];
    if (screen !== 'room') this.order = [...settings.characters];
  }
  line(ids: string[], joined = -1) { this.order = [...ids]; if (joined >= 0) this.greet(joined, true); }
  greet(slot: number, human: boolean) { const a = this.cast.find((c) => c.def.id === this.order[slot]); if (a) void a.act(human ? 'wave' : 'sit', human ? 1.6 : 1.2); }
  above(columns: HTMLElement[]) { this.columns = columns; this.measure = 1; this.watcher.disconnect(); this.watcher.observe(columns[0].closest('.panel')!); }
  pick(id: string) { this.star = id; const a = this.cast.find((c) => c.def.id === id)!; if (!reducedMotion()) void a.act('cheer', 1.2); }
  /** Vertrek naar de race: iedereen springt even op. */
  depart() { this.cast.forEach((a) => { void a.act('cheer', 2); }); }
  returned() { this.enter('menu'); this.order = [...settings.characters]; this.cast.forEach((a) => { const at = this.spot(a); a.halt(); a.position.set(at.x, 0, at.z); a.rotation.y = 0; }); }

  private measured() {
    const [a, b] = this.columns.map((el) => el.getBoundingClientRect()); if (!b?.width) return;
    const top = this.columns[0].closest('.panel')!.getBoundingClientRect().top, step = b.left - a.left;
    this.row = { from: a.left + a.width / 2, step, top };
    // Zo groot als past: ruimte tussen de buren, en hoofden onder de titel.
    this.gap = Math.max(1.75, step / Math.max(20, (top - 84) / 2.75));
  }

  update(dt: number, time: number) {
    if (this.engine.scene !== this.scene) return;
    if (this.columns.length && this.measure > 0) { this.measure -= dt; this.measured(); }
    const calm = reducedMotion();
    for (const a of this.cast) {
      const to = this.spot(a), dx = to.x - a.position.x, dz = to.z - a.position.z, far = Math.hypot(dx, dz), go = far > 0.02 && !calm, step = go ? Math.min(1, dt * 5 / far) : 1;
      a.position.x += dx * step; a.position.z += dz * step; a.gait = go && far > 0.1 ? 'run' : 'none';
      const yaw = go && far > 0.1 ? Math.atan2(dx, dz) : -a.position.x * 0.03; a.rotation.y += Math.atan2(Math.sin(yaw - a.rotation.y), Math.cos(yaw - a.rotation.y)) * (1 - Math.exp(-dt * 12));
      a.visible = this.screen !== 'characters' || a.def.id === this.star;
      a.update(dt, time);
    }
    if (calm) return;
    this.water.uTime.value = time; this.clouds.position.x = Math.sin(time * 0.012) * 9;
    this.crowns.forEach((g, i) => { g.rotation.z = Math.sin(time * 0.8 + i * 1.7) * 0.025; g.rotation.x = Math.sin(time * 0.6 + i) * 0.02; });
  }
}
