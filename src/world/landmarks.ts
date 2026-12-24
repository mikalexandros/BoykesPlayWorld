import { InstancedMesh, Mesh, MeshBasicMaterial, Object3D, type Vector3 } from 'three';
import type { Region } from '../game/board';
import type { WorldMap } from './islandMap';
import type { Kit } from './kit';
import { eyelids, guardian } from './landmarks/guardian';
import { startGate } from './landmarks/gate';
import { lantern, pools } from './landmarks/lantern';
import { Letters } from './landmarks/letters';
import { NAMES, nameSign, notice, POSTS, signpost } from './landmarks/signs';
import { clay, MAT } from './materials';
import { craterGlow, Glow } from './models/light';
import { craterLip, puffCloud } from './models/shore';
import { PAL } from './palette';
import { SPOTS } from './setpieces';
import { buildStage } from './stage';
import { Joiner, type Fit } from './stationKit';
import { makeWaterfall } from './water';

/** Bij deze vakjes staat een lantaarn, aan de noordkant van het pad zodat hij niets verbergt. */
const LAMPS = [2, 8, 19, 45, 52, 57, 61, 63, 65, 69, 84, 86, 91, 93], ASIDE = 2.75;
const GATE = { x: -51.7, z: 36.9, ry: 0.07 };
const GUARDS = [[5.5, 27.6], [18.5, 30], [35.2, 27], [-47, -41]] as const;

const lamps = ({ board, positions }: WorldMap) => LAMPS.map((id) => {
  const t = board.tiles[id], p = positions[id], a = positions[t.prev[0]], b = positions[t.next[0]], long = Math.hypot(b.x - a.x, b.z - a.z), k = (b.x < a.x ? -1 : 1) * ASIDE / long;
  return { region: t.region, x: p.x + (b.z - a.z) * k, z: p.z - (b.x - a.x) * k, toward: p };
});
const posts = ({ def, board, positions }: WorldMap) => def.branches.map((b) => { const p = positions[b.from], [dx, dz] = POSTS[b.id]; return { b, x: p.x + dx, z: p.z + dz, next: board.tiles[b.from].next }; });

/** Alles wat langs het pad op een paal staat. Het groen houdt hier afstand. */
export const lampSpots = (map: WorldMap): { x: number; z: number }[] => [...lamps(map), ...posts(map), ...NAMES.flatMap(([, x, z, ry]) => [-1.2, 1.2].map((s) => ({ x: x + Math.cos(ry) * s, z: z - Math.sin(ry) * s })))];

/** START, wachters, naamborden, wegwijzers en lantaarns; verder de watervallen en de vulkaan. */
export function buildLandmarks(kit: Kit) {
  const { map, scene, terrain } = kit, letters = new Letters(map.def), lights: Vector3[] = [], ground = (x: number, z: number, o: Omit<Fit, 'x' | 'z'> = {}): Fit => ({ x, y: terrain.height(x, z), z, ...o });
  // Per streek één model voor het vaste werk en één voor alles wat 's avonds brandt.
  const benches = new Map<Region, { j: Joiner; lit: Joiner }>(), bench = (r: Region) => { let b = benches.get(r); if (!b) benches.set(r, b = { j: new Joiner(), lit: new Joiner() }); return b; };

  const { j, lit } = bench('strand'), perch = startGate(kit, j, lit, letters, ground(GATE.x, GATE.z, { ry: GATE.ry }));
  kit.life.add('kokko', { at: perch, hat: 'conducteur', act: 'wave', look: 1, yaw: GATE.ry });
  notice(j, letters, ground(SPOTS.chest[0] + 1.5, SPOTS.chest[1] - 0.5, { ry: 0.1 }), 'VERBODEN\nTE GRAVEN');
  for (const [region, x, z, ry, w] of NAMES) nameSign(bench(region).j, letters, ground(x, z, { ry }), region, map.def.regions.find((r) => r.region === region)!.name, w);
  for (const { b, x, z, next } of posts(map)) {
    const base = terrain.height(x, z);
    signpost(bench(b.region).j, letters, ground(x, z, { ry: 0.06 }), next.map((to, i) => {
      // De eerste twee vakjes van de weg bepalen samen waar hij in beeld heen gaat.
      const p = map.positions[to], q = map.positions[map.board.tiles[to].next[0]], dx = (p.x + q.x) / 2 - x, dy = (p.y + q.y) / 2 - base, dz = (p.z + q.z) / 2 - z;
      return { name: i ? b.name : map.def.mainNames[b.id].name, x: dx, y: dy * 0.82 - dz * 0.57 };
    }));
  }
  for (const { region, x, z, toward } of lamps(map)) { const b = bench(region); lights.push(lantern(b.j, b.lit, ground(x, z, { ry: Math.atan2(-(toward.z - z), toward.x - x) + 0.5 }), region)); }
  const eyes = GUARDS.flatMap(([x, z], k) => { const b = bench(k < 3 ? 'jungle' : 'top'); return guardian(b.j, b.lit, ground(x, z, { ry: 0.15 - k * 0.12 }), k); });
  eyelids(kit, eyes); pools(kit, lights);

  for (const b of benches.values()) {
    const solid = new Mesh(b.j.build(), MAT.prop); solid.castShadow = solid.receiveShadow = true; scene.add(solid, new Mesh(b.lit.build(), MAT.lamp));
  }
  // In de schemer schijnen er lampjes op de borden, anders worden de letters grijs
  const print = clay({ textured: true, rim: 0.2, colorGLSL: 'totalEmissiveRadiance += diffuseColor.rgb*uDusk*.35;' }), signs = new Mesh(letters.print.build(), print); print.map = letters.print.texture; signs.receiveShadow = true; scene.add(signs);

  for (const [x, zFrom, y, w, ry, reach] of [[51, 18, 14.9, 6, -0.3, 4.2], [-30, -18, 5.2, 4.5, 0, 3], [15.5, -58, 24, 5, -0.05, 6.2], [-22, -44, 11.4, 3.5, 0.1, 3]] as const) {
    // Zoek vanaf de voet naar het noorden waar de klif de gewenste hoogte bereikt.
    let z: number = zFrom;
    while (terrain.height(x, z) < y && z > zFrom - 26) z -= 0.25;
    const foot = reach * 1.33, base = Math.max(0, terrain.height(x + Math.sin(ry) * foot, z + Math.cos(ry) * foot)), f = makeWaterfall(w, y - base + 1.3, reach);
    f.position.set(x, y + 0.45, z - 0.6); f.rotation.y = ry; scene.add(f);
  }
  volcano(kit);
}

/** Vulkaan: een gloeiende krater die trage wolkjes uitademt. */
function volcano(kit: Kit) {
  const x = 14, z = -92, y = kit.terrain.height(x, z), lava = craterGlow(6.1), glow = new Glow(), o = new Object3D();
  kit.add(craterLip(), MAT.solid, x, z, { y: y + 1.5 }); lava.position.set(x, y + 3.6, z); kit.scene.add(lava);
  glow.halo_(x, y + 5.5, z + 5, 13, PAL.coral[0], 0.4);
  const smoke = new InstancedMesh(puffCloud(), new MeshBasicMaterial({ vertexColors: true, fog: false }), 8); smoke.frustumCulled = false; kit.scene.add(smoke);
  kit.animate((_, t) => {
    for (let i = 0; i < 8; i++) {
      const k = (t * 0.032 + i / 8) % 1, e = Math.min(1, k * 5) * Math.min(1, (1 - k) * 3.2), s = (1.6 + k * 4.2) * e * (e * (2 - e));
      o.position.set(x + k * k * 20 + Math.sin(i * 4 + k * 3) * 1.6, y + 4 + k * 25, z - k * 4); o.rotation.set(0, i * 2.1, Math.sin(i * 5) * 0.4 + k * 0.5); o.scale.set(s * 1.15, s, s); o.updateMatrix(); smoke.setMatrixAt(i, o.matrix);
    }
    smoke.instanceMatrix.needsUpdate = true;
  });
  buildStage(kit, glow);
  glow.addTo(kit.scene);
}
