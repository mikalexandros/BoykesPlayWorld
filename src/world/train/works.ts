import { Bone, BufferAttribute, Color, Skeleton, SkinnedMesh, Vector3, type BufferGeometry, type Material, type Matrix4 } from 'three';
import { Joiner, Print, type Label } from '../stationKit';

/** Maakt van een nummer per hoekpunt de botgegevens die three verwacht: elk punt zit star aan één draaipunt. */
function bind(g: BufferGeometry, bone: (i: number) => number): BufferGeometry {
  const n = g.attributes.position.count, index = new Uint16Array(n * 4), weight = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { index[i * 4] = bone(i); weight[i * 4] = 1; }
  g.setAttribute('skinIndex', new BufferAttribute(index, 4)); g.setAttribute('skinWeight', new BufferAttribute(weight, 4));
  return g;
}

/**
 * Timmerbank voor iets met bewegende delen. Alles tussen twee keer `on` zit vast aan dat draaipunt en staat in het stelsel daarvan.
 * Zo is een hele trein met wielen, stangen en bel samen één tekenopdracht.
 */
export class Works extends Joiner {
  private bone = 0;
  constructor(private readonly bones: Bone[]) { super(); }
  on(bone: Bone) { let i = this.bones.indexOf(bone); if (i < 0) i = this.bones.push(bone) - 1; this.bone = i; return this; }
  override vertex(p: Vector3, n: Vector3, c: Color) { return super.vertex(p, n, c, this.bone); }
  override build() { const g = super.build(), { sway } = g.attributes; g.deleteAttribute('sway'); return bind(g, (i) => sway.getX(i)); }
}
/** Hetzelfde voor opschriften. */
export class Plates extends Print {
  private bone = 0; private readonly owner: number[] = [];
  constructor(private readonly bones: Bone[], size: number, labels: Label[]) { super(size, labels); }
  on(bone: Bone) { this.bone = this.bones.indexOf(bone); return this; }
  override put(l: Label, outline: readonly (readonly [number, number])[], m: Matrix4) { super.put(l, outline, m); for (let i = 0; i < outline.length; i++) this.owner.push(this.bone); }
  override build() { return bind(super.build(), (i) => this.owner[i]); }
}

/** Eén model op losse draaipunten. De onderdelen zijn getekend in het stelsel van hun eigen bot, dus er is geen ruststand om van af te trekken. */
export function assemble(g: BufferGeometry, mat: Material, skeleton: Skeleton): SkinnedMesh {
  const m = new SkinnedMesh(g, mat); m.bindMode = 'detached'; m.bind(skeleton, m.matrixWorld.clone()); m.frustumCulled = false;
  return m;
}
export const frame = (bones: Bone[]) => { const s = new Skeleton(bones); s.boneInverses.forEach((m) => m.identity()); return s; };
