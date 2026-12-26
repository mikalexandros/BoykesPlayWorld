import { Vector3 } from 'three';
import { audio } from '../../core/audio';
import { lerp } from '../../core/noise';
import { emotes } from '../../world/life/emotes';
import { hill, out, route, rush, seg, yaw, type Act } from './stage';

const SIZE = 1.75, FOOT = 0.4 * SIZE;

/** Knijpkrab: opgewonden als speelgoed, stormt over het pad op een achterwerk af, en laat pas vijf vakjes verder weer los. */
export const krab: Act = async (s, { player, target, blocked }) => {
  const { actors, engine, hud, name, spot, seat, reach, tl, world } = s.cast, me = actors[player], you = actors[target!], q = you.position, both = s.together(me.position, q);
  void s.shoot(0.4, player, both ? [me, you] : [me]);
  const crab = await s.pull(player, 'krab', SIZE, `${name(player)} stuurt de Knijpkrab op ${name(target!)} af`), p = crab.position;
  const [claw, left, right, key] = ['schaar', 'poten_l', 'poten_r', 'sleutel'].map((n) => crab.getObjectByName(n)!);
  /** Hoe hard zijn pootjes gaan, en hoe hij aan zijn slachtoffer bungelt. */
  let legs = 0, phase = 0, dust = 0, hanging = false;
  /** Een krab loopt opzij: schaar voorop, en als het even kan met zijn gezicht naar ons. */
  const head = (dx: number, dz: number) => { const side = dx < 0 ? -1 : 1; crab.scale.set(side * SIZE, SIZE, SIZE); crab.rotation.y = Math.atan2(-side * dz, side * dx); };
  const stop = s.each((dt, time) => {
    phase += dt * legs; left.rotation.y = Math.sin(phase) * 0.55; right.rotation.y = Math.sin(phase + 2) * 0.55; key.rotation.y += dt * legs * 0.35;
    if (hanging) {
      const a = you.rotation.y, dx = Math.sin(a), dz = Math.cos(a); head(dx, dz);
      crab.rotation.z = -0.5 + Math.sin(time * 19) * 0.28; p.set(q.x - dx * 1.2, q.y + 0.95 + Math.sin(time * 19 + 1) * 0.1, q.z - dz * 1.2);
    } else if (legs > 20 && (dust += dt) > 0.07) { dust = 0; s.puffs.burst(s.p.set(p.x, p.y - FOOT, p.z), { count: 1, size: 0.3, speed: 0.6, up: 0.9, life: 0.36, ring: 0.1 }); }
  });
  const run = async (way: readonly Vector3[], speed: number) => {
    for (const to of way) { const from = p.clone(), end = to.clone().setY(to.y + FOOT); head(end.x - from.x, end.z - from.z); await s.tween(Math.max(0.05, from.distanceTo(end) / speed), (t) => { s.above(p.lerpVectors(from, end, t), FOOT); p.y += Math.abs(Math.sin(phase * 0.5)) * 0.09; }); }
  };
  // De lucht in houden, opwinden, en neerzetten: zijn pootjes draaien al voor hij de grond raakt.
  const path = route(world.map.board.tiles, s.tile(me.position), s.tile(q)).map((t) => world.tilePos(t)), next = path[1] ?? q, dir = Math.sign(next.x - me.position.x) || 1, high = p.clone(), low = me.position.clone().add(s.p.set(dir * 1.15, FOOT, 0.55));
  legs = 34; audio.play('roll', 0.35); head(dir, 0);
  await s.tween(0.26, (t) => { p.copy(high); if (t < 0.45) p.x += Math.sin(t * 60) * 0.05; else s.arc(p, high, low, 0.35, rush(seg(t, 0.45, 1))); });
  s.puffs.burst(s.p.copy(low).setY(low.y - FOOT), { count: 6, size: 0.4, speed: 3.4 }); audio.play('land'); void engine.kick(1.5); audio.play('whoosh', 1);
  you.emote('noot', 1.2);
  /** Kant waarvan hij aan komt rennen; daar staat het achterwerk naartoe. */
  const before = path.length > 1 ? path[path.length - 2] : low, side = Math.sign(before.x - q.x) || 1, behind = q.clone().add(new Vector3(side * 1.55, 0, 0.2)), away = Math.atan2(-side, 0.42);
  void you.face(away, 0.25);
  if (both && path.length < 6) await run([...path.slice(1, -1), behind], 22);
  else if (both) { const from = p.clone(), to = behind.clone().setY(behind.y + FOOT); head(to.x - from.x, to.z - from.z); await s.tween(0.5, (t) => s.arc(p, from, to, 5, t)); audio.play('land'); }
  else {
    void run([next], 17);
    await s.wait(0.14); void s.shoot(0.45, target!, [you, { position: q.clone().add(new Vector3(side * 1.6, 0, 0)), tall: 1.4 }]);
    await s.wait(0.16); p.copy(before).setY(before.y + FOOT); await run([behind], 11);
  }
  // Stil. Schaar open, blik naar de camera... en hap.
  legs = 5; head(-side, 0); crab.rotation.y = side * -0.3;
  await s.tween(0.24, (t) => { const k = out(seg(t, 0, 0.6)); claw.rotation.z = 0.85 * k; crab.rotation.z = side * -0.16 * k; p.x = behind.x + side * 0.18 * k; });
  const back0 = p.clone();
  await s.tween(0.08, (t) => { p.lerpVectors(back0, behind, t).setY(back0.y + 0.18 * t); p.x -= side * 0.42 * t; claw.rotation.z = lerp(0.85, -0.08, rush(t)); });
  audio.play('bonk'); audio.play('smack', 2);
  if (blocked) {
    // De bel deukt in, knapt, en de krab ligt op zijn rug.
    const bubble = s.bubbles[target!], from = p.clone(), to = behind.clone().add(new Vector3(side * 1.5, FOOT * 0.8, 0.3)); hud.say(`De zeepbel redt ${name(target!)}!`, '#8fc3ed', 1800); bubble.poke(1.8);
    await s.wait(0.1);
    bubble.pop(s); void you.face(0, 0.3); you.mood = 'cheer'; legs = 26; claw.rotation.z = 0.5;
    await s.tween(0.42, (t) => { s.arc(p, from, to, 1.7, t); crab.rotation.z = side * out(t) * -Math.PI * (s.calm ? 0 : 3); });
    audio.play('land'); s.puffs.burst(s.p.copy(to).setY(to.y - FOOT), { count: 6, size: 0.38 }); emotes.show('druppel', crab, 1, 1);
    await s.tween(0.45, (t) => { legs = 26 * (1 - t); crab.rotation.z = side * -Math.PI * 3 + Math.sin(t * 22) * 0.18 * (1 - t); });
    stop(); s.poof(crab); you.mood = 'idle';
    return;
  }
  s.hit(new Vector3(q.x + side * 0.75, q.y + 1.05, q.z + 0.5), 1.1, 4); you.bump(7); you.mood = 'scared'; you.emote('uitroep', 0.8); legs = 40;
  await s.wait(0.07);
  hanging = true; audio.play('jump', 4); audio.play('gasp', 0.5);

  return async (e) => {
    if (e.type !== 'chased') return;
    const way = e.path.map((to) => world.tilePos(to));
    await you.leap(tl, { height: 2, crouch: 0.02, air: 0.38 * s.pace, yaw: way[0] ? yaw(q, way[0]) : away });
    you.carry = true; you.gait = 'run'; audio.play('slip');
    void s.shoot(0.3, target!, [you], 11.5);
    for (const [i, to] of e.path.entries()) {
      const from = q.clone(), end = spot(target!, to), turn0 = you.rotation.y, turn = yaw(from, end) - turn0, by = Math.atan2(Math.sin(turn), Math.cos(turn));
      await s.tween(0.15, (t) => { s.above(q.lerpVectors(from, end, t), 0.03); you.rotation.y = turn0 + by * Math.min(1, t * 2.5); });
      reach(target!, to); audio.play('hop', i % 6); s.puffs.burst(s.p.copy(end).setY(end.y), { count: 3, size: 0.34, speed: 1.6 });
    }
    q.copy(seat(target!)); you.carry = false; you.gait = 'none'; you.mood = 'sad'; hanging = false; claw.rotation.z = 0.7; void me.act('clap', 1.2);
    // Losgelaten. Nog even zwaaien, en weg is hij.
    const out0 = p.clone(), way1 = Math.sign(out0.x - q.x) || 1, down = q.clone().add(new Vector3(way1 * 1.75, FOOT, 0.55)); legs = 8; audio.play('pop', 1);
    await s.tween(0.18, (t) => { s.arc(p, out0, down, 0.7, t); crab.rotation.z *= 1 - t; }); head(-way1, 0); crab.rotation.y = way1 * -0.35;
    await s.tween(0.34, (t) => { claw.rotation.z = 0.25 + 0.6 * Math.abs(Math.sin(t * 6.28)); crab.rotation.z = Math.sin(t * 6.28) * 0.16; p.y = down.y + hill((t * 2) % 1) * 0.22; });
    you.mood = 'idle'; head(way1, 0); legs = 40;
    void s.tween(0.3, (t) => { p.set(down.x + way1 * 3 * t * t, down.y, down.z); }).then(() => { stop(); s.poof(crab); });
  };
};
