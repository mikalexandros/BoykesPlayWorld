import { Mesh, Quaternion, Vector3, type Group, type Object3D, type PerspectiveCamera } from 'three';
import type { Actor } from '../../characters/Actor';
import { audio } from '../../core/audio';
import type { Engine, Pose } from '../../core/Engine';
import { clamp, lerp } from '../../core/noise';
import { reducedMotion } from '../../core/settings';
import { ease, type Timeline } from '../../core/tween';
import type { ItemId } from '../../game/items';
import type { GameEvent } from '../../game/match';
import type { Hud } from '../../ui/hud';
import { gemModel, goods } from '../../world/goods';
import { TOY } from '../../world/goods/toy';
import { Puffs } from '../../world/stationPuffs';
import type { World } from '../../world/World';
import type { Particles } from '../Particles';
import type { Wheel } from '../Wheel';
import type { Bubble } from './bubble';
import type { Trap } from './caramel';
import type { Cloud } from './cloud';
import { burst, Drops } from './props';

export type Event<K extends GameEvent['type']> = Extract<GameEvent, { type: K }>;
/** Speelt het begin van een streek en geeft terug hoe het verder gaat zodra de regels vertellen wat er gebeurde. */
export type Act = (s: Stage, e: Event<'used'>) => Promise<Sequel | void>;
export type Sequel = (e: Event<'chased' | 'robbed' | 'swapped' | 'step'>) => Promise<void>;

/** Wat de voorwerpen van de wedstrijd nodig hebben om hun kunstje te doen. */
export interface Cast {
  engine: Engine; tl: Timeline; world: World; actors: Actor[]; hud: Hud; fx: Particles; group: Group; wheel: Wheel;
  name(player: number): string;
  /** Eigen plek van een speler op het vakje waar hij volgens de regels staat. */
  seat(player: number): Vector3;
  /** Waar hij neerkomt op vakje `tile`; wie daar al staat, maakt meteen ruimte. */
  spot(player: number, tile: number): Vector3;
  /** De kaartjes tonen deze speler op vakje `tile`. */
  reach(player: number, tile: number): void;
  /** Boekt gems bij of af en werkt de tas bij. */
  pay(player: number, gems: number, add?: ItemId | null, drop?: ItemId | null): void;
  /** Vliegt naar een eigen camerastand, met het licht rond `player`; zonder stand terug naar wie aan de beurt is. */
  shoot(seconds: number, shot?: () => Pose, player?: number): Promise<boolean>;
}

/** Iets dat in beeld moet blijven: alles tussen `position` en `tall` daarboven. */
export interface Subject { readonly position: Vector3; tall?: number }
/** De kijkrichting van het spel. Alleen daarlangs staat er gegarandeerd niets tussen de camera en het pad. */
const SIN = 11.5 / Math.hypot(11.5, 16.5), COS = 16.5 / Math.hypot(11.5, 16.5), HERO = 2.7;

/**
 * Camerastand in de kijkrichting van het spel, zo dichtbij dat iedereen nog net vrij in beeld staat: onder het bericht, en op een breed
 * scherm rechts van de spelerskaarten. Dichterbij dan `near` komt hij niet.
 */
export function frame(camera: PerspectiveCamera, who: readonly Subject[], near: number): () => Pose {
  const pose: Pose = { pos: new Vector3(), look: new Vector3() };
  return () => {
    const tan = Math.tan(camera.fov * Math.PI / 360), wide = tan * camera.aspect, tall = camera.aspect < 1.15, [l, r, b, t] = tall ? [-0.8, 0.8, -0.62, 0.4] : [-0.5, 0.8, -0.74, 0.62];
    // Per rand van het vrije deel: hoever de camera hoogstens opzij mag, op afstand nul; daaruit volgt hoe ver hij achteruit moet.
    let x0 = -1e9, x1 = 1e9, y0 = -1e9, y1 = 1e9, deep = 0;
    for (const { position: p, tall: up = HERO } of who) for (const h of [-0.2, up]) {
      const y = (p.y + h) * COS - p.z * SIN, z = -(p.y + h) * SIN - p.z * COS; deep += z / who.length / 2;
      x0 = Math.max(x0, p.x + 0.9 - r * wide * z); x1 = Math.min(x1, p.x - 0.9 - l * wide * z); y0 = Math.max(y0, y - t * tan * z); y1 = Math.min(y1, y - b * tan * z);
    }
    const z = Math.min(deep - near, (x1 - x0) / ((r - l) * wide), (y1 - y0) / ((t - b) * tan)), x = (x0 + x1 + (r + l) * wide * z) / 2, y = (y0 + y1 + (t + b) * tan * z) / 2, far = deep - z;
    pose.pos.set(x, y * COS - z * SIN, -y * SIN - z * COS); pose.look.set(x, y * COS - (z + far) * SIN, -y * SIN - (z + far) * COS);
    return pose;
  };
}

/** Een stukje van 0 tot 1 binnen een beweging, zodat er in één keer van alles na elkaar kan beginnen. */
export const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
export const { linear, out, back, inOut } = ease;
/** Traag weg en steeds sneller: vallen, wegschieten, toeslaan. */
export const rush = (t: number) => t * t * t;
/** Een heuvel: omhoog en weer terug naar nul. */
export const hill = (t: number) => 4 * t * (1 - t);
/** Richting over de grond. */
export const yaw = (from: Vector3, to: Vector3) => Math.atan2(to.x - from.x, to.z - from.z);

/** Kortste weg over het pad tussen twee vakjes, heen of terug. */
export function route(tiles: World['map']['board']['tiles'], from: number, to: number): number[] {
  const on = new Map([[to, to]]), queue = [to], path = [from];
  for (const at of queue) for (const n of [...tiles[at].next, ...tiles[at].prev]) if (!on.has(n)) { on.set(n, at); queue.push(n); }
  while (path.at(-1) !== to) path.push(on.get(path.at(-1)!)!);
  return path;
}

type Loop = (dt: number, time: number) => void;
const FRONT = new Vector3(0, 0, 1), TILT = new Quaternion();

/** Het toneel voor de voorwerpen: tijd, camera, rekwisieten en alles wat spat, plus de paar gebaren die elk filmpje gebruikt. */
export class Stage {
  readonly drops = new Drops(); readonly puffs = new Puffs(48, 2);
  /** Karamel op het pad, per vakje. */
  readonly traps = new Map<number, Trap>();
  /** De eerste keer in een race mag een voorwerp uitpakken; daarna gaat alles vlotter. */
  pace = 1;
  readonly p = new Vector3();
  private bang = new Mesh(burst(), TOY); private loops = new Set<Loop>();
  /** Om wie het shot draait. Gaat die hard, dan schuift het beeld een stukje vooruit, zodat hij niet uit beeld rent. */
  private star = new Vector3(); private was = new Vector3(); private ahead = new Vector3();

  constructor(readonly cast: Cast, readonly bubbles: readonly Bubble[], readonly clouds: readonly Cloud[]) {
    this.bang.visible = false; this.bang.castShadow = false; cast.group.add(...bubbles, ...clouds, this.drops, this.puffs, this.bang);
    // De eerste zeepbel mag niet haperen: de shaders worden alvast op de achtergrond gemaakt.
    void cast.engine.renderer.compileAsync(cast.group, cast.engine.camera, cast.world.scene);
  }

  get first() { return this.pace === 1; }
  get calm() { return reducedMotion(); }
  tween(seconds: number, update: (t: number) => void, easing = linear) { return this.cast.tl.tween(seconds * this.pace, update, easing); }
  wait(seconds: number) { return this.cast.tl.wait(seconds * this.pace); }
  /** Loopt elk beeld mee, zoals pootjes, vleugels en regen, tot de teruggegeven functie het stopt. */
  each(loop: Loop) { this.loops.add(loop); return () => { this.loops.delete(loop); }; }

  /** Zet een voorwerp op het toneel, `size` groot. */
  prop(id: ItemId, size = 1): Object3D { const m = goods(id); m.scale.setScalar(size); this.cast.group.add(m); return m; }
  /** Het vakje op deze plek. */
  tile(at: Vector3) { const { positions } = this.cast.world.map; let best = 0; positions.forEach((q, i) => { if (q.distanceToSquared(at) < positions[best].distanceToSquared(at)) best = i; }); return best; }
  /** Houdt iets boven land, ook als de rechte lijn tussen twee vakjes er even in duikt. */
  above(p: Vector3, lift = 0) { p.y = Math.max(p.y, this.cast.world.terrain.height(p.x, p.z) + lift); return p; }

  /** Staan deze twee dicht genoeg bij elkaar om in één beeld te passen? */
  together(a: Vector3, b: Vector3) { return Math.hypot(a.x - b.x, a.y - b.y, (a.z - b.z) * 0.8) < (this.cast.engine.camera.aspect < 1.15 ? 5 : 9.5); }
  /** Camera op deze spelers en spullen; blijft ze volgen. `player` zegt waar het om draait. */
  shoot(seconds: number, player: number, who: readonly Subject[], near = 10) {
    const goal = frame(this.cast.engine.camera, who, near); this.star = who[0].position; this.was.copy(this.star);
    return this.cast.shoot(seconds * this.pace, () => { const pose = goal(); pose.pos.add(this.ahead); pose.look.add(this.ahead); return pose; }, player);
  }

  /** Eén rake klap: stripster en een tik tegen de camera. */
  hit(at: Vector3, size = 1.2, kick = 3) {
    const { bang, cast: { engine, tl } } = this;
    bang.visible = true; bang.position.copy(at); bang.quaternion.copy(engine.camera.quaternion).multiply(TILT.setFromAxisAngle(FRONT, Math.random() * 6)); engine.kick(kick); engine.shake(0.25, 0.3);
    void tl.tween(0.3, (t) => { bang.scale.setScalar(Math.max(1e-3, size * (t < 0.3 ? back(t / 0.3) : 1 - rush(seg(t, 0.55, 1))))); bang.visible = t < 1; }, linear);
  }

  /** Wipt een voorwerp uit de rugzak tot boven het hoofd. Daar hangt het even stil, zodat iedereen ziet wat eraan komt. */
  async pull(player: number, id: ItemId, size: number, text: string): Promise<Object3D> {
    const { actors, hud, tl } = this.cast, a = actors[player], { x, y, z } = a.position, m = this.prop(id, 1e-3), top = y + 2.75 + size / 2;
    hud.say(text, a.def.color, 2400); audio.play('jump', 2);
    void a.leap(tl, { height: 0.55, crouch: 0.12, air: 0.3, yaw: 0.25 });
    await this.tween(0.46, (t) => {
      const k = seg(t, 0.24, 1), up = back(k);
      m.position.set(x - 0.35 * (1 - k), lerp(y + 1.3, top, up), z - 0.75 * (1 - k)); m.scale.setScalar(Math.max(1e-3, size * back(Math.min(1, k * 1.5)))); m.rotation.y = (1 - out(k)) * -5;
    });
    audio.play('catch', 3);
    if (this.first) await this.wait(0.14);
    return m;
  }

  /** Boog van `from` naar `to`, `height` hoog. */
  arc(o: Vector3, from: Vector3, to: Vector3, height: number, t: number) { return o.lerpVectors(from, to, t).setY(lerp(from.y, to.y, t) + hill(t) * height); }

  /** Verdwijnt in een plofje, zodat niets zomaar weg is. */
  poof(o: Object3D, size = 0.4) { this.puffs.burst(o.position, { count: 6, size, speed: 2, up: 0.6 }); o.removeFromParent(); }

  /** Eén gem met een boog van `from` naar `to`. */
  async gem(from: Vector3, to: Vector3, height: number, seconds: number) {
    const m = gemModel(); this.cast.group.add(m);
    await this.tween(seconds, (t) => { this.arc(m.position, from, to, height, inOut(t)); m.rotation.y = t * 9; m.scale.setScalar(1.25 * Math.min(1, t * 6) * (1 - 0.5 * rush(t)) + 1e-3); });
    m.removeFromParent();
  }
  /** Gems springen er een voor een uit en vliegen naar iemand toe. Klaar zodra de laatste binnen is. */
  async gems(count: number, from: Vector3, to: Actor, height = 3) {
    const start = from.clone(), end = to.position.clone().setY(to.position.y + 1.5);
    await Promise.all(Array.from({ length: count }, async (_, i) => { await this.wait(i * 0.06); await this.gem(start, end, height + (i % 3) * 0.5, 0.55); audio.play('catch', i); to.bump(1.4); }));
  }

  update(dt: number, time: number) {
    this.loops.forEach((loop) => loop(dt, time));
    if (dt > 0) { this.ahead.lerp(this.was.sub(this.star).multiplyScalar(-0.09 / dt).setY(0), 1 - Math.exp(-dt * 9)); this.was.copy(this.star); }
    this.drops.update(dt); this.puffs.update(dt);
    this.bubbles.forEach((b) => b.update(dt, time)); this.clouds.forEach((c) => c.update(dt, time));
  }
  dispose() { this.drops.dispose(); this.puffs.geometry.dispose(); this.puffs.dispose(); }
}
