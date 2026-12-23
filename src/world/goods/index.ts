import { Group, Vector3, type Object3D, type WebGLRenderer } from 'three';
import { ITEMS, type ItemId } from '../../game/items';
import { gem } from './gem';
import { drawIcons, type Shot } from './icons';
import { bel, duel, raket, slinger } from './powers';
import { karamel, krab, meeuw, wissel, wolk } from './pranks';
import { bounds } from './toy';

export { SOAP } from './powers';

/** Plaatje van elk voorwerp en van een gem, getekend naar hetzelfde model als in de wereld. */
export type GoodsIcons = Record<ItemId | 'gem', string>;

const BUILD: Record<ItemId, () => Object3D> = { slinger, raket, bel, duel, karamel, krab, wolk, meeuw, wissel };
const models = new Map<ItemId, Object3D>();

/**
 * Voorwerp uit de winkel, precies één eenheid groot, met het midden op de oorsprong en de voorkant naar +z.
 * Elke aanroep geeft een eigen exemplaar met gedeelde vormen en materialen. De losse delen hebben een naam; die staat bij elk ontwerp.
 */
export function goods(id: ItemId): Object3D {
  let model = models.get(id);
  if (!model) {
    const box = bounds(model = BUILD[id]()), size = box.getSize(new Vector3()), k = 1 / Math.max(size.x, size.y, size.z), inner = model;
    inner.scale.setScalar(k); inner.position.copy(box.getCenter(size)).multiplyScalar(-k); model = new Group().add(inner); models.set(id, model);
  }
  return model.clone();
}
/** Eén gem, ongeveer een halve eenheid hoog. */
export const gemModel = (): Object3D => gem();

/** Stand op het plaatje, de kleur van de contour en de maat; een compacte vorm oogt groter dan een grillige. */
const POSE: Record<ItemId | 'gem', Omit<Shot, 'model'>> = {
  slinger: { pose: [0, 0.2, 0], line: 0x6b2f1c }, raket: { pose: [-0.15, 0.1, 0], line: 0x4a1420 }, bel: { pose: [0, 0.12, 0], line: 0x0c4668 }, duel: { pose: [-0.25, 0.2, 0.1], line: 0x101f66 },
  karamel: { pose: [-0.42, 0.42, 0], line: 0x55204a }, krab: { pose: [-0.3, 0.2, 0], line: 0x5c0f24 }, wolk: { pose: [-0.25, 0.12, 0], line: 0x202a63 }, meeuw: { pose: [-0.42, 0.15, 0], line: 0x1b2456 },
  wissel: { pose: [-0.12, 0.05, -0.25], line: 0x40204f }, gem: { pose: [0.3, 0.32, 0], line: 0x73063c, size: 0.92 },
};
/** Tekent alle plaatjes één keer, bij het opstarten. */
export function makeGoodsIcons(renderer: WebGLRenderer): GoodsIcons {
  const shot = (id: ItemId | 'gem'): Shot => ({ ...POSE[id], model: id === 'gem' ? gemModel() : goods(id) });
  return drawIcons(renderer, Object.fromEntries([...ITEMS.map((i) => i.id), 'gem' as const].map((id) => [id, shot(id)])) as Record<ItemId | 'gem', Shot>);
}
