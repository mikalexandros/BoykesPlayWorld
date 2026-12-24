import { Vector3 } from 'three';
import { audio } from '../../core/audio';
import { back, hill, inOut, out, rush, seg, yaw, type Act } from './stage';

const SIZE = 1.7;

/** Duelhandschoen: zoekt een tegenstander, kletst voor zijn voeten neer en wijst: jij! */
export const duel: Act = async (s, { player, target }) => {
  const { actors, name } = s.cast, me = actors[player], you = actors[target!], q = you.position, both = s.together(me.position, q), side = Math.sign(me.position.x - q.x) || 1;
  void s.shoot(0.4, player, both ? [me, you] : [me], 11);
  const glove = await s.pull(player, 'duel', SIZE, `${name(player)} daagt ${name(target!)} uit!`), p = glove.position, high = p.clone();
  // De vinger gaat het rijtje af en blijft bij één speler hangen.
  me.mood = 'ready'; audio.play('roll', 0.3);
  const aim = yaw(me.position, q) - Math.PI / 2;
  if (s.first) await s.tween(0.36, (t) => { glove.rotation.y = Math.sin(t * 9) * 0.9 * (1 - t); });
  await s.tween(0.16, (t) => { glove.rotation.y = aim * out(t) * (both ? 1 : 0.6); p.x = high.x + side * 0.5 * out(t); glove.rotation.z = side * 0.2 * out(t); });
  audio.play('whoosh', 1);
  /** Voor zijn voeten, aan de kant van de uitdager. */
  const spot = q.clone().add(new Vector3(side * 1.25, 0.42, 1)), from = p.clone();
  void you.face(yaw(q, spot) * 0.7, 0.3); you.emote('vraag', 0.7);
  const fling = (a: Vector3, b: Vector3, height: number, seconds: number) => s.tween(seconds, (t) => { s.arc(p, a, b, height, t); glove.rotation.set(-t * 6.2832 * (s.calm ? 0 : 2) - 1.35 * seg(t, 0.6, 1), 0, 0); });
  if (both) await fling(from, spot, 3, 0.42);
  else {
    const off = from.clone().add(new Vector3(-side * 9, 3, 0)); void s.tween(0.3, (t) => { p.lerpVectors(from, off, rush(t)); }); await s.wait(0.18);
    void s.shoot(0.5, target!, [you, { position: spot, tall: 1.5 }], 11); await s.wait(0.24); await fling(spot.clone().add(new Vector3(side * 8, 5, -1)), spot, 1, 0.36);
  }
  // Pats, plat op de grond. Dan veert hij overeind en wijst.
  audio.play('bonk'); audio.play('punch', 1); s.hit(s.p.copy(spot).setY(spot.y + 0.2), 1.1, 3); s.puffs.burst(s.p.setY(q.y), { count: 8, size: 0.42, speed: 4.4 }); you.bump(5); you.mood = 'scared'; you.emote('uitroep', 0.8);
  glove.rotation.set(-1.4, 0, 0); p.y = q.y + 0.4;
  await s.tween(0.2, (t) => { glove.scale.set(SIZE * (1 + 0.3 * (1 - t)), SIZE * (1 + 0.25 * (1 - t)), SIZE * (0.55 + 0.45 * t)); });
  const point = yaw(p, q) - Math.PI / 2;
  await s.tween(0.3, (t) => { const k = back(t); glove.rotation.set(-1.4 * (1 - k), point * k, 0.25 * k); p.y = q.y + 0.4 + 0.95 * k; });
  you.mood = 'ready'; audio.play('turn');
  await s.tween(0.42, (t) => { const poke = hill((t * 2) % 1); p.x = spot.x - side * 0.22 * poke; glove.rotation.z = 0.25 + 0.12 * poke; });
  const at = p.clone(); await s.tween(0.16, (t) => { glove.scale.setScalar(SIZE * (1 - 0.7 * inOut(t))); p.y = at.y + 0.3 * t; }); s.poof(glove);
};
