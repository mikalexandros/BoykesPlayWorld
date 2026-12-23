import { AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, CircleGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, Group, InstancedBufferAttribute, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Points, Quaternion, RepeatWrapping, Scene, ShaderMaterial, SphereGeometry, TorusGeometry, TubeGeometry, CatmullRomCurve3, Vector2, Vector3, PMREMGenerator, type WebGLRenderer } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeRandom } from '../../core/rng';
import { glow } from '../kit';
import { panelArt, sawdustArt } from './paint';
import { brass, Halo, lathe, valance } from './plate';

const TAU = Math.PI * 2;
/** Vloer van de piste, en de straal van de pisterand, het tentdoek en de nok. */
export const FLOOR = -8.2, RING = 17;
const WALL = 33, EAVE = 7, PEAK = 21, GORES = 28;

/** Warme spiegelwereld voor koper en lak: donker doek met een paar grote lampen. */
export function lampLight(gl: WebGLRenderer) {
  const s = new Scene(), box = new Mesh(new SphereGeometry(10, 24, 16), new MeshBasicMaterial({ color: 0x3a141c, side: BackSide })); s.add(box);
  const lamp = (x: number, y: number, z: number, r: number, c: Color) => { const m = new Mesh(new SphereGeometry(r, 12, 10), new MeshBasicMaterial({ color: c })); m.position.set(x, y, z); s.add(m); };
  lamp(0, 8, 0, 2.6, new Color(9, 6.6, 3.8)); lamp(-7, 4, 5, 1.4, new Color(8, 6, 3.6)); lamp(7, 5, 4, 1.2, new Color(7, 5.6, 3.6)); lamp(6, 3, -7, 1.6, new Color(6, 2.4, 1.4)); lamp(-6, 3, -7, 1.4, new Color(4, 3, 3.6)); lamp(0, -8, 0, 3.4, new Color(0.9, 0.4, 0.2));
  const gen = new PMREMGenerator(gl), map = gen.fromScene(s, 0.02).texture;
  gen.dispose(); s.traverse((o) => { if (o instanceof Mesh) { o.geometry.dispose(); (o.material as MeshBasicMaterial).dispose(); } });
  return map;
}

/** Gestreept tentdoek: licht bij de lantaarn, donkerrood in de hoeken, met plooien tussen de touwen. */
function canvasRoof() {
  const seg = GORES * 6, rows = 22, pos: number[] = [], fold: number[] = [], idx: number[] = [];
  for (let j = 0; j <= rows; j++) {
    // Van de vloer langs de wand omhoog, over de dakrand naar de nok.
    const wall = Math.min(1, j / 4), t = Math.max(0, (j - 4) / (rows - 4)), r = WALL + (1.4 - WALL) * t, y = j <= 4 ? FLOOR + (EAVE - FLOOR) * wall : EAVE + (PEAK - EAVE) * (0.55 * t + 0.45 * t ** 2.6);
    for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, f = i / 6 % 1, sag = Math.sin(Math.PI * f); pos.push(Math.cos(a) * r * (1 + (t ? 0 : 0.02 * sag)), y - 0.9 * sag * Math.sin(Math.PI * Math.min(1, t * 1.15)), Math.sin(a) * r); fold.push(i / 6, t ? 1 + t : wall); }
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('fold', new BufferAttribute(new Float32Array(fold), 2)); g.setIndex(idx);
  // Alleen de binnenkant tekenen: de spelcamera hangt soms boven het doek.
  return new Mesh(g, new ShaderMaterial({
    side: BackSide,
    vertexShader: 'attribute vec2 fold; varying vec2 vF; varying float vY; void main(){ vF = fold; vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vF; varying float vY;
      void main(){ float f = fract(vF.x), k = mod(floor(vF.x), 2.), w = fwidth(vF.x) + .004, t = vF.y - 1.;
        vec3 red = vec3(.50, .018, .03), cream = vec3(.80, .53, .25), c = mix(red, cream, k);
        float seam = min(f, 1. - f); c *= .55 + .45 * smoothstep(0., .22, seam); c = mix(c * .4, c, smoothstep(0., w * 1.4, seam));
        float lamp = t > 0. ? .16 + 1.35 * pow(t, 2.2) + .22 * smoothstep(.0, .35, t) : .10 + .10 * vF.y;
        c *= lamp; c += vec3(1., .55, .2) * pow(max(0., t), 6.) * .7; c = mix(c, vec3(.05, .006, .014), t > 0. ? .25 * (1. - t) : .35);
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
}

/** Toeschouwers als donkere silhouetten met een warme rand; ze deinen mee en springen op als er iets gebeurt. */
function crowd() {
  const random = makeRandom(23), body = lathe([[0.0, 1.02], [0.3, 0.92], [0.42, 0.6], [0.4, 0.0]], 7), head = new SphereGeometry(0.25, 7, 5).translate(0, 1.26, 0);
  const strip = (list: BufferGeometry[]) => mergeGeometries(list.map((x) => { const q = x.index ? x.toNonIndexed() : x; q.deleteAttribute('uv'); return q; }));
  const arms = [-1, 1].map((s) => new CylinderGeometry(0.07, 0.09, 0.62, 5).rotateZ(-s * 0.35).translate(s * 0.45, 1.25, 0)), brim = new CylinderGeometry(0.34, 0.34, 0.05, 8).translate(0, 1.44, 0), hat = new CylinderGeometry(0.23, 0.21, 0.34, 7).translate(0, 1.6, 0), bun = new SphereGeometry(0.13, 5, 4).translate(0, 1.58, -0.02), cone = new ConeGeometry(0.2, 0.46, 7).translate(0, 1.66, 0);
  const kinds = [strip([body, head]), strip([body, head, brim, hat]), strip([body, head, bun]), strip([body, head, ...arms]), strip([body, head, cone])], share = [0.36, 0.17, 0.2, 0.17, 0.1];
  const seats: { m: Matrix4; tint: Color; phase: number }[][] = kinds.map(() => []), q = new Quaternion(), up = new Vector3(0, 1, 0), tones = ['#7c2230', '#6b2a4a', '#8a4a22', '#2c4d63', '#8f6a35', '#5a1a28'].map((c) => new Color(c));
  for (let row = 0; row < 7; row++) {
    const r = 19.4 + row * 1.75, y = -6.6 + row * 1.32, n = Math.round(r * 3.9 / 1.22);
    for (let i = 0; i < n; i++) {
      if (random() < 0.05) continue;
      const a = -0.38 + (i + (row % 2) * 0.5 + (random() - 0.5) * 0.3) / n * (Math.PI + 0.76), s = 0.98 + random() * 0.32; let pick = random(), k = 0;
      while (k < kinds.length - 1 && (pick -= share[k]) > 0) k++;
      const m = new Matrix4().compose(new Vector3(Math.cos(a) * r, y, -Math.sin(a) * r), q.setFromAxisAngle(up, a - Math.PI / 2), new Vector3(s, s, s));
      seats[k].push({ m, tint: tones[Math.floor(random() * tones.length)].clone().multiplyScalar(1.05 - row * 0.09), phase: random() * TAU });
    }
  }
  const uniforms = { uTime: { value: 0 }, uJoy: { value: 0 } }, group = new Group();
  const mat = new ShaderMaterial({
    uniforms,
    vertexShader: `attribute float phase; varying vec3 vC; varying vec3 vN; varying float vH; uniform float uTime; uniform float uJoy;
      void main(){ vC = instanceColor; vH = position.y; vec3 p = position; float t = uTime * 3.6 + phase;
        p.x += sin(t * .5) * .09 * p.y; p.y += abs(sin(t)) * (.05 + .55 * uJoy) + max(0., p.y - 1.) * uJoy * .3;
        vN = normalize(mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.); }`,
    fragmentShader: `varying vec3 vC; varying vec3 vN; varying float vH;
      void main(){ vec3 n = normalize(vN); float top = clamp(n.y, 0., 1.), front = clamp(n.z * .8 + .35, 0., 1.);
        vec3 c = vC * (.07 + .24 * front * smoothstep(-.1, 1.2, vH)) + vec3(1., .42, .14) * pow(top, 2.) * .2 * smoothstep(.6, 1.4, vH);
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  kinds.forEach((g, k) => {
    const list = seats[k], mesh = new InstancedMesh(g, mat, list.length); g.setAttribute('phase', new InstancedBufferAttribute(new Float32Array(list.map((s) => s.phase)), 1));
    list.forEach((s, i) => { mesh.setMatrixAt(i, s.m); mesh.setColorAt(i, s.tint); }); mesh.frustumCulled = false; group.add(mesh);
  });
  return { group, uniforms };
}

/** Lichtkegel van een volgspot: zacht aan de randen, uitdovend naar beneden. */
function beam(from: Vector3, to: Vector3, spread: number, color: number, strength: number) {
  const len = from.distanceTo(to), m = new Mesh(new CylinderGeometry(0.35, spread, len, 40, 1, true).translate(0, -len / 2, 0), new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, uniforms: { uC: { value: new Color(color) }, uK: { value: strength } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; varying float vL; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vV = -p.xyz; vL = uv.y; gl_Position = projectionMatrix * p; }',
    fragmentShader: `varying vec3 vN; varying vec3 vV; varying float vL; uniform vec3 uC; uniform float uK;
      void main(){ float e = abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(uC, pow(e, 2.6) * (.12 + .88 * vL * vL) * smoothstep(.3, .8, vL) * uK);
        #include <colorspace_fragment>
      }`,
  }));
  m.position.copy(from); m.quaternion.setFromUnitVectors(new Vector3(0, -1, 0), to.clone().sub(from).normalize()); m.renderOrder = 3;
  return m;
}

/** Stof dat door de lichtkegels zweeft. */
function dust(n: number) {
  const random = makeRandom(3), g = new BufferGeometry().setFromPoints(Array.from({ length: n }, () => new Vector3((random() - 0.5) * 26, random() * 16 - 4, (random() - 0.5) * 20 - 1)));
  const u = { uTime: { value: 0 }, uHalf: { value: 360 } }, p = new Points(g, new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: u,
    vertexShader: 'uniform float uTime; uniform float uHalf; varying float vA; void main(){ vec3 q = position; float k = dot(position, vec3(3.1, 1.7, 2.3)); q.x += sin(uTime * .21 + k) * 1.4; q.z += cos(uTime * .17 + k) * 1.4; q.y = mod(q.y + 4. - uTime * .16, 16.) - 4.; vA = .25 + .75 * pow(.5 + .5 * sin(uTime * .9 + k * 5.), 2.); vec4 v = modelViewMatrix * vec4(q, 1.); gl_Position = projectionMatrix * v; gl_PointSize = .13 * uHalf * projectionMatrix[1][1] / gl_Position.w; }',
    fragmentShader: 'varying float vA; void main(){ float a = 1. - smoothstep(.1, 1., length(gl_PointCoord * 2. - 1.)); gl_FragColor = vec4(1., .82, .5, a * vA * .5); }',
  }));
  p.frustumCulled = false; p.renderOrder = 5; p.onBeforeRender = (gl) => { u.uHalf.value = gl.domElement.height / 2; };
  return { p, u };
}

/** De circustent: doek, lantaarn, slingers, tribune met publiek, piste en volgspots. */
export class Tent extends Group {
  private people = crowd(); private motes = dust(130); private swags: Halo; private joy = 0; private base: Float32Array;

  constructor() {
    super();
    // Tribune: treden met een warme lichtlijn.
    const steps: [number, number][] = [[RING + 1.2, FLOOR]];
    for (let i = 0; i < 7; i++) { const r = 18.6 + i * 1.75, y = -6.6 + i * 1.32; steps.push([r, y - 1.25], [r, y], [r + 1.75, y]); }
    const stand = new Mesh(new LatheGeometry(steps.map(([x, y]) => new Vector2(x, y)), 72, Math.PI / 2 - 0.42, Math.PI + 0.84), new ShaderMaterial({
      side: DoubleSide, vertexShader: 'varying vec3 vN; varying float vY; void main(){ vN = normal; vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 vN; varying float vY; void main(){ float e = fract((vY + 6.6) / 1.32 + .02), side = 1. - abs(normalize(vN).y); vec3 c = mix(vec3(.018, .003, .007), vec3(.10, .012, .022), side) * (1. - .05 * (vY + 7.)); c += vec3(1., .42, .1) * .35 * side * smoothstep(.88, .95, e);
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }));
    const floor = new Mesh(new CircleGeometry(RING + 1.4, 64), new MeshStandardMaterial({ map: sawdustArt(), roughness: 1, envMapIntensity: 0.2, color: 0x84664c })); floor.rotation.x = -Math.PI / 2; floor.position.y = FLOOR; floor.receiveShadow = true;
    // Pisterand.
    const panels = panelArt(); panels.wrapS = RepeatWrapping; panels.repeat.x = 26;
    const curb = new Mesh(lathe([[RING - 0.55, FLOOR], [RING - 0.55, FLOOR + 1.05]], 120), new MeshStandardMaterial({ map: panels, roughness: 0.5, side: DoubleSide })), cap = new Mesh(lathe([[RING - 0.68, FLOOR + 1.02], [RING - 0.66, FLOOR + 1.16], [RING - 0.4, FLOOR + 1.24], [RING + 0.3, FLOOR + 1.24], [RING + 0.42, FLOOR + 1.05]], 120), new MeshStandardMaterial({ color: 0xb01c28, roughness: 0.35 }));
    // Lantaarn in de nok.
    const hub = new Group(), cage = new Mesh(lathe([[0, 0.9], [1.1, 0.7], [1.7, 0.1], [1.75, -0.1], [1.5, -0.2]], 40), brass()), bowl = new Mesh(lathe([[1.5, -0.15], [1.25, -1.1], [0.6, -1.75], [0, -1.9]], 32), new MeshBasicMaterial({ color: new Color(1.0, 0.72, 0.34) })), hoop = new Mesh(new TorusGeometry(3.1, 0.12, 8, 48).rotateX(Math.PI / 2), brass()); hoop.position.y = -1;
    const halo = glow(0xffa040, 13, 0.75), core = glow(0xffe2a0, 5.5, 0.9); halo.position.y = core.position.y = -1;
    hub.add(cage, bowl, hoop, halo, core, new Halo(Array.from({ length: 22 }, (_, i) => new Vector3(Math.cos(i / 22 * TAU) * 3.1, -0.9, Math.sin(i / 22 * TAU) * 3.1)), 1, '#ffc862')); hub.position.y = PEAK - 0.4;
    // Slingers met lampjes: van de nok naar de dakrand, en in bogen tussen de masten.
    const spots: Vector3[] = [], wires: BufferGeometry[] = [], poles: BufferGeometry[] = [], knobs: BufferGeometry[] = [];
    const swag = (a: Vector3, b: Vector3, sag: number, n: number) => { const pts = Array.from({ length: n + 1 }, (_, i) => { const u = i / n; return a.clone().lerp(b, u).setY(a.y + (b.y - a.y) * u - 4 * sag * u * (1 - u)); }); wires.push(new TubeGeometry(new CatmullRomCurve3(pts), n, 0.025, 3)); spots.push(...pts.slice(1, -1)); };
    const masts = [-0.62, 0.02, 0.36, Math.PI / 2 - 0.42, Math.PI / 2 + 0.42, Math.PI - 0.36, Math.PI - 0.02, Math.PI + 0.62].map((a) => new Vector3(Math.cos(a) * (RING + 1.5), 4.4, -Math.sin(a) * (RING + 1.5)));
    masts.forEach((m, i) => { if (i) swag(masts[i - 1], m, 1.5, 15); swag(m, new Vector3(0, PEAK - 1.4, 0), 1.2, 16); poles.push(new CylinderGeometry(0.17, 0.2, 13, 10, 1).translate(m.x, m.y - 6.4, m.z)); knobs.push(new SphereGeometry(0.36, 12, 10).translate(m.x, m.y + 0.35, m.z)); });
    this.swags = new Halo(spots, 0.9, '#ffb64a', 0.95); this.base = Float32Array.from(this.swags.tint.array);
    const stripes = new ShaderMaterial({ vertexShader: 'varying vec2 vU; varying vec3 vN; void main(){ vU = uv; vN = normalMatrix * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec2 vU; varying vec3 vN; void main(){ float s = fract(vU.x * 2. + vU.y * 9.), w = fwidth(vU.x * 2. + vU.y * 9.); vec3 c = mix(vec3(.42, .015, .03), vec3(.78, .52, .27), smoothstep(.5 - w, .5 + w, s)); c *= .25 + .75 * smoothstep(-.1, 1., vN.z) * (.45 + .55 * vU.y); gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
    const fringe = new Mesh(valance(WALL - 0.4, EAVE + 0.4, 2.2, 72, -0.3), new MeshStandardMaterial({ vertexColors: true, roughness: 1, side: DoubleSide, envMapIntensity: 0.3, color: 0x9a7a70 }));
    const beams = [beam(new Vector3(-15, 15, -9), new Vector3(-1.5, 0, 0), 5.2, 0xffd79a, 0.8), beam(new Vector3(15, 15, -9), new Vector3(1.5, 0, 0), 5.2, 0xffc48a, 0.8), beam(new Vector3(0, 17, -16), new Vector3(0, 0, -1), 4.6, 0xffe6bd, 0.4)];
    this.add(canvasRoof(), fringe, stand, floor, curb, cap, hub, new Mesh(mergeGeometries(wires), new MeshBasicMaterial({ color: 0x2a0d0c })), new Mesh(mergeGeometries(poles), stripes), new Mesh(mergeGeometries(knobs), brass()), this.swags, this.people.group, this.motes.p, ...beams);
  }

  /** Het publiek veert op. */
  cheer(k: number) { this.joy = Math.max(this.joy, k); }

  update(dt: number, time: number, danger: number) {
    this.joy *= Math.exp(-dt * 1.6);
    this.people.uniforms.uTime.value = time; this.people.uniforms.uJoy.value = this.joy; this.motes.u.uTime.value = time;
    const t = this.swags.tint;
    for (let i = 0; i < t.count; i++) { const k = 0.62 + 0.38 * Math.sin(i * 1.3 - time * (2 + 5 * danger)); t.setXYZ(i, this.base[i * 3] * k, this.base[i * 3 + 1] * k, this.base[i * 3 + 2] * k); }
    t.needsUpdate = true;
  }
}
