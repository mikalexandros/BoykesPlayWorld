import { CatmullRomCurve3, Color, Group, InstancedMesh, Mesh, Object3D, TubeGeometry, Vector3, type BufferGeometry } from 'three';
import { makeRandom } from '../core/rng';
import { merge, part } from './geo';
import type { PathSample, WorldMap } from './islandMap';
import { MAT } from './materials';
import { plank, post } from './props';

const WOOD = { pier: [0xf2c48c, 0xdba066, 0xffd9a4], rope: [0xc98a58, 0xb0713f, 0xdba066], canopy: [0xa8b85a, 0xc79a58, 0x8fa64c] };

/** Legt planken, palen en doorhangende touwen op elk padstuk dat niet over land loopt. */
export function buildBridges(world: WorldMap, heightAt: (x: number, z: number) => number): Group {
  const runs: PathSample[][] = [];
  let run: PathSample[] = [], prev: PathSample | null = null;
  for (const s of world.samples) {
    if (prev && (s.style !== prev.style || s.route !== prev.route)) { if (run.length > 1) runs.push(run); run = []; }
    if (s.style !== 'ground') run.push(s);
    prev = s;
  }
  if (run.length > 1) runs.push(run);

  const r = makeRandom(31), o = new Object3D(), planks: { m: Object3D['matrix']; c: number }[] = [], posts: Object3D['matrix'][] = [], ropes: BufferGeometry[] = [];
  for (const samples of runs) {
    const { style } = samples[0], curve = new CatmullRomCurve3(samples.map((s) => new Vector3(s.x, s.y, s.z)));
    const len = curve.getLength(), n = Math.round(len / 0.62), palette = WOOD[style as keyof typeof WOOD];
    for (let i = 0; i <= n; i++) {
      const p = curve.getPointAt(i / n), d = curve.getTangentAt(i / n);
      o.position.set(p.x, p.y - 0.12 + (r() - 0.5) * 0.05, p.z);
      o.rotation.set(0, -Math.atan2(d.z, d.x) + (r() - 0.5) * 0.09, Math.atan(d.y), 'YXZ');
      o.scale.set(1, 1, 0.94 + r() * 0.14);
      o.updateMatrix();
      planks.push({ m: o.matrix.clone(), c: palette[Math.floor(r() * 3)] });
    }
    const spans = Math.max(1, Math.round(len / 3.6));
    for (const side of [-1, 1]) {
      let last: Vector3 | null = null;
      for (let i = 0; i <= spans; i++) {
        const p = curve.getPointAt(i / spans), d = curve.getTangentAt(i / spans).setY(0).normalize();
        const top = new Vector3(p.x - d.z * side * 1.62, p.y + 0.95, p.z + d.x * side * 1.62);
        const ground = heightAt(top.x, top.z), legs = style !== 'rope' || i === 0 || i === spans;
        o.position.copy(top).setY(top.y + 0.12); o.rotation.set((r() - 0.5) * 0.08, r() * 3, (r() - 0.5) * 0.08);
        o.scale.set(1, legs ? Math.min(16, top.y - Math.max(-4, ground) + 0.6) : 1.5, 1);
        o.updateMatrix(); posts.push(o.matrix.clone());
        if (last) for (const drop of [0, 0.5]) {
          const a = last.clone(), b = top.clone(); a.y -= drop; b.y -= drop;
          const mid = a.clone().lerp(b, 0.5); mid.y -= 0.3;
          ropes.push(part(new TubeGeometry(new CatmullRomCurve3([a, mid, b]), 6, 0.045, 5), 0xe8c48a, 0xfff0c8));
        }
        last = top;
      }
    }
  }
  const group = new Group();
  const planksMesh = new InstancedMesh(plank(), MAT.solid, planks.length), postsMesh = new InstancedMesh(post(), MAT.solid, posts.length), c = new Color();
  planks.forEach((k, i) => { planksMesh.setMatrixAt(i, k.m); planksMesh.setColorAt(i, c.setHex(k.c)); });
  posts.forEach((m, i) => postsMesh.setMatrixAt(i, m));
  group.add(planksMesh, postsMesh, new Mesh(merge(ropes), MAT.solid));
  group.traverse((m) => { m.castShadow = m.receiveShadow = true; });
  return group;
}
