import { Vector3, type Object3D } from 'three';
import { audio } from '../../core/audio';
import { clamp } from '../../core/noise';
import { reducedMotion } from '../../core/settings';
import type { Kit } from '../kit';
import type { Act, Emote, Hold, Resident, Species } from '../life';
import { emotes } from '../life/emotes';
import { FLOOR } from './front';

/** Eén klus: waar de winkelier staat, wat hij er doet en hoeveel seconden. */
export interface Chore { x: number; z?: number; /** Hoogte boven de winkelvloer, voor wie ergens op klimt. */ up?: number; /** 0 = naar de klant, π = naar de planken. */ yaw?: number; act: Act; hold?: Hold; for: number; /** Wat hem te binnen schiet zodra hij er staat. */ say?: Emote }

/** Waar de winkelier heen en weer loopt, en hoe snel. */
const LANE = -0.32, PACE = 1.7;
/** Hun stem in `audio.play('chirp', nummer)`. */
const VOICE: Record<Species, number> = { kokko: 0, krab: 1, pinguin: 2, zeehond: 3, zaadje: 4, slak: 5, schaap: 6, mol: 7, vonk: 8, toekan: 9 };

/**
 * Wat er in een winkelier omgaat. Overdag loopt hij zijn klussen af: schikken, poetsen, een dutje. Komt er iemand binnen, dan is hij er
 * meteen helemaal bij; is er iets verkocht dan is hij blij, en na afloop zwaait hij de klant uit.
 */
export class Keeper {
  readonly who: Resident;
  private mood: 'klus' | 'klant' | 'blij' | 'dag' = 'klus'; private since = 0; private time = 0; private dug = -9; private said = -1; private readonly voice: number; private readonly day: number; private readonly guest = new Vector3(); private readonly ear = new Vector3();

  constructor(kit: Kit, species: Species, private readonly on: Object3D, private readonly chores: readonly Chore[], private readonly pace = 1) {
    const [{ x, z = LANE, yaw = 0, act, hold }] = chores; this.voice = VOICE[species]; this.day = chores.reduce((n, c) => n + c.for, 0);
    this.who = kit.life.add(species, { at: [x, FLOOR, z], yaw, act, hold, on, scale: 1.18 });
  }

  private feel(mood: Keeper['mood']) { this.mood = mood; this.since = this.time; }
  private hop(height: number) { if (!reducedMotion()) this.who.hop(height); }
  /** Ballonnetje naast zijn hoofd in plaats van erboven: van dichtbij zit daar de luifel. */
  private say(kind: Emote, seconds: number) { this.on.localToWorld(this.ear.copy(this.who.position)); this.ear.x += 0.72; this.ear.y += 0.95; emotes.show(kind, this.ear, 0, seconds); }

  /** Er staat iemand voor de toonbank; `at` is waar die staat. */
  greet(at: Vector3) {
    // Hij praat half naar de zaal, zoals op het toneel: zo blijft zijn gezicht te zien.
    const asleep = this.who.act === 'sleep'; this.feel('klant'); this.guest.set(at.x - 0.7, at.y + 0.45, at.z + 1.2); this.who.watch = this.guest; this.who.hold = 'geen'; this.who.act = 'wave';
    this.hop(asleep ? 0.42 : 0.2); if (asleep) this.say('uitroep', 0.8); audio.play('chirp', this.voice);
  }
  /** Verkocht! */
  sold() { this.feel('blij'); this.who.act = 'cheer'; this.hop(0.3); this.say('hart', 1.2); audio.play('chirp', this.voice); }
  /** De klant gaat weer. */
  wave() { this.feel('dag'); this.who.act = 'wave'; }

  /** `ware` is het voorwerp dat net neerkomt of zich even laat zien: daar kijkt hij naar, en dan weer naar de klant. */
  update(dt: number, time: number, ware: Vector3 | null) {
    this.time = time; const { who, mood } = this, t = time - this.since;
    if (mood === 'blij' && t > 1.6) this.feel('klant');
    if (mood === 'dag' && t > 2.6) { this.feel('klus'); who.watch = null; }
    if (mood === 'klant') { if (t > 1.8) who.act = 'idle'; who.watch = ware ?? this.guest; }
    if (mood !== 'klus') { this.go(dt, 0, LANE, 0, 0); return; }
    let left = time % this.day, i = 0; while (left >= this.chores[i].for) left -= this.chores[i++].for;
    const c = this.chores[i], there = this.go(dt, c.x, c.z ?? LANE, c.up ?? 0, c.yaw ?? 0);
    // Onderweg heeft hij zijn handen vrij; pas op zijn plek begint hij.
    who.act = there ? c.act : 'idle'; who.hold = c.hold ?? 'geen'; if (there && this.said !== i) { this.said = i; if (c.say) who.emote(c.say); }
  }

  /** Eén stap richting (x, z); waar als hij er al is. */
  private go(dt: number, x: number, z: number, up: number, yaw: number): boolean {
    if (this.who.species === 'mol' && this.tunnel(x, z, up, yaw)) return false;
    const { position: p } = this.who, dx = x - p.x, dz = z - p.z, far = Math.hypot(dx, dz), k = far > 1e-3 ? Math.min(1, dt * PACE * this.pace / far) : 1, y = FLOOR + up, there = far < 0.06;
    if (there && Math.abs(y - p.y) > 0.3) this.hop(0.24);
    p.x += dx * k; p.z += dz * k; if (there) p.y += clamp(y - p.y, -dt * 2.4, dt * 2.4);
    // Kleine stukjes schuifelt hij opzij; voor een echt eind draait hij zich om.
    this.who.yaw = far > 0.5 ? Math.atan2(dx, dz) : yaw;
    return there;
  }
  /** Naar een andere verdieping gaat een mol onder de grond door: wegduiken, en ergens anders weer boven. Waar zolang dat duurt. */
  private tunnel(x: number, z: number, up: number, yaw: number): boolean {
    const { who } = this, t = this.time - this.dug, other = Math.abs(FLOOR + up - who.position.y) > 0.4;
    if (who.visible && other) { who.visible = false; this.dug = this.time; } else if (!who.visible && t > 0.95) { who.position.set(x, FLOOR + up, z); who.yaw = yaw; who.visible = true; }
    return !who.visible || t < 2.1;
  }
}
