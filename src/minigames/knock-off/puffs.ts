import { Color, IcosahedronGeometry, InstancedMesh, Matrix4, MeshLambertMaterial, Quaternion, Vector3 } from 'three';

interface Puff { on: boolean; t: number; life: number; size: number; pull: number; x: number; y: number; z: number; vx: number; vy: number; vz: number }
const N = 90;

/** Stofwolkjes en waterdruppels: matte bolletjes uit één voorraad, zodat er tijdens het spel niets bij hoeft te komen. */
export class Puffs extends InstancedMesh {
  private list: Puff[] = Array.from({ length: N }, () => ({ on: false, t: 0, life: 1, size: 1, pull: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 })); private next = 0;
  private m = new Matrix4(); private q = new Quaternion(); private p = new Vector3(); private s = new Vector3(); private c = new Color();
  constructor() { super(new IcosahedronGeometry(1, 2), new MeshLambertMaterial({ color: '#ffffff', emissive: '#6a5f50' }), N); this.frustumCulled = false; const zero = this.m.makeScale(0, 0, 0); for (let i = 0; i < N; i++) { this.setMatrixAt(i, zero); this.setColorAt(i, this.c); } }

  private spawn(color: string, o: Omit<Puff, 'on' | 't'>) { const i = this.next; this.next = (i + 1) % N; Object.assign(this.list[i], o, { on: true, t: 0 }); this.setColorAt(i, this.c.set(color)); this.instanceColor!.needsUpdate = true; }
  /** Stof dat opzij wegrolt en oplost. */
  dust(x: number, y: number, z: number, count: number, speed = 1.6, dx = 0, dz = 0) { for (let i = 0; i < count; i++) { const a = i / count * 6.28 + Math.random(), v = speed * (0.5 + Math.random() * 0.7); this.spawn('#f3dfc0', { x, y, z, vx: Math.sin(a) * v + dx, vy: 0.5 + Math.random() * 0.7, vz: Math.cos(a) * v + dz, size: 0.11 + Math.random() * 0.11, life: 0.4 + Math.random() * 0.25, pull: 0 }); } }
  splash(x: number, y: number, z: number, count: number, power = 1) { for (let i = 0; i < count; i++) { const a = i / count * 6.28 + Math.random() * 0.4, v = (0.7 + Math.random() * 1.6) * power; this.spawn(i % 3 ? '#f4fbf8' : '#a5dfda', { x: x + Math.sin(a) * 0.3, y, z: z + Math.cos(a) * 0.3, vx: Math.sin(a) * v, vy: (3.4 + Math.random() * 3.4) * power, vz: Math.cos(a) * v, size: 0.08 + Math.random() * 0.13, life: 0.75 + Math.random() * 0.3, pull: 12 }); } }

  update(dt: number) {
    this.list.forEach((p, i) => {
      if (!p.on) return; p.t += dt; const k = p.t / p.life, slow = p.pull ? 1 : Math.exp(-dt * 5);
      p.vx *= slow; p.vz *= slow; p.vy = p.vy * slow - p.pull * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (k >= 1) p.on = false;
      this.setMatrixAt(i, this.m.compose(this.p.set(p.x, p.y, p.z), this.q, this.s.setScalar(k >= 1 ? 0 : p.size * (p.pull ? 1 - k * k : Math.min(1, 0.4 + k * 4) * (1 - k * k) * 1.6))));
    });
    this.instanceMatrix.needsUpdate = true;
  }
}
