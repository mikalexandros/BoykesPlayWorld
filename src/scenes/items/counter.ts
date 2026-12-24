import { Vector3 } from 'three';
import type { Actor } from '../../characters/Actor';
import { audio } from '../../core/audio';
import { clamp } from '../../core/noise';
import { itemInfo, type ItemId } from '../../game/items';
import type { Shop } from '../../world/shops';
import { back, linear, rush, seg, yaw, type Stage } from './stage';

/** Loopt over de grond naar een plek en draait zich daar naar `turn`. Ligt er water of een afgrond tussen, dan is het een sprong. */
async function walk(s: Stage, a: Actor, to: Vector3, turn: number) {
  const { tl, world: { terrain } } = s.cast, from = a.position.clone(), way = yaw(from, to), yaw0 = a.rotation.y, by = Math.atan2(Math.sin(way - yaw0), Math.cos(way - yaw0));
  const gap = [0.3, 0.5, 0.7].some((k) => { const { x, y, z } = s.p.lerpVectors(from, to, k); return y - terrain.height(x, z) > 0.9; });
  if (gap) await a.leap(tl, { to, height: 1.1, air: 0.5, yaw: way });
  else {
    a.gait = 'run';
    await tl.tween(clamp(from.distanceTo(to) / 8, 0.36, 0.85), (t) => { s.above(a.position.lerpVectors(from, to, t), 0.03); a.rotation.y = yaw0 + by * Math.min(1, t * 3); }, linear);
    a.gait = 'none';
  }
  a.position.copy(to); void a.face(turn, 0.22);
}

/** Naar de toonbank. De winkelier zwaait al voordat de klant er is, en die zwaait terug. */
export async function arrive(s: Stage, player: number, { door, face }: Shop) {
  const a = s.cast.actors[player], to = door.clone(), tile = s.cast.world.tilePos(s.tile(to));
  // Bij sommige winkels ligt er een vakje voor de toonbank: daar staat hij op, en niet erin.
  if (Math.hypot(to.x - tile.x, to.z - tile.z) < 1.5) to.y = tile.y + 0.09;
  await walk(s, a, to, face); void a.act('wave', 0.8);
}

/** Gems op de toonbank, en het voorwerp springt de rugzak in. Allebei blij. */
export async function buy(s: Stage, player: number, shop: Shop, item: ItemId, price: number, paid: () => void) {
  const { actors, group, hud, tl } = s.cast, a = actors[player], { x, y, z } = a.position, dx = Math.sin(shop.face), dz = Math.cos(shop.face), hand = new Vector3(x + dx * 0.4, y + 1.3, z + dz * 0.4), desk = new Vector3(x + dx * 1.7, y + 1.25, z + dz * 1.7);
  await Promise.all(Array.from({ length: Math.min(4, Math.ceil(price / 4)) }, async (_, i) => { await tl.wait(i * 0.06); await s.gem(hand, desk, 0.9, 0.3); audio.play('catch', i); }));
  paid(); audio.play('gold');
  const ware = shop.take(item);
  if (ware) {
    group.add(ware); const from = ware.position.clone(), bag = new Vector3(x - dx * 0.55, y + 1.2, z - dz * 0.55);
    // Eerst veert het op van zijn schoteltje, dan met een draai de tas in.
    await tl.tween(0.56, (t) => {
      const fly = seg(t, 0.28, 1); s.arc(ware.position, from, bag, 1.9, fly); ware.position.y += 0.5 * back(Math.min(1, t / 0.28)) * (1 - fly);
      ware.rotation.y = fly * 6.28; ware.scale.setScalar((1 + 0.25 * back(Math.min(1, t / 0.28))) * (1 - 0.6 * rush(fly)));
    }, linear);
    ware.removeFromParent();
  }
  hud.say(`De ${itemInfo(item).name} zit in de tas!`, a.def.color, 1800); audio.play('catch', 4); a.bump(6); a.mood = 'cheer';
  await tl.wait(0.45); a.mood = 'idle';
}

/** Terug naar het vakje, uitgezwaaid door de winkelier. */
export async function leave(s: Stage, player: number, shop: Shop) { shop.clear(); await walk(s, s.cast.actors[player], s.cast.seat(player), 0); }

/** Er valt niets te kopen. Met een volle tas blijft het bij zwaaien; wie te weinig gems heeft, krijgt er een paar toegeworpen. */
export async function wave(s: Stage, player: number, shop: Shop, gift: number) {
  const { actors, tl } = s.cast, a = actors[player], { group, keeper } = shop, { position: stall } = group;
  // Schuin naar de toonbank: dan zie je hem ook van opzij, en niet alleen zijn rugzak.
  void s.shoot(0.5, player, [a, { position: stall, tall: 3.4 }], 12); shop.show([]); void a.face(clamp(yaw(a.position, stall), -2.1, 2.1), 0.3);
  await tl.wait(0.55);
  if (gift) { keeper.emote('hart', 1.2); await s.gems(gift, group.localToWorld(s.p.copy(keeper.position).setY(keeper.position.y + 1.6)), a, 2); a.mood = 'cheer'; }
  else { a.mood = 'think'; a.emote('druppel', 1.1); }
  await tl.wait(0.5); shop.clear(); a.mood = 'idle'; void a.face(0, 0.3);
}
