import { AdditiveBlending, Color, DoubleSide, DynamicDrawUsage, Euler, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry, Quaternion, ShaderMaterial, Vector3 } from 'three';
import { LEVEL, type Storey } from './rules';
import type { Livery, Storeys } from './storeys';

/** Losse effecten: lichtringen om een perfecte verdieping, tuimelende blokken en confetti. */

interface Ring { p: Vector3; w: number; h: number; life: number; max: number; color: Color }
export class Rings extends InstancedMesh<PlaneGeometry, ShaderMaterial> {
  private look: InstancedBufferAttribute; private list: Ring[] = []; private m = new Matrix4();
  constructor(private room = 14) {
    super(new PlaneGeometry(1, 1), new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending,
      vertexShader: 'attribute vec4 look; varying vec2 vP; varying vec4 vL; varying vec3 vC; void main(){ vP = (uv - .5) * 2.; vL = look; vC = instanceColor; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
      // look: halve breedte, halve hoogte, voortgang, rand rondom het model.
      fragmentShader: /* glsl */ `varying vec2 vP; varying vec4 vL; varying vec3 vC;
        void main(){ vec2 p = vP * (vL.xy + vL.w), b = abs(p) - vL.xy + .25; float d = length(max(b, 0.)) + min(max(b.x, b.y), 0.) - .25, k = vL.z, at = k * vL.w * .8;
          float line = exp(-abs(d - at) * mix(9., 5., k)), inner = smoothstep(.0, -.5, d) * (1. - k) * .35 * exp(-k * 5.); float a = (line + inner) * (1. - k) * (1. - k);
          gl_FragColor = vec4(vC * a * 1.4, 1.);
          #include <colorspace_fragment>
        }`,
    }), room);
    this.look = new InstancedBufferAttribute(new Float32Array(room * 4), 4); this.geometry.setAttribute('look', this.look.setUsage(DynamicDrawUsage)); this.instanceMatrix.setUsage(DynamicDrawUsage);
    this.setColorAt(0, new Color()); this.frustumCulled = false; this.renderOrder = 6; this.count = 0;
  }
  show(p: Vector3, w: number, h: number, color: Color | string, life = 0.7) { if (this.list.length >= this.room) this.list.shift(); this.list.push({ p: p.clone(), w, h, life: 0, max: life, color: new Color(color) }); }
  update(dt: number) {
    this.list = this.list.filter((r) => (r.life += dt) < r.max);
    this.list.forEach((r, i) => {
      const edge = 1.7, k = 1 - (1 - r.life / r.max) ** 2;
      this.setMatrixAt(i, this.m.makeScale(r.w + edge * 2, r.h + edge * 2, 1).setPosition(r.p)); this.look.setXYZW(i, r.w / 2, r.h / 2, k, edge); this.setColorAt(i, r.color);
    });
    this.count = this.list.length; this.visible = this.count > 0; this.instanceMatrix.needsUpdate = this.look.needsUpdate = this.instanceColor!.needsUpdate = true;
  }
}

interface Loose {
  p: Vector3; q: Quaternion; v: Vector3; w: Vector3; width: number; kind: number; style: Livery; lit: number; seed: number;
  /** Eerst scharniert het blok om een rand, daarna valt het vrij. */
  hinge: { pivot: Vector3; dir: number; turn: number; time: number; from: Vector3 } | null;
  age: number; floor: number | null; lane: number; hit: boolean;
}
const G = 19, Z = new Vector3(0, 0, 1);

/** Blokken die van een toren kiepen: ze draaien om de rand, laten los en tuimelen naar voren weg, zodat ze de buren niet raken. */
export class Tumble {
  private list: Loose[] = []; private m = new Matrix4(); private d = new Quaternion(); private s = new Vector3(); private a = new Vector3();
  /** Meldt waar een blok neerkomt, voor stof en geluid. */
  onHit: (at: Vector3, ground: boolean) => void = () => {};

  /** `pivot` is de rand waar alles omheen kantelt; `x` en `y` zijn het midden van de onderkant. */
  add(lane: number, x: number, y: number, s: Pick<Storey, 'w' | 'kind'>, style: Livery, lit: number, seed: number, pivot: Vector3, dir: number, turn: number, time: number) {
    const p = new Vector3(x, y + LEVEL / 2, 0);
    this.list.push({ p, q: new Quaternion(), v: new Vector3(), w: new Vector3(), width: s.w, kind: s.kind, style, lit, seed, hinge: { pivot, dir, turn, time, from: p.clone() }, age: 0, floor: -LEVEL, lane, hit: false });
  }
  get busy() { return this.list.length > 0; }

  update(dt: number, out: Storeys, bottom: number) {
    this.list = this.list.filter((b) => b.age < 4 && b.p.y > bottom - 5 && !(b.hit && b.age > 0.7));
    for (const b of this.list) {
      b.age += dt; const h = b.hinge;
      if (h) {
        const k = Math.min(1, b.age / h.time), angle = -h.dir * h.turn * k ** 2.3, rate = h.turn * 2.3 / h.time;
        this.a.copy(h.from).sub(h.pivot).applyAxisAngle(Z, angle); b.p.copy(h.pivot).add(this.a); b.p.z = 1.7 * k * k; b.q.setFromAxisAngle(Z, angle);
        if (k === 1) {
          b.hinge = null; const up = this.a.y;
          b.v.set(h.dir * Math.min(2.9, 0.7 + rate * Math.max(0, up) * 0.42), Math.min(1.5, -h.dir * this.a.x * rate * 0.2), 3 + (b.seed % 7) * 0.32 + up * 0.18);
          b.w.set(0.8 + (b.seed % 5) * 0.35, ((b.seed % 3) - 1) * 0.7, -h.dir * rate * (0.8 + (b.seed % 4) * 0.22)); b.age = b.hit ? b.age : 0;
        }
      } else {
        b.v.y -= G * dt; b.p.addScaledVector(b.v, dt);
        const spin = b.w.length(); if (spin > 0) b.q.premultiply(this.d.setFromAxisAngle(this.a.copy(b.w).divideScalar(spin), spin * dt));
        if (b.floor !== null && b.p.y < b.floor + 0.55 && Math.abs(b.p.x - b.lane) < 3.6 && b.p.z < 6) {
          if (!b.hit) { this.onHit(b.p, true); b.hit = true; b.age = 0; }
          b.p.y = b.floor + 0.55; b.v.y = Math.abs(b.v.y) * 0.28; b.v.x *= 0.5; b.v.z *= 0.5; b.w.multiplyScalar(0.55);
        } else if (b.p.y < -5.5 && !b.hit) { b.hit = true; b.age = 0; this.onHit(b.p, false); }
      }
      const fade = b.hit ? Math.max(0.001, 1 - Math.max(0, b.age - 0.25) / 0.45) : 1;
      this.m.compose(b.p, b.q, this.s.setScalar(fade)); this.m.multiply(OFFSET);
      out.put(this.m, b.width, b.kind, b.style, b.lit * 0.5, b.seed);
    }
  }
}
const OFFSET = new Matrix4().makeTranslation(0, -LEVEL / 2, 0);

interface Scrap { p: Vector3; v: Vector3; r: Euler; w: Vector3; life: number; max: number; s: number }
/** Papiersnippers in de kleuren van de stad. */
export class Confetti extends InstancedMesh<PlaneGeometry, MeshBasicMaterial> {
  private bits: Scrap[]; private at = 0; private m = new Matrix4(); private q = new Quaternion(); private sc = new Vector3(); private busy = 0;
  constructor(private room = 260) {
    super(new PlaneGeometry(0.24, 0.16), new MeshBasicMaterial({ side: DoubleSide }), room);
    this.bits = Array.from({ length: room }, () => ({ p: new Vector3(), v: new Vector3(), r: new Euler(), w: new Vector3(), life: 9, max: 1, s: 1 }));
    this.instanceMatrix.setUsage(DynamicDrawUsage); for (let i = 0; i < room; i++) { this.setMatrixAt(i, this.m.makeScale(0, 0, 0)); this.setColorAt(i, new Color(1, 1, 1)); }
    this.frustumCulled = false; this.visible = false;
  }
  burst(at: Vector3, colors: Color[], n: number, power = 1) {
    for (let k = 0; k < n; k++) {
      const i = this.at++ % this.room, b = this.bits[i], a = Math.random() * 6.283, s = Math.random() * 4.4 * power;
      b.p.copy(at); b.v.set(Math.cos(a) * s, (5 + Math.random() * 7) * power, Math.sin(a) * s * 0.6 + 1.4); b.r.set(a, a * 2, a * 3); b.w.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(16); b.life = 0; b.max = 2.4 + Math.random() * 1.6; b.s = 0.7 + Math.random() * 0.8;
      this.setColorAt(i, colors[k % colors.length]);
    }
    this.instanceColor!.needsUpdate = true; this.busy = 4.2;
  }
  update(dt: number) {
    this.busy -= dt; this.visible = this.busy > 0;
    if (!this.visible) return;
    this.bits.forEach((b, i) => {
      b.life += dt; const k = b.life / b.max;
      if (k >= 1) { this.setMatrixAt(i, this.m.makeScale(0, 0, 0)); return; }
      b.v.y = Math.max(-1.7, b.v.y - 11 * dt); b.v.x *= 1 - dt * 1.3; b.v.z *= 1 - dt * 1.3; b.p.addScaledVector(b.v, dt); b.p.x += Math.sin(b.life * 5 + i) * dt * 0.8;
      b.r.x += b.w.x * dt; b.r.y += b.w.y * dt; b.r.z += b.w.z * dt;
      this.setMatrixAt(i, this.m.compose(b.p, this.q.setFromEuler(b.r), this.sc.setScalar(b.s * Math.min(1, (1 - k) * 5))));
    });
    this.instanceMatrix.needsUpdate = true;
  }
}
