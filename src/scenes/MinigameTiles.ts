import { Group, Mesh, OctahedronGeometry, MeshStandardMaterial, type Vector3 } from 'three';

/** Herkenbare vakjes waarop een minigame begint. Ligt over de gewone vakjes heen, want elke wedstrijd kiest andere. */
export class MinigameTiles extends Group {
  constructor(spots: Vector3[]) {
    super();
    for (const p of spots) { const m = new Mesh(new OctahedronGeometry(0.4), new MeshStandardMaterial({ color: 0xffd23e, emissive: 0x8844ff })); m.position.copy(p).y += 1.6; this.add(m); }
  }
  update(time: number, _overview: boolean) { this.children.forEach((c, i) => { c.rotation.y = time + i; }); }
  dispose() { for (const c of this.children as Mesh[]) { c.geometry.dispose(); (c.material as MeshStandardMaterial).dispose(); } }
}
