import { Mesh, type Vector3 } from 'three';
import { clamp } from '../../../core/noise';
import { reducedMotion } from '../../../core/settings';
import type { Kit, Place } from '../../kit';
import type { Resident } from '../../life';
import { MAT } from '../../materials';
import { CREAM, RED, WHITE } from '../../props';
import { V } from '../../sculpt';
import { Joiner } from '../../stationKit';
import { KETTLE } from './theater';

/** Zo oefent hij als niemand hem nodig heeft: op welke tel en hoe hard. */
const PRACTICE = [[0, 0.3], [0.58, 0.3], [1.16, 0.55]] as const, REST = 11, PULL = 16;

/** Zoveel seconden trommelt het bandje door na een stamp. */
const ROLL = 3.2;

/** Het vel van de grote trom met de trommelaar: één klein zaadje dat er met zijn veel te grote laarzen op stampt. Ernaast trommelen er twee mee. */
export class Drum {
  private readonly skin: Mesh; private readonly who: Resident; private readonly band: readonly Resident[]; private readonly top: Vector3;
  private beat = 9; private power = 0; private speed = 0; private air = 0; private clock = 3;

  /** `at`: de vloer onder de trom. */
  constructor(private readonly kit: Kit, place: Place, at: Vector3) {
    this.top = at.clone().add(V(0, KETTLE.y, 0)); const j = new Joiner(), r = KETTLE.r;
    j.turned([[r - 0.04, -0.02], [r - 0.3, 0.02], [r * 0.5, 0.03], [r * 0.5, 0.031], [r * 0.3, 0.032], [r * 0.3, 0.033], [0, 0.034]], [WHITE, WHITE, CREAM, RED, RED, CREAM], {}, 40);
    this.skin = new Mesh(j.build(), MAT.prop); this.skin.position.copy(this.top); this.skin.receiveShadow = true; place.add(this.skin);
    this.who = kit.life.add('zaadje', { at: this.top, yaw: 0.35, scale: 1.05, look: 1, busy: true });
    this.band = [kit.life.add('pinguin', { at: [at.x - 2.45, at.z + 0.55], yaw: 0.5, hold: 'trommel', hat: 'feestmuts', look: 1 }), kit.life.add('kokko', { at: [at.x - 1.75, at.z + 2.05], yaw: 0.35, hold: 'trommel', look: 0, scale: 0.94 })];
  }
  /** Stamp: het vel geeft mee en gooit hem weer omhoog. */
  hit(strength: number) {
    this.power = clamp(strength); this.beat = 0; this.air = 0; this.speed = reducedMotion() ? 0 : Math.sqrt(2 * PULL * (0.12 + 0.52 * this.power));
    if (this.power > 0.55) this.kit.puffs.burst(this.top, { count: 9, size: 0.16 + 0.1 * this.power, speed: 2.4, up: 0.4, ring: KETTLE.r, life: 0.45 });
  }
  live(dt: number) {
    const was = this.clock; this.clock = this.beat > 4 || was < 2 ? was + dt : 2; if (this.clock > REST) this.clock = 0;
    for (const [at, power] of PRACTICE) if (this.clock > at && was <= at) this.hit(power);
    this.beat += dt; const swing = this.beat * 34; this.skin.scale.y = 1 - Math.sin(swing) * Math.exp(-this.beat * 6) * 9 * this.power;
    if (this.speed || this.air) { this.speed -= PULL * dt; this.air = Math.max(0, this.air + this.speed * dt); if (!this.air) this.speed = 0; }
    this.who.position.y = this.top.y + 0.03 + this.air - Math.exp(-this.beat * 9) * 0.12 * this.power; this.who.act = this.beat < 1.2 ? 'cheer' : 'idle';
    for (const b of this.band) b.act = this.beat < ROLL ? 'music' : 'idle';
  }
}
