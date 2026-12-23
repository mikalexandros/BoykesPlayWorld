import { ConeGeometry, CylinderGeometry, IcosahedronGeometry, InstancedMesh, Mesh, MeshBasicMaterial, Object3D, type BufferGeometry } from 'three';
import { merge, part } from './geo';
import { STAGE, type Kit } from './kit';
import { MAT } from './materials';
import * as P from './props';
import { makeWaterfall } from './water';

/** Start, strand, totems, lantaarns, wegwijzers, watervallen, vulkaan en het menupodium. */
export function buildLandmarks(kit: Kit) {
  const { map } = kit, start = map.positions[0];
  // Strand & start
  kit.add(P.beachHut(), MAT.prop, -58.5, 34.5, { ry: 0.55 });
  kit.add(P.parasol(0xff6b4a, 0xfff4dc), MAT.prop, -46.5, 47.2, { ry: 0.6 }); kit.add(P.parasol(0x18a8a8, 0xfff4dc), MAT.prop, -33.5, 31, { ry: -0.4 }); kit.add(P.parasol(0xf0437e, 0xffe066), MAT.prop, -12, 45.6, { ry: 1 });
  const boats = [kit.add(P.boat(), MAT.prop, -52, 55, { y: -0.35, ry: 0.5 }), kit.add(P.boat(), MAT.prop, 22, 58, { y: -0.35, ry: -0.7, s: 1.2 }), kit.add(P.boat(), MAT.prop, -62, -30, { y: -0.35, ry: 1.9 })];
  kit.animate((_, t) => boats.forEach((b, i) => { b.position.y = -0.35 + Math.sin(t * 1.1 + i) * 0.12; b.rotation.x = Math.sin(t * 0.9 + i) * 0.06; b.rotation.z = Math.sin(t * 0.7 + i * 2) * 0.05; }));
  kit.add(banner(), MAT.prop, start.x - 1.2, start.z, { ry: Math.PI / 2 - 0.25 });
  kit.sign('START', start.x - 1.2, start.y + 4.5, start.z, Math.PI / 2 - 0.25, 3.6);
  // Totems bij de jungle-ingang, lantaarns langs de richel en de slotklim
  for (const [x, z, k] of [[5.5, 27.6, 0], [18.5, 30, 1], [38.2, 29.4, 2], [-47, -41, 1]] as const) kit.add(P.tikiTotem(k), MAT.prop, x, z, { ry: 0.15 - k * 0.2 });
  const lamp = P.lantern();
  for (const id of [84, 86, 88, 90, 92, 57, 59, 61, 63, 65, 67, 69]) {
    const s = map.samples.find((q) => (q.route ? id >= 83 && q.route === 'richel' && q.t === id - 82 : q.t === id));
    if (s) kit.add(lamp, MAT.prop, s.x + s.dz * 2.4, s.z - s.dx * 2.4, { ry: id });
  }
  // Wegwijzers bij splitsingen
  for (const b of map.def.branches) {
    const p = map.positions[b.from], a = map.positions[map.board.tiles[b.from].next[1]], x = p.x + (a.x > p.x ? -2 : 2), z = p.z - 2;
    kit.add(signpost(), MAT.prop, x, z, { ry: 0.2 });
  }
  // Watervallen
  for (const [x, zFrom, y, w, ry] of [[51, 18, 11.5, 6, -0.3], [-30, -18, 5.2, 4.5, 0], [4, -58, 24, 5, 0.05], [-22, -44, 11.4, 3.5, 0.1]] as const) {
    // Zoek vanaf de voet naar het noorden waar de klif de gewenste hoogte bereikt.
    let z: number = zFrom;
    while (kit.terrain.height(x, z) < y && z > zFrom - 26) z -= 0.25;
    const base = Math.max(0, kit.terrain.height(x + Math.sin(ry) * 4, z + Math.cos(ry) * 4)), drop = y - base + 0.5;
    const f = makeWaterfall(w, drop); f.position.set(x, y + 0.45, z - 0.6); f.rotation.y = ry; kit.scene.add(f);
    foam(kit, x + Math.sin(ry) * 3, base + 0.1, z - 0.6 + Math.cos(ry) * 3, w, ry);
  }
  // Vulkaan met lavagloed en rook
  const vy = kit.terrain.height(14, -92), lava = new Mesh(new CylinderGeometry(6, 5, 1.2, 20), new MeshBasicMaterial({ color: 0xff7a2a, fog: false }));
  kit.add(part(new CylinderGeometry(6.4, 11, 7, 22, 5, true), 0x8a4a48, 0x5a2f44, { wob: 1.1, freq: 0.35 }), MAT.solid, 14, -92, { y: vy + 1.5 });
  lava.position.set(14, vy + 4, -92); kit.scene.add(lava);
  const smoke = new InstancedMesh(part(new IcosahedronGeometry(1, 3), 0xd9b8c4, 0xfff4ee, { wob: 0.22 }), new MeshBasicMaterial({ vertexColors: true, fog: false }), 9), o = new Object3D();
  smoke.frustumCulled = false; kit.scene.add(smoke);
  kit.animate((_, t) => {
    for (let i = 0; i < 9; i++) { const k = (t * 0.055 + i / 9) % 1; o.position.set(14 + k * k * 16 + Math.sin(i * 4) * 1.5, vy + 5 + k * 24, -92); o.scale.setScalar((1.6 + k * 5) * Math.min(1, (1 - k) * 3)); o.updateMatrix(); smoke.setMatrixAt(i, o.matrix); }
    smoke.instanceMatrix.needsUpdate = true;
  });
  // Decor op het menupodium
  kit.add(P.palm(5.6, 2.4, 11), MAT.prop, STAGE.x - 7.2, STAGE.z - 1.5, { ry: 0.3 }); kit.add(P.palm(4.6, -1.8, 12), MAT.prop, STAGE.x + 7, STAGE.z - 2.6, { ry: -0.4 });
  kit.add(P.hibiscus(0xff5d8f, 0xd81f5f, 3), MAT.prop, STAGE.x + 5.6, STAGE.z + 0.5, { s: 1.3 }); kit.add(P.rock(5), MAT.prop, STAGE.x + 6.8, STAGE.z + 2, { s: 1.3 }); kit.add(P.rock(9), MAT.prop, STAGE.x - 6.3, STAGE.z + 1.6, { s: 0.9 });
}

function banner(): BufferGeometry {
  const g: BufferGeometry[] = [];
  for (const s of [-1, 1]) g.push(part(new CylinderGeometry(0.16, 0.24, 5.4, 8, 4), 0x7a4a34, 0xc78d58, { p: [s * 2.9, 2.5, 0], wob: 0.1 }), part(new IcosahedronGeometry(0.34, 2), 0xffb32c, 0xffe27a, { p: [s * 2.9, 5.3, 0] }));
  g.push(part(new CylinderGeometry(0.08, 0.08, 6, 6), 0xb57848, 0xe0b078, { p: [0, 4.95, 0], r: [0, 0, Math.PI / 2] }));
  for (let i = 0; i < 12; i++) { const c = [0xff6b4a, 0xffc53a, 0x2fc4c0, 0xf0477e][i % 4]; g.push(part(new ConeGeometry(0.2, 0.5, 3), c, c, { p: [-2.6 + i * 0.47, 3.75 - Math.sin((i + 0.5) / 12 * Math.PI) * 0.2, 0.02], r: [Math.PI, 0, 0], s: [1, 1, 0.2], sway: 0.05 })); }
  return merge(g);
}

function signpost(): BufferGeometry {
  const g = [part(new CylinderGeometry(0.1, 0.15, 2.6, 7), 0x7a4a34, 0xb57848, { p: [0, 1.2, 0], wob: 0.07 })];
  for (const [y, s, c, d] of [[2.15, 1, 0xffc53a, 0xe8952c], [1.55, -1, 0x2fc4c0, 0x168f95]] as const) {
    g.push(part(new CylinderGeometry(0.3, 0.3, 1.3, 4, 1), d, c, { p: [s * 0.3, y, 0.1], r: [0, 0, Math.PI / 2 + s * 0.08], s: [1, 1, 0.32], sharp: true }), part(new ConeGeometry(0.42, 0.5, 4), d, c, { p: [s * 1.15, y + s * s * 0.06, 0.1], r: [0, 0, -s * Math.PI / 2], s: [1, 1, 0.3], sharp: true }));
  }
  return merge(g);
}

function foam(kit: Kit, x: number, y: number, z: number, w: number, ry: number) {
  const n = 12, m = new InstancedMesh(part(new IcosahedronGeometry(1, 2), 0xd4f4f4, 0xffffff, { wob: 0.15 }), new MeshBasicMaterial({ vertexColors: true }), n), o = new Object3D();
  m.position.set(x, y, z); m.rotation.y = ry; m.frustumCulled = false;
  kit.animate((_, t) => {
    for (let i = 0; i < n; i++) { const k = (t * 0.7 + i * 0.37) % 1; o.position.set((i / (n - 1) - 0.5) * w * 1.15, Math.sin(k * 3.14) * 0.7, k * 1.5); o.scale.setScalar(0.25 + Math.sin(k * 3.14) * 0.65); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }
    m.instanceMatrix.needsUpdate = true;
  });
  kit.scene.add(m);
}
