import { Group, Vector3, type Object3D } from 'three';
import type { Pose } from '../../core/camera';
import { clamp, lerp } from '../../core/noise';
import type { ItemId } from '../../game/items';
import type { ShopDef } from '../islandMap';
import type { Kit } from '../kit';
import type { Resident } from '../life';
import { Bench, STEP, type Builder } from './front';
import { Keeper } from './keeper';
import { ballon } from './ballon';
import { boot } from './boot';
import { gat } from './gat';
import { naald } from './naald';
import { neus } from './neus';
import { schaar } from './schaar';
import { Signs } from './signs';
import { spoed } from './spoed';
import { toko } from './toko';
import { wol } from './wol';
import { Wares } from './wares';

const BUILD: Record<string, Builder> = { schaar, boot, toko, ballon, gat, wol, neus, spoed, naald };

/** Waar de klant staat ten opzichte van de winkel: rechts naast de toonbank, zodat hij nooit voor de waar staat. */
const DOOR = [3, 0, 1.05] as const;
/** Wat er in de breedte in beeld moet: van het linkerschoteltje tot en met de klant. */
const LEFT = -2.35, RIGHT = 3.75;
/** Vanaf deze afstand is er niets meer te horen. */
const EARSHOT = 21;

/** Winkeltje langs het pad. Eén gebouw, één winkelier en vier plekken op de toonbank. */
export class Shop {
  readonly group = new Group();
  readonly keeper: Resident;
  /** Waar de klant staat, en hoe hij naar de toonbank kijkt. */
  readonly door: Vector3; readonly face = -2.15;
  /** Boven het dak: hier draait de gem. */
  readonly sign: Object3D;
  private readonly boss: Keeper; private readonly wares: Wares; private readonly home: Vector3;
  private readonly pose: Pose = { pos: new Vector3(), look: new Vector3(), fov: 28 };

  constructor(readonly def: ShopDef, kit: Kit) {
    const [x, y, z] = def.at, place = kit.place(x, z, 5.5, { y: y + 2.5 }), root = this.group; root.position.set(x, y, z); root.rotation.y = def.yaw ?? 0;
    const bench = new Bench(kit, place, root), { chores, pace, deck, parts = [], run } = BUILD[def.id](bench), { body, light, text } = bench.build();
    root.add(body, ...parts, this.sign = bench.gem); place.add(root);
    root.updateWorldMatrix(true, false); this.home = bench.home; this.door = root.localToWorld(new Vector3(...DOOR)); if (!deck) this.door.y = kit.terrain.height(this.door.x, this.door.z);
    this.boss = new Keeper(kit, def.keeper, root, chores, pace); this.keeper = this.boss.who; this.wares = new Wares(root); place.add(this.wares.group);
    // Van ver, en op de kaart, telt alleen de vorm.
    for (const m of [light, text, this.wares.labels]) root.add(place.detail(m, 60));
    // Hoe ver de camera weg is, weet alleen het tekenen zelf.
    const eye = new Vector3(); let near = false; body.onBeforeRender = (_gl, _scene, camera) => { near = eye.setFromMatrixPosition(camera.matrixWorld).distanceTo(this.home) < EARSHOT; };
    place.animate((dt, time) => { run?.(time, near); this.wares.update(dt, time); this.boss.update(dt, time, this.wares.star); });
  }

  /** Midden van elk schoteltje in de wereld, van links naar rechts: daar horen de prijskaartjes onder. */
  spots(): Vector3[] { return [0, 1, 2, 3].map((i) => this.wares.spot(i)); }

  /**
   * De toonbank van dichtbij: vier voorwerpen op een rij, de winkelier erboven en de klant rechts. De trede ligt net boven de onderste
   * 45% van het beeld, want daar komen de kaartjes. Op een smal scherm gaat de camera verder weg en past de hele winkel erboven.
   */
  view(fit: number): Pose {
    const tall = (fit - 1) / 0.75, wide = innerWidth / innerHeight, high = Math.max(4.2, (RIGHT - LEFT) / wide), half = high * wide / 2, fov = lerp(28, 40, tall), pitch = lerp(0.4, 0.47, tall), far = high / 2 / Math.tan(fov * Math.PI / 360), { pos, look } = this.pose;
    look.set(clamp(0, RIGHT - half, Math.max(RIGHT - half, LEFT + half)), STEP + high * 0.052, 1.3).add(this.home); pos.set(-Math.sin(0.06) * far, Math.sin(pitch) * far, Math.cos(pitch) * far).add(look); this.pose.fov = fov;
    return this.pose;
  }

  /** Legt de waar één voor één op de toonbank, en begroet de klant. */
  show(stock: readonly ItemId[]) { this.boss.greet(this.door); this.wares.show(stock); }
  take(id: ItemId): Object3D | null { const ware = this.wares.take(id); if (ware) this.boss.sold(); return ware; }
  clear() { this.boss.wave(); this.wares.clear(); }
}

export function buildShops(kit: Kit) {
  const shops = kit.map.def.shops.map((def) => new Shop(def, kit));
  new Signs(kit, shops.map((s) => ({ at: s.sign, pace: s.def.id === 'spoed' ? 0.03 : 0.09 })));
  return new Map(shops.map((s) => [s.def.id, s]));
}
