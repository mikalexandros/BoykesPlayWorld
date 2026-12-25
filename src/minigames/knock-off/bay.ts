import { BackSide, BufferAttribute, BufferGeometry, CatmullRomCurve3, CircleGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide, ExtrudeGeometry, Group, HemisphereLight, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, Path, PlaneGeometry, Quaternion, ShaderMaterial, Shape, SphereGeometry, TorusGeometry, TubeGeometry, Vector3, Euler } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { WATER } from './sim';

/** Alle kleuren van de baai bij elkaar: warm hout, zee, crème touw, en koraal als enige accent. */
export const HUE = { sky: '#a8d8da', low: '#fdeccb', sea: '#3fb0ad', deep: '#2b8f97', wood: ['#d39a5e', '#c98d52', '#dba76c'], dark: '#8a5a37', cream: '#fff3dc', coral: '#e85d43', hill: '#7fb5a0', sun: '#ffdca6' };
/** Waar de lage zon staat. */
export const SUN = new Vector3(-0.62, 0.46, -0.64).normalize();
const THICK = 0.42, SHARDS = [30, 26, 20];

const SKY = /* glsl */`varying vec3 vDir; uniform vec3 uTop, uLow, uSun, uGlow;
void main() { vec3 d = normalize(vDir); float s = dot(d, uSun); vec3 c = mix(uLow, uTop, smoothstep(-.02, .5, d.y));
  c = mix(c, uGlow, .55 * pow(max(s, 0.), 6.)); c = mix(c, vec3(1., .97, .88), smoothstep(.9972, .998, s)); gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
/** Zee: vlakke kleur met rustige golfstrepen en een spoor van zonlicht, en in de verte de kleur van de lucht. */
const SEA = /* glsl */`varying vec3 vAt; uniform vec3 uSea, uDeep, uLow, uSun; uniform float uTime, uRing;
float wave(vec2 p) { return sin(p.x * .9 + sin(p.y * .55 + uTime * .5) * 1.3 + uTime * .35) * sin(p.y * 1.15 + sin(p.x * .4 - uTime * .3) * 1.5); }
void main() { vec2 p = vAt.xz; float d = length(p), far = smoothstep(18., 190., d), fine = 1. - smoothstep(14., 75., d);
  vec3 c = mix(uSea, uDeep, .5 + .5 * sin(p.x * .06 + 1.) * sin(p.y * .05)); float w = wave(p);
  c = mix(c, uSea * 1.25, smoothstep(.62, .66, w) * .4 * fine); c *= 1. - .3 * (1. - smoothstep(uRing - 1.2, uRing + .9, d));
  float ring = d - uRing - .5 - .22 * sin(uTime * 1.1) - .16 * sin(atan(p.y, p.x) * 9. + uTime * .6); c = mix(c, vec3(1., .98, .92), .5 * smoothstep(.2, .1, abs(ring)) * (1. - smoothstep(12., 26., length(vAt - cameraPosition) * .8)));
  float path = smoothstep(.93, 1., dot(normalize(p), normalize(uSun.xz))) * smoothstep(16., 40., d); c = mix(c, vec3(1., .93, .78), path * .75 * smoothstep(.25, .5, wave(p * vec2(.8) + 9.)));
  gl_FragColor = vec4(mix(c, uLow, far), 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const VERT = /* glsl */`varying vec3 vDir; varying vec3 vAt; void main() { vDir = position; vec4 w = modelMatrix * vec4(position, 1.); vAt = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

const tinted = (g: BufferGeometry, color: string) => { const c = new Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
const flat = (s: Shape, depth: number, bevel = 0.035) => new ExtrudeGeometry(s, { depth: depth - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 10 }).rotateX(-Math.PI / 2).translate(0, bevel - depth, 0);

/** Het decor: lucht, zee, bootjes en vlaggen, met in het midden de ring die stukje bij beetje afbreekt. */
export class Bay extends Group {
  private time = { value: 0 }; private ring = { value: 0 };
  private bands: InstancedMesh[] = []; private edges: Mesh[] = []; private edgeMat = new MeshLambertMaterial({ color: HUE.cream });
  private boats: Group[] = []; private flags: Mesh[] = [];
  /** Per buitenring: seconden sinds hij viel, of -1. */
  private gone: number[] = [-1, -1, -1]; private m = new Matrix4(); private q = new Quaternion(); private e = new Euler(); private v = new Vector3(); private one = new Vector3(1, 1, 1); private c = new Color(); private base: Color[]; private red = new Color(HUE.coral);
  /** Het touw tussen de palen; in het slotbeeld hangt het voor de gezichten, dus dan is het weg. */
  ropes!: Mesh;
  private tinted = [false, false, false];

  constructor(private rings: readonly number[], shadow: number) {
    super();
    const uniforms = { uTop: { value: new Color(HUE.sky) }, uLow: { value: new Color(HUE.low) }, uGlow: { value: new Color(HUE.sun) }, uSea: { value: new Color(HUE.sea) }, uDeep: { value: new Color(HUE.deep) }, uSun: { value: SUN }, uTime: this.time, uRing: this.ring };
    const sky = new Mesh(new SphereGeometry(280, 32, 16), new ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: SKY, side: BackSide, depthWrite: false })); sky.renderOrder = -2;
    const sea = new Mesh(new CircleGeometry(275, 64).rotateX(-Math.PI / 2), new ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: SEA })); sea.position.y = WATER;
    this.base = HUE.wood.map((w) => new Color(w));
    this.add(sky, sea); this.lights(shadow); this.deck(); this.surroundings();
  }

  private lights(shadow: number) {
    const sun = new DirectionalLight('#ffe3ba', 2.5); sun.position.copy(SUN).multiplyScalar(24);
    if (shadow) { sun.castShadow = true; sun.shadow.mapSize.set(shadow, shadow); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.04; const c = sun.shadow.camera; c.left = c.bottom = -9.5; c.right = c.top = 9.5; c.near = 6; c.far = 42; }
    this.add(sun, new HemisphereLight('#e6f4f3', '#d9a877', 1.75));
  }

  private deck() {
    const { rings } = this, wood = new MeshLambertMaterial({ color: '#ffffff' });
    SHARDS.forEach((n, k) => {
      // Eén duig met een kiertje aan elke kant; de rest van de cirkel is dezelfde vorm.
      const [out, inn] = [rings[k], rings[k + 1] + 0.05], a = Math.PI / n, s = new Shape(), p = new Path(), gap = (r: number) => 0.075 / r;
      p.absarc(0, 0, out - 0.035, -a + gap(out), a - gap(out), false); p.absarc(0, 0, inn, a - gap(inn), -a + gap(inn), true); s.setFromPoints(p.getPoints(8));
      const band = new InstancedMesh(flat(s, THICK), wood, n); band.receiveShadow = true; band.castShadow = true; band.frustumCulled = false; this.bands.push(band); this.add(band); this.rest(k); this.paint(k, 0);
    });
    // Het hart van de ring: rechte planken, rond afgezaagd.
    const r = rings[3], wide = 0.62, planks: BufferGeometry[] = [], count = Math.ceil(r / wide) * 2;
    for (let i = 0; i < count; i++) {
      const x0 = (i - count / 2) * wide + 0.03, x1 = x0 + wide - 0.06, s = new Shape(), at = (x: number) => Math.sqrt(Math.max(0, (r - 0.02) ** 2 - x * x)), N = 8, xs = Array.from({ length: N + 1 }, (_, j) => Math.max(-r, Math.min(r, x0 + (x1 - x0) * j / N)));
      if (Math.min(Math.abs(x0), Math.abs(x1)) > r - 0.12) continue;
      xs.forEach((x, j) => (j ? s.lineTo(x, at(x)) : s.moveTo(x, at(x)))); [...xs].reverse().forEach((x) => s.lineTo(x, -at(x))); s.closePath();
      planks.push(tinted(flat(s, THICK), HUE.wood[(i * 2 + (i >> 1)) % 3]));
    }
    planks.push(tinted(new CylinderGeometry(r - 0.5, r - 0.9, 3, 28, 1, true).translate(0, -THICK - 1.5, 0), HUE.dark));
    const core = new Mesh(mergeGeometries(planks), new MeshLambertMaterial({ vertexColors: true })); core.receiveShadow = true; core.castShadow = true; this.add(core);
    // Een crème touw om de rand die er nog is, zodat je altijd ziet waar het ophoudt.
    rings.forEach((radius) => { const t = new Mesh(new TorusGeometry(radius - 0.02, 0.085, 6, 96).rotateX(Math.PI / 2), this.edgeMat); t.castShadow = false; this.edges.push(t); this.add(t); });
  }

  private rest(k: number) { const n = SHARDS[k], band = this.bands[k]; for (let i = 0; i < n; i++) band.setMatrixAt(i, this.m.makeRotationY(i / n * Math.PI * 2)); band.instanceMatrix.needsUpdate = true; }
  private paint(k: number, red: number) { const band = this.bands[k]; for (let i = 0; i < SHARDS[k]; i++) band.setColorAt(i, this.c.copy(this.base[(i + (i >> 2) + k) % 3]).lerp(this.red, red)); band.instanceColor!.needsUpdate = true; }

  private surroundings() {
    const parts: BufferGeometry[] = [], ropes: BufferGeometry[] = [], R = this.rings[0] + 3.4, top = 5.2, posts = [0, 1, 2, 3].map((i) => { const a = Math.PI / 4 + i * Math.PI / 2; return new Vector3(Math.sin(a) * R, 0, Math.cos(a) * R); });
    posts.forEach((p, i) => {
      parts.push(tinted(new CylinderGeometry(0.13, 0.17, top - WATER + 1, 10).translate(p.x, (top + WATER - 1) / 2, p.z), HUE.cream), tinted(new CylinderGeometry(0.24, 0.24, 1.1, 10).translate(p.x, WATER + 0.3, p.z), HUE.dark), tinted(new SphereGeometry(0.2, 10, 8).translate(p.x, top + 0.1, p.z), HUE.dark));
      const n = posts[(i + 1) % 4], a = p.clone().setY(2.7), b = n.clone().setY(2.7), mid = a.clone().add(b).multiplyScalar(0.5).setY(1.25), q1 = a.clone().lerp(mid, 0.5).setY(1.62), q2 = b.clone().lerp(mid, 0.5).setY(1.62);
      ropes.push(tinted(new TubeGeometry(new CatmullRomCurve3([a, q1, mid, q2, b]), 24, 0.055, 5), HUE.cream));
    });
    const mat = new MeshLambertMaterial({ vertexColors: true }); this.ropes = new Mesh(mergeGeometries(ropes), mat); this.add(new Mesh(mergeGeometries(parts), mat), this.ropes);
    const cloth = new MeshLambertMaterial({ color: HUE.coral, side: DoubleSide }); cloth.onBeforeCompile = (s) => { s.uniforms.uTime = this.time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.z += sin(position.x * 3.2 - uTime * 4.) * .16 * position.x;'); };
    const pennant = new PlaneGeometry(1.9, 1, 12, 1); { const p = pennant.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + 0.95; p.setXYZ(i, x, p.getY(i) * (1 - x / 1.9 * 0.92), 0); } }
    posts.forEach((p) => { const f = new Mesh(pennant, cloth); f.position.set(p.x, top - 0.6, p.z); f.rotation.y = 0.5; this.flags.push(f); this.add(f); });
    // Twee bootjes en een paar heuvels ver weg: genoeg om te zien hoe groot de baai is.
    const sail = (w: number, hh: number) => { const s = new Shape(); s.moveTo(0, 0); s.lineTo(w, 0); s.lineTo(0, hh); s.closePath(); return new ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: false }); };
    const hull = new SphereGeometry(1, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(2.5, 0.95, 0.9), boat = mergeGeometries([tinted(hull, HUE.dark), tinted(new CylinderGeometry(1, 1, 0.12, 24).scale(2.5, 1, 0.9), HUE.wood[0]), tinted(new CylinderGeometry(0.07, 0.09, 5.4, 8).translate(0.2, 2.7, 0), HUE.dark), tinted(sail(-2.3, 4.2).translate(0.05, 0.8, 0), HUE.cream), tinted(sail(1.5, 3.4).translate(0.4, 0.8, 0), HUE.cream)]);
    const boatMat = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
    for (const [x, z, yaw, k] of [[25, -34, 0.5, 1.25], [-40, 16, 2.4, 1.3], [16, 42, -0.4, 1.2]]) { const g = new Group(); g.add(new Mesh(boat, boatMat)); g.position.set(x, WATER + 0.25, z); g.rotation.y = yaw; g.scale.setScalar(k); this.boats.push(g); this.add(g); }
    const hill = mergeGeometries([[-70, -165, 46, 15], [-20, -185, 60, 22], [150, -90, 50, 17], [178, -40, 34, 11], [-150, 95, 56, 18], [60, 175, 50, 14]].map(([x, z, w, hh]) => tinted(new SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(w, hh, w * 0.6).translate(x, WATER - 0.5, z), `#${new Color(HUE.hill).lerp(new Color(HUE.low), 0.34).getHexString()}`)));
    this.add(new Mesh(hill, new MeshLambertMaterial({ vertexColors: true })));
  }

  /** `ring` = hoeveel buitenringen weg zijn; `warn` = 0..1, hoe dichtbij het breken van de volgende is. */
  update(dt: number, time: number, ring: number, warn: number, still: boolean) {
    this.time.value = time; this.ring.value += (this.rings[ring] - this.ring.value) * (this.ring.value ? 1 - Math.exp(-dt * 3) : 1);
    this.boats.forEach((b, i) => { b.position.y = WATER + 0.25 + Math.sin(time * 0.9 + i * 2) * 0.12; b.rotation.z = Math.sin(time * 0.7 + i) * 0.04; b.position.x += Math.cos(b.rotation.y) * dt * 0.12; });
    this.edges.forEach((e, k) => { e.visible = k === ring; });
    const beat = warn ? 0.5 + 0.5 * Math.sin(time * (7 + warn * 9)) : 0; this.edgeMat.color.set(HUE.cream).lerp(this.red, warn ? 0.4 + 0.6 * beat : 0);
    this.bands.forEach((band, k) => {
      const n = SHARDS[k], down = k < ring;
      if (!down) {
        if (this.gone[k] >= 0) { this.gone[k] = -1; band.visible = true; this.rest(k); this.paint(k, 0); }
        const hot = k === ring && warn > 0;
        if (hot || this.tinted[k]) { this.paint(k, hot ? 0.28 + 0.34 * beat : 0); this.tinted[k] = hot; if (!hot || still) this.rest(k); else for (let i = 0; i < n; i++) band.setMatrixAt(i, this.m.makeRotationY(i / n * Math.PI * 2).setPosition(0, Math.sin(time * 31 + i * 2.1) * 0.03 * warn - 0.02, 0)); band.instanceMatrix.needsUpdate = true; }
        return;
      }
      if (this.gone[k] > 3) return;
      // Valt duig voor duig: eerst los, dan kantelend de zee in.
      this.gone[k] = Math.max(0, this.gone[k]) + dt; const t = this.gone[k];
      for (let i = 0; i < n; i++) {
        const own = Math.max(0, t - ((i * 7) % n) / n * 0.45), a = i / n * Math.PI * 2, r = (this.rings[k] + this.rings[k + 1]) / 2, y = -9 * own * own;
        this.q.setFromEuler(this.e.set(0, a, -own * (0.9 + (i % 3) * 0.5), 'YXZ')); this.v.set(-r, 0, 0).applyQuaternion(this.q); this.v.x += Math.cos(a) * (r + own * 1.1); this.v.z -= Math.sin(a) * (r + own * 1.1); this.v.y += y;
        band.setMatrixAt(i, this.m.compose(this.v, this.q, this.one));
      }
      band.instanceMatrix.needsUpdate = true; band.visible = t < 2.4;
    });
  }
}
