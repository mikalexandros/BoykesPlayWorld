import { BufferAttribute, Bone, Color, CylinderGeometry, Group, Mesh, MeshLambertMaterial, Quaternion, SphereGeometry, Vector3, type BufferGeometry, type Object3D } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HUE } from './bay';
import { HIT_AT, HOOK, HOOK_AT, JAB, type Boxer } from './sim';

/** Bokshandschoen die naar -z stoot, met de duim aan de binnenkant van de linkerhand. Straal ongeveer 1 per 4 decimeter. */
export function gloveGeometry() {
  const paint = (g: BufferGeometry, own: boolean) => { const c = new Color(own ? '#ffffff' : HUE.cream), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) c.toArray(a, i); g.setAttribute('color', new BufferAttribute(a, 3)); g.setAttribute('own', new BufferAttribute(new Float32Array(a.length / 3).fill(own ? 1 : 0), 1)); g.deleteAttribute('uv'); return g; };
  return mergeGeometries([
    paint(new SphereGeometry(0.22, 20, 14).scale(1, 0.94, 1.12), true),
    paint(new SphereGeometry(0.17, 16, 10).scale(1, 0.95, 1.1).translate(0, 0.015, 0.17), true),
    paint(new SphereGeometry(0.085, 12, 8).scale(0.9, 0.9, 1.7).rotateY(-0.25).translate(0.175, 0.05, 0.02), true),
    paint(new CylinderGeometry(0.15, 0.165, 0.15, 18).rotateX(Math.PI / 2).translate(0, 0.01, 0.34), false),
  ]);
}
/** Eén materiaal per kleur: de manchet blijft altijd crème. */
export function gloveMaterial(color: string) {
  const m = new MeshLambertMaterial({ vertexColors: true }), own = { value: new Color(color) };
  m.onBeforeCompile = (s) => {
    s.uniforms.uOwn = own; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float own; varying float vOwn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOwn = own;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uOwn; varying float vOwn;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, uOwn, vOwn);');
  };
  return m;
}

/** Hoe ver een vuist uitgestrekt is: 0 = dekking, 1 = raak, onder nul = naar achteren getrokken. */
export function reachOf(p: Boxer, hand: number, late = 0) {
  if (hand !== p.hand) return 0;
  if (p.act === 'charge') return -Math.min(1, p.power * 1.25 + 0.12);
  if (p.act === 'idle') return 0;
  const at = p.at - late, [hit, end] = p.act === 'hook' ? [HOOK_AT, HOOK] : [HIT_AT, JAB], from = p.act === 'hook' ? -1 : 0;
  if (at < hit) { const k = Math.max(0, at) / hit; return from + (1 - from) * (p.act === 'hook' ? k * k : 1 - (1 - k) ** 2); }
  const k = Math.min(1, (at - hit) / (end - hit)); return Math.max(0, 1 - k * k * (3 - 2 * k) * 1.02);
}

/** Je eigen handen, vast aan de camera. */
export class Fists extends Group {
  private hands: Group[]; private drop = 0; private sway = 0; private bob = 0; private step = 0; private lastYaw = 0; private jolt = 0;
  /** Blijft even staan op het moment dat hij raakt. */
  private stop = 0; private late = 0;
  constructor(glove: BufferGeometry, material: MeshLambertMaterial, sleeve: MeshLambertMaterial, arm: BufferGeometry) {
    super();
    this.hands = [-1, 1].map((side) => { const g = new Group(), m = new Mesh(glove, material), a = new Mesh(arm, sleeve); m.scale.x = -side; g.add(m, a); this.add(g); return g; });
  }
  hit(power: number) { this.stop = 0.05 + power * 0.07; this.jolt = 1; }
  hurt() { this.jolt = -1.6; }
  update(p: Boxer, yaw: number, toward: number, far: number, dt: number, time: number, tall: number, still: boolean) {
    this.stop = Math.max(0, this.stop - dt); if (this.stop > 0) this.late = Math.min(0.12, this.late + dt); if (p.act === 'idle' || p.act === 'charge') this.late = 0;
    const speed = Math.hypot(p.wx, p.wy), turn = Math.atan2(Math.sin(yaw - this.lastYaw), Math.cos(yaw - this.lastYaw)) / Math.max(dt, 1e-3); this.lastYaw = yaw;
    this.sway += (Math.max(-1, Math.min(1, turn * 0.12)) - this.sway) * (1 - Math.exp(-dt * 10)); this.step += dt * speed * 1.7; this.bob += ((still ? 0.2 : Math.min(1, speed / 4)) - this.bob) * (1 - Math.exp(-dt * 8)); this.jolt *= Math.exp(-dt * 11);
    this.drop += ((p.dash > 0 ? 0.6 : p.out ? 1 : 0) - this.drop) * (1 - Math.exp(-dt * 14));
    this.visible = !p.wet; this.position.set(-this.sway * 0.07, (tall - 1) * 0.55, 0); this.scale.set(tall, 1, 1);
    this.hands.forEach((g, i) => {
      const side = i ? 1 : -1, k = reachOf(p, i, this.late), out = Math.max(0, k), back = Math.max(0, -k), other = p.act !== 'idle' && i !== p.hand ? 0.5 : 0, breath = Math.sin(time * 2.1 + i * 1.7) * 0.007, buzz = still ? 0 : back * (p.power >= 1 ? 0.007 : 0.003) * Math.sin(time * 70 + i);
      const swing = p.act === 'hook' ? Math.sin(Math.min(1, Math.max(0, (k + 1) / 2)) * Math.PI) * 0.16 : 0;
      const z = -0.92 - out * far + back * 0.2 - this.jolt * 0.06;
      g.position.set(side * (0.4 - out * 0.33 + back * 0.1 + swing - other * 0.05) - Math.tan(toward) * out * z + Math.cos(this.step) * 0.014 * this.bob + buzz, -0.36 + out * 0.24 - back * 0.03 + breath + Math.abs(Math.sin(this.step + i * 1.57)) * 0.022 * this.bob - this.drop * 0.22 + other * 0.05, z);
      g.rotation.set(0.24 + out * 0.2 + back * 0.12, side * (0.16 + out * 0.1) - toward * out * 0.8, side * (-0.22 + out * 0.5 + back * 0.2)); g.scale.setScalar(0.68 + back * 0.12 + out * p.power * 0.14);
    });
  }
}

const S = new Vector3(), E = new Vector3(), H = new Vector3(), T = new Vector3(), U = new Vector3(), P = new Vector3(), M = new Vector3(), A = new Vector3(), Q = new Quaternion(), W = new Quaternion(), R = new Quaternion();
/** Schouder, elleboog en pols van één kant van een personage. */
interface Arm { upper: Object3D; lower: Object3D; hand: Object3D }
export function armsOf(actor: Object3D): Arm[] {
  const bone = (n: string) => { let f: Object3D | null = null; actor.traverse((o) => { if ((o as Bone).isBone && o.name === `mixamorig${n}`) f = o; }); if (!f) throw new Error(`Bot ${n} ontbreekt`); return f as Object3D; };
  return ['Left', 'Right'].map((s) => ({ upper: bone(`${s}Arm`), lower: bone(`${s}ForeArm`), hand: bone(`${s}Hand`) }));
}
/** Draait bot `o` in de wereld met `by`, wat zijn ouder ook doet. */
function spin(o: Object3D, by: Quaternion) { o.getWorldQuaternion(W); o.parent!.getWorldQuaternion(R).invert(); o.quaternion.copy(R.multiply(by).multiply(W)); o.updateWorldMatrix(false, true); }
/** Brengt een pols naar een punt in de wereld, met de elleboog richting `pole`. Te ver weg? Dan rekt de arm mee, zoals in een tekenfilm. */
export function stretchTo({ upper, lower, hand }: Arm, goal: Vector3, pole: Vector3) {
  T.copy(goal); S.setFromMatrixPosition(upper.matrixWorld); E.setFromMatrixPosition(lower.matrixWorld); H.setFromMatrixPosition(hand.matrixWorld);
  let a = S.distanceTo(E), b = E.distanceTo(H); const d = S.distanceTo(T), long = Math.max(1, d / ((a + b) * 0.985));
  if (long > 1) { lower.position.multiplyScalar(long); hand.position.multiplyScalar(long); upper.updateWorldMatrix(false, true); a *= long; b *= long; E.setFromMatrixPosition(lower.matrixWorld); H.setFromMatrixPosition(hand.matrixWorld); }
  U.copy(T).sub(S).normalize(); const reach = Math.max(Math.abs(a - b) + 1e-3, Math.min(d, (a + b) * 0.999)), x = (a * a - b * b + reach * reach) / (2 * reach), y = Math.sqrt(Math.max(0, a * a - x * x));
  P.copy(pole).addScaledVector(U, -pole.dot(U)).normalize(); M.copy(S).addScaledVector(U, x).addScaledVector(P, y);
  spin(upper, Q.setFromUnitVectors(A.copy(E).sub(S).normalize(), P.copy(M).sub(S).normalize()));
  E.setFromMatrixPosition(lower.matrixWorld); H.setFromMatrixPosition(hand.matrixWorld);
  spin(lower, Q.setFromUnitVectors(A.copy(H).sub(E).normalize(), P.copy(T).sub(E).normalize()));
}
