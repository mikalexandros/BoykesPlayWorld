import { Group, Quaternion, Vector3, type Bone } from 'three';
import { ease, type Timeline } from '../core/tween';
import type { Emote } from '../world/life';
import { emotes } from '../world/life/emotes';
import { spawn, type FlexUniforms, type Template } from './model';
import { JUMP, type Joint, type PoseName } from './poses';
import type { CharacterDef } from './roster';

export type Mood = 'idle' | 'cheer' | 'sad' | 'ready' | 'slip'
  /** Zwaaien, zitten, eigen overwinningsdans, nadenken, schrikken, klimmen, zwemmen, applaudisseren. */
  | 'wave' | 'sit' | 'dance' | 'think' | 'scared' | 'climb' | 'swim' | 'clap';
export type Gait = 'none' | 'walk' | 'run';
interface LeapOptions { to?: Vector3; height?: number; crouch?: number; air?: number; spin?: number; yaw?: number }

/** De modellen zijn 1,9 hoog; iets groter leest beter van bovenaf. */
const SIZE = 1.15;
const MOODS: Mood[] = ['cheer', 'sad', 'ready', 'slip'];
/** Afstand per volledige pas-cyclus, en de snelste cyclus die er nog goed uitziet. */
const STRIDE = { walk: 1.15, run: 2.3 }, MAX_CADENCE = { walk: 1.7, run: 2.7 };
const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
const damp = (from: number, to: number, rate: number, dt: number) => to + (from - to) * Math.exp(-rate * dt);

/** Personage in de wereld. Mengt elk frame de loopclips met de houdingen uit poses.ts. */
export class Actor extends Group {
  mood: Mood = 'idle';
  gait: Gait = 'none';
  /** Voortgang van een sprong op de JUMP-tijdlijn, of null. `leap` stuurt dit aan. */
  jump: number | null = null;

  private body = new Group();
  private rig: Template; private bones: Bone[]; private flex: FlexUniforms; readonly face: import('./face').FaceUniforms;
  private pose: Quaternion[]; private hips = new Vector3();
  private weight: Record<string, number> = { walk: 0, run: 0, cheer: 0, sad: 0, ready: 0, slip: 0 };
  private cycle = Math.random(); private cheerAt = Math.random();
  private phase = Math.random() * 10; private flapAt = 0;
  private squash = 1; private squashV = 0;
  private last = new Vector3(NaN); private lastY = 0; private speed = new Vector3();
  private bend = new Vector3(); private bendV = new Vector3();
  private leaps = 0;
  private q = new Quaternion(); private r = new Quaternion(); private v = new Vector3();
  readonly dispose: () => void;

  constructor(readonly def: CharacterDef) {
    super();
    const s = spawn(def);
    this.rig = s.template; this.bones = s.bones; this.flex = s.flex; this.face = s.face; this.dispose = s.dispose;
    this.pose = s.template.rest.map((q) => q.clone());
    s.model.scale.setScalar(SIZE); this.body.add(s.model); this.add(this.body);
  }

  /** Kijkt met hoofd en ogen naar een punt in de wereld, tot er `null` komt. */
  watch(_target: Vector3 | null) {}
  /** Tekstloos ballonnetje boven het hoofd. */
  emote(kind: Emote, seconds = 1.4) { emotes.show(kind, this, 2.6, seconds); }
  /** Veerkrachtige impuls, bijvoorbeeld bij een landing. */
  bump(strength = 4) { this.squashV -= strength * 0.6; }

  /** Volledige sprong: inzakken, afzetten, zweven, landen. Klaar zodra de voeten de grond raken; opveren loopt door. */
  async leap(tl: Timeline, { to, height = 1.2, crouch = 0.16, air = 0.5, spin = 0, yaw }: LeapOptions = {}) {
    const id = ++this.leaps, from = this.position.clone(), end = to?.clone() ?? from.clone(), yaw0 = this.rotation.y;
    const turn = yaw === undefined ? 0 : Math.atan2(Math.sin(yaw - yaw0), Math.cos(yaw - yaw0));
    const at = (t: number) => { if (id === this.leaps) this.jump = t; };
    await tl.tween(crouch, (t) => at(t - 1), ease.out);
    this.bump(-3);
    await tl.tween(air, (t) => {
      if (id !== this.leaps) return;
      at(t);
      this.position.lerpVectors(from, end, t); this.position.y += 4 * t * (1 - t) * height;
      this.rotation.y = yaw0 + turn * Math.min(1, t * 2) + spin * Math.PI * 2 * ease.inOut(t);
    }, ease.linear);
    if (id !== this.leaps) return;
    this.rotation.y = yaw0 + turn;
    this.bump(5);
    void tl.tween(0.34, (t) => at(1 + t), ease.linear).then(() => { if (id === this.leaps) this.jump = null; });
  }

  /** Breekt lopen en springen af, bijvoorbeeld omdat de scène het personage verplaatst. */
  halt() { this.leaps++; this.jump = null; this.gait = 'none'; this.last.set(NaN, 0, 0); }

  private apply(name: PoseName, w: number) {
    if (w < 0.001) return;
    const p = this.rig.poses[name];
    p.rotations.forEach((q, i) => { if (q) this.pose[i].slerp(q, w); });
    if (p.hipDrop !== null) this.hips.y += (this.rig.restHips.y + p.hipDrop - this.hips.y) * w;
  }

  /** Zet de houding op tijdstip `t` van de sprong over de huidige houding heen. */
  private applyJump(t: number) {
    const k = Math.max(0, JUMP.findIndex(([at], i) => i === JUMP.length - 2 || t < JUMP[i + 1][0] && t >= at)), [t0, a] = JUMP[k], [t1, b] = JUMP[k + 1];
    const u = Math.min(1, Math.max(0, (t - t0) / (t1 - t0))), s = u * u * (3 - 2 * u);
    // In de lucht hangen de benen vrij: een loophouding of ingezakte heup telt dan niet mee.
    if (t > 0 && t < 1) this.hips.y = damp(this.hips.y, this.rig.restHips.y, 40, t);
    if (a) this.apply(a, b ? 1 : 1 - s);
    if (b) this.apply(b, s);
  }

  /** Kleine extra draaiing rond een as van het personage. */
  private twist(j: Joint, axis: Vector3, angle: number) {
    const i = this.rig.joints[j], p = this.rig.parent[i];
    this.q.copy(p).invert().multiply(this.r.setFromAxisAngle(axis, angle)).multiply(p);
    this.pose[i].premultiply(this.q);
  }

  update(dt: number, time: number) {
    const t = time + this.phase, h = Math.min(dt, 0.033), { rig, weight: w } = this;
    if (Number.isNaN(this.last.x)) this.last.copy(this.position);
    const moved = Math.hypot(this.position.x - this.last.x, this.position.z - this.last.z);
    this.v.copy(this.position).sub(this.last).divideScalar(Math.max(dt, 1e-3)).clampLength(0, 14);
    this.last.copy(this.position);

    for (const g of ['walk', 'run'] as const) w[g] = damp(w[g], this.gait === g ? 1 : 0, 16, dt);
    for (const m of MOODS) w[m] = damp(w[m], this.mood === m ? 1 : 0, 10, dt);
    if (this.gait !== 'none') this.cycle = (this.cycle + Math.min(moved / STRIDE[this.gait], MAX_CADENCE[this.gait] * dt)) % 1;

    rig.rest.forEach((q, i) => this.pose[i].copy(q)); this.hips.copy(rig.restHips);
    for (const g of ['walk', 'run'] as const) {
      if (w[g] < 0.001) continue;
      const clip = rig[g], at = this.cycle * clip.duration;
      clip.rotations.forEach((track, i) => { if (track) this.pose[i].slerp(this.q.fromArray(track.evaluate(at) as unknown as number[]), w[g]); });
      if (clip.hips) this.hips.lerp(this.v2.fromArray(clip.hips.evaluate(at) as unknown as number[]), w[g]);
    }
    this.apply('ready', w.ready); this.apply('sad', w.sad); this.apply('slip', w.slip);

    // Juichen: blijven springen met de armen omhoog, tenzij een echte sprong bezig is.
    let jump = this.jump, hop = 0;
    if (this.mood === 'cheer' && jump === null) {
      this.cheerAt = (this.cheerAt + dt / 0.98) % 1;
      const c = this.cheerAt, air = (c - 0.2) / 0.48;
      jump = c < 0.2 ? c / 0.2 - 1 : air < 1 ? air : 1 + (c - 0.68) / 0.32;
      hop = air > 0 && air < 1 ? 4 * air * (1 - air) * 0.5 : 0;
    }
    if (jump !== null) this.applyJump(jump);
    this.apply('cheer', w.cheer * 0.85);

    // Leven: ademen, rondkijken en gewicht verplaatsen.
    const calm = 1 - Math.min(1, w.walk + w.run + (jump !== null ? 0.8 : 0)), breath = Math.sin(t * 2.1);
    this.twist('chest', X, breath * 0.025 * calm); this.twist('spine', Z, Math.sin(t * 1.05) * 0.03 * calm);
    this.twist('head', Y, (Math.sin(t * 0.53) + Math.sin(t * 0.91 + 2)) * 0.16 * calm * (1 - w.sad)); this.twist('head', Z, Math.sin(t * 0.77) * 0.05 * calm);
    if (w.sad > 0.01) this.twist('head', Y, Math.sin(t * 1.5) * 0.22 * w.sad);
    for (const [j, s] of [['armL', 1], ['armR', -1]] as const) {
      this.twist(j, Z, s * (breath * 0.035 - 0.06) * calm);
      if (w.cheer > 0.01) this.twist(j, Z, Math.sin(t * 13 + s) * 0.2 * w.cheer);
      if (w.slip > 0.01) this.twist(j, X, Math.sin(t * 20 + s * 1.4) * 0.8 * w.slip);
      if (w.ready > 0.01) this.twist(j, X, Math.sin(t * 9 + s * 1.57) * 0.22 * w.ready);
    }
    this.hips.y += Math.abs(Math.sin(t * 4.5)) * 0.035 * w.ready;
    this.bones.forEach((b, i) => b.quaternion.copy(this.pose[i])); this.bones[rig.hips].position.copy(this.hips);

    // Hele lijf: veren en in de richting van de beweging uitrekken.
    this.squashV += ((1 - this.squash) * 260 - this.squashV * 15) * h;
    this.squash = Math.min(1.18, Math.max(0.78, this.squash + this.squashV * h));
    this.body.position.y = hop; this.body.scale.set(1 / Math.sqrt(this.squash), this.squash, 1 / Math.sqrt(this.squash));

    // Losse onderdelen slepen na: versnelling in de eigen assen duwt een gedempte veer.
    const cos = Math.cos(this.rotation.y), sin = Math.sin(this.rotation.y), vy = this.v.y + (hop - this.lastY) / Math.max(dt, 1e-3);
    this.lastY = hop;
    this.speed.set(this.v.x * cos - this.v.z * sin, this.v.x * sin + this.v.z * cos, Math.max(-9, Math.min(9, vy)));
    for (const [k, gain] of [['x', 0.012], ['y', 0.012], ['z', 0.016]] as const) {
      this.bendV[k] += ((-this.speed[k] * gain - this.bend[k]) * 190 - this.bendV[k] * 11) * h; this.bend[k] += this.bendV[k] * h;
    }
    this.flex.uBend.value.copy(this.bend); this.flex.uLife.value = t;
    const airborne = jump !== null && jump > 0 && jump < 1 ? 1 : 0;
    this.flapAt += dt * (airborne ? 42 : 3 + 14 * Math.min(1, w.run + w.ready + w.slip));
    this.flex.uFlap.value = damp(this.flex.uFlap.value, Math.sin(this.flapAt) * (airborne ? 0.75 : 0.2 + 0.2 * w.run), 60, dt);
  }
  private v2 = new Vector3();
}
