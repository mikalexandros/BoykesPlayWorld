import { InstancedMesh, MeshBasicMaterial, Object3D } from 'three';
import type { WorldMap } from './islandMap';
import { STAGE, type Kit } from './kit';
import { MAT } from './materials';
import { PORCELAIN } from './models/craft';
import { moonGate } from './models/gate';
import { craterGlow, Glow } from './models/light';
import { bellLantern, craterLip, guardian, LAMP, nutBoat, pearlShell, petalSign, puffCloud, shellHut, shellParasol } from './models/shore';
import { PAL } from './palette';
import * as F from './flora';
import { makeWaterfall } from './water';

/** Lantaarns langs de richel en de slotklim, altijd aan de noordkant van het pad zodat ze het zicht vrijlaten. */
export const lampSpots = (map: WorldMap) => [84, 86, 88, 90, 92, 57, 59, 61, 63, 65, 67, 69].flatMap((id) => {
  const s = map.samples.find((q) => (q.route ? id >= 83 && q.route === 'richel' && q.t === id - 82 : q.t === id));
  if (!s) return [];
  const k = s.dx < 0 ? -2.75 : 2.75;
  return [{ id, s, x: s.x + s.dz * k, z: s.z - s.dx * k }];
});

/** Start, strand, wachters, lantaarns, wegwijzers, watervallen, vulkaan en het menupodium. */
export function buildLandmarks(kit: Kit) {
  const { map, scene, terrain } = kit, start = map.positions[0], glow = new Glow();
  // Strand & start: een klein zusje van de finishpoort, in zeeglastinten
  kit.add(shellHut(), PORCELAIN, -59.2, 30.9, { ry: 0.45, y: terrain.height(-59.2, 30.9) - 0.05 });
  const gx = start.x + 0.5, gz = start.z - 3, gy = start.y - 0.05, gate = moonGate({
    R: 2.65, fat: 0.42, word: 'START', letter: 1.02, shells: 3, seed: 12, r0: 0.8, r1: 0.2,
    tones: [PAL.mint[1], PAL.mint[1], PAL.lagoon[1], PAL.sky[1], PAL.peri[1], PAL.lilac[1]], shell: [PAL.coral[1], PAL.coral[2], PAL.shell],
    face: [PAL.apricot[2], PAL.pearl, 0xffffff], shade: [PAL.peri[0], PAL.lagoon[0], PAL.mint[0]],
    vine: [[0.86, 0.66, 19], [0.13, 0.22, 6]], petals: [[PAL.orchid[0], PAL.orchid[1], PAL.orchid[2]], [PAL.rose[1], PAL.rose[2], PAL.pearl], [PAL.lilac[1], PAL.lilac[2], PAL.pearl]],
  });
  kit.add(gate.body, PORCELAIN, gx, gz, { y: gy, ry: 0.12 }); kit.add(gate.vine, MAT.prop, gx, gz, { y: gy, ry: 0.12 }).castShadow = false;
  kit.add(shellParasol(PAL.coral, PAL.mint), PORCELAIN, -55.9, 45.5, { ry: 0.9 }); kit.add(shellParasol(PAL.lagoon, PAL.apricot), PORCELAIN, -33.5, 31, { ry: -0.4 }); kit.add(shellParasol(PAL.orchid, PAL.gold), PORCELAIN, -12, 45.6, { ry: 1 });
  const boats = ([[-52, 55, 0.5, 1, PAL.lagoon, PAL.coral], [22, 58, -0.7, 1.2, PAL.coral, PAL.apricot], [-62, -30, 1.9, 1, PAL.rose, PAL.mint]] as const).map(([x, z, ry, s, hull, sail]) => kit.add(nutBoat(hull, sail), PORCELAIN, x, z, { ry, s }));
  kit.animate((_, t) => boats.forEach((b, i) => { b.position.y = -0.12 + Math.sin(t * 1.1 + i) * 0.12; b.rotation.x = Math.sin(t * 0.9 + i) * 0.06; b.rotation.z = Math.sin(t * 0.7 + i * 2) * 0.05; }));
  // Slaperige wachters bij de jungle-ingang en het bergpad
  for (const [x, z, k] of [[5.5, 27.6, 0], [18.5, 30, 1], [35.2, 27, 2], [-47, -41, 3]] as const) kit.add(guardian(k), PORCELAIN, x, z, { ry: 0.15 - k * 0.12 });

  // Lantaarns langs de richel en de slotklim, wegwijzers bij splitsingen
  const o = new Object3D(), lamps: Object3D['matrix'][] = [], signs: Object3D['matrix'][] = [];
  const stand = (list: Object3D['matrix'][], x: number, z: number, ry: number, s = 1) => { o.position.set(x, terrain.height(x, z), z); o.rotation.set(0, ry, 0); o.scale.setScalar(s); o.updateMatrix(); list.push(o.matrix.clone()); };
  for (const { id, s, x, z } of lampSpots(map)) {
    // Het klokje hangt naar het pad toe, iets naar de camera gedraaid.
    const ry = Math.atan2(-(s.z - z), s.x - x) + (id % 4 ? 0.35 : -0.3), k = 0.95 + (id % 3) * 0.09, y = terrain.height(x, z);
    stand(lamps, x, z, ry, k);
    glow.halo_(x + Math.cos(ry) * LAMP[0] * k, y + (LAMP[1] - 0.18) * k, z - Math.sin(ry) * LAMP[0] * k, 1.15, PAL.gold[1], 0.5);
    for (let i = 0; i < 2; i++) glow.mote_(x + Math.cos(ry + i * 2) * 0.9, y + 0.7, z + Math.sin(ry + i * 2) * 0.9, 0.07, i ? PAL.rose[2] : PAL.gold[2], 2);
  }
  for (const b of map.def.branches) {
    const p = map.positions[b.from], a = map.positions[map.board.tiles[b.from].next[1]];
    // Bij richel en rif loopt er al een pad langs de gewone plek.
    const [dx, dz] = ({ richel: [3.4, -1.2], rif: [-0.6, -3.1] } as Record<string, [number, number]>)[b.id] ?? [a.x > p.x ? -2 : 2, -2];
    stand(signs, p.x + dx, p.z + dz, 0.12, 1.15);
  }
  for (const [geo, list] of [[bellLantern(), lamps], [petalSign(), signs]] as const) {
    const m = new InstancedMesh(geo, PORCELAIN, list.length); list.forEach((q, i) => m.setMatrixAt(i, q)); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m);
  }
  // Watervallen
  for (const [x, zFrom, y, w, ry, reach] of [[51, 18, 14.9, 6, -0.3, 4.2], [-30, -18, 5.2, 4.5, 0, 3], [15.5, -58, 24, 5, -0.05, 6.2], [-22, -44, 11.4, 3.5, 0.1, 3]] as const) {
    // Zoek vanaf de voet naar het noorden waar de klif de gewenste hoogte bereikt.
    let z: number = zFrom;
    while (terrain.height(x, z) < y && z > zFrom - 26) z -= 0.25;
    const foot = reach * 1.33, base = Math.max(0, terrain.height(x + Math.sin(ry) * foot, z + Math.cos(ry) * foot)), drop = y - base + 1.3;
    const f = makeWaterfall(w, drop, reach); f.position.set(x, y + 0.45, z - 0.6); f.rotation.y = ry; scene.add(f);
    // Schuim: twee rijen ronde wolkjes die van de voet wegdrijven
    for (let i = 0; i < 26; i++) {
      const u = ((i * 0.382) % 1 - 0.5) * w * 1.25, d = foot - 1.2 + (i % 3) * 0.45;
      glow.puff_(x + Math.cos(ry) * u + Math.sin(ry) * d, base + 0.25, z - 0.6 - Math.sin(ry) * u + Math.cos(ry) * d, 0.36 + (i * 0.618 % 1) * 0.42, Math.sin(ry), Math.cos(ry));
    }
  }
  // Vulkaan: een krater die roze-goud gloeit en pastelwolkjes uitademt
  const vx = 14, vz = -92, vy = terrain.height(vx, vz), lava = craterGlow(6.1);
  kit.add(craterLip(), MAT.solid, vx, vz, { y: vy + 1.5 });
  lava.position.set(vx, vy + 3.6, vz); scene.add(lava);
  glow.halo_(vx, vy + 5.5, vz + 5, 13, PAL.coral[0], 0.4);
  const smoke = new InstancedMesh(puffCloud(), new MeshBasicMaterial({ vertexColors: true, fog: false }), 8);
  smoke.frustumCulled = false; scene.add(smoke);
  kit.animate((_, t) => {
    for (let i = 0; i < 8; i++) {
      const k = (t * 0.032 + i / 8) % 1, e = Math.min(1, k * 5) * Math.min(1, (1 - k) * 3.2);
      o.position.set(vx + k * k * 20 + Math.sin(i * 4 + k * 3) * 1.6, vy + 4 + k * 25, vz - k * 4); o.rotation.set(0, i * 2.1, Math.sin(i * 5) * 0.4 + k * 0.5);
      const s = (1.6 + k * 4.2) * e * (e * (2 - e)); o.scale.set(s * 1.15, s, s); o.updateMatrix(); smoke.setMatrixAt(i, o.matrix);
    }
    smoke.instanceMatrix.needsUpdate = true;
  });
  stage(kit, glow);
  glow.addTo(scene);
}

/** Decor op het menupodium: links palm en lantaarn, rechts de parelschelp; het midden blijft vrij voor de spelers. */
function stage(kit: Kit, glow: Glow) {
  const { x, z } = STAGE, lamp = bellLantern();
  kit.add(F.palm(5.6, 2.4, 11), F.FLORA, x - 7.2, z - 1.5, { ry: 0.3 });
  kit.add(pearlShell(), PORCELAIN, x + 6.5, z - 0.9, { y: 1.05, ry: -0.45, s: 1.35 });
  kit.add(lamp, PORCELAIN, x + 4.9, z - 2.6, { ry: Math.PI - 0.5, s: 1.75 }); kit.add(lamp, PORCELAIN, x - 5.4, z - 1.2, { ry: 0.4, s: 1.3 });
  kit.add(F.hibiscus(0xff8fb3, 0xcf3f74, 3), F.FLORA, x + 6.5, z + 1.7, { s: 1 });
  for (const [lx, lz, ry, s] of [[4.9, -2.6, Math.PI - 0.5, 1.75], [-5.4, -1.2, 0.4, 1.3]]) glow.halo_(x + lx + Math.cos(ry) * LAMP[0] * s, kit.terrain.height(x + lx, z + lz) + (LAMP[1] - 0.18) * s, z + lz - Math.sin(ry) * LAMP[0] * s, 1.9, PAL.gold[1], 0.5);
  for (let i = 0; i < 22; i++) glow.mote_(x - 7 + (i * 0.618 % 1) * 15, 1.6 + (i % 4) * 0.4, z - 2.5 + (i * 0.37 % 1) * 5, 0.05 + (i % 3) * 0.02, [PAL.gold[2], PAL.rose[2], PAL.mint[2]][i % 3], 3);
}
