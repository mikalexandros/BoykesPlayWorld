import { BoxGeometry, Group, Mesh, Vector3, type Object3D } from 'three';
import type { ItemId } from '../../game/items';
import { goods } from '../goods';
import { part } from '../geo';
import type { ShopDef } from '../islandMap';
import type { Kit } from '../kit';
import type { Resident } from '../life';
import { MAT } from '../materials';
import { PAL } from '../palette';

/** Eén winkeltje: het gebouw, wie er achter de toonbank staat en wat erop ligt. */
export class Shop {
  readonly group = new Group();
  readonly keeper: Resident;
  /** Waar de klant voor de toonbank staat. */
  readonly door: Vector3;
  private shelf = new Map<ItemId, Object3D>();

  constructor(readonly def: ShopDef, kit: Kit) {
    const [x, y, z] = def.at, { group } = this;
    group.position.set(x, y, z); group.rotation.y = def.yaw ?? 0;
    const hut = new Mesh(part(new BoxGeometry(3.2, 2.2, 1.6), PAL.coral[0], PAL.coral[2], { p: [0, 1.7, -0.9] }), MAT.glaze), desk = new Mesh(part(new BoxGeometry(3.6, 1, 0.8), PAL.wood[0], PAL.wood[2], { p: [0, 0.5, 0.2] }), MAT.glaze);
    for (const m of [hut, desk]) { m.castShadow = m.receiveShadow = true; group.add(m); }
    kit.scene.add(group);
    this.keeper = kit.life.add(def.keeper, { at: [x, y, z - 0.3], act: 'idle', yaw: def.yaw ?? 0 });
    this.door = new Vector3(x, y, z + 1.5);
  }

  /** Waar de camera staat om over de schouder van de klant op de toonbank te kijken. `fit` maakt ruimte op smalle schermen. */
  view(fit: number) { const { x, y, z } = this.group.position; return { pos: new Vector3(x, y + 3.2 * fit, z + 8.5 * fit), look: new Vector3(x, y + 1.3, z) }; }

  /** Legt de koopwaar op de toonbank. */
  show(stock: readonly ItemId[]) {
    this.clear();
    stock.forEach((id, i) => { const m = goods(id); m.position.set((i - (stock.length - 1) / 2) * 0.85, 1.4, 0.3); this.group.add(m); this.shelf.set(id, m); });
  }
  /** Haalt één ding van de toonbank; geeft het model, in wereldmaat, om naar de koper te laten vliegen. */
  take(id: ItemId): Object3D | null {
    const m = this.shelf.get(id); if (!m) return null;
    this.shelf.delete(id); m.getWorldPosition(m.position); m.removeFromParent();
    return m;
  }
  clear() { this.shelf.forEach((m) => m.removeFromParent()); this.shelf.clear(); }
}

/** Alle winkels van de archipel, op id. */
export const buildShops = (kit: Kit) => new Map(kit.map.def.shops.map((def) => [def.id, new Shop(def, kit)]));
