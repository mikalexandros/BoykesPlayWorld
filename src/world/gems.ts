import { Group, type Object3D, type Scene } from 'three';
import { gemModel } from './goods';
import type { WorldMap } from './islandMap';

/** De gems die op het pad groeien. Wie langskomt plukt ze, en even later staat er een nieuwe. */
export class Gems {
  private group = new Group();
  private at = new Map<number, { model: Object3D; y: number; grown: number }>();

  constructor(scene: Scene, map: WorldMap) {
    for (const t of map.board.tiles) {
      if (!t.gems) continue;
      const model = gemModel(), p = map.positions[t.id];
      model.position.set(p.x, p.y + 1.1, p.z); this.group.add(model);
      this.at.set(t.id, { model, y: model.position.y, grown: 1 });
    }
    scene.add(this.group);
  }

  /** Plukt de gem van dit vakje. */
  take(tile: number) { const g = this.at.get(tile); if (g) g.grown = -1.6; }

  update(dt: number, time: number) {
    for (const [id, g] of this.at) {
      g.grown = Math.min(1, g.grown + dt);
      g.model.visible = g.grown > 0; g.model.scale.setScalar(Math.max(0.001, g.grown));
      g.model.rotation.y = time * 1.6 + id; g.model.position.y = g.y + Math.sin(time * 2 + id) * 0.08;
    }
  }
}
