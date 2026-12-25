import { Group, Vector3, type Object3D } from 'three';
import type { Actor } from '../../characters/Actor';
import { audio } from '../../core/audio';
import { lerp } from '../../core/noise';
import { goods } from '../../world/goods';
import { back, hill, out, rush, seg, type Act, type Event, type Stage } from './stage';

const SIZE = 2, OVER = 3.55, WATER = 0x81bbea, SOOT = 0x5c6e7c;

/** Donderwolk die boven iemand blijft hangen: hij sjokt achter hem aan, dobbert, en moppert af en toe met zijn bliksem. */
export class Cloud extends Group {
  /** Zolang een filmpje hem gebruikt, zegt dat waar hij is. */
  loose = false;
  readonly model: Object3D = goods('wolk'); readonly bolt = this.model.getObjectByName('bliksem')!;
  private to = new Vector3();
  constructor(private actor: Actor) { super(); this.model.getObjectByName('label')!.visible = false; this.model.scale.setScalar(SIZE); this.add(this.model); this.visible = false; }

  /** Plek boven zijn slachtoffer. */
  home(to: Vector3) { const { x, y, z } = this.actor.position; return to.set(x, y + OVER, z - 0.1); }
  hang() { this.visible = true; this.loose = false; this.home(this.position); this.scale.setScalar(1); this.rotation.set(0, 0, 0); }

  update(dt: number, time: number) {
    if (!this.visible || this.loose) return;
    this.position.lerp(this.home(this.to), 1 - Math.exp(-dt * 7));
    const grumble = Math.max(0, Math.sin(time * 1.1) - 0.93) * 14;
    this.model.position.y = Math.sin(time * 1.7) * 0.09; this.model.rotation.z = Math.sin(time * 0.9) * 0.05 + Math.sin(time * 60) * 0.03 * grumble; this.bolt.scale.setScalar(1 + 0.3 * grumble);
  }
}

/** Regen onder de wolk: korte strepen recht omlaag, en spetters waar ze neerkomen. */
const rain = (s: Stage, cloud: Cloud, ground: number) => {
  const at = new Vector3(), v = new Vector3(); let due = 0;
  return s.each((dt) => {
    for (due += dt * 130; due > 1; due--) {
      const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * 0.85; at.set(cloud.position.x + Math.cos(a) * r, cloud.position.y - 0.5, cloud.position.z + Math.sin(a) * r * 0.7);
      s.drops.let(at, v.set(0, -11, 0), 0.1, (at.y - ground) / 12, WATER, 5);
      if (Math.random() < 0.3) s.drops.let(at.setY(ground + 0.05), v.set(Math.cos(a) * 1.6, 2.4, Math.sin(a) * 1.6), 0.07, 0.24, WATER);
    }
  });
};

/** Donderwolk: puft zich op tot hij kwaad genoeg is, drijft naar zijn slachtoffer en blijft daar hangen. */
export const wolk: Act = async (s, { player, target, blocked }) => {
  const { actors, engine, hud, name } = s.cast, me = actors[player], you = actors[target!], cloud = s.clouds[target!], both = s.together(me.position, you.position), side = Math.sign(me.position.x - you.position.x) || 1;
  void s.shoot(0.4, player, both ? [me, { position: you.position, tall: 4.6 }] : [me]);
  const puff = await s.pull(player, 'wolk', 1.25, `${name(player)} stuurt een Donderwolk naar ${name(target!)}`);
  cloud.hang(); cloud.loose = true; cloud.position.copy(puff.position); cloud.scale.setScalar(1.25 / SIZE); puff.removeFromParent();
  // Drie hijgen lucht, en hij is twee keer zo groot en drie keer zo boos.
  audio.play('roll', 0.5); me.mood = 'clap';
  await s.tween(0.34, (t) => { cloud.scale.setScalar(lerp(1.25 / SIZE, 1, t) * (1 + 0.1 * Math.abs(Math.sin(t * 9.4)))); cloud.position.y = puff.position.y + 0.45 * t; cloud.rotation.z = Math.sin(t * 40) * 0.05; });
  const from = cloud.position.clone(), home = cloud.home(new Vector3()), away = both ? from : from.clone().add(s.p.set(-side * 9, 3, 0)), near = both ? from : home.clone().add(s.p.set(side * 9, 2.5, 0));
  if (!both) { await s.tween(0.26, (t) => { cloud.position.lerpVectors(from, away, t * t); cloud.rotation.z = side * 0.25 * t; }); void s.shoot(0.5, target!, [you, { position: you.position, tall: 4.6 }]); }
  me.mood = 'idle'; audio.play('whoosh', 0);
  await s.tween(both ? 0.5 : 0.55, (t) => { const k = back(t); cloud.position.lerpVectors(near, home, k); if (both) cloud.position.y += hill(t) * 0.8; cloud.rotation.z = side * 0.3 * (1 - t) - side * 0.12 * hill(t); you.watch(cloud.position); });
  if (blocked) {
    const bubble = s.bubbles[target!], top = new Vector3(home.x, you.position.y + 3.35, home.z);
    // Hij ploft op de bel, die knapt, en van al dat sop moet hij niezen.
    await s.tween(0.2, (t) => { cloud.position.lerpVectors(home, top, rush(t)); });
    hud.say(`De zeepbel redt ${name(target!)}!`, '#8fc3ed', 1800); bubble.poke(1.6); audio.play('bonk');
    await s.tween(0.16, (t) => { cloud.scale.set(1 + 0.25 * hill(t), 1 - 0.3 * hill(t), 1 + 0.25 * hill(t)); });
    bubble.pop(s); you.mood = 'cheer';
    await s.tween(0.34, (t) => { cloud.scale.setScalar(1 + 0.3 * out(t)); cloud.position.y = top.y + 0.9 * out(t); cloud.rotation.z = Math.sin(t * 50) * 0.05 * t; });
    audio.play('splash'); s.puffs.burst(cloud.position, { count: 9, size: 0.45, speed: 6, up: 0.4, life: 0.55 }); s.drops.splash(cloud.position, { count: 12, color: WATER, speed: 5, up: 2.5 }); engine.kick(-2);
    const start = cloud.position.clone();
    await s.tween(0.45, (t) => { cloud.position.copy(start).add(s.p.set(side * 9 * t, 4.5 * t * t + hill(t), -2 * t)); cloud.rotation.z = -side * t * 9; cloud.scale.setScalar(1.3 * (1 - t)); });
    cloud.visible = false; you.watch(null); you.mood = 'idle';
    return;
  }
  // Even dreigen, zodat niemand vergeet dat hij er hangt.
  you.mood = 'scared'; you.bump(3); audio.play('roll', 0.4);
  await s.tween(0.5, (t) => { const k = hill(seg(t, 0, 0.6)); cloud.bolt.scale.setScalar(1 + 0.8 * k); cloud.position.copy(home).setX(home.x + Math.sin(t * 44) * 0.07 * (1 - t)); });
  cloud.bolt.scale.setScalar(1); cloud.hang(); you.watch(null); you.mood = 'idle';
};

/** Regen, één bliksem, en wie eronder staat schudt zich droog. De wolk is zijn boosheid kwijt en huppelt weg. */
export async function skipped(s: Stage, { player }: Event<'skipped'>) {
  const { actors, hud, name, tl } = s.cast, a = actors[player], cloud = s.clouds[player], ground = a.position.y;
  await s.shoot(0.5, player, [a, { position: a.position, tall: 4.6 }]);
  hud.say(`${name(player)} is kletsnat en slaat een beurt over`, '#9fcbef', 2600); audio.play('splash'); a.mood = 'scared';
  const dry = rain(s, cloud, ground); cloud.loose = true; const home = cloud.position.clone();
  await s.tween(0.62, (t) => { cloud.position.setX(home.x + Math.sin(t * 30) * 0.04); cloud.scale.set(1 + 0.1 * t, 1 - 0.1 * t, 1 + 0.1 * t); });
  // Boven even omhoog, en dan raak.
  await s.tween(0.12, (t) => { cloud.position.y = home.y + 0.35 * out(t); cloud.scale.set(0.9, 1.15, 0.9); });
  audio.play('firework', 0.2); cloud.bolt.scale.set(1.9, 2.9, 1.9); cloud.position.y = home.y - 0.15; cloud.scale.set(1.2, 0.8, 1.2); a.mood = 'slip'; a.bump(8);
  s.hit(s.p.set(a.position.x, ground + 2.3, a.position.z + 0.5), 1.5, 4); s.puffs.burst(s.p.setY(ground + 1.6), { count: 7, size: 0.5, speed: 1.6, up: 2.2, life: 0.8, drag: 1.2, color: SOOT });
  void a.leap(tl, { height: 0.9, crouch: 0.02, air: 0.36 });
  await s.tween(0.26, (t) => { cloud.bolt.scale.set(1.9 - 0.9 * t, 2.9 * (1 - rush(t)) + 0.01, 1.9 - 0.9 * t); });
  dry(); cloud.bolt.visible = false;
  void s.tween(0.7, (t) => { const k = seg(t, 0.1, 1); cloud.position.set(home.x + 3.2 * k * k, home.y + Math.abs(Math.sin(k * 6.28)) * 0.7 * (1 - k) + 3 * k * k, home.z - 2 * k); cloud.rotation.z = Math.sin(k * 12.5) * 0.18; cloud.scale.setScalar(1 - 0.75 * k * k); }).then(() => { s.puffs.burst(cloud.position, { count: 5, size: 0.35 }); cloud.visible = false; cloud.bolt.visible = true; cloud.bolt.scale.setScalar(1); });
  await s.wait(0.16);
  // Hondendroog: van links naar rechts, en alles vliegt eraf.
  a.mood = 'idle'; const yaw0 = a.rotation.y;
  audio.play('slip'); s.drops.splash(s.p.set(a.position.x, ground + 1.3, a.position.z), { count: 16, color: WATER, size: 0.1, speed: 5.5, up: 3, ring: 0.6 });
  await s.tween(0.42, (t) => { if (!s.calm) a.rotation.y = yaw0 + Math.sin(t * 25) * 0.75 * (1 - t); });
  a.rotation.y = yaw0;
  await s.wait(0.16);
}
