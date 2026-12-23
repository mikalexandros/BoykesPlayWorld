import { Color, InstancedMesh, Mesh, Object3D, type BufferGeometry } from 'three';
import { makeRandom } from '../core/rng';
import type { Region } from '../game/board';
import { leaf, merge, placed } from './geo';
import type { Kit } from './kit';
import { MAT } from './materials';
import * as P from './props';

const TILE_COLORS: Record<Region, number[]> = {
  strand: [0xff7f5c, 0x2fc4c0], jungle: [0xffb52e, 0x38b05c], kloof: [0xff8a3d, 0x8d62d9],
  grot: [0x54d6e8, 0xc46bf0], eilanden: [0xff6f91, 0x3aa9e8], top: [0xffc53a, 0xf0477e],
};
const SPECIAL = { start: 0xfff4dc, split: 0x7a3fd1, boost: 0x12b8a6, slip: 0xe8432f, finish: 0xffd23f } as const;

/** Alle vakjes van het bord. */
export function buildTiles(kit: Kit) {
  const { board, positions } = kit.map, n = board.tiles.length, o = new Object3D(), c = new Color();
  const stones = new InstancedMesh(P.tileStone(), MAT.solid, n), hearts = new InstancedMesh(P.tileHeart(), MAT.solid, n);
  const marks: BufferGeometry[] = [], r = makeRandom(9), chev = P.chevron();
  for (const t of board.tiles) {
    const p = positions[t.id], big = t.kind === 'start' || t.kind === 'finish' ? 1.5 : t.kind === 'split' ? 1.12 : 1;
    o.position.copy(p); o.rotation.set((r() - 0.5) * 0.03, r() * 6, (r() - 0.5) * 0.03); o.scale.set(big, 1, big); o.updateMatrix();
    stones.setMatrixAt(t.id, o.matrix); hearts.setMatrixAt(t.id, o.matrix);
    hearts.setColorAt(t.id, c.setHex(t.kind === 'normal' ? TILE_COLORS[t.region][t.id % 2] : SPECIAL[t.kind]));
    if (t.amount) {
      const k = Math.abs(t.amount), yaw = kit.tileYaw(t.id, t.next[0]) - Math.PI / 2 + (t.amount < 0 ? Math.PI : 0);
      for (let i = 0; i < k; i++) { const d = (i - (k - 1) / 2) * 0.36; marks.push(placed(chev, [p.x + Math.cos(yaw) * d, p.y, p.z - Math.sin(yaw) * d], yaw, 0.9)); }
    }
    if (t.kind === 'split') {
      for (let i = 0; i < 8; i++) marks.push(leaf({ at: [p.x, p.y + 0.27, p.z], yaw: i / 8 * Math.PI * 2, length: 0.85, width: 0.13, droop: 0, rise: 0.02, fold: 0, segments: 3, base: 0xffe066, tip: 0xffb32c }));
    }
  }
  stones.castShadow = stones.receiveShadow = hearts.receiveShadow = true;
  kit.scene.add(stones, hearts, new Mesh(merge(marks), MAT.solid));
}
