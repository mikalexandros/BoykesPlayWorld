import { Group, InstancedMesh, Matrix4, Object3D, type BufferGeometry, type Material } from 'three';
import { makeRandom } from '../core/rng';
import type { Region } from '../game/board';
import { MAT } from './materials';
import * as P from './props';
import { BOUNDS, type Terrain } from './terrain';

interface Kind { geo: BufferGeometry; mat?: Material; tall?: boolean; scale: [number, number]; clear: number; minY: number; shadow?: boolean }
type Mix = [kind: string, weight: number][];

const MIX: Record<Region, Mix> = {
  strand: [['palmA', 5], ['palmB', 5], ['hibA', 3], ['tuft', 9], ['star', 5], ['rockS', 2], ['fern', 2]],
  jungle: [['treeA', 7], ['treeB', 7], ['banana', 7], ['fern', 12], ['hibA', 4], ['hibB', 4], ['palmA', 2], ['mushR', 3], ['tuft', 6]],
  kloof: [['treeA', 3], ['palmB', 3], ['fern', 7], ['rockS', 4], ['tuft', 7], ['banana', 3]],
  grot: [['fern', 6], ['rockS', 5], ['tuft', 8], ['treeB', 3], ['hibB', 3], ['banana', 2]],
  eilanden: [['palmA', 5], ['palmB', 6], ['tuft', 9], ['star', 5], ['hibA', 4], ['rockS', 3]],
  top: [['palmA', 3], ['hibA', 6], ['hibB', 6], ['tuft', 12], ['rockS', 3], ['fern', 4], ['banana', 2]],
};

/** Strooit begroeiing over de kaart. Hoge planten blijven weg uit de zichtlijn tussen camera en pad. */
export function buildScatter(terrain: Terrain): Group {
  const kinds: Record<string, Kind> = {
    palmA: { geo: P.palm(5.4, 1.3, 1), tall: true, scale: [0.85, 1.25], clear: 3.4, minY: 0.8, shadow: true },
    palmB: { geo: P.palm(4.3, 2.1, 2), tall: true, scale: [0.85, 1.2], clear: 3.4, minY: 0.8, shadow: true },
    treeA: { geo: P.jungleTree(3), tall: true, scale: [0.85, 1.3], clear: 4, minY: 1.8, shadow: true },
    treeB: { geo: P.jungleTree(8), tall: true, scale: [0.75, 1.15], clear: 4, minY: 1.8, shadow: true },
    banana: { geo: P.bananaPlant(4), scale: [0.8, 1.35], clear: 3.1, minY: 1.6, shadow: true },
    fern: { geo: P.fern(5), scale: [0.8, 1.6], clear: 2.4, minY: 1.6 },
    hibA: { geo: P.hibiscus(0xff5d8f, 0xd81f5f, 6), scale: [0.9, 1.4], clear: 2.5, minY: 1.6, shadow: true },
    hibB: { geo: P.hibiscus(0xffc13d, 0xff7a2c, 7), scale: [0.9, 1.4], clear: 2.5, minY: 1.6, shadow: true },
    rockS: { geo: P.rock(3), scale: [0.5, 1.4], clear: 2.9, minY: -0.6, shadow: true },
    tuft: { geo: P.grassTuft(2), scale: [0.8, 1.5], clear: 1.9, minY: 1.7 },
    star: { geo: P.starfish(), scale: [0.8, 1.4], clear: 1.9, minY: 0.35 },
    mushR: { geo: P.mushroom(0xc22f4b, 0xff6b6b), scale: [0.6, 1.3], clear: 2.4, minY: 1.6, shadow: true },
  };
  const r = makeRandom(2024), o = new Object3D(), cells = new Map<string, Matrix4[]>(), placed: { x: number; z: number; r: number }[] = [];
  const CELL = 45;
  for (let tries = 0; tries < 9000; tries++) {
    const x = BOUNDS.minX + r() * (BOUNDS.maxX - BOUNDS.minX), z = BOUNDS.minZ + r() * (BOUNDS.maxZ - BOUNDS.minZ), y = terrain.height(x, z);
    const pick = r(), spin = r() * 6.28, size = r();
    if (y < -0.6) continue;
    const near = terrain.nearest(x, z);
    const region: Region = y < 1.5 ? 'strand' : near?.s.region ?? (z < -20 ? 'top' : 'jungle');
    const mix = MIX[region];
    let w = pick * mix.reduce((a, [, k]) => a + k, 0), name = mix[0][0];
    for (const [k, v] of mix) { if ((w -= v) <= 0) { name = k; break; } }
    const k = kinds[name];
    if (y < k.minY || (name === 'star' && y > 1.4) || (near && near.d < k.clear)) continue;
    if (Math.hypot(terrain.height(x + 0.7, z) - y, terrain.height(x, z + 0.7) - y) > (name === 'rockS' ? 1.2 : 0.5)) continue;
    // Vrij zicht: niets hoogs direct ten zuiden van een pad, het podium of de startplaats.
    if (k.tall && [2.5, 5, 7.5, 10].some((d) => { const n = terrain.nearest(x, z - d); return n && n.d < 2.8 && y > n.s.y - 4; })) continue;
    if (Math.hypot(x + 30, z - 68) < 9.5 || (x > -12 && x < 28 && z > -14 && z < 3) || Math.hypot(x - 6, z + 54) < 8 || Math.hypot(x + 57, z - 37) < 5) continue;
    const gap = k.tall ? 2.3 : 0.75;
    if (placed.some((q) => Math.hypot(q.x - x, q.z - z) < gap * 0.5 + q.r * 0.5)) continue;
    placed.push({ x, z, r: gap });
    const s = k.scale[0] + size * (k.scale[1] - k.scale[0]);
    o.position.set(x, y - 0.06, z); o.rotation.set((r() - 0.5) * 0.12, spin, (r() - 0.5) * 0.12); o.scale.set(s, s * (0.92 + r() * 0.18), s);
    o.updateMatrix();
    const key = `${name}|${Math.floor(x / CELL)}|${Math.floor(z / CELL)}`;
    (cells.get(key) ?? cells.set(key, []).get(key)!).push(o.matrix.clone());
  }
  // Eén InstancedMesh per soort per cel: weinig draw calls én frustum culling.
  const group = new Group();
  for (const [key, list] of cells) {
    const k = kinds[key.split('|')[0]], mesh = new InstancedMesh(k.geo, k.mat ?? MAT.prop, list.length);
    list.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.castShadow = !!k.shadow; mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
  }
  return group;
}
