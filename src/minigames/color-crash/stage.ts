import { AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, ConeGeometry, CylinderGeometry, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Points, Quaternion, ShaderMaterial, TubeGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HASH, OUT, type Shared } from './glsl';
import { SCREEN } from './screen';
import { HALF } from './sim';

type P3 = [number, number, number];
const CYAN = '#35e6ff', PINK = '#ff2f9e', VIOLET = '#8b3dff', GOLD = '#ffb02e';
const v = (p: P3) => new Vector3(...p);

/** Verzamelt losse vormen tot één geometrie; elke vorm krijgt een vaste kleur. */
class Kit {
  private parts: BufferGeometry[] = [];
  add(g: BufferGeometry, color: string, m?: Matrix4) {
    const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); if (m) q.applyMatrix4(m);
    const c = new Color(color), n = q.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3);
    q.setAttribute('color', new BufferAttribute(a, 3)); this.parts.push(q); return this;
  }
  /** Recht stuk buis tussen twee punten. */
  bar(a: P3, b: P3, r: number, color: string, sides = 6) {
    const from = v(a), d = v(b).sub(from), len = d.length(), q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.normalize());
    return this.add(new CylinderGeometry(r, r, len, sides, 1), color, new Matrix4().compose(from.addScaledVector(d, len / 2), q, new Vector3(1, 1, 1)));
  }
  box(size: P3, at: P3, color: string) { return this.add(new BoxGeometry(...size), color, new Matrix4().makeTranslation(...at)); }
  get geometry() { return mergeGeometries(this.parts)!; }
}

/** Neonbuizen: elke lijn wordt een dunne, felle kern en een dikke, zachte gloed eromheen. */
class Neon {
  private core = new Kit(); private halo = new Kit();
  line(points: P3[], color: string, r = 0.05, closed = false, wide = 6) {
    const smooth = points.length > 2;
    if (!smooth) { this.core.bar(points[0], points[1], r, color); this.halo.bar(points[0], points[1], r * wide, color, 10); return this; }
    const c = new CatmullRomCurve3(points.map(v), closed, 'catmullrom', 0.35), n = points.length * 5;
    this.core.add(new TubeGeometry(c, n, r, 6, closed), color); this.halo.add(new TubeGeometry(c, n, r * wide, 9, closed), color); return this;
  }
  meshes(shared: Shared) {
    const vertexShader = /* glsl */ `attribute vec3 color; varying vec3 vC, vN, vV; void main(){ vC = color; vN = normalMatrix * normal; vec4 mv = modelViewMatrix * vec4(position, 1.); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`;
    const core = new Mesh(this.core.geometry, new ShaderMaterial({ uniforms: { uPulse: shared.uPulse }, vertexShader, fragmentShader: /* glsl */ `varying vec3 vC, vN, vV; uniform float uPulse; void main(){ float k = max(dot(normalize(vN), normalize(vV)), 0.); gl_FragColor = vec4(mix(vC*1.1, vec3(1.), .25 + .55*k*k)*(.86 + .2*uPulse), 1.);${OUT} }` }));
    const halo = new Mesh(this.halo.geometry, new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uPulse: shared.uPulse }, vertexShader, fragmentShader: /* glsl */ `varying vec3 vC, vN, vV; uniform float uPulse; void main(){ float k = max(dot(normalize(vN), normalize(vV)), 0.); gl_FragColor = vec4(vC*pow(k, 3.4)*(.30 + .16*uPulse), 1.);${OUT} }` }));
    halo.renderOrder = 3; core.frustumCulled = halo.frustumCulled = false;
    return [core, halo];
  }
}

/** Driehoekige vakwerkbalk van buizen. */
function truss(k: Kit, a: P3, b: P3, wide: number, color: string) {
  const A = v(a), B = v(b), d = B.clone().sub(A), len = d.length(), n = Math.max(2, Math.round(len / wide / 1.1)); d.normalize();
  const u = Math.abs(d.y) > 0.8 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0), w = new Vector3().crossVectors(d, u).normalize(); u.crossVectors(w, d).normalize();
  const at = (t: number, c: number): P3 => { const s = [[-1, -1], [1, -1], [1, 1], [-1, 1]][c % 4]; return A.clone().addScaledVector(d, t * len).addScaledVector(u, s[0] * wide / 2).addScaledVector(w, s[1] * wide / 2).toArray() as P3; };
  for (let c = 0; c < 4; c++) { k.bar(at(0, c), at(1, c), wide * 0.09, color); for (let i = 0; i < n; i++) k.bar(at(i / n, i % 2 ? c : c + 1), at((i + 1) / n, i % 2 ? c + 1 : c), wide * 0.05, color, 5); }
}

const palm = (n: Neon, x: number, y: number, z: number, h: number, lean: number) => {
  const top: P3 = [x + lean, y + h, z];
  n.line([[x, y, z], [x + lean * 0.15, y + h * 0.35, z], [x + lean * 0.5, y + h * 0.72, z], top], PINK, 0.075, false, 3.4);
  for (const [dx, dy, l] of [[-1, 0.55, 1], [-0.95, -0.05, 1.05], [-0.45, 0.95, 0.8], [1, 0.5, 1], [0.95, -0.1, 1.05], [0.4, 0.95, 0.8]]) {
    const r = h * 0.36 * l; n.line([top, [top[0] + dx * r * 0.45, top[1] + dy * r * 0.45 + r * 0.16, z], [top[0] + dx * r * 0.85, top[1] + dy * r * 0.5 - r * 0.05, z], [top[0] + dx * r * 1.08, top[1] + dy * r * 0.4 - r * 0.38, z]], CYAN, 0.06, false, 3.4);
  }
};

const BARS = 28;
/** Alles rond de dansvloer: rand, schacht van licht eronder, schermbrug, luidsprekers, equalizers, lichtbundels en neonpalmen. */
export class Stage extends Group {
  /** Het scherm met zijn brug; op een staand beeld wordt dit geheel groter en hoger gehangen. */
  readonly rig = new Group();
  private beams: InstancedMesh; private bars: InstancedMesh; private cones: InstancedMesh;
  private m = new Matrix4(); private q = new Quaternion(); private p = new Vector3(); private s = new Vector3(); private axis = new Vector3();

  constructor(private shared: Shared, screen: Mesh) {
    super();
    const dark = new MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.35 }), frame = new Kit(), neon = new Neon(), rigKit = new Kit(), rigNeon = new Neon();
    // Rand van de vloer met een neonbuis aan de buitenkant
    const o = HALF + 0.42, y = -0.2;
    for (const [sx, sz, w, d] of [[0, 1, 2 * o + 0.5, 0.5], [0, -1, 2 * o + 0.5, 0.5], [1, 0, 0.5, 2 * o - 0.5], [-1, 0, 0.5, 2 * o - 0.5]]) frame.box([w, 0.5, d], [sx * o, y, sz * o], '#2a1a55');
    const e = o + 0.28; neon.line([[-e, 0.02, e], [e, 0.02, e]], PINK, 0.05).line([[-e, 0.02, -e], [e, 0.02, -e]], CYAN, 0.05).line([[-e, 0.02, -e], [-e, 0.02, e]], VIOLET, 0.05).line([[e, 0.02, -e], [e, 0.02, e]], VIOLET, 0.05);
    for (const [x, z] of [[-o, -o], [o, -o], [-o, o], [o, o]]) { frame.box([0.9, 0.7, 0.9], [x, y, z], '#3a2470'); frame.box([0.5, 0.16, 0.5], [x, 0.2, z], '#160c33'); }
    // Lichtschacht onder de vloer: vierkante neonringen die in de diepte verdwijnen
    for (let i = 1; i <= 6; i++) { const r = e + 0.3 + i * 0.16, h = -1.6 - i * i * 0.62, c = '#' + new Color(i % 2 ? PINK : VIOLET).multiplyScalar(0.62 ** i * 1.5).getHexString(); neon.line([[-r, h, r], [r, h, r]], c, 0.055).line([[-r, h, -r], [r, h, -r]], c, 0.055).line([[-r, h, -r], [-r, h, r]], c, 0.055).line([[r, h, -r], [r, h, r]], c, 0.055); }

    // Brug met het scherm: het midden van de groep is het midden van het scherm
    const sw = SCREEN.w / 2, sh = SCREEN.h / 2, tx = sw + 0.3;
    screen.position.z = 0; this.rig.add(screen);
    rigKit.box([SCREEN.w + 0.2, SCREEN.h + 0.2, 0.3], [0, 0, -0.35], '#120a2c');
    for (const s of [-1, 1]) { rigKit.box([0.3, SCREEN.h + 0.6, 0.62], [s * (sw + 0.13), 0, 0.5], '#24164a'); }
    for (const s of [-1, 1]) rigKit.box([SCREEN.w + 0.5, 0.26, 0.5], [0, s * (sh + 0.13), 0.05], '#24164a');
    truss(rigKit, [-tx - 0.3, sh + 0.75, 0.2], [tx + 0.3, sh + 0.75, 0.2], 0.56, '#5a45a0');
    const n = 10, edge = (s: number): P3[] => Array.from({ length: n + 1 }, (_, i) => { const x = (i / n * 2 - 1) * (sw + 0.05); return [x, s * (sh + 0.12), (x / sw) ** 2 * 0.75 + 0.12]; });
    rigNeon.line(edge(1), PINK, 0.055).line(edge(-1), CYAN, 0.055); for (const s of [-1, 1]) rigNeon.line([[s * (sw + 0.14), -sh - 0.1, 0.92], [s * (sw + 0.14), sh + 0.1, 0.92]], s < 0 ? CYAN : PINK, 0.055);
    this.rig.add(new Mesh(rigKit.geometry, dark), ...rigNeon.meshes(shared));

    // Twee masten op de achterhoeken, met luidsprekers ernaast
    for (const s of [-1, 1]) { const x = s * (HALF + 1.2), z = -HALF - 1.5; truss(frame, [x, -1.2, z], [x, 7.4, z], 0.66, '#5a45a0'); frame.box([1.1, 0.3, 1.1], [x, -1.2, z], '#24164a'); frame.box([0.95, 0.3, 0.95], [x, 7.4, z], '#24164a'); neon.line([[x - s * 0.4, -0.9, z + 0.4], [x - s * 0.4, 7.2, z + 0.4]], s < 0 ? CYAN : PINK, 0.045); }
    const cones: { p: P3; r: number }[] = [];
    for (const s of [-1, 1]) for (const [k, h] of [[0, 2.3], [1, 1.7]]) { const yy = k ? 3.15 : 1.15, x = s * (HALF + 3.1), z = -HALF - 1.2; frame.box([2.1 - k * 0.3, h, 1.5], [x, yy - 1.1, z], '#1d1240'); for (const [cy, r] of k ? [[0, 0.62]] : [[-0.5, 0.72], [0.66, 0.36]]) cones.push({ p: [x, yy - 1.1 + cy, z + 0.76], r }); const hw = (2.1 - k * 0.3) / 2; for (const u of [-1, 1]) neon.line([[x + u * hw, yy - 1.1 - h / 2, z + 0.78], [x + u * hw, yy - 1.1 + h / 2, z + 0.78]], s < 0 ? CYAN : PINK, 0.03); }
    for (const s of [-1, 1]) { palm(neon, s * (HALF + 7.6), -4.6, -HALF - 3.2, 7.2, -s * 0.9); palm(neon, s * (HALF + 9.6), -5.6, -HALF + 1.4, 5.4, s * 0.7); }
    for (const s of [-1, 1]) { frame.box([1.5, 0.4, HALF * 2 + 1.4], [s * (HALF + 3.1), -1.0, 0.6], '#1d1240'); neon.line([[s * (HALF + 2.35), -0.8, -HALF], [s * (HALF + 2.35), -0.8, HALF + 1.3]], GOLD, 0.035); }
    const solid = new Mesh(frame.geometry, dark); solid.receiveShadow = false; this.add(solid, ...neon.meshes(shared), this.rig);

    // Conussen die op de maat naar voren duwen
    this.cones = new InstancedMesh(new CylinderGeometry(1, 0.72, 0.34, 24).rotateX(Math.PI / 2), new ShaderMaterial({
      uniforms: { uPulse: shared.uPulse }, vertexShader: /* glsl */ `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }`,
      fragmentShader: /* glsl */ `varying vec3 vP; uniform float uPulse; void main(){ float r = length(vP.xy); vec3 c = mix(vec3(.05,.03,.12), vec3(.16,.10,.34), smoothstep(.2,.9,r)); c = mix(c, vec3(.55,.30,1.)*(.5 + uPulse), smoothstep(.06,.0,abs(r - .9))); c = mix(c, vec3(1.,.25,.62)*(.25 + .9*uPulse), smoothstep(.34,.30,r)); gl_FragColor = vec4(c, 1.);${OUT} }`,
    }), cones.length); this.cones.userData.list = cones; this.add(this.cones);

    // Equalizers langs beide zijden
    this.bars = new InstancedMesh(new BoxGeometry(0.86, 1, 0.5).translate(0, 0.5, 0), new ShaderMaterial({
      uniforms: { uPulse: shared.uPulse },
      vertexShader: /* glsl */ `varying vec3 vP, vN; varying float vH; void main(){ vH = length(instanceMatrix[1].xyz); vP = position*vec3(1., vH, 1.); vN = normal; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }`,
      fragmentShader: /* glsl */ `varying vec3 vP, vN; varying float vH; uniform float uPulse;
        vec3 heat(float k){ return mix(mix(vec3(.02,.42,1.), vec3(.36,.03,1.), smoothstep(0., .5, k)), vec3(1.,.02,.42), smoothstep(.45, .95, k)); }
        void main(){ float y = vP.y/.3, w = fwidth(y), lit = smoothstep(.14, .14 + w, fract(y))*smoothstep(1., 1. - w, fract(y)), k = clamp(vP.y/3.2, 0., 1.); vec3 c = heat(k)*mix(.10, .85, lit); if (vN.y > .5) { vec2 e = abs(vP.xz/vec2(.43,.25)); c = heat(clamp(vH/3.2, 0., 1.))*(.75 + .7*uPulse)*mix(1.25, .7, max(e.x, e.y)); } else if (vN.z < .5) c *= .45; gl_FragColor = vec4(c, 1.);${OUT} }`,
    }), BARS); this.bars.frustumCulled = false; this.bars.instanceMatrix.setUsage(DynamicDrawUsage); this.add(this.bars);

    // Zwaaiende lichtbundels
    this.beams = new InstancedMesh(new ConeGeometry(1, 1, 20, 1, true).translate(0, -0.5, 0), new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending, side: 2, uniforms: { uPulse: shared.uPulse },
      vertexShader: /* glsl */ `varying vec3 vN, vV, vC; varying float vY; void main(){ vC = instanceColor; vY = -position.y; vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.); vN = normalMatrix * mat3(instanceMatrix) * (normal/vec3(dot(instanceMatrix[0], instanceMatrix[0]), dot(instanceMatrix[1], instanceMatrix[1]), dot(instanceMatrix[2], instanceMatrix[2]))); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: /* glsl */ `varying vec3 vN, vV, vC; varying float vY; uniform float uPulse; void main(){ float k = abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(vC*pow(k, 2.6)*pow(1. - vY, 1.5)*(.15 + .10*uPulse), 1.);${OUT} }`,
    }), 8); for (let i = 0; i < 8; i++) this.beams.setColorAt(i, new Color([CYAN, PINK, VIOLET, PINK, CYAN, VIOLET, PINK, CYAN][i])); this.beams.frustumCulled = false; this.beams.renderOrder = 5; this.add(this.beams);

    // Zwevend stof dat in het neonlicht oplicht
    const dust = new BufferGeometry(), at = new Float32Array(150 * 3); for (let i = 0; i < 150; i++) at.set([(Math.sin(i * 12.9) * 43758.5 % 1) * 13, (Math.sin(i * 78.2) * 24634.6 % 1) * 7 + 3, (Math.sin(i * 37.7) * 9631.2 % 1) * 11 - 3], i * 3);
    dust.setAttribute('position', new BufferAttribute(at, 3));
    const motes = new Points(dust, new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uTime: shared.uTime },
      vertexShader: /* glsl */ `uniform float uTime; varying float vA; varying vec3 vC; ${HASH} void main(){ vec3 p = position; float h = hash(p.xz); p.y = mod(p.y + uTime*(.25 + h*.4) + 4., 14.) - 4.; p.x += sin(uTime*.5 + h*30.)*.6; vA = smoothstep(-4., -1., p.y)*smoothstep(10., 6., p.y)*(.35 + .65*sin(uTime*(1. + h) + h*50.)*.5 + .3); vC = mix(vec3(.3,.9,1.), vec3(1.,.3,.8), step(.5, h)); vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = projectionMatrix[1][1]*(26. + 30.*h)/-mv.z*1.6; }`,
      fragmentShader: /* glsl */ `varying float vA; varying vec3 vC; void main(){ float d = length(gl_PointCoord - .5)*2.; gl_FragColor = vec4(vC*pow(max(0., 1. - d), 2.)*vA*.8, 1.);${OUT} }`,
    })); motes.frustumCulled = false; motes.renderOrder = 6; this.add(motes);
  }

  /** `energy` 0..1: hoe wild het licht beweegt. */
  update(energy: number) {
    const time = this.shared.uTime.value, beat = this.shared.uBeat.value, pulse = this.shared.uPulse.value;
    for (let i = 0; i < BARS; i++) {
      const left = i < BARS / 2, k = i % (BARS / 2), wave = Math.abs(Math.sin(k * 1.3 + Math.floor(beat * 2) * 2.1)) * (1 - (beat * 2 % 1) * 0.55), h = 0.35 + (0.35 + 2.7 * wave * (0.45 + 0.55 * Math.abs(Math.sin(k * 0.55 + time * 0.8)))) * (0.45 + 0.55 * energy);
      this.bars.setMatrixAt(i, this.m.compose(this.p.set((left ? -1 : 1) * (HALF + 3.1), -0.8, -HALF + 0.6 + k * 0.98), this.q.identity(), this.s.set(1, h, 1)));
    }
    this.bars.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 8; i++) {
      // Vier zoeklichten achter het scherm omhoog, vier naast de vloer naar buiten: nooit over de spelers heen
      const s = i % 2 ? 1 : -1, high = i < 4, swing = Math.sin(time * (0.5 + energy * 0.7) + i * 1.9);
      const lean = high ? s * (0.35 + Math.floor(i / 2) * 0.4) + swing * 0.3 : s * (1.45 + swing * 0.22), fore = high ? -0.25 + 0.15 * Math.sin(time * 0.6 + i) : (i < 6 ? -0.5 : 0.35) + 0.3 * Math.sin(time * 0.47 + i * 2.7);
      this.axis.set(Math.sin(lean), Math.cos(lean), Math.sin(fore)).normalize();
      this.beams.setMatrixAt(i, this.m.compose(high ? this.p.set(s * (HALF + 1.2 - Math.floor(i / 2) * 4), 6.2, -HALF - 3.2) : this.p.set(s * (HALF + 3.9), -1.2, i < 6 ? -2.5 : 3), this.q.setFromUnitVectors(DOWN, this.axis), this.s.set(1.7, 16, 1.7)));
    }
    this.beams.instanceMatrix.needsUpdate = true;
    (this.cones.userData.list as { p: P3; r: number }[]).forEach(({ p, r }, i) => this.cones.setMatrixAt(i, this.m.compose(this.p.set(p[0], p[1], p[2] + 0.1 * pulse), this.q.identity(), this.s.set(r * (1 + 0.05 * pulse), r * (1 + 0.05 * pulse), 1))));
    this.cones.instanceMatrix.needsUpdate = true;
  }
}
const DOWN = new Vector3(0, -1, 0);
