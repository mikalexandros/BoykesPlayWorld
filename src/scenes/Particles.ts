import { Color, InstancedMesh, MeshBasicMaterial, Object3D, SphereGeometry, Vector3 } from 'three';

interface P { p: Vector3; v: Vector3; life: number; max: number; s: number; g: number }
const N = 260;

/** Eén vaste pool voor stof, vonken en confetti. */
export class Particles extends InstancedMesh {
  private list: (P | null)[] = Array(N).fill(null);
  private at = 0; private o = new Object3D(); private c = new Color();
  constructor() {
    super(new SphereGeometry(1, 7, 5), new MeshBasicMaterial(), N);
    this.frustumCulled = false; this.o.scale.setScalar(0); this.o.updateMatrix();
    for (let i = 0; i < N; i++) { this.setMatrixAt(i, this.o.matrix); this.setColorAt(i, this.c.setHex(0xffffff)); }
  }
  burst(at: Vector3, colors: number[], o: { count: number; speed: number; up: number; size: number; life: number; gravity: number }) {
    for (let k = 0; k < o.count; k++) {
      const i = this.at++ % N, a = Math.random() * 6.28, s = o.speed * (0.4 + Math.random() * 0.6);
      this.list[i] = { p: at.clone(), v: new Vector3(Math.cos(a) * s, o.up * (0.4 + Math.random() * 0.8), Math.sin(a) * s), life: 0, max: o.life * (0.6 + Math.random() * 0.6), s: o.size * (0.6 + Math.random() * 0.7), g: o.gravity };
      this.setColorAt(i, this.c.setHex(colors[Math.floor(Math.random() * colors.length)]));
    }
    this.instanceColor!.needsUpdate = true;
  }
  dust(at: Vector3) { this.burst(at, [0xfff4dc, 0xf6d8a4], { count: 7, speed: 2.2, up: 1, size: 0.17, life: 0.45, gravity: 1 }); }
  confetti(at: Vector3) { this.burst(at, [0xff6b4a, 0xffc53a, 0x2fc4c0, 0xf0477e, 0x8d62d9, 0xfff4dc], { count: 70, speed: 5.5, up: 13, size: 0.16, life: 2.6, gravity: 9 }); }
  update(dt: number) {
    this.list.forEach((q, i) => {
      if (!q) return;
      q.life += dt;
      const k = q.life / q.max;
      if (k >= 1) { this.list[i] = null; this.o.scale.setScalar(0); }
      else { q.v.y -= q.g * dt; q.v.multiplyScalar(1 - dt * 1.4); q.p.addScaledVector(q.v, dt); this.o.position.copy(q.p); this.o.scale.setScalar(q.s * Math.sin(Math.PI * Math.min(1, k * 0.8 + 0.2))); }
      this.o.updateMatrix(); this.setMatrixAt(i, this.o.matrix);
    });
    this.instanceMatrix.needsUpdate = true;
  }
}
