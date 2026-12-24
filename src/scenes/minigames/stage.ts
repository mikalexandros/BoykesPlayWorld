import { Vector3, type PerspectiveCamera } from 'three';
import type { Actor } from '../../characters/Actor';
import { audio } from '../../core/audio';
import type { Shot } from '../../core/camera';
import type { Engine, Pose } from '../../core/Engine';
import { Timeline } from '../../core/tween';
import type { MiniGame } from '../../game/minigames/base';
import type { Emote, Resident, ResidentOptions, Species } from '../../world/life';
import type { V3 } from '../../world/models/craft';
import type { World } from '../../world/World';
import { Particles } from '../Particles';
import { ARENA, type Cheer, type MiniStage, type Room } from './view';

/** Wat er van de beeldtijd overblijft als de aankomst wordt afgekapt, en in hoeveel seconden slow motion weer op gang komt. */
const HURRY = 6, RECOVER = 0.35;

export interface Margins extends Partial<Room> {
  /** Bij ruimte over: hoger (0) of lager (1) in beeld. */
  low?: number;
  /** Kijkrichting: 0 = naar het noorden, positief = de camera schuift naar het oosten en kijkt terug. */
  yaw?: number;
}
/**
 * Dichtstbijzijnde camera met een vaste hoek die alle `points` (ten opzichte van ARENA) binnen het vrije deel van het scherm houdt, op elk formaat.
 * Vult `into` als die er is, zodat een camera die dat object volgt meebeweegt.
 */
export function frame(camera: PerspectiveCamera, points: readonly V3[], pitch: number, { top = 0, right = 0, bottom = 0, left = 0, low = 0.5, yaw = 0 }: Margins = {}, into: Pose = { pos: new Vector3(), look: new Vector3() }): Pose {
  const t = Math.tan(camera.fov * Math.PI / 360), half = t * camera.aspect * 0.97, L = half * (1 - 2 * left / innerWidth), R = half * (1 - 2 * right / innerWidth), up = t * (1 - 2 * top / innerHeight), down = t * (1 - 2 * bottom / innerHeight);
  const cos = Math.cos(pitch), sin = Math.sin(pitch), c = Math.cos(yaw), s = Math.sin(yaw);
  // Gezien vanaf de camera: x naar rechts, v omhoog en w naar de camera toe.
  const eye = points.map(([x, y, z]) => { const d = x * s + z * c; return [x * c - z * s, y * cos - d * sin, y * sin + d * cos]; }), far = (f: (e: number[]) => number) => Math.max(...eye.map(f));
  const e = far(([x, , w]) => x + R * w), a = far(([x, , w]) => -x + L * w), n = far(([, v, w]) => v + up * w), d = far(([, v, w]) => -v + down * w);
  const w = Math.max((e + a) / (R + L), (n + d) / (up + down)), x = (e - R * w + L * w - a) / 2, floor = down * w - d, v = floor + (n - up * w - floor) * (1 - low), mid = eye.reduce((m, p) => m + p[2], 0) / eye.length;
  const put = (out: Vector3, depth: number) => { const z = depth * cos - v * sin; return out.set(x * c + z * s, v * cos + depth * sin, z * c - x * s).add(ARENA); };
  put(into.pos, w); put(into.look, mid);
  return into;
}

/** Publiek: gewone bewoners die voor deze ene keer komen kijken. */
export class Crowd {
  private readonly all: Resident[] = []; private wild = 0;
  constructor(private readonly world: World, private readonly at: Vector3) {}

  /** `at` ligt ten opzichte van ARENA, net als alles in de view; op het water hoort daar een hoogte bij. */
  add(species: Species, { at, ...o }: Omit<ResidentOptions, 'at'> & { at: V3 }): Resident {
    const r = this.world.life.add(species, { ...o, at: o.on ? at : new Vector3(...at).add(ARENA) });
    this.all.push(r);
    return r;
  }
  /** Zet `count` toeschouwers op een rij van `from` naar `to`, los uit de maat zoals een echte tribune. `o` geldt voor iedereen. */
  row(from: V3, to: V3, count: number, species: readonly Species[], o: Omit<ResidentOptions, 'at' | 'on' | 'path'> = {}): Resident[] {
    return Array.from({ length: count }, (_, i) => {
      const k = count > 1 ? i / (count - 1) : 0.5, loose = Math.sin(i * 12.9 + from[0]) * 0.5, step = Math.hypot(to[0] - from[0], to[2] - from[2]) / Math.max(1, count);
      const at = from.map((v, d) => v + (to[d] - v) * k) as V3, who = Math.abs(Math.floor(Math.sin(i * 78.2 + from[2]) * 997)) % species.length;
      at[0] += loose * step * 0.3; at[2] += Math.cos(i * 7.7) * 0.12;
      return this.add(species[who], { look: i % 4, ...o, at, yaw: (o.yaw ?? 0) + loose * 0.3 });
    });
  }

  /** `at` = waar het gebeurt; daar kijkt iedereen heen. Vaker roepen mag: tijdens een ovatie telt een gewone juich niet. */
  react(cheer: Cheer, at: Vector3 = this.at) {
    if (this.wild > 0 && cheer !== 'wild') return;
    const { life } = this.world;
    if (cheer === 'gasp') { for (const r of this.all) if (Math.random() < 0.7) { r.hop(0.16 + Math.random() * 0.14); if (Math.random() < 0.4) r.emote('uitroep', 0.9); } } else life.react(cheer === 'wild' ? 'win' : cheer, at, 60);
    if (cheer === 'wild') { this.wild = 6; this.all.forEach((r, i) => { if (i % 3 === 0) r.emote((['ster', 'hart', 'lach', 'noot'] satisfies Emote[])[i % 4], 1.8); }); }
    audio.play(cheer === 'bad' ? 'aww' : cheer === 'gasp' ? 'gasp' : 'crowd', cheer === 'wild' ? 2 : 0);
  }
  update(dt: number) { this.wild = Math.max(0, this.wild - dt); }
  clear() { this.all.splice(0).forEach((r) => r.remove()); }
}

/** Cameraregie van één strandspel. */
export class Shots {
  constructor(private readonly engine: Engine, private readonly actors: readonly Actor[], private readonly tl: Timeline, /** Loopt door als het beeld vertraagt. */ private readonly steady: Timeline, private readonly play: () => Pose) {}

  /** Speelstand: erheen in `seconds` en daarna `pose()` volgen. Met 0 is het een beeldwissel. */
  home(seconds = 0.45) { if (seconds) void this.engine.fly(seconds, this.play, 0, this.steady); else { this.engine.snap(this.play()); this.engine.goal = this.play; } }
  /** Vloeiende rit langs punten in de wereld. Geeft `false` als een andere beweging het overnam: stop dan met je script. */
  path(seconds: number, shot: Shot) { return this.engine.path(seconds, shot, this.tl); }
  /** Vlucht naar een stand, met `lift` meter boog. */
  fly(seconds: number, pose: Pose, lift = 0) { return this.engine.fly(seconds, () => pose, lift, this.tl); }
  /** Beeldwissel. */
  cut(pose: Pose) { this.engine.snap(pose); }
  /** Dichtbij op één of meer spelers, en zo blijven volgen. `aside` laat plek voor het uitslagpaneel. */
  close(seats: readonly number[], { seconds = 1, pitch = 0.14, yaw = 0, tall = 2.9, wide = 1.5, aside = false } = {}) {
    const at: Pose = { pos: new Vector3(), look: new Vector3() }, who = seats.map((s) => this.actors[s]).filter(Boolean);
    if (!who.length) return this.home(seconds);
    // Het paneel schuift het beeld opzij; wat overblijft is het midden van dit kader.
    const goal = () => { const up = innerWidth / innerHeight < 1.15; return frame(this.engine.camera, who.flatMap(({ position: p }) => [-wide, wide].flatMap((s): V3[] => [[p.x - ARENA.x + s, p.y - 0.35, p.z - ARENA.z], [p.x - ARENA.x + s, p.y + tall, p.z - ARENA.z]])), pitch, !aside ? { top: innerHeight * 0.1, bottom: innerHeight * 0.1, yaw } : up ? { top: innerHeight * 0.29, bottom: innerHeight * 0.29, yaw } : { left: innerWidth * 0.24, right: innerWidth * 0.24, top: innerHeight * 0.08, bottom: innerHeight * 0.15, yaw }, at); };
    void this.engine.fly(seconds, goal, 0, this.steady);
  }
  /** Winnaars groot in beeld, naast de uitslag. */
  winner(seats: readonly number[], o: { seconds?: number; pitch?: number; yaw?: number; tall?: number; wide?: number } = {}) { this.close(seats, { ...o, aside: true }); }
  /** Schok (in meters) en een tikje op de lens (in graden, positief = dichterbij). Allebei stil bij 'minder beweging'. */
  shake(strength = 0.3, seconds = 0.35) { this.engine.shake(strength, seconds); }
  kick(degrees = 3) { this.engine.kick(degrees); }
}

/** Het toneel dat een view krijgt, met de klok van het beeld. De klok van de regels loopt daar volledig los van, in `MiniScene`. */
export class Stage<G extends MiniGame = MiniGame> implements MiniStage<G> {
  readonly tl = new Timeline(); readonly fx = new Particles(); readonly crowd: Crowd; readonly shot: Shots;
  private halt = 0; private held: number[]; private rate = 1; private lag = 0; private rush = false;

  constructor(readonly game: G, readonly actors: Actor[], readonly engine: Engine, readonly world: World, readonly room: () => Room, steady: Timeline, pose: () => Pose) {
    this.held = actors.map(() => 0);
    this.crowd = new Crowd(world, ARENA); this.shot = new Shots(engine, actors, this.tl, steady, pose);
  }

  freeze(seconds: number, seats?: readonly number[]) { if (seats) for (const s of seats) this.held[s] = Math.max(this.held[s], seconds); else this.halt = Math.max(this.halt, seconds); }
  slow(rate: number, seconds: number) { if (this.game.done) { this.rate = rate; this.lag = seconds; } }
  /** De aankomst duurt te lang: wat er nog van over is gaat in een oogwenk voorbij. */
  hurry() { this.rush = true; void this.tl.wait(HURRY * 0.6).then(() => { this.rush = false; }); }

  /** Zet de beeldtijd `dt` verder en geeft terug hoeveel daar echt van telt; 0 = alles staat stil. */
  advance(dt: number): number {
    this.crowd.update(dt);
    if (this.halt > 0) { this.halt -= dt; return 0; }
    if (this.lag > 0) this.lag -= dt; else this.rate = Math.min(1, this.rate + dt / RECOVER);
    const step = dt * (this.rush ? HURRY : this.rate);
    this.tl.update(step);
    return step;
  }
  /** Werkt personages en deeltjes bij. Wie een tel stilstaat houdt zijn houding vast. */
  settle(dt: number, step: number, time: number) {
    this.actors.forEach((a, i) => { this.held[i] = Math.max(0, this.held[i] - dt); a.update(this.held[i] > 0 ? 0 : step, time); });
    this.fx.update(step, this.engine.camera);
  }

  dispose() { this.tl.clear(); this.crowd.clear(); this.fx.dispose(); this.actors.forEach((a) => a.dispose()); }
}
