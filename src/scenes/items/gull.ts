import { Mesh, Vector3, type Object3D } from 'three';
import { audio } from '../../core/audio';
import { lerp } from '../../core/noise';
import { gemCount, itemInfo } from '../../game/items';
import { TOY } from '../../world/goods/toy';
import { foam } from './props';
import { back, hill, inOut, out, rush, yaw, type Act } from './stage';

const SIZE = 1.9;

/** Brutale meeuw: duikt op een rugzak, trekt tot er iets loslaat, lacht erom en brengt de buit naar zijn baas. */
export const meeuw: Act = async (s, { player, target, blocked }) => {
  const { actors, hud, name, pay, tl } = s.cast, me = actors[player], you = actors[target!], q = you.position, both = s.together(me.position, q), side = Math.sign(me.position.x - q.x) || 1;
  void s.shoot(0.4, player, both ? [me, you] : [me], 11);
  const gull = await s.pull(player, 'meeuw', SIZE, `${name(player)} stuurt de Brutale meeuw naar ${name(target!)}`), p = gull.position, [l, r, sack] = ['vleugel_l', 'vleugel_r', 'buit'].map((n) => gull.getObjectByName(n)!);
  let flap = 26, wide = 0.85, phase = 0, loot: Object3D | null = null;
  const stop = s.each((dt) => { phase += dt * flap; const w = Math.sin(phase) * wide + 0.25; l.rotation.z = -w; r.rotation.z = w; loot?.position.set(p.x, p.y - 1.25, p.z + 0.3); });
  /** Vliegt van `a` naar `b` met de snavel vooruit: eerst voorover, en aan het eind remmend achterover. */
  const fly = (a: Vector3, b: Vector3, height: number, seconds: number, easing = inOut) => { const turn = yaw(a, b); return s.tween(seconds, (t) => { s.arc(p, a, b, height, easing(t)); gull.rotation.set(0.5 - 0.7 * t, turn, 0); }); };
  const squash = (t: number, k: number) => gull.scale.set(SIZE * (1 + k * hill(t)), SIZE * (1 - k * hill(t)), SIZE);
  // Groeten, afzetten, weg.
  await s.tween(0.2, (t) => squash(t, 0.17));
  audio.play('chirp', 9); void you.face(Math.atan2(-side, 0.42), 0.3); you.emote('noot', 1.1);
  /** De rugzak, waar de meeuw hangt terwijl hij eraan trekt, en waar hij vandaan duikt. */
  const bag = q.clone().add(new Vector3(side * 0.6, 1.35, 0)), grip = bag.clone().add(new Vector3(side * 0.95, 0.75, 0.35)), from = p.clone(), top = grip.clone().add(new Vector3(side * 5.5, 5, -1.5)), face = -side * 1.15;
  if (both) { top.lerp(from, 0.5).setY(Math.max(from.y, grip.y) + 3); await fly(from, top, 0.6, 0.4); }
  else { void fly(from, from.clone().add(new Vector3(-side * 9, 3.5, 0)), 1, 0.42, rush); await s.wait(0.22); void s.shoot(0.5, target!, [you, { position: grip, tall: 1.6 }], 11); await s.wait(0.2); }
  wide = 0.35; audio.play('slip');
  if (blocked) {
    const bubble = s.bubbles[target!];
    await fly(top, q.clone().add(new Vector3(side * 1.75, 2.3, 0.3)), -1, 0.34, rush);
    hud.say(`De zeepbel redt ${name(target!)}!`, '#7db8ff', 1800); audio.play('bonk'); bubble.poke(1.8);
    await s.tween(0.12, (t) => squash(t, 0.25));
    // Een snavel vol sop: proesten, hoofd schudden, en beledigd vertrekken.
    bubble.pop(s); you.mood = 'cheer'; void you.face(0, 0.3);
    const suds = new Mesh(foam(), TOY), at = p.clone(); suds.position.set(0, 0.08, 0.36); suds.scale.setScalar(0.62); gull.add(suds); wide = 0.8;
    await s.tween(0.5, (t) => { p.set(at.x + side * 0.9 * out(t), at.y + 0.5 * out(t), at.z + 0.3); gull.rotation.set(0.1, lerp(face, 0, out(t)) + Math.sin(t * 34) * 0.4 * (1 - t), 0); });
    audio.play('splash'); s.drops.splash(s.p.copy(p).setZ(p.z + 0.8), { count: 8, color: 0xf4fbff, size: 0.14, speed: 3, up: 2 }); flap = 34;
    await fly(p.clone(), p.clone().add(new Vector3(side * 9, 5, -2)), 0, 0.42, rush);
    stop(); gull.removeFromParent(); you.mood = 'idle';
    return;
  }
  await fly(top, grip, -1.2, 0.36, rush);

  return async (e) => {
    if (e.type !== 'robbed') return;
    // Beet! Trekken, trekken... en dan schiet het los.
    audio.play('punch', 1); you.mood = 'scared'; you.bump(4); you.emote('uitroep', 0.7); flap = 44; wide = 0.7;
    const beet = p.clone();
    await s.tween(0.42, (t) => { const k = out(t), jerk = Math.sin(t * 38) * 0.12; p.set(beet.x + side * (0.35 * k + jerk), beet.y + 0.35 * k + jerk, beet.z); gull.rotation.set(-0.35, face, side * jerk); you.rotation.z = -side * (0.16 * k + jerk * 0.4); });
    you.rotation.z = 0; s.hit(bag, 1.2, 4); audio.play('pop', 2); pay(target!, -e.gems, null, e.item);
    hud.say(e.item ? `Gepikt! De ${itemInfo(e.item).name} van ${name(target!)}` : e.gems ? `Gepikt! ${gemCount(e.gems)} van ${name(target!)}` : `Bij ${name(target!)} valt niets te halen`, '#7db8ff', 2200);
    if (e.item) loot = s.prop(e.item, 1.15); else if (e.gems) sack.scale.setScalar(1.7);
    void you.leap(tl, { height: 0.7, crouch: 0.02, air: 0.4, spin: s.calm ? 0 : side, yaw: 0 }).then(() => { you.mood = 'sad'; });
    const loose = p.clone(), laugh = loose.clone().add(new Vector3(side * 0.7, 1.5, 0.2)); flap = 26;
    await s.tween(0.5, (t) => { p.lerpVectors(loose, laugh, back(Math.min(1, t * 1.6))); gull.rotation.set(-0.15, lerp(face, 0.1, out(t)), Math.sin(t * 38) * 0.16); });
    audio.play('chirp', 9); me.mood = 'ready';
    const goal = me.position.clone().add(new Vector3(-side * 1.2, 3.1, 0.3));
    if (both) await fly(laugh, goal, 1.2, 0.5);
    else {
      await fly(laugh, laugh.clone().add(new Vector3(side * 9, 4, -1)), 0, 0.3, rush); you.mood = 'idle';
      void s.shoot(0.45, player, [me, { position: goal, tall: 1 }], 11); await s.wait(0.2); await fly(goal.clone().add(new Vector3(-side * 8, 4, 0)), goal, -0.8, 0.4, out);
    }
    // Alsjeblieft, baas.
    const gift = loot as Object3D | null, drop = p.clone().setY(p.y - 1.25), into = me.position.clone().add(new Vector3(-0.1, 1.5, -0.35)), sky = goal.clone().add(new Vector3(-side * 7, 6, -2)); loot = null;
    void s.tween(0.7, (t) => { p.lerpVectors(goal, sky, rush(t)); gull.rotation.set(-0.4, -side * 1.2, 0); }).then(() => { stop(); gull.removeFromParent(); });
    if (gift) { await s.tween(0.34, (t) => { s.arc(gift.position, drop, into, 0.7, t); gift.rotation.y = t * 8; gift.scale.setScalar(1.15 * (1 - 0.65 * rush(t))); }); gift.removeFromParent(); }
    else if (e.gems) { sack.scale.setScalar(1); await s.gems(Math.min(e.gems, 6), drop, me, 0.8); }
    pay(player, e.gems, e.item); you.mood = 'idle';
    if (e.item || e.gems) { audio.play('gold'); me.bump(4); me.mood = 'cheer'; } else me.mood = 'think';
    await s.wait(0.42); me.mood = 'idle';
  };
};
