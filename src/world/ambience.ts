import { ConeGeometry, Group, IcosahedronGeometry, Mesh } from 'three';
import { leaf, merge, part } from './geo';
import type { Kit } from './kit';
import { MAT } from './materials';

/** Leven in de wereld: papegaaien in de lucht en springende vissen in de lagune. */
export function buildAmbience(kit: Kit) {
  const wing = (s: number) => leaf({ yaw: s > 0 ? -0.2 + Math.PI / 2 * 0 : Math.PI + 0.2, length: 1.1, width: 0.26, droop: 0, rise: 0.1, segments: 5, base: s > 0 ? 0xffc53a : 0xffc53a, tip: 0x2f6fe0 });
  const body = merge([part(new IcosahedronGeometry(1, 2), 0xd62f3b, 0xff6b4a, { s: [0.17, 0.17, 0.42] }), part(new ConeGeometry(0.1, 0.25, 6), 0xffe28a, 0xffb32c, { p: [0, 0.02, 0.5], r: [Math.PI / 2, 0, 0] }), part(new ConeGeometry(0.11, 0.8, 5), 0x2f6fe0, 0xd62f3b, { p: [0, 0, -0.65], r: [Math.PI / 2, 0, 0], s: [1, 1, 0.4] })]);
  for (let i = 0; i < 7; i++) {
    const b = new Group(), wings = [1, -1].map((s) => new Mesh(wing(s), MAT.solid)), cx = [-30, -10, 15, 40, -35, 0, 20][i], cz = [48, 30, 30, 10, -8, -35, -45][i], rad = 9 + i * 2.2;
    b.add(new Mesh(body, MAT.solid), ...wings); b.scale.setScalar(1.15); kit.scene.add(b);
    kit.animate((_, t) => {
      const a = t * (0.22 + i * 0.012) + i * 2; b.position.set(cx + Math.cos(a) * rad, 12 + i % 3 * 3 + Math.sin(t * 0.7 + i) * 1.2 + (cz < -20 ? 9 : 0), cz + Math.sin(a) * rad * 0.7);
      b.rotation.set(0, -a, -0.3); const f = Math.sin(t * 9 + i) * Math.max(0.15, Math.sin(t * 0.8 + i)); wings.forEach((w, k) => { w.rotation.z = (k ? -1 : 1) * f * 0.8; });
    });
  }
  const fish = merge([part(new IcosahedronGeometry(1, 2), 0xffe28a, 0xff8a3c, { s: [0.2, 0.28, 0.5] }), part(new ConeGeometry(0.26, 0.36, 5), 0xff6b4a, 0xffb32c, { p: [0, 0, -0.58], r: [Math.PI / 2, 0, 0], s: [0.3, 1, 1] })]);
  [[-18, 62], [-41, 57], [-28, 3], [46, 9], [-8, 50], [-58, -8]].forEach(([x, z], i) => {
    const f = kit.add(fish, MAT.solid, x, z, { y: -2 });
    kit.animate((_, t) => { const k = ((t * 0.55 + i * 1.7) % 4); f.visible = k < 1; f.position.set(x + k * 3.4, Math.sin(k * Math.PI) * 2.4 - 0.4, z); f.rotation.set(Math.cos(k * Math.PI) * -1.1, Math.PI / 2, 0, 'YXZ'); });
  });
}
