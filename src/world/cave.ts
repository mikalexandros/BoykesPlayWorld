import { BufferGeometry, Float32BufferAttribute, Mesh, PointLight } from 'three';
import { noise3 } from '../core/noise';
import { makeRandom } from '../core/rng';
import { merge, placed } from './geo';
import type { Kit } from './kit';
import { MAT } from './materials';
import * as P from './props';

/** Grottunnel over het pad; het dak lost op rond de actieve speler (zie uCut in materials). */
export function buildCave(kit: Kit) {
  const { positions: pos } = kit.map, from = 32.6, to = 39.2, rows = 96, cols = 44;
  const at = (t: number) => { const i = Math.floor(t); return pos[i].clone().lerp(pos[i + 1], t - i); };
  const vert: number[] = [], col: number[] = [], sway: number[] = [], idx: number[] = [];
  for (let i = 0; i <= rows; i++) {
    const t = from + (to - from) * i / rows, p = at(t), q = at(Math.min(to, t + 0.2)), a = at(Math.max(from, t - 0.2));
    const d = q.sub(a).setY(0).normalize(), end = Math.min(i, rows - i) < 2 ? 0.7 : 0;
    for (let j = 0; j <= cols; j++) {
      const a2 = j / cols * Math.PI, w = Math.cos(a2) * 6.2, up = Math.sin(a2) ** 0.75 * 7.2;
      const k = noise3(p.x * 0.35 + w * 0.3, up * 0.45, w * 0.35) * 1.3 + end;
      const x = p.x - d.z * (w + Math.cos(a2) * k), y = p.y - 1 + up + Math.sin(a2) * k, z = p.z + d.x * (w + Math.cos(a2) * k);
      vert.push(x, y, z); sway.push(0);
      col.push(1, 1, 1);
      if (i < rows && j < cols) { const v = i * (cols + 1) + j; idx.push(v, v + cols + 1, v + 1, v + 1, v + cols + 1, v + cols + 2); }
    }
  }
  const roof = new BufferGeometry();
  roof.setAttribute('position', new Float32BufferAttribute(vert, 3)); roof.setAttribute('color', new Float32BufferAttribute(col, 3)); roof.setAttribute('sway', new Float32BufferAttribute(sway, 1));
  roof.setIndex(idx); roof.computeVertexNormals();
  const roofMesh = new Mesh(roof, MAT.roof);
  kit.scene.add(roofMesh);

  // Kristallen en paddenstoelen langs de grotwand
  const glow: BufferGeometry[] = [], r = makeRandom(77);
  const looks = [P.crystal(0x3a2a78, 0x3fdcf2, 1), P.crystal(0x5a2a78, 0xe26bff, 2), P.crystal(0x2a4a78, 0x6bffd0, 3), P.mushroom(0x5a3fd0, 0x7ae8ff)];
  for (let i = 0; i < 26; i++) {
    const t = from + 0.4 + (to - from - 0.8) * (i / 25), p = at(t), side = i % 2 ? 1 : -1, off = (side > 0 ? 3 : 2.6) + r() * 1.9, d = at(Math.min(to, t + 0.1)).sub(p).setY(0).normalize();
    const x = p.x - d.z * off * -side, z = p.z + d.x * off * -side;
    glow.push(placed(looks[Math.floor(r() * 4)], [x, kit.terrain.height(x, z), z], r() * 6, 0.65 + r() * 0.8));
  }
  kit.scene.add(new Mesh(merge(glow), MAT.glow));
  for (const [t, col2] of [[34.2, 0x4fd8ff], [36.8, 0xd070ff]] as const) { const p = at(t), l = new PointLight(col2, 26, 10, 1.7); l.position.set(p.x, p.y + 2.8, p.z - 1.5); kit.scene.add(l); }
}
