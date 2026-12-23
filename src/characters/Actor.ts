import { Group, Vector3, type Bone } from 'three';
import { reducedMotion } from '../core/settings';
import { ease, type Timeline } from '../core/tween';
import type { Emote } from '../world/life';
import { emotes } from '../world/life/emotes';
import { ACTS, ASIDE, FRONT, JUMP, SKID, type Act } from './acts';
import type { FaceUniforms } from './face';
import { Footing, stride, walk } from './gait';
import { cast, Gaze, viewer } from './gaze';
import { spawn, type FlexUniforms } from './model';
import { AT, FRAME, newFrame, ROUND, SPRING, type Clip, type ClipDef } from './poses';
import { clipOf, Puppet, SIDES, type Template } from './rig';
import type { CharacterDef } from './roster';
import { Shade } from './shade';
import { TEMPERS, type Temper } from './tempers';

export type Mood = 'idle' | 'cheer' | 'sad' | 'ready' | 'slip'
  /** Zwaaien, zitten, eigen overwinningsdans, nadenken, schrikken, klimmen, zwemmen, applaudisseren. */
  | 'wave' | 'sit' | 'dance' | 'think' | 'scared' | 'climb' | 'swim' | 'clap';
export type Gait = 'none' | 'walk' | 'run';
export interface LeapOptions { to?: Vector3; height?: number; crouch?: number; air?: number; spin?: number; yaw?: number; /** Aantal salto's voorover (negatief = achterover). */ flip?: number }

/** De modellen zijn 1,9 hoog; iets groter leest beter van bovenaf. */
const SIZE = 1.15;
/** Hoogte van het zwaartepunt, waar een salto omheen draait. */
const MIDDLE = 0.86 * SIZE, TAU = Math.PI * 2;
const damp = (from: number, to: number, rate: number, dt: number) => to + (from - to) * Math.exp(-rate * dt), clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const wrap = (a: number) => a - TAU * Math.round(a / TAU), between = (a: number, b: number) => a + Math.random() * (b - a);
/** Verdeelt de geintjes: er is er altijd maar één tegelijk aan de beurt. */
let stage = 0, clock = 0;

/** Personage in de wereld. Kiest elk beeld een houding (stemming, loop of sprong), laat het lijf er met gewicht naartoe veren en richt de ogen. */
export class Actor extends Group {
  mood: Mood = 'idle';
  gait: Gait = 'none';
  /** Voortgang van een sprong: -1..0 inzakken, 0..1 in de lucht, 1..2 landen; null = geen sprong. `leap` stuurt dit aan. */
  jump: number | null = null;
  /** Hoogte van de zitting boven `position` bij `sit`. */
  seat = 0.55;
  /** Houdt iets boven het hoofd vast. */
  carry = false;
  /** Poseert: geen geintjes, knipperen of rondkijken. */
  still = false;
  /** Zachte vlek op de grond. Zet hem uit als er geen grond onder de voeten is. */
  shade = true;
  /** Een voet komt neer (0,2 = schuifelen, 1 = stamp). */
  onStep?: (strength: number) => void;
  /** Landing na een sprong (0,3 = hupje, 1,5 = van hoog). */
  onLand?: (strength: number) => void;

  private body = new Group();
  private rig: Template; protected bones: Bone[]; private flex: FlexUniforms; private face0: FaceUniforms; private puppet: Puppet; private temper: Temper;
  /** Doelhouding, vorige uitkomst, snelheid daarvan, en het verschil met het doel dat nog moet uitveren. */
  private goal = newFrame(); private out = newFrame(); private speed = newFrame(); private off = newFrame(); private offV = newFrame(); private shown = newFrame();
  private fresh = true; private tempo = 1; private settled = false;
  private acting = ''; private clip: Clip | null = null; private at = 0; private turnOf = -1;
  private stance = 0; private restFor = 0; private fidget: Clip | null = null; private fidgetAt = 0; private last2 = -1; private bored = between(2.5, 7);
  private react: Clip | null = null; private reactAt = 0; private reactBy = 1;
  private footing: Footing; private gaze = new Gaze(this);
  private cycle = 0; private running = 0; private pace = 0; private slow = 0; private going = false; private paused = 0; private leaping = false; private carrying = 0;
  private dir = { x: 0, z: 1 }; private spun = 0; private lastYaw = 0; private fall = 0; private puff = 0; private breath = Math.random();
  private squash = 1; private squashV = 0; private wince = 0; private flip = 0; private prone = 0;
  private last = new Vector3(NaN); private v = new Vector3(); private bend = new Vector3(); private bendV = new Vector3(); private lastAir = 0;
  private limp = { raise: 0, raiseV: 0, fold: 0, foldV: 0, gills: 0, gillsV: 0, tail: [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]], beat: 0 };
  private leaps = 0; private turning: { from: number; by: number; t: number; time: number; done: () => void } | null = null; private stint: { mood: Mood; before: Mood; left: number; done: () => void } | null = null;
  private lefty: boolean; private lead = 0;
  /** Hoever het lijf naar het publiek gedraaid staat, bovenop `rotation.y`. */
  private aside = 0; private asideV = 0; private audience = 0;
  /** Vlek onder de voeten, hoogte van de grond, en of die nog te vertrouwen is. */
  private spot = new Shade(); private ground = 0; private lost = false;
  readonly dispose: () => void;

  constructor(readonly def: CharacterDef) {
    super();
    const s = spawn(def);
    this.rig = s.template; this.bones = s.bones; this.flex = s.flex; this.face0 = s.face; this.temper = TEMPERS[def.temper]; this.lefty = !!this.temper.lefty;
    this.puppet = new Puppet(s.template, s.bones); this.footing = new Footing(s.template, SIZE); this.restFor = between(...this.temper.rest);
    s.model.scale.setScalar(SIZE); this.body.add(s.model); this.add(this.body, this.spot); this.body.rotation.order = 'YXZ';
    cast.add(this); this.dispose = () => { cast.delete(this); s.dispose(); this.spot.material.dispose(); };
  }

  /** Kijkt met ogen, hoofd en borst naar een punt in de wereld, tot er `null` komt. Roep het elk beeld aan om iets te volgen. */
  watch(target: Vector3 | null) { this.gaze.watch(target); }
  /** Tekstloos ballonnetje boven het hoofd. */
  emote(kind: Emote, seconds = 1.4) { emotes.show(kind, this, 2.6, seconds); }
  /** Veerkrachtige impuls, bijvoorbeeld bij een landing. Van een harde klap knijpen de ogen dicht. */
  bump(strength = 4) { this.squashV -= strength * 0.6; if (strength > 3) this.wince = Math.max(this.wince, strength > 5.5 ? 0.45 : 0.16); }
  /** Draait op eigen voeten naar een richting. Klaar als hij er staat. */
  face(yaw: number, seconds = 0.4) {
    this.turning?.done();
    return new Promise<void>((done) => { this.turning = { from: this.rotation.y, by: Math.atan2(Math.sin(yaw - this.rotation.y), Math.cos(yaw - this.rotation.y)), t: 0, time: Math.max(seconds, 1e-3), done }; });
  }
  /** Speelt een stemming een tijdje en gaat dan terug naar wat hij deed. Klaar na afloop, of zodra iemand anders de stemming verandert. */
  act(mood: Mood, seconds: number) {
    const before = this.stint && this.mood === this.stint.mood ? this.stint.before : this.mood; this.stint?.done();
    this.mood = mood;
    return new Promise<void>((done) => { this.stint = { mood, before, left: seconds, done }; });
  }

  /** Volledige sprong: inzakken, afzetten, zweven, landen. Klaar zodra de voeten de grond raken; opveren loopt door. */
  async leap(tl: Timeline, { to, height = 1.2, crouch = 0.16, air = 0.5, spin = 0, yaw, flip = 0 }: LeapOptions = {}) {
    const id = ++this.leaps, from = this.position.clone(), end = to?.clone() ?? from.clone(), yaw0 = this.rotation.y;
    const turn = yaw === undefined ? 0 : Math.atan2(Math.sin(yaw - yaw0), Math.cos(yaw - yaw0));
    const at = (t: number) => { if (id === this.leaps) this.jump = t; };
    await tl.tween(crouch, (t) => at(t - 1), ease.linear);
    this.bump(-3);
    await tl.tween(air, (t) => {
      if (id !== this.leaps) return;
      at(t); this.flip = flip * TAU * ease.inOut(clamp((t - 0.08) / 0.8, 0, 1));
      this.position.lerpVectors(from, end, t); this.position.y += 4 * t * (1 - t) * height;
      this.rotation.y = yaw0 + turn * Math.min(1, t * 2) + spin * TAU * ease.inOut(t);
    }, ease.linear);
    if (id !== this.leaps) return;
    this.rotation.y = yaw0 + turn; this.flip = 0;
    this.bump(5);
    void tl.tween(0.42, (t) => at(1 + t), ease.linear).then(() => { if (id === this.leaps) this.jump = null; });
  }

  /** Breekt lopen en springen af, bijvoorbeeld omdat de scène het personage verplaatst. */
  halt() { this.leaps++; this.jump = null; this.flip = 0; this.gait = 'none'; this.last.set(NaN, 0, 0); this.footing.free(); this.settled = false; this.aside = this.asideV = 0; }

  /** Nieuwe doelhouding: het verschil met wat er nu te zien is veert uit. `tempo` 1 = vlot, 0,5 = op zijn gemak. */
  private shift(tempo = 1) { this.fresh = true; this.tempo = tempo; }
  private play(def: ClipDef, tempo = 1.25) { this.clip = clipOf(this.rig, def, this.lefty); this.at = 0; this.shift(tempo); }

  /** Welke bewegingen horen bij de stemming van nu? */
  private choose(): [string, Act] {
    const { mood } = this;
    if (mood === 'dance') return ['dance', { clips: [this.temper.dance], alert: 0.25, front: FRONT }];
    // Wie nog glijdt of net struikelt, maait met zijn armen; daarna draait de wereld nog even na.
    if (mood === 'slip') { const wild = this.acting !== 'dizzy' && this.at < 0.85 || this.pace > 1; return wild ? ['flail', ACTS.flail] : ['dizzy', ACTS.dizzy]; }
    if (mood === 'swim') return this.pace > 0.7 ? ['stroke', ACTS.stroke] : ['tread', ACTS.tread];
    return mood === 'idle' ? ['idle', { clips: [], alert: 1, free: true, front: ASIDE }] : [mood, ACTS[mood]];
  }

  /** Draait bij naar de camera als zijn gezicht anders niet te zien is, en daarna weer terug. Wie met opzet met zijn rug naar ons toe rust, blijft zo staan. */
  private present(front: number | undefined, dt: number) {
    const a = front === undefined ? 0 : wrap(Math.atan2(viewer.x - this.position.x, viewer.z - this.position.z) - this.rotation.y), most = front !== ASIDE ? 2.5 : Math.abs(a) < 2.2 ? 0.6 : 0, want = Math.sign(a) * clamp(Math.abs(a) - (front ?? 0), 0, most);
    // Een camera die een beetje schuift, hoeft hij niet te volgen.
    if (front === undefined || !this.audience || !want || Math.abs(want - this.audience) > 0.5) this.audience = want;
    if (this.jump !== null && this.jump > 0) return;
    const w = this.gait === 'none' ? 8.5 : 16; this.asideV = (this.asideV + (this.audience - this.aside) * w * w * dt) / (1 + 2 * w * dt + w * w * dt * dt); this.aside += this.asideV * dt;
  }

  /** Rusten: het gewicht gaat af en toe naar het andere been, en soms is er tijd voor een geintje. */
  private wait(dt: number) {
    const { temper } = this;
    if ((this.restFor -= dt) < 0) { this.stance = (this.stance + 1 + Math.floor(Math.random() * (temper.stances.length - 1))) % temper.stances.length; this.restFor = between(...temper.rest); this.shift(temper.pace); }
    if ((this.bored -= dt) > 0 || clock < stage || !this.visible || this.lost || reducedMotion()) return;
    let i = Math.floor(Math.random() * temper.fidgets.length); if (i === this.last2) i = (i + 1) % temper.fidgets.length;
    this.last2 = i; this.fidget = clipOf(this.rig, temper.fidgets[i], this.lefty && Math.random() < 0.5); this.fidgetAt = 0; this.stance = 0; this.restFor = this.fidget.length + between(...temper.rest); this.shift(temper.pace);
    this.bored = this.fidget.length + between(6, 13); stage = clock + this.fidget.length + between(0.6, 2.2);
  }

  private land() { this.ground = this.position.y; this.lost = false; }

  /** Meet hoe snel en waarheen de scène het personage verplaatst. */
  private measure(dt: number) {
    const { v, last } = this;
    if (Number.isNaN(last.x)) { last.copy(this.position); this.lastYaw = this.rotation.y + this.aside; this.pace = this.slow = 0; this.land(); }
    v.copy(this.position).sub(last); last.copy(this.position);
    const far = Math.hypot(v.x, v.z), h = Math.max(dt, 1e-3), yaw = this.rotation.y + this.aside, turn = wrap(yaw - this.lastYaw) / h; this.lastYaw = yaw;
    // Een grote sprong in één beeld is een verplaatsing door de scène, geen beweging.
    const moved = far > 0.4 && far / h > 40 ? 0 : far; if (far && !moved) { v.setScalar(0); this.footing.free(); this.land(); } v.divideScalar(h).clampLength(0, 16);
    // De grond loopt mee over een helling. Wie zonder sprong recht omhoog gaat, klimt of vliegt: dan is er geen grond meer om op te vertrouwen.
    const rise = Math.abs(v.y), along = moved / h; if (this.jump === null || this.jump >= 1) { if (along > 0.8 && rise < along * 1.5 || rise < 0.25 && Math.abs(this.position.y - this.ground) < 0.12) this.land(); else if (this.jump === null && rise > 0.6 && Math.abs(this.position.y - this.ground) > 0.5) this.lost = true; }
    const cos = Math.cos(yaw), sin = Math.sin(yaw), x = v.x * cos - v.z * sin, z = v.x * sin + v.z * cos; v.x = x; v.z = z;
    this.pace = damp(this.pace, moved / h, 16, dt); this.slow = damp(this.slow, this.pace, 5, dt); this.spun = damp(this.spun, clamp(turn, -9, 9), 9, dt);
    if (moved / h > 0.3) { const n = Math.hypot(x, z), k = 1 - Math.exp(-20 * dt); this.dir.x += (x / n - this.dir.x) * k; this.dir.z += (z / n - this.dir.z) * k; }
    return moved;
  }

  /** Loophouding over het doel heen, met de voeten in de richting waarin het lijf echt gaat. */
  private locomote(moved: number, dt: number) {
    const { goal: f, rig, temper, dir } = this, v = this.pace / SIZE, { rate, duty } = stride(Math.max(v, 0.05), this.running, rig.leg), before = this.cycle;
    this.cycle = (this.cycle + (v > 0.3 ? moved / SIZE / (v / rate) : rate * dt)) % 1;
    walk(f, this.cycle, v, this.running, rig.leg, temper.gait, this.carrying);
    for (const s of SIDES) { const o = AT[`foot${s}`], z = f[o + 2]; f[o] += z * dir.x; f[o + 2] = z * dir.z; }
    const push = clamp((this.pace - this.slow) * 0.045, -0.12, 0.2); f[AT.lean] += push * dir.z; f[AT.lean + 1] = -clamp(this.spun * Math.min(this.pace, 5) * 0.014, -0.24, 0.24);
    f[AT.head + 1] += clamp(this.spun * 0.06, -0.35, 0.35); f[AT.chest + 1] += clamp(this.spun * 0.03, -0.2, 0.2);
    for (const at of [0, 0.5]) if (moved && (before < at || before > this.cycle) && this.cycle >= at && !(at === 0.5 && before > 0.5)) { this.onStep?.(0.3 + 0.45 * this.running); this.squashV -= 0.35 * this.running * temper.gait.bounce; }
    f[AT.wings] = 0.35 + 0.35 * this.running; f[AT.wings + 1] = 0.35 * this.running; f[AT.wings + 2] = temper.gait.arms === 'vlieg' ? 0.8 * this.running : 0; f[AT.tail] = 0.25 + 0.3 * this.running; f[AT.tail + 1] = 0.25 * Math.sin(TAU * this.cycle) * (1 - this.running * 0.4);
    return duty;
  }

  update(dt: number, _time: number) {
    const { rig, temper, goal: f, out, off, offV, speed, shown } = this, calm = reducedMotion(); clock = Math.max(clock, performance.now() / 1000);
    const { turning: t, stint } = this;
    if (t) { t.t = Math.min(1, t.t + dt / t.time); this.rotation.y = t.from + t.by * ease.inOut(t.t); if (t.t === 1) { this.turning = null; t.done(); } }
    if (stint) { stint.left -= dt; if (this.mood !== stint.mood || stint.left <= 0) { if (this.mood === stint.mood) this.mood = stint.before; this.stint = null; stint.done(); } }
    const moved = this.measure(dt), { v } = this;

    // 1. Wat speelt hij?
    const [name, act] = this.choose(), quiet = this.gait === 'none' && this.jump === null && !this.carry;
    if (name !== this.acting) { this.acting = name; this.fidget = null; this.turnOf = -1; this.clip = null; this.bored = Math.max(this.bored, between(2, 5)); this.shift(name === 'idle' ? 0.8 : 1.25); }
    if (name === 'idle') { if (quiet && !this.still && dt) this.wait(dt); }
    else if (!this.clip || this.clip.loop === null && this.at >= this.clip.length) {
      const n = act.clips.length; this.turnOf = this.turnOf < 0 ? Math.floor(Math.random() * n) : (this.turnOf + 1 + Math.floor(Math.random() * Math.max(1, n - 1))) % n; this.play(act.clips[this.turnOf]);
    }
    if (!quiet || this.still) this.fidget = null;
    this.present(quiet && !this.still ? act.front : undefined, dt);

    // Tussen twee vakjes staat een scène soms één beeld stil: dat is nog geen stoppen.
    this.paused = this.gait === 'none' ? this.paused + dt : 0;
    const go = this.gait !== 'none' || this.going && this.paused < 0.05 && this.jump === null;
    // 2. De doelhouding: ruststand, dan de stemming, dan lopen of springen.
    f.fill(0); clipOf(rig, temper.stances[name === 'idle' && quiet ? this.stance : 0]).sample(0, f);
    // Alleen in rust houden de handen de riemen of heupen vast.
    if (name !== 'idle' || go || this.jump !== null) f[AT.reachL] = f[AT.reachR] = 0;
    if (this.clip) {
      const before = this.clip.wrap(this.at); this.at += name === 'climb' ? Math.abs(v.y) * dt / 1.05 : name === 'stroke' ? dt * clamp(this.pace / 1.6, 0.7, 1.6) : dt;
      const now = this.clip.wrap(this.at); this.clip.sample(this.at, f);
      for (const [when, force] of this.clip.hits) if (before < when && now >= when || now < before && (when <= now || when > before)) { if (!calm || force < 0.5) this.onStep?.(force); }
    }
    if (this.fidget) {
      const was = this.fidgetAt; this.fidgetAt += dt; this.fidget.sample(this.fidgetAt, f);
      for (const [when, force] of this.fidget.hits) if (was < when && this.fidgetAt >= when) this.onStep?.(force);
      if (this.fidgetAt >= this.fidget.length + 0.15) this.fidget = null;
    }
    this.carrying = damp(this.carrying, this.carry ? 1 : 0, 14, dt || 1);
    this.running = damp(this.running, this.gait === 'run' ? 1 : 0, 12, go ? dt : 0);
    if (go !== this.going) {
      this.going = go; this.shift(1.5);
      if (go) { this.running = this.gait === 'run' ? 1 : 0; this.cycle = stride(3, this.running, rig.leg).duty + (this.lefty ? 0.5 : 0); this.squashV -= 0.9; }
      else if (this.pace > 1.2) { this.react = clipOf(rig, SKID, this.lefty); this.reactAt = 0; this.reactBy = Math.min(1, this.pace / 6); }
    }
    if (go) this.locomote(moved, dt);
    if (this.react) { this.reactAt += dt; this.react.sample(this.reactAt, f, this.reactBy); if (this.reactAt > this.react.length + 0.1) this.react = null; }
    const j = this.jump, aloft = j !== null && j > 0 && j < 1;
    if ((j !== null) !== this.leaping) { this.leaping = j !== null; if (j === null || j > -0.9) this.shift(1.4); }
    if (j !== null) { clipOf(rig, JUMP, this.lefty).sample(j + 1, f); this.react = null; }
    if (aloft) this.fall = Math.max(this.fall, -v.y);
    else if (this.fall > 0 && (j === null || j >= 1)) { this.onLand?.(clamp(this.fall / 6, 0.3, 1.5)); this.fall = 0; this.land(); }
    if (name === 'sit' && quiet) this.sit(f);
    if (calm) { f[AT.air] = 0; f[AT.spin] = 0; f[AT.move + 1] *= 0.6; f[AT.lean] *= 0.5; f[AT.lean + 1] *= 0.5; }

    // 3. Voeten: vast op de grond, behalve in de lucht, in het water of tijdens het lopen.
    if (go || aloft || this.clip?.free || name === 'sit') this.footing.free();
    else { this.footing.hold(f, this.settled ? out : f, this.position, this.rotation.y + this.aside, dt); if (this.footing.landed) this.onStep?.(this.footing.landed); }

    // 4. Overgang: het lijf veert met zijn eigen gewicht naar de nieuwe houding.
    if (!this.settled || !dt) { out.set(f); off.fill(0); offV.fill(0); speed.fill(0); this.settled = true; this.fresh = false; } else {
      const w = this.tempo;
      for (let c = 0; c < FRAME; c++) {
        if (this.fresh) { const d = out[c] - f[c]; off[c] = ROUND[c] ? wrap(d) : d; offV[c] = clamp(speed[c], -22, 22) * 0.6; }
        const [k, d] = SPRING[c]; offV[c] = (offV[c] - k * w * w * off[c] * dt) / (1 + d * w * dt + k * w * w * dt * dt); off[c] += offV[c] * dt;
        const next = f[c] + off[c]; speed[c] = ROUND[c] && Math.abs(next - out[c]) > 3 ? 0 : (next - out[c]) / dt; out[c] = next;
      }
      this.fresh = false;
    }
    shown.set(out);

    // 5. Leven eroverheen: blik, knipperen, adem. Bij omdraaien gaat het hoofd voorop.
    const { look } = this.gaze, { turning } = this;
    this.lead = damp(this.lead, clamp((turning ? turning.by * (1 - ease.inOut(turning.t)) : 0) + this.audience - this.aside, -0.85, 0.85), 15, dt); shown[AT.head + 1] += this.lead * 0.6; shown[AT.chest + 1] += this.lead * 0.22; shown[AT.gaze] += this.lead * 0.3;
    if (!this.still && dt) {
      this.gaze.update(dt, this.rotation.y + this.aside, aloft ? 0.3 : this.fidget ? 0.25 : go ? act.alert * 0.6 : act.alert, !!act.free && !this.fidget && !go);
      const { yaw, pitch } = look;
      shown[AT.chest + 1] += yaw * 0.16; shown[AT.neck + 1] += yaw * 0.24; shown[AT.head + 1] += yaw * 0.6; shown[AT.chest] += pitch * 0.1; shown[AT.neck] += pitch * 0.22; shown[AT.head] += pitch * 0.68; shown[AT.head + 2] += look.tilt;
      shown[AT.gaze] += look.x; shown[AT.gaze + 1] += look.y;
      this.breathe(dt, go);
    }
    this.finish(dt, look.lid, aloft);
  }

  /** Zet het zitvlak op de zitting en laat de onderbenen eroverheen hangen. */
  private sit(f: Float32Array) {
    const { rig } = this, { thighL, shinL, footL, hips } = rig.joints, { at, leg } = rig, lift = this.seat / SIZE + rig.seat - at[hips].y, knee = at[thighL].y + lift;
    f[AT.move + 1] = lift / leg; f[AT.move + 2] = -0.1;
    for (const s of SIDES) { const o = AT[`foot${s}`]; f[o + 1] += Math.max(0, knee - at[shinL].distanceTo(at[footL]) - at[footL].y) / leg; f[o + 2] += at[thighL].distanceTo(at[shinL]) * 1.05 / leg; }
  }

  /** Inademen, even vasthouden, uitblazen, pauze. Na hard lopen gaat dat sneller en dieper. */
  private breathe(dt: number, go: boolean) {
    const { shown: s } = this; this.puff = damp(this.puff, go ? this.running : 0, go ? 0.9 : 0.55, dt);
    this.breath = (this.breath + dt * (0.29 + 0.75 * this.puff)) % 1;
    const b = this.breath, up = b < 0.36 ? 0.5 - 0.5 * Math.cos(b / 0.36 * Math.PI) : b < 0.44 ? 1 : b < 0.84 ? 0.5 + 0.5 * Math.cos((b - 0.44) / 0.4 * Math.PI) : 0, k = up * (go ? 0.4 : 1 + 1.3 * this.puff);
    s[AT.chest] -= 0.035 * k; s[AT.head] += 0.018 * k; s[AT.squash] += 0.008 * k; s[AT.wings] += 0.05 * k; s[AT.gills] += 0.09 * k;
    for (const [side, m] of [['L', 1], ['R', -1]] as const) { s[AT[`shoulder${side}`] + 2] += 0.045 * k * m; s[AT[`arm${side}`] + 2] += 0.03 * k * m; }
    // Bang zijn is trillen, met korte vlagen.
    if (this.acting === 'scared' && this.at > 0.7 && !reducedMotion()) { const q = Math.sin(this.at * 71) * 0.022 * (0.35 + 0.65 * Math.max(0, Math.sin(this.at * 5.1))); s[AT.hips + 1] += q; s[AT.head + 2] += q * 1.4; s[AT.move] += q * 1.5; }
  }

  /** Legt de vlekken onder lijf en voeten, en laat ze vervagen met de hoogte. */
  private settle(s: Float32Array, air: number) {
    const { spot, puppet, rig, rotation } = this, high = this.position.y - this.ground + air, on = this.shade && !this.lost && high > -0.4 && high < 1.6 && Math.abs(rotation.x) + Math.abs(rotation.z) < 0.05 && this.mood !== 'swim' && this.mood !== 'climb' && this.acting !== 'sit';
    spot.visible = on; if (!on) return;
    spot.position.y = this.ground - this.position.y + 0.035;
    const cos = Math.cos(this.body.rotation.y) * SIZE, sin = Math.sin(this.body.rotation.y) * SIZE, hips = puppet.where('hips'); spot.spots[0].set(hips.x * cos + hips.z * sin, hips.z * cos - hips.x * sin, Math.max(0, 1 - high / 1.5));
    for (const [n, side] of SIDES.entries()) {
      const foot = puppet.where(`foot${side}`), yaw = s[AT[`sole${side}`] + 1], x = foot.x + Math.sin(yaw) * 0.07, z = foot.z + Math.cos(yaw) * 0.07, up = high + (foot.y - rig.at[rig.joints[`foot${side}`]].y) * SIZE;
      spot.spots[n + 1].set(x * cos + z * sin, z * cos - x * sin, Math.max(0, 1 - Math.max(0, up) / 0.4));
    }
  }

  /** Nasleep: veren van het lijf, vleugels, staart en kieuwen, en het gezicht. */
  private finish(dt: number, blink: number, aloft: boolean) {
    const { shown: s, limp, puppet, v, body, face0: { uLids, uGaze, uLips } } = this, air = s[AT.air] * SIZE, vy = clamp(v.y + (dt ? (air - this.lastAir) / dt : 0), -9, 9); this.lastAir = air;
    const want = 1 + s[AT.squash] + (aloft || air > 0.03 ? Math.min(0.07, Math.abs(vy) * 0.012) : 0);
    this.squashV = (this.squashV + (want - this.squash) * 300 * dt) / (1 + 17 * dt + 300 * dt * dt); this.squash = dt ? clamp(this.squash + this.squashV * dt, 0.76, 1.22) : want;
    const wide = 1 / Math.sqrt(this.squash), swim = this.acting === 'stroke' ? 1.2 : 0; this.prone = damp(this.prone, swim, 6, dt || 1);
    // Zwemmen: `position` is het wateroppervlak, het lijf hangt er tot de borst in.
    const spin = s[AT.spin] + this.aside, tip = this.flip + this.prone, sunk = this.mood === 'swim' && this.jump === null ? -0.86 + 0.06 * this.prone : 0;
    body.scale.set(wide, this.squash, wide); body.rotation.set(tip, spin, 0); body.position.set(0, air + sunk * SIZE, 0);
    if (tip) { const c = Math.cos(tip), n = Math.sin(tip), z = -n * MIDDLE; body.position.y += MIDDLE * (1 - c); body.position.x += Math.sin(spin) * z; body.position.z += Math.cos(spin) * z; }

    const spring = (x: number, vel: number, goal: number, w: number, z: number) => (vel + (goal - x) * w * w * dt) / (1 + 2 * z * w * dt + w * w * dt * dt), side = clamp(this.spun * 0.14 + v.x * 0.05, -0.9, 0.9);
    limp.raiseV = spring(limp.raise, limp.raiseV, s[AT.wings] - vy * 0.09, 15, 0.42); limp.raise = clamp(limp.raise + limp.raiseV * dt, -0.9, 1.5);
    limp.foldV = spring(limp.fold, limp.foldV, s[AT.wings + 1] + clamp(v.z * 0.05, 0, 0.35), 13, 0.5); limp.fold += limp.foldV * dt;
    limp.gillsV = spring(limp.gills, limp.gillsV, s[AT.gills] - vy * 0.1, 13, 0.32); limp.gills = clamp(limp.gills + limp.gillsV * dt, -0.9, 1);
    limp.beat += dt * (30 + 50 * s[AT.wings + 2]); const flap = s[AT.wings + 2] > 0.02 ? Math.sin(limp.beat) * Math.min(1, s[AT.wings + 2]) * 0.42 : 0;
    // Achter zo'n groot hoofd zijn vleugels van voren nauwelijks te zien: open staan ze wijd in plaats van hoog, en worden ze groter.
    const spread = Math.max(0, limp.raise), droop = Math.min(0, limp.raise);
    for (const [w, k] of [['wingL', 1], ['wingR', 0.92]] as const) { const q = puppet.loose[w]; q[0] = spread * 0.24 * k + droop * 0.6 + flap; q[1] = limp.fold * 0.8 - flap * 0.4; q[2] = spread * 0.26 * k + droop * 0.5 + limp.raiseV * 0.02 + flap * 0.6; q[3] = 1 + 0.52 * spread; }
    puppet.loose.gills = limp.gills;
    limp.tail.forEach((q, n) => {
      const lift = n ? limp.tail[n - 1][0] : s[AT.tail] * 0.6 - vy * 0.07, over = n ? limp.tail[n - 1][1] : s[AT.tail + 1] * 0.7 - side, w = 12 - n * 2;
      q[2] = spring(q[0], q[2], lift, w, 0.4); q[0] = clamp(q[0] + q[2] * dt, -0.7, 0.8); q[3] = spring(q[1], q[3], over, w, 0.4); q[1] = clamp(q[1] + q[3] * dt, -0.9, 0.9);
      puppet.loose.tail[n][0] = q[0] * (n ? 0.8 : 1); puppet.loose.tail[n][1] = q[1] * (n ? 0.8 : 1);
    });
    const { bend, bendV } = this;
    for (const [k, goal, max] of [['x', -v.x * 0.012 + s[AT.head + 2] * 0.1 + this.spun * 0.012, 0.16], ['y', -v.z * 0.012 - s[AT.head] * 0.06, 0.16], ['z', -vy * 0.016, 0.14]] as const) { bendV[k] = spring(bend[k], bendV[k], clamp(goal, -max, max), 14, 0.34); bend[k] += bendV[k] * dt; }
    this.flex.uBend.value.copy(bend); this.flex.uLife.value += dt;
    if (!dt) { limp.raise = s[AT.wings]; limp.fold = s[AT.wings + 1]; limp.gills = s[AT.gills]; }

    puppet.solve(s); this.settle(s, air);
    this.wince = Math.max(0, this.wince - dt);
    const l = AT.lids, g = AT.gaze, happy = clamp(s[l + 2], 0, 1), hurt = clamp(Math.max(s[l + 3], this.wince > 0 ? Math.min(1, this.wince * 12) : 0), 0, 1), shut = blink * (1 - happy) * (1 - hurt);
    uLids.value.set(clamp(Math.max(s[l], shut), 0, 1), clamp(Math.max(s[l + 1], shut), 0, 1), happy * (1 - hurt), hurt);
    uGaze.value.set(clamp(s[g], -0.32, 0.32), clamp(s[g + 1], -0.28, 0.28), clamp(s[g + 2], 0, 1), clamp(s[g + 3], -1, 1));
    uLips.value.set(clamp(s[AT.lips], -1, 0.6), clamp(s[AT.lips + 1], -0.5, 1), 0, 0);
  }
}
