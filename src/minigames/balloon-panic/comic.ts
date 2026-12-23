import { BoxGeometry, Color, DynamicDrawUsage, Euler, ExtrudeGeometry, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, ShaderMaterial, Shape, Vector3, type BufferGeometry, type CanvasTexture } from 'three';
import { drawn } from '../kit';
import { GLSL_DOTS, hull, ink, Kit, pen, POP } from './ink';

/** Kreten, snippers en de grote knal. */
export const css = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
export const FONT = 'Bangers, Impact, sans-serif';
export type Cloud = 'spike' | 'puff' | 'none';
interface Look { fill: number; text: number; cloud: Cloud }

/** Tekent een kreet: hoekige knal of pufwolk met harde schaduw, daarin schuine letters met een dikke rand. */
export function drawWord(g: CanvasRenderingContext2D, w: number, h: number, text: string, { fill, text: color, cloud }: Look) {
  const cx = w / 2, cy = h / 2, edge = '#120d1c';
  const path = (grow: number) => {
    g.beginPath();
    if (cloud === 'spike') for (let i = 0; i < 34; i++) { const a = i / 34 * Math.PI * 2, out = i % 2 ? 0.7 : 0.88 + 0.12 * Math.sin(i * 5.3), x = cx + Math.cos(a) * (w / 2 - 22) * out * grow, y = cy + Math.sin(a) * (h / 2 - 20) * out * grow; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
    else for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI * 2, x = cx + Math.cos(a) * (w / 2 - 88) * grow, y = cy + Math.sin(a) * (h / 2 - 74) * grow, r = (50 + 12 * Math.sin(i * 2.6)) * grow; g.moveTo(x + r, y); g.arc(x, y, r, 0, Math.PI * 2); }
    if (cloud === 'puff') g.rect(cx - (w / 2 - 92) * grow, cy - (h / 2 - 78) * grow, (w - 184) * grow, (h - 156) * grow);
    g.closePath();
  };
  g.lineJoin = 'round';
  if (cloud !== 'none') {
    g.save(); g.translate(9, 11); g.fillStyle = edge; path(1.03); g.fill(); g.restore();
    g.strokeStyle = edge; g.lineWidth = 22; path(0.97); g.stroke(); g.fillStyle = css(fill); g.fill();
    g.save(); path(0.95); g.clip(); g.fillStyle = 'rgb(255 255 255 / .62)';
    for (let y = 0; y * 13 < h; y++) for (let x = 0; x * 15 < w; x++) { const r = 7.4 * (y * 13 / h - 0.34); if (r > 0.7) { g.beginPath(); g.arc(x * 15 + (y % 2) * 7.5, y * 13, r, 0, 7); g.fill(); } }
    g.restore();
  }
  let size = h * (cloud === 'none' ? 0.8 : 0.5); g.font = `400 ${size}px ${FONT}`;
  const room = w * (cloud === 'none' ? 0.86 : 0.7), wide = g.measureText(text).width; if (wide > room) { size *= room / wide; g.font = `400 ${size}px ${FONT}`; }
  g.save(); g.translate(cx, cy + size * 0.03); g.transform(1, -0.07, -0.12, 1, 0, 0); g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = edge; g.strokeStyle = edge; g.lineWidth = size * 0.2; g.strokeText(text, size * 0.05, size * 0.07); g.fillText(text, size * 0.05, size * 0.07); g.strokeText(text, 0, 0);
  g.fillStyle = css(color); g.fillText(text, 0, 0); g.restore();
}

const WORDS = {
  'PFFFT!': { fill: POP.cyan, text: POP.white, cloud: 'puff' }, 'LEKKER!': { fill: POP.yellow, text: POP.red, cloud: 'spike' }, 'OP DREEF!': { fill: POP.red, text: POP.yellow, cloud: 'spike' },
  'PFT!': { fill: POP.white, text: POP.cyan, cloud: 'puff' }, 'MIS!': { fill: 0xb9b4c6, text: POP.white, cloud: 'puff' },
  'PIEP!': { fill: POP.orange, text: POP.white, cloud: 'puff' }, 'KRAAK!': { fill: POP.red, text: POP.white, cloud: 'spike' },
  'KNAL!': { fill: POP.yellow, text: POP.red, cloud: 'spike' }, 'BOEM!': { fill: POP.red, text: POP.yellow, cloud: 'spike' }, 'PATS!': { fill: POP.cyan, text: POP.yellow, cloud: 'spike' },
  'HEBBES!': { fill: POP.green, text: POP.white, cloud: 'spike' }, 'OP HET RANDJE!': { fill: POP.pink, text: POP.yellow, cloud: 'spike' }, 'HOERA!': { fill: POP.cyan, text: POP.yellow, cloud: 'spike' }, 'VS': { fill: POP.red, text: POP.yellow, cloud: 'spike' },
} satisfies Record<string, Look>;
export type Word = keyof typeof WORDS;

interface Pop { mesh: Mesh<PlaneGeometry, MeshBasicMaterial>; age: number; life: number; size: number; tilt: number; rise: number; from: Vector3 }
/** Kreten die in beeld ploffen. Alle afbeeldingen zijn vooraf getekend, zodat er tijdens het spelen niets hapert. */
export class Words extends Group {
  private art = new Map<Word, ReturnType<typeof drawn>>(); private pool: Pop[] = []; private at = 0;
  constructor() {
    super();
    for (const [w, look] of Object.entries(WORDS)) this.art.set(w as Word, drawn(512, 320, (g, x, y) => drawWord(g, x, y, w, look)));
    const plane = new PlaneGeometry(1.6, 1);
    for (let i = 0; i < 14; i++) {
      const mesh = new Mesh(plane, new MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false })); mesh.visible = false; mesh.renderOrder = 30 + i;
      this.pool.push({ mesh, age: 0, life: 0, size: 1, tilt: 0, rise: 0, from: new Vector3() }); this.add(mesh);
    }
    void document.fonts.load(`64px Bangers`).then(() => this.art.forEach((a) => a.redraw()));
  }
  texture(w: Word): CanvasTexture { return this.art.get(w)!.map; }
  pop(word: Word, at: Vector3, size = 1.4, life = 0.62, rise = 0.5) {
    const p = this.pool[this.at++ % this.pool.length];
    Object.assign(p, { age: 0, life, size, rise, tilt: (Math.random() - 0.5) * 0.36 }); p.from.copy(at); p.mesh.material.map = this.texture(word); p.mesh.material.needsUpdate = true; p.mesh.visible = true;
  }
  update(dt: number) {
    for (const p of this.pool) {
      if (!p.mesh.visible) continue;
      p.age += dt;
      if (p.age >= p.life) { p.mesh.visible = false; continue; }
      const a = p.age, grow = a < 0.09 ? a / 0.09 * 1.28 : a < 0.17 ? 1.28 - (a - 0.09) / 0.08 * 0.28 : 1, end = Math.min(1, (p.life - a) / 0.1);
      p.mesh.scale.setScalar(p.size * grow * (0.3 + 0.7 * end)); p.mesh.rotation.z = p.tilt * (1.6 - Math.min(1, a / 0.17) * 0.6);
      p.mesh.position.copy(p.from); p.mesh.position.y += p.rise * (1 - Math.exp(-a * 5));
    }
  }
  dispose() { this.art.forEach((a) => a.map.dispose()); }
}

interface Bit { on: boolean; p: Vector3; v: Vector3; r: Vector3; w: Vector3; age: number; life: number; size: number; g: number; drag: number; c: Color }
export interface Spray { count: number; speed: number; up?: number; size: number; life: number; gravity: number; drag?: number; spread?: number; front?: number }
/** Vaste verzameling getekende brokjes: rubber, confetti of stofwolkjes. Twee tekenopdrachten: kleur en inktlijn. */
export class Bits extends Group {
  private body: InstancedMesh; private line: InstancedMesh; private bits: Bit[]; private at = 0;
  private m = new Matrix4(); private q = new Quaternion(); private e = new Euler(); private s = new Vector3();
  /** `puff` zwelt en krimpt, `flat` tolt vooral in het vlak van het beeld zodat de vorm leesbaar blijft. */
  constructor(g: BufferGeometry, private n: number, private kind: 'tumble' | 'flat' | 'puff') {
    super();
    this.body = new InstancedMesh(g, ink(), n); this.line = new InstancedMesh(g, hull({}, 0.75), n);
    this.body.instanceMatrix.setUsage(DynamicDrawUsage); this.line.instanceMatrix = this.body.instanceMatrix; this.body.frustumCulled = this.line.frustumCulled = false;
    this.bits = Array.from({ length: n }, () => ({ on: false, p: new Vector3(), v: new Vector3(), r: new Vector3(), w: new Vector3(), age: 0, life: 1, size: 1, g: 0, drag: 1, c: new Color() }));
    this.body.setColorAt(0, this.bits[0].c); this.body.count = this.line.count = 0; this.add(this.body, this.line);
  }
  spray(at: Vector3, colors: readonly number[], o: Spray) {
    for (let k = 0; k < o.count; k++) {
      const b = this.bits[this.at++ % this.n], a = (k + Math.random()) / o.count * Math.PI * 2, s = o.speed * (0.4 + Math.random() * 0.6), d = o.spread ?? 0;
      b.on = true; b.age = 0; b.life = o.life * (0.7 + Math.random() * 0.6); b.size = o.size * (0.6 + Math.random() * 0.8); b.g = o.gravity; b.drag = o.drag ?? 1.2;
      b.p.set(at.x + Math.cos(a) * d * Math.random(), at.y + Math.sin(a) * d * Math.random(), at.z + (Math.random() - 0.5) * d * 0.4);
      b.v.set(Math.cos(a) * s, Math.sin(a) * s + (o.up ?? 0) * (0.5 + Math.random() * 0.7), (o.front ?? 0.35) * s * Math.random());
      b.r.random().multiplyScalar(6.28); b.w.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(this.kind === 'puff' ? 1 : 16); b.c.setHex(colors[Math.floor(Math.random() * colors.length)]);
      if (this.kind === 'flat') { b.r.x = (b.r.x - 3.14) * 0.14; b.r.y = (b.r.y - 3.14) * 0.14; b.w.x *= 0.06; b.w.y *= 0.06; }
    }
  }
  update(dt: number) {
    // Levende brokjes schuiven naar voren, zodat er nooit meer getekend wordt dan er vliegt.
    let n = 0;
    for (const b of this.bits) {
      if (!b.on) continue;
      b.age += dt;
      const k = b.age / b.life;
      if (k >= 1) { b.on = false; continue; }
      b.v.y -= b.g * dt; b.v.multiplyScalar(Math.max(0, 1 - b.drag * dt)); b.p.addScaledVector(b.v, dt); b.r.addScaledVector(b.w, dt);
      const size = b.size * (this.kind === 'puff' ? Math.sin(Math.PI * Math.min(1, k * 1.15 + 0.12)) : Math.min(1, k * 14) * Math.min(1, (1 - k) * 5));
      this.body.setMatrixAt(n, this.m.compose(b.p, this.q.setFromEuler(this.e.setFromVector3(b.r)), this.s.setScalar(Math.max(0.001, size)))); this.body.setColorAt(n++, b.c);
    }
    this.body.count = this.line.count = n; this.body.visible = this.line.visible = n > 0;
    if (n) this.body.instanceMatrix.needsUpdate = this.body.instanceColor!.needsUpdate = true;
  }
}

/** Gekruld reepje rubber. */
export function shred() {
  const g = new BoxGeometry(0.62, 0.05, 0.26, 7, 1, 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), a = x * 3.4, r = 0.3 - p.getY(i), taper = 1 - Math.abs(x) * 1.1; p.setXYZ(i, Math.sin(a) * r, 0.3 - Math.cos(a) * r, p.getZ(i) * taper); }
  g.computeVertexNormals();
  return new Kit().add(g, POP.white).build();
}
/** Dik sterretje als confetti. */
export function sparkle() {
  const s = new Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.1 : 0.23; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  return new Kit().add(new ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: false }), POP.white).build();
}
/** Stofwolkje. */
export const puffball = () => new Kit().add(new IcosahedronGeometry(0.3, 2), POP.white).build();

/** De knal: een getande ster die vanaf de ballon over het hele beeld schiet, achter de meters langs zodat iedereen kan blijven spelen. */
export class Blast extends Mesh<PlaneGeometry, ShaderMaterial> {
  private age = 9;
  constructor() {
    super(new PlaneGeometry(60, 60), new ShaderMaterial({
      uniforms: { ...pen, uR: { value: 0 }, uHole: { value: 0 }, uA: { value: new Color() }, uB: { value: new Color() }, uSpin: { value: 0 } },
      vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: /* glsl */ `varying vec2 vP; uniform float uR, uHole, uSpin; uniform vec3 uA, uB; ${GLSL_DOTS}
        float jag(float n, float s){ float a = (atan(vP.y, vP.x) / 6.28318 + .5) * n + s, i = floor(a), h = fract(sin(mod(i, n)*91.7 + s)*437.5); return 1. - abs(fract(a) - .5) * (.55 + .5*h); }
        void main(){ float r = length(vP), a = jag(22., uSpin), edge = uR * a, hole = uHole * jag(18., 3.); if (r > edge || r < hole) discard;
          vec3 c = uA; float k = r / max(.01, edge);
          c = mix(c, uB, dots(gl_FragCoord.xy, uCell * 2.2, clamp((k - .28) * 1.5, 0., 1.)));
          if (r < uR * .34 * jag(16., 7.)) c = vec3(1.);
          if (r > edge - .13 - uR*.012 || r < hole + .13) c = vec3(.006, .004, .012);
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`,
    }));
    this.visible = false; this.frustumCulled = false;
  }
  fire(at: Vector3, a: number, b: number) {
    this.age = 0; this.visible = true; this.position.set(at.x, at.y, this.position.z); const u = this.material.uniforms;
    (u.uA.value as Color).set(a); (u.uB.value as Color).set(b); u.uSpin.value = Math.random() * 9;
  }
  update(dt: number) {
    if (!this.visible) return;
    this.age += dt; const t = this.age, u = this.material.uniforms;
    u.uR.value = 24 * (1 - Math.exp(-t * 7)) + 0.6; u.uHole.value = t < 0.2 ? 0 : 26 * ((t - 0.2) / 0.42) ** 2;
    if (t > 0.62) this.visible = false;
  }
}
