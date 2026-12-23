import { Quaternion, Scene, Vector3 } from 'three';
import { Player } from '../kit';
import type { Cast } from '../types';
import { FONT } from './paint';
import type { Plate } from './plate';
import { cushionY } from './props';
import { R, SPEED, type Stand } from './sim';

const UP = new Vector3(0, 1, 0), HEART = 1.05, PULL = 17;
const smooth = (t: number) => t * t * (3 - 2 * t);
interface Hop { from: Vector3; to: Vector3; age: number; len: number; high: number; }

/**
 * Eén deelnemer in beeld: rennend op de plaat, vallend, of toekijkend vanaf het kussen.
 * Op de plaat loopt `actor` op een denkbeeldige band onder `Player`: zijn eigen plek schuift op met hoe hard hij rent, en `Player` heft dat op.
 * Zo blijven de benen gaan als iemand tegen de helling in rent en toch niet vooruitkomt.
 */
export class Acrobat {
  readonly body: Player;
  place: 'plate' | 'air' | 'hop' | 'bench' | 'podium' = 'plate';
  /** Gekozen plekje op het kussen, en de plek op de plaat na afloop. */
  spot: Vector3 | null = null; end: { x: number; y: number } | null = null;
  /** Plek van de voeten in de wereld. */
  readonly at = new Vector3();
  private belt = new Vector3(); private lean = new Vector3(); private yaw = 0;
  private v = new Vector3(); private heart = new Vector3(); private axis = new Vector3(1, 0, 0); private turn = 0; private turns = 0; private air = 0; private span = 1;
  private hops: Hop[] = []; private rest = 0; private size = 1; private down = new Quaternion();
  private q = new Quaternion(); private q2 = new Quaternion(); private w = new Vector3();

  constructor(readonly cast: Cast, private plate: Plate, private scene: Scene, private landed: (who: Acrobat, first: boolean) => void) {
    this.body = new Player(cast, { font: FONT, shadow: 0.5, tagY: 2.75 });
    this.body.actor.rotation.order = 'YXZ'; plate.top.add(this.body);
  }

  /** Volgt de simulatie. `up` = wereld-omhoog gezien vanaf de plaat. */
  stand(s: Pick<Stand, 'x' | 'y' | 'go' | 'daze' | 'vx' | 'vy'>, dt: number, up: Vector3, playing: boolean) {
    const { actor, shadow, tag } = this.body, dazed = s.daze > 0, push = Math.hypot(s.go.x, s.go.y), slide = Math.hypot(s.vx, s.vy), rim = R - Math.hypot(s.x, s.y);
    const run = dazed ? 0 : push;
    this.belt.x += s.go.x * run * SPEED * dt; this.belt.z -= s.go.y * run * SPEED * dt;
    actor.gait = run > 0.6 ? 'run' : run > 0.14 ? 'walk' : 'none';
    if (playing) actor.mood = dazed || rim < 0.85 || (actor.gait === 'none' && slide > 1.1) ? 'slip' : 'idle';
    if (push > 0.14) this.yaw = Math.atan2(s.go.x, -s.go.y);
    this.body.face(this.yaw, dt, 14);
    // Rechtop ten opzichte van de zaal, en een beetje voorover als je tegen de helling in rent.
    this.w.set(up.x * 1.05 + s.go.x * 0.12 * run, 0, up.z * 1.05 - s.go.y * 0.12 * run); if (dazed) this.w.multiplyScalar(-0.6);
    this.lean.lerp(this.w, 1 - Math.exp(-dt * 11)); this.tip();
    actor.position.copy(this.belt); this.body.position.set(s.x - this.belt.x, 0, -s.y - this.belt.z);
    shadow.position.set(this.belt.x, 0.02, this.belt.z); tag.position.set(this.belt.x + this.lean.x * 2.4, 2.75, this.belt.z + this.lean.z * 2.4);
    this.at.set(s.x, 0, -s.y); this.plate.top.localToWorld(this.at);
  }
  private tip() { const a = this.body.actor, c = Math.cos(a.rotation.y), s = Math.sin(a.rotation.y), x = this.lean.x * c - this.lean.z * s, z = this.lean.x * s + this.lean.z * c; a.rotation.x = Math.atan(z); a.rotation.z = -Math.atan(x); }
  look(yaw: number) { this.yaw = yaw; }

  /** Vaste plek buiten de plaat, voor de uitdager. */
  mount(at: Vector3, yaw: number, size: number) { this.place = 'podium'; this.size = size; this.body.actor.scale.setScalar(size); this.free(at); this.yaw = yaw; this.body.actor.rotation.set(0, yaw, 0); }
  private free(at: Vector3) { this.scene.add(this.body); this.body.tag.material.depthTest = true; this.body.position.set(0, 0, 0); this.body.actor.halt(); this.at.copy(at); this.set(at.y); }
  private set(ground: number) { const { actor, shadow, tag } = this.body; actor.position.copy(this.at); shadow.position.set(this.at.x, ground + 0.03, this.at.z); tag.position.set(this.at.x, this.at.y + 2.75 * this.size, this.at.z); }

  /** Over de rand: met een boog naar het kussen, en dan stuiterend naar een plekje waar je de rest kunt zien. */
  drop(s: Stand, bench: Vector3) {
    this.stand(s, 0, UP, true);
    const out = this.w.set(s.x, 0, -s.y).normalize(), start = this.at.clone(), speed = Math.max(2.1, s.vx * out.x - s.vy * out.z) * 0.62 + 0.7;
    this.free(start); this.place = 'air'; this.body.actor.mood = 'slip';
    this.v.set(out.x * speed + (s.vx - out.x * speed) * 0.2, 5, out.z * speed + (-s.vy - out.z * speed) * 0.2);
    this.heart.copy(start).y += HEART; this.axis.crossVectors(UP, out).normalize(); this.down.setFromAxisAngle(UP, this.body.actor.rotation.y); this.turn = 0; this.turns = 1; this.air = 0;
    const fall = start.y - cushionY(9.5); this.span = (this.v.y + Math.sqrt(this.v.y ** 2 + 2 * PULL * fall)) / PULL;
    this.hops = [{ from: new Vector3(), to: bench.clone(), age: 0, len: 0, high: 0 }];
  }
  /** Meteen op het kussen, als de val niet te zien was. */
  sit(bench: Vector3) { this.free(bench); this.settle(); }
  private settle() { this.place = 'bench'; this.rest = 0; const a = this.body.actor; a.mood = 'sad'; this.yaw = Math.atan2(-this.at.x * 0.4, 12 - this.at.z); a.rotation.set(0, a.rotation.y, 0); this.set(this.at.y); }

  update(dt: number, time: number) {
    const a = this.body.actor;
    if (this.place === 'air') {
      this.air += dt; this.v.y -= PULL * dt; this.heart.addScaledVector(this.v, dt); this.turn = this.turns * Math.PI * 2 * smooth(Math.min(1, this.air / this.span));
      const r = Math.hypot(this.heart.x, this.heart.z), ground = cushionY(r);
      a.quaternion.setFromAxisAngle(this.axis, this.turn).multiply(this.down);
      this.at.copy(this.heart).sub(this.w.set(0, HEART, 0).applyQuaternion(this.q.setFromAxisAngle(this.axis, this.turn)));
      if (this.air >= this.span || (this.v.y < 0 && this.heart.y - HEART <= ground)) { this.at.set(this.heart.x, ground, this.heart.z); this.landed(this, true); a.bump(11); this.route(); }
      this.set(ground);
    } else if (this.place === 'hop') {
      const h = this.hops[0]; h.age = Math.min(h.len, h.age + dt);
      const u = h.age / h.len, a0 = Math.atan2(h.from.z, h.from.x), a1 = Math.atan2(h.to.z, h.to.x), r = Math.hypot(h.from.x, h.from.z) * (1 - u) + Math.hypot(h.to.x, h.to.z) * u, q = a0 + Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)) * u, ground = cushionY(r);
      this.at.set(Math.cos(q) * r, ground + 4 * u * (1 - u) * h.high, Math.sin(q) * r); a.quaternion.slerp(this.q2.setFromAxisAngle(UP, Math.atan2(-this.at.x * 0.4, 12 - this.at.z)), 1 - Math.exp(-dt * 9));
      this.set(ground);
      if (u === 1) { this.hops.shift(); a.bump(8); this.landed(this, false); if (!this.hops.length) this.settle(); }
    } else if (this.place === 'bench') {
      this.rest += dt; if (this.rest > 2.4 && a.mood === 'sad') a.mood = 'idle';
      this.body.face(this.yaw, dt, 6);
    } else if (this.place === 'podium') { this.body.face(this.yaw, dt, 8); this.set(this.at.y); }
    a.update(dt, time);
  }
  /** Verdeelt de weg naar het vaste plekje over een paar sprongen langs het kussen. */
  private route() {
    const goal = this.hops[0].to, a0 = Math.atan2(this.at.z, this.at.x), a1 = Math.atan2(goal.z, goal.x), d = Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)), n = Math.max(1, Math.ceil(Math.abs(d) / 0.8)), r0 = Math.hypot(this.at.x, this.at.z), r1 = Math.hypot(goal.x, goal.z);
    const point = (k: number) => { const u = k / n, r = r0 + (r1 - r0) * u, a = a0 + d * u; return new Vector3(Math.cos(a) * r, cushionY(r), Math.sin(a) * r); };
    this.hops = Array.from({ length: n }, (_, k) => ({ from: point(k), to: point(k + 1), age: 0, len: k ? 0.52 : 0.66, high: k ? 1.7 : 2.9 })); this.place = 'hop'; this.body.actor.mood = 'slip';
  }
}
