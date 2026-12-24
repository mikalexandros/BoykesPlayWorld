import { Vector3 } from 'three';
import type { Actor } from '../../characters/Actor';
import { audio } from '../../core/audio';
import type { ItemId } from '../../game/items';
import type { Shop } from '../../world/shops';
import { back, linear, rush, type Stage } from './stage';

/** Loopt over de grond naar een plek en draait zich daar naar `turn`. Ligt er water of een afgrond tussen, dan is het een sprong. */
async function walk(s: Stage, a: Actor, to: Vector3, turn: number) {
  const { tl, world: { terrain } } = s.cast, from = a.position.clone(), way = Math.atan2(to.x - from.x, to.z - from.z), yaw0 = a.rotation.y, by = Math.atan2(Math.sin(way - yaw0), Math.cos(way - yaw0));
  const gap = [0.3, 0.5, 0.7].some((k) => { const { x, y, z } = s.p.lerpVectors(from, to, k); return y - terrain.height(x, z) > 0.9; });
  if (gap) await a.leap(tl, { to, height: 1.1, air: 0.5, yaw: way });
  else {
    a.gait = 'run';
    await tl.tween(Math.max(0.36, from.distanceTo(to) / 7.5), (t) => { s.above(a.position.lerpVectors(from, to, t), 0.03); a.rotation.y = yaw0 + by * Math.min(1, t * 3); }, linear);
    a.gait = 'none';
  }
  a.position.copy(to); void a.face(turn, 0.22);
}

const voice = { kokko: 0, krab: 1, pinguin: 2, zeehond: 3, zaadje: 4, slak: 5, schaap: 6, mol: 7, vonk: 8, toekan: 9 } as const;
/** De winkelier merkt zijn klant op. */
function greet({ keeper }: Shop, a: Actor) { keeper.watch = a.position; keeper.act = 'wave'; keeper.hop(0.4); audio.play('chirp', voice[keeper.species]); }

/** Naar de toonbank: de winkelier zwaait al voor je er bent. */
export async function arrive(s: Stage, player: number, shop: Shop) {
  const a = s.cast.actors[player]; greet(shop, a);
  await walk(s, a, shop.door, Math.PI);
  shop.keeper.act = 'idle';
}

/** Gems op de toonbank, het voorwerp met een boog de rugzak in, en allebei blij. */
export async function buy(s: Stage, player: number, shop: Shop, item: ItemId, price: number, paid: () => void) {
  const { actors, group, tl } = s.cast, a = actors[player], { keeper } = shop, model = shop.take(item), hand = a.position.clone().add(new Vector3(0, 1.4, -0.4)), desk = keeper.position.clone().setY(shop.door.y + 1.5);
  void Promise.all(Array.from({ length: Math.min(4, Math.ceil(price / 5)) }, (_, i) => toss(s, hand, desk, i))).then(() => { keeper.hop(0.5); audio.play('chirp', voice[keeper.species]); });
  await tl.wait(0.26); paid(); audio.play('gold');
  if (model) {
    group.add(model); const from = model.position.clone(), size = model.scale.x, bag = a.position.clone().add(new Vector3(0, 1.35, 0.5));
    await tl.tween(0.5, (t) => { s.arc(model.position, from, bag, 2.1, t); model.rotation.y = t * 9; model.scale.setScalar(size * (t < 0.3 ? 1 + 0.35 * back(t / 0.3) : 1.35 * (1 - 0.6 * rush((t - 0.3) / 0.7)))); }, linear);
    model.removeFromParent();
  }
  a.bump(6); audio.play('catch', 2); keeper.act = 'clap'; a.mood = 'cheer'; s.puffs.burst(s.p.copy(a.position).setY(a.position.y + 1.3), { count: 4, size: 0.22, speed: 1.6 });
  await tl.wait(0.4); a.mood = 'idle'; keeper.act = 'idle';
}
async function toss(s: Stage, from: Vector3, to: Vector3, i: number) { await s.cast.tl.wait(i * 0.07); await s.gem(from, to, 0.9, 0.34); }

/** Terug naar het vakje, uitgezwaaid door de winkelier. */
export async function leave(s: Stage, player: number, shop: Shop) {
  const a = s.cast.actors[player], { keeper } = shop; keeper.act = 'wave';
  await walk(s, a, s.cast.seat(player), 0);
  keeper.act = 'idle'; keeper.watch = null;
}

/** Er valt niets te kopen. Met een volle tas zwaait de winkelier alleen; wie te weinig gems heeft, krijgt er een paar toegeworpen. */
export async function wave(s: Stage, player: number, shop: Shop, gift: number) {
  const { actors, tl } = s.cast, a = actors[player], { keeper } = shop;
  void s.shoot(0.45, player, [a, { position: shop.door, tall: 2.6 }], 13); greet(shop, a); void a.face(Math.atan2(shop.door.x - a.position.x, shop.door.z - a.position.z), 0.3);
  await tl.wait(0.45);
  if (gift) { keeper.emote('hart'); await s.gems(gift, keeper.position.clone().setY(keeper.position.y + 1.6), a, 2.2); a.mood = 'cheer'; } else { a.mood = 'think'; a.emote('druppel', 1.1); }
  await tl.wait(0.55); a.mood = 'idle'; keeper.act = 'idle'; keeper.watch = null; void a.face(0, 0.3);
}
