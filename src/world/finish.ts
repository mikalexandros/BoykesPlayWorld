import { AdditiveBlending, DoubleSide, Mesh, MeshBasicMaterial, PlaneGeometry, type BufferGeometry } from 'three';
import { merge, part } from './geo';
import type { Kit } from './kit';
import { MAT } from './materials';
import * as P from './props';

/** Finish: poort, sokkel, gouden kokosnoot en stralenkrans. */
export function buildFinish(kit: Kit) {
  const { map } = kit, end = map.positions[map.board.finish];
  // Finish: sokkel, gouden kokosnoot, poort en stralenkrans
  const px = end.x + 1.2, pz = end.z - 6.2, base = kit.add(P.pedestal(), MAT.prop, px, pz);
  const trophy = kit.add(P.goldenCoconut(), MAT.gold, px, pz, { y: base.position.y + 2.3 });
  kit.animate((dt, t) => { trophy.rotation.y += dt * 0.7; trophy.position.y = base.position.y + 2.35 + Math.sin(t * 1.6) * 0.18; });
  kit.add(P.finishGate(), MAT.prop, end.x - 0.2, end.z + 0.4, { ry: 0.2, y: end.y - 0.3 });
  kit.sign('FINISH', end.x - 0.2 + Math.sin(0.2) * 0.8, end.y + 5.25, end.z + 0.4 + Math.cos(0.2) * 0.8, 0.2, 4.6);
  rays(kit, px, base.position.y + 4, pz - 1.4);
}

function rays(kit: Kit, x: number, y: number, z: number) {
  const g: BufferGeometry[] = [];
  for (let i = 0; i < 12; i++) g.push(part(new PlaneGeometry(1.5, 9, 1, 1).translate(0, 4.5, 0).scale(1, 1, 1), 0xffe28a, 0x000000, { r: [0, 0, i / 12 * Math.PI * 2] }));
  const m = new Mesh(merge(g), new MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.32, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false }));
  m.position.set(x, y, z); kit.scene.add(m);
  kit.animate((dt) => { m.rotation.z += dt * 0.12; });
}
