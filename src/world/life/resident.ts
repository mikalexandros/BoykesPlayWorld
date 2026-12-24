import { Color, Vector3, type Object3D } from 'three';
import { clamp, lerp } from '../../core/noise';
import { ACTS, JOBS, leapsAt, type Moment } from './acts';
import { BONE, BONES } from './body';
import { emotes } from './emotes';
import { G, type Gesture } from './gestures';
import type { Act, Emote, Happening, Hat, Hold, Resident, ResidentOptions, Species } from './index';
import { ease, mix, newPose, P, play, type Clip } from './pose';
import { ROOT, type Kind, type Rig } from './rig';
import { ROW, STRIDE } from './skin';
import { HATS, HOLDS } from './wear';

const GRAVITY = 17, TAU = Math.PI * 2;
const wrap = (a: number) => a - TAU * Math.round(a / TAU);
const pick = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];
const between = (a: number, b: number) => a + Math.random() * (b - a);

/** Wat alle bewoners in dit beeld delen. */
export interface Stage {
  ground(x: number, z: number): number;
  /** Teller van de gezamenlijke maat. */
  beat: number;
  /** Minder beweging gewenst: ademen en knipperen, geen gespring. */
  calm: boolean;
  /** Seconden tot er weer een ballonnetje uit zichzelf mag verschijnen, zodat het er nooit vol mee hangt. */
  hush: number;
}
/** Hoe zwaar iets weegt (belangrijker gaat voor) en hoelang het duurt. */
const NEWS: Record<Happening, readonly [weight: number, seconds: number]> = { pass: [0, 2.4], land: [1, 1.8], start: [2, 3.8], good: [3, 3.6], bad: [3, 3.8], win: [4, 8] };
/** Na een overwinning houdt niemand zich in: steeds opnieuw, met nauwelijks een adempauze. */
const PARTY: readonly Gesture[] = ['juich', 'juich', 'klap', 'wip'], WILD = [0.05, 0.7] as const;
/** Wat iemand nog doet als er minder beweging gewenst is: niets waarbij hij van de grond komt. */
const EASY: readonly Gesture[] = ['zwaai', 'knik'];
/** Hoelang een graver over wegduiken en bovenkomen doet. */
const DIVE = 0.85, RISE = 1.05;
/** Waar het licht van een lantaarn vandaan komt, gerekend vanaf de hand. */
const FLAME = [0, 0.2, 0.3] as const;

/** Een voet staat vast op de grond en zet pas een stap als het lijf te ver weg is. Zo schuift er nooit een. */
class Foot {
  x = 0; y = 0; z = 0; yaw = 0; toe = 0; up = 0; t = 1;
  private fx = 0; private fy = 0; private fz = 0; private fyaw = 0;
  constructor(readonly side: 1 | -1) {}
  put(x: number, y: number, z: number, yaw: number) { this.x = x; this.y = y; this.z = z; this.yaw = yaw; this.toe = this.up = 0; this.t = 1; }
  lift() { this.fx = this.x; this.fy = this.y; this.fz = this.z; this.fyaw = this.yaw; this.t = 0; }
  swing(dt: number, x: number, y: number, z: number, yaw: number, height: number) {
    this.t = Math.min(1, this.t + dt); const k = ease(this.t), far = clamp(Math.hypot(x - this.fx, z - this.fz) / 0.16, 0.45, 1);
    this.x = lerp(this.fx, x, k); this.z = lerp(this.fz, z, k); this.y = lerp(this.fy, y, k); this.yaw = this.fyaw + wrap(yaw - this.fyaw) * k;
    this.up = Math.sin(Math.PI * this.t); this.toe = Math.sin(TAU * this.t) * 0.5 * far; this.y += this.up * height * far;
    if (this.t >= 1) this.up = this.toe = 0;
  }
}

/** Eén bewoner: onthoudt waar hij mee bezig is, kijkt om zich heen en beweegt daar natuurlijk naartoe. */
export class Dweller implements Resident {
  readonly position: Vector3; yaw: number; watch: Vector3 | null = null; hat: Hat; hold: Hold;
  readonly row = new Float32Array(STRIDE);
  /** Waar hij echt staat, ook op een rijdende wagon; ballonnetjes en blikken volgen dit punt. */
  readonly world = new Vector3(); private turned = 0; private slopeAt = 1e9;
  seen = false; close = false; px = 0; debt = 0; gone = false;
  readonly scale: number; readonly on: Object3D | null;
  /** Wie er samen danst, deelt dit nummer. */
  troop = 0;

  private doing: Act; private readonly flat: boolean; private readonly busy: boolean; private readonly seed = Math.random() * 100; private readonly tempo: number;
  private t = Math.random() * 100; private aim: number; private lastX = 0; private lastZ = 0; private lastBeat = 0;
  private readonly now = newPose(); private readonly was = newPose(); private blend = 0;
  // Gebaren
  private clip: Clip | null = null; private clipT = 0; private mirror = false; private last: Gesture | null = null; private next: Gesture | null = null; private rest = between(0.3, 5);
  // Kijken
  private headYaw = 0; private headYawV = 0; private headNod = 0; private headNodV = 0; private eyeX = 0; private eyeY = 0; private glance: Dweller | null = null; private glanceYaw = 0; private glanceNod = 0; private glanceFor = between(0, 3);
  private blinkIn = between(0.5, 4); private blink = 0; private twice = false;
  // Wat zijn soort zelf onthoudt, en waar een graver is: 0 = boven, 1 = weg, daartussen op weg erheen (tot 1) of terug (tot 2)
  private readonly mem = new Float32Array(12); private shown = true; private dig = 0;
  // Veer en sprong
  private q = 0; private qv = 0; private crouch = 0; private leap = 0; private air = 0; private vy = 0; private grounded = 1;
  // Voeten
  private readonly feet: readonly [Foot, Foot] = [new Foot(1), new Foot(-1)]; private still = 0; private speed = 0; private going = 0; private stride = 0;
  // Pad
  private readonly path: readonly (readonly [number, number])[]; private readonly loop: boolean; private readonly pace: number; private readonly along: number[] = [0]; private readonly bends: number[] = [];
  private mark = 0; private way = 1; private pause = between(0, 1.5); private stopAt = between(4, 14); private goalX = 0; private goalZ = 0; private readonly homeX: number; private readonly homeZ: number;
  // Nieuws
  private news: Happening | null = null; private readonly spot = new Vector3(); private newsIn = 0; private newsFor = 0; private wavedAt = -99;

  constructor(readonly species: Species, readonly kind: Kind, o: ResidentOptions, ground: (x: number, z: number) => number, private readonly bye: (d: Dweller) => void) {
    const at = o.at; this.on = o.on ?? null; this.flat = !!o.on || at instanceof Vector3 || at.length === 3;
    this.position = at instanceof Vector3 ? at.clone() : at.length === 3 ? new Vector3(at[0], at[1], at[2]) : new Vector3(at[0], ground(at[0], at[1]), at[1]);
    this.homeX = this.goalX = this.position.x; this.homeZ = this.goalZ = this.position.z; this.yaw = this.aim = o.yaw ?? 0; this.scale = o.scale ?? 1; this.doing = o.act ?? 'idle'; this.hat = o.hat ?? 'geen'; this.hold = o.hold ?? 'geen'; this.busy = o.busy ?? false; this.pace = o.pace ?? between(0.75, 1.05) * (kind.pace ?? 1); this.tempo = between(0.9, 1.1) * (kind.tempo ?? 1); this.loop = o.loop ?? false;
    this.path = o.path && o.path.length > 1 ? o.path : []; this.measure(); this.dye(o.look ?? 0); this.world.copy(this.position); this.lastX = this.position.x; this.lastZ = this.position.z; this.plant(ground);
  }

  get act() { return this.doing; }
  set act(a: Act) { if (a === this.doing) return; this.doing = a; this.cut(); this.clip = this.next = null; this.rest = between(0.2, 1.4); }
  get tall() { return this.kind.tall * this.scale; }
  get visible() { return this.shown; }
  /** Wie graaft duikt eerst weg, behalve als niemand het ziet; de rest is er meteen wel of niet. */
  set visible(on: boolean) { this.shown = on; if (!this.kind.burrow || (!on && !this.seen)) this.dig = on ? 0 : 1; }
  /** Is er iets van hem te zien? */
  get there() { return this.dig !== 1; }
  remove() { if (!this.gone) { this.gone = true; this.leave(); this.bye(this); } }
  emote(kind: Emote, seconds = 1.4) { emotes.show(kind, this.world, this.tall + 0.28, seconds); }
  hop(height = 0.3) { if (this.crouch <= 0 && this.air <= 0) { this.crouch = 0.09; this.leap = height; } }
  /** Verrast door een tik op het scherm. */
  startle() { this.perform('tik', false); this.emote(pick<Emote>(['uitroep', 'hart', 'lach', 'noot', 'ster']), 1.2); }

  /** Hoort dat er iets gebeurt; `delay` laat de reactie als een golf door een groep gaan. */
  hear(what: Happening, at: Vector3, delay: number) {
    const [weight, seconds] = NEWS[what];
    if (this.doing === 'sleep' && what !== 'win' && what !== 'start') return;
    if (this.busy && what !== 'win') return;
    if (this.news && (NEWS[this.news][0] > weight || this.news === what)) { this.spot.copy(at); if (this.news === what) this.newsFor = Math.max(this.newsFor, seconds * 0.7); return; }
    this.news = what; this.spot.copy(at); this.newsIn = delay; this.newsFor = seconds;
  }

  // --- denken: elk beeld, ook als niemand kijkt ---
  live(dt: number, stage: Stage, crowd: readonly Dweller[]) {
    const { position: p } = this; this.t += dt * this.tempo; this.debt += dt;
    if (this.newsIn > 0) { this.newsIn -= dt; if (this.newsIn <= 0 && this.news && this.seen) this.answer(this.news, stage); }
    else if (this.news) { this.newsFor -= dt; if (this.newsFor <= 0 && !this.clip) { this.news = null; this.rest = between(0.6, 2); this.cut(); } }
    if (this.dig % 1 || (this.dig === 1) === this.shown) this.burrow(dt);
    if (this.doing === 'walk' && !stage.calm) this.stroll(dt); else this.speed = 0;
    if (!this.flat && (p.x !== this.lastX || p.z !== this.lastZ)) p.y = stage.ground(p.x, p.z);
    if (!this.seen) { this.lastX = p.x; this.lastZ = p.z; return; }
    this.gesture(dt, stage); this.look(dt, stage, crowd); this.bounce(dt, stage); this.step(dt, stage);
    this.blend = Math.max(0, this.blend - dt / 0.22);
  }
  /** Maakt elke duik af voordat hij aan de volgende begint. */
  private burrow(dt: number) { const { dig } = this, next = dig + dt / (dig < 1 ? DIVE : RISE); this.dig = dig < 1 && next >= 1 ? 1 : next >= 2 ? 0 : next; }
  /** Komt net in beeld: niemand zag hem aankomen, dus hij staat er gewoon. */
  enter(stage: Stage) {
    this.aim = this.yaw; this.plant(stage.ground); this.clip = this.next = null; this.air = this.vy = this.crouch = this.q = this.qv = this.blend = this.headYaw = this.headNod = this.headYawV = this.headNodV = 0; this.grounded = this.debt = 1; this.lastBeat = Math.floor(stage.beat); this.seen = true;
  }

  /** Verdwijnt uit beeld, en zijn ballonnetje gaat mee. */
  leave() { this.seen = false; emotes.hide(this.world); }

  /** Is hij even afgeleid van zijn bezigheid? Zitten, slapen en zwemmen gaat gewoon door. */
  private get mode(): Act { return !this.news || this.newsIn > 0 || !ACTS[this.doing].planted ? this.doing : this.news === 'good' || this.news === 'win' ? 'cheer' : 'idle'; }
  private cut() { this.was.set(this.now); this.blend = 1; }

  private answer(what: Happening, stage: Stage) {
    const roll = Math.random(); this.cut(); this.clip = this.next = null; this.blinkIn = 0.02;
    if (stage.calm) { if (roll < 0.4 && what !== 'bad') this.perform(pick(EASY)); return; }
    switch (what) {
      case 'pass': if (roll < 0.36 && this.t - this.wavedAt > 9) { this.wavedAt = this.t; this.perform('zwaai'); } else if (roll < 0.55) this.perform('knik'); break;
      case 'land': this.perform(roll < 0.6 ? 'knik' : 'wip'); break;
      case 'good': this.perform(roll < 0.62 ? 'juich' : 'klap'); this.say('ster', stage); break;
      case 'bad': this.perform('schrik'); this.next = Math.random() < 0.55 ? 'giechel' : 'zucht'; this.say('uitroep', stage); break;
      case 'start': this.perform('dag'); break;
      case 'win': this.perform(this.doing === 'sleep' ? 'schrikwakker' : roll < 0.7 ? 'juich' : 'klap'); this.say(pick<Emote>(['ster', 'hart', 'noot']), stage); break;
    }
  }
  private perform(g: Gesture, own = false) {
    this.cut(); this.clip = this.kind.own?.[g] ?? G[g]; this.clipT = 0; this.last = g;
    // Met iets in de hand doet de andere arm het gebaar, behalve als het gebaar over dat ding gaat.
    this.mirror = !own && (this.hold !== 'geen' || Math.random() < 0.5);
  }

  private gesture(dt: number, stage: Stage) {
    const c = this.clip, was = this.clipT, planted = ACTS[this.doing].planted, b = Math.floor(stage.beat), { mode } = this;
    if (b !== this.lastBeat) {
      this.lastBeat = b;
      // Op de maat: dansers springen samen, wie juicht springt wanneer hij het niet meer houdt.
      if (!stage.calm && mode === 'dance' && leapsAt(b, this.troop)) this.hop(0.36);
      if (!stage.calm && mode === 'cheer' && !c && Math.random() < 0.4) this.hop(0.13);
    }
    if (c) {
      this.clipT += dt * this.tempo;
      for (const [at, height] of c.hops) if (was <= at && this.clipT > at && !stage.calm) this.hop(planted ? height : height * 0.35);
      if (c.emote && was <= c.emote[0] && this.clipT > c.emote[0]) this.say(c.emote[1], stage);
      if (this.clipT >= c.seconds) {
        this.clip = null; const [min, max] = this.news === 'win' ? WILD : this.job()?.rest ?? ACTS[this.doing].rest; this.rest = between(min, max);
        if (this.next) { const n = this.next; this.next = null; this.perform(n); }
      }
      return;
    }
    this.murmur(dt, stage);
    if (this.news) { if (this.news === 'win' && this.newsIn <= 0 && this.newsFor > 1.5 && this.doing !== 'sleep' && !stage.calm && (this.rest -= dt) <= 0) this.perform(pick(PARTY)); return; }
    if ((this.doing === 'walk' && this.pause <= 0) || stage.calm) return;
    this.rest -= dt; if (this.rest > 0) return;
    const job = this.job(), list = job ? (this.doing === 'work' ? job.work : job.pause ?? job.work) : ACTS[this.doing].gestures;
    if (!list.length) { this.rest = 9; return; }
    let g = pick(list); if (g === this.last && !job) g = pick(list);
    this.perform(g, !!job && this.hold !== 'geen');
  }
  private job() { return this.doing === 'work' || this.doing === 'idle' || this.doing === 'walk' ? JOBS[this.hold] : undefined; }
  /** Muzikanten en slapers laten af en toe iets van zich horen. */
  private murmur(dt: number, stage: Stage) {
    if (this.news || Math.random() > dt * 0.34) return;
    if (this.doing === 'sleep') this.say('zzz', stage, 2.2); else if (this.doing === 'music') this.say('noot', stage);
  }
  /** Ballonnetje uit zichzelf: om de beurt, zodat een groep er nooit vol mee hangt. */
  private say(kind: Emote, stage: Stage, seconds = 1.5) { if (stage.hush > 0 || this.px < 16) return; stage.hush = this.news ? 0.35 : 1.3; this.emote(kind, seconds); }

  // --- lopen ---
  private measure() {
    const { path: p } = this, n = p.length;
    for (let i = 1; i < n; i++) this.along.push(this.along[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    if (this.loop && n) this.along.push(this.along[n - 1] + Math.hypot(p[0][0] - p[n - 1][0], p[0][1] - p[n - 1][1]));
    for (let i = 0; i < n; i++) {
      const a = p[(i + n - 1) % n], b = p[i], c = p[(i + 1) % n], end = !this.loop && (i === 0 || i === n - 1);
      this.bends.push(end ? 1 : (1 - Math.cos(Math.atan2(b[0] - a[0], b[1] - a[1]) - Math.atan2(c[0] - b[0], c[1] - b[1]))) / 2);
    }
    if (!n) return;
    // Begint op het pad waar hij het dichtst bij staat.
    let best = 1e9;
    for (let s = 0; s <= this.along[this.along.length - 1]; s += 0.1) { this.onPath(s); const d = Math.hypot(this.goalX - this.position.x, this.goalZ - this.position.z); if (d < best) { best = d; this.mark = s; } }
    this.onPath(this.mark);
  }
  /** Zet het lokpunt op `s` langs het pad en geeft terug hoeveel hij daar voor een bocht moet inhouden. */
  private onPath(s: number): number {
    const { path: p, along } = this, last = along.length - 1; let i = 0; while (i < last - 1 && along[i + 1] < s) i++;
    const a = p[i], b = p[(i + 1) % p.length], k = clamp((s - along[i]) / (along[i + 1] - along[i] || 1));
    this.goalX = lerp(a[0], b[0], k); this.goalZ = lerp(a[1], b[1], k);
    const near = (d: number, bend: number) => bend * (1 - clamp(d / 0.8));
    return 1 - 0.62 * Math.max(near(s - along[i], this.bends[i]), near(along[i + 1] - s, this.bends[(i + 1) % p.length]));
  }
  private stroll(dt: number) {
    const { position: p, pace } = this, dx = this.goalX - p.x, dz = this.goalZ - p.z, far = Math.hypot(dx, dz), standing = !!this.news || (this.pause > 0 && far < 0.03);
    if (this.pause > 0) { if (!this.clip) this.pause -= dt; } else if (!this.news && far < 0.5) this.lure(dt);
    let want = standing || far < 0.015 ? 0 : pace * Math.min(1, Math.sqrt(far / 0.28));
    if (far > 0.05 && !standing) {
      const h = Math.atan2(dx, dz); this.yaw = h;
      // Een krab loopt opzij, en kiest de kant waarbij we zijn gezicht zien.
      if (this.kind.gait === 'zij') this.yaw = Math.sin(h) > 0 ? h - Math.PI / 2 : h + Math.PI / 2; else want *= clamp(Math.cos(h - this.aim) * 1.6 - 0.45);
    }
    if (this.kind.gait === 'wip') {
      // Vooruit gaat het alleen in de lucht: neerkomen, even wachten, afzetten.
      if (this.air > 0) want = this.speed = pace * 1.8; else { this.speed = 0; this.still = want > 0.1 ? this.still + dt : 0; if (this.still > 0.12) { this.still = 0; this.hop(0.17); } want = 0; }
    }
    this.speed += (want - this.speed) * Math.min(1, dt * 9);
    if (far > 1e-4) { const go = Math.min(far, this.speed * dt) / far; p.x += dx * go; p.z += dz * go; }
  }
  /** Schuift het lokpunt verder over het pad, met een pauze aan het eind en af en toe onderweg. */
  private lure(dt: number) {
    if (!this.path.length) { this.pause = between(1.2, 4); const a = Math.random() * TAU, r = between(0.3, 0.9); this.goalX = this.homeX + Math.sin(a) * r; this.goalZ = this.homeZ + Math.cos(a) * r; return; }
    const total = this.along[this.along.length - 1]; this.mark += this.way * this.pace * this.onPath(this.mark) * dt; this.stopAt -= dt;
    if (this.loop) this.mark = (this.mark + total) % total;
    else if (this.mark >= total || this.mark <= 0) { this.mark = clamp(this.mark, 0, total); this.way = -this.way; this.pause = between(1.4, 4.5); this.rest = between(0.3, 1.2); }
    if (this.stopAt <= 0) { this.stopAt = between(7, 20); this.pause = between(1.2, 3); this.rest = 0.3; }
    this.onPath(this.mark);
  }

  // --- kijken: ogen eerst, dan het hoofd, dan pas het lijf ---
  private look(dt: number, stage: Stage, crowd: readonly Dweller[]) {
    const { world: w } = this, asleep = this.doing === 'sleep' && this.news !== 'win', told = this.news && this.newsIn <= 0 ? this.spot : this.watch;
    this.glanceFor -= dt;
    if (this.glanceFor <= 0) {
      this.glance = null; this.glanceFor = between(1.4, 4.6); const r = Math.random();
      if (r < 0.38) { this.glanceYaw = this.glanceNod = 0; } else if (r < 0.66) { const d = pick(crowd); if (d !== this && Math.abs(d.world.x - w.x) + Math.abs(d.world.z - w.z) < 5) this.glance = d; } else { this.glanceYaw = between(-1.1, 1.1); this.glanceNod = between(-0.25, 0.3); }
    }
    let yaw = this.glanceYaw, nod = this.glanceNod, wish = this.yaw; const point = told ?? this.glance?.world;
    if (point) {
      const dx = point.x - w.x, dz = point.z - w.z, far = Math.hypot(dx, dz), a = wrap(Math.atan2(dx, dz) - this.turned - this.aim);
      yaw = a; nod = -Math.atan2(point.y + (told ? 1 : 0.8) - w.y - this.tall * 0.7, Math.max(0.6, far)) - 0.05;
      if (told && Math.abs(a) > 0.75 && ACTS[this.doing].planted) wish = this.aim + a - Math.sign(a) * 0.35; else if (!told && Math.abs(a) > 1.5) yaw = 0;
      if (told && this.news === 'bad' && this.clip) yaw *= 0.7;
    }
    if (asleep || stage.calm && !told) yaw = nod = 0;
    yaw = clamp(yaw, -1.25, 1.25); nod = clamp(nod, -0.6, 0.55);
    // Het hoofd komt met een veertje achter de ogen aan.
    const pull = this.clip?.looks ? 0.3 : 1;
    this.headYawV += ((yaw * 0.72 * pull - this.headYaw) * 95 - this.headYawV * 15) * dt; this.headYaw += this.headYawV * dt;
    this.headNodV += ((nod * 0.62 * pull - this.headNod) * 95 - this.headNodV * 15) * dt; this.headNod += this.headNodV * dt;
    const ex = clamp((yaw * pull - this.headYaw) / 0.42, -1, 1), ey = clamp((nod * pull - this.headNod) / 0.4, -1, 1), quick = Math.min(1, dt * 26);
    if (Math.abs(ex - this.eyeX) > 0.9 && this.blinkIn > 0.3) this.blinkIn = 0.01;
    this.eyeX += (ex - this.eyeX) * quick; this.eyeY += (ey - this.eyeY) * quick;
    const d = wrap(wish - this.aim); this.aim += clamp(d * Math.min(1, dt * 8), -5 * dt, 5 * dt);
    this.blinkIn -= dt;
    if (this.blinkIn <= 0) { this.blink = BLINK; this.blinkIn = this.twice ? between(1.8, 5.5) : Math.random() < 0.2 ? ((this.twice = true), 0.22) : between(1.8, 5.5); if (this.blinkIn > 1) this.twice = false; }
    this.blink = Math.max(0, this.blink - dt);
  }

  // --- veren en springen ---
  private bounce(dt: number, stage: Stage) {
    let rest = 0, stiff = 260;
    if (this.crouch > 0) { this.crouch -= dt; rest = -0.2; stiff = 620; if (this.crouch <= 0) { this.vy = Math.sqrt(2 * GRAVITY * this.leap); this.air = 1e-4; this.qv = 1.6; } }
    else if (this.air > 0) {
      this.vy = Math.max(this.vy - GRAVITY * dt, -(this.kind.glide ?? 99)); this.air += this.vy * dt; rest = Math.min(0.12, Math.abs(this.vy) * 0.028);
      if (this.air <= 0) { this.air = 0; this.qv = -0.55 + this.vy * 0.62; this.vy = 0; this.grounded = 1; this.plant(stage.ground); }
    }
    this.qv += ((rest - this.q) * stiff - this.qv * 15) * dt; this.q = clamp(this.q + this.qv * dt, -0.34, 0.3);
    const down = this.air <= 0 && ACTS[this.mode].planted ? 1 : 0; this.grounded += (down - this.grounded) * Math.min(1, dt * (down ? 9 : 24));
  }

  // --- voeten ---
  private home(f: Foot, out: { x: number; z: number }) {
    const h = this.kind.foot!, c = Math.cos(this.aim) * this.scale, s = Math.sin(this.aim) * this.scale;
    out.x = this.position.x + f.side * h.x * c + h.z * s; out.z = this.position.z - f.side * h.x * s + h.z * c;
  }
  private plant(ground: (x: number, z: number) => number) { if (this.kind.foot) for (const f of this.feet) { this.home(f, SPOT); f.put(SPOT.x, this.flat ? this.position.y : ground(SPOT.x, SPOT.z), SPOT.z, this.aim); } }
  private step(dt: number, stage: Stage) {
    const { position: p, scale: s } = this, h = this.kind.foot, vx = dt ? (p.x - this.lastX) / dt : 0, vz = dt ? (p.z - this.lastZ) / dt : 0, v = Math.hypot(vx, vz), jump = v * dt > 1.5;
    this.lastX = p.x; this.lastZ = p.z; this.going += (clamp(v / Math.max(0.5 * (this.kind.pace ?? 1), this.pace * 0.8)) - this.going) * Math.min(1, dt * 9);
    if (!h) return;
    if (jump || this.air > 0) { this.plant(stage.ground); return; }
    if (this.doing !== 'walk' || this.kind.gait !== 'wip') this.still = v > 0.06 ? 0 : this.still + dt;
    const seconds = h.seconds / Math.max(1, v / (1.15 * s)), [l, r] = this.feet, c = Math.cos(this.aim), n = Math.sin(this.aim); let ahead = 0, worst: Foot | null = null, most = 1;
    for (const f of this.feet) {
      this.home(f, SPOT); const { x, z } = SPOT;
      if (f.t < 1) { const left = (1 - f.t) * seconds + seconds * 0.5, tx = x + vx * left, tz = z + vz * left; f.swing(dt / seconds, tx, this.flat ? p.y : stage.ground(tx, tz), tz, this.aim, h.lift * s); if (f.t >= 1) this.qv -= 0.3 * this.going + 0.12; }
      else {
        const e = Math.hypot(x - f.x, z - f.z) / (h.reach * s), turn = Math.abs(wrap(this.aim - f.yaw)), bad = Math.max(e, turn / 0.42), settle = this.still > 0.14 && (e > 0.22 || turn > 0.09) ? 1.001 : 0, urge = Math.max(bad, settle);
        if (urge > most) { most = urge; worst = f; }
      }
      ahead += f.side * ((f.x - x) * n + (f.z - z) * c);
    }
    if (worst && ACTS[this.mode].planted && (worst === l ? r : l).t >= 1) worst.lift();
    this.stride += (clamp(ahead / (h.reach * 2 * s), -1, 1) - this.stride) * Math.min(1, dt * 22);
  }

  // --- houding: alleen voor wie in beeld is ---
  dye(look: number) {
    const c = new Color(), { row } = this, own = [0xef3e36, 0xffc61a, 0x1789e6, 0x2fb457, 0xff8a1f, 0x17b8b0][Math.floor(Math.random() * 6)];
    [...this.kind.looks[((look % 4) + 4) % 4], own].forEach((hex, i) => c.setHex(hex).toArray(row, ROW.tint + i * 4));
  }
  /** Rekent de houding van dit moment uit en schrijft hem in `row`. */
  pose(rig: Rig, stage: Stage) {
    const { kind, now, position: at, scale: s, row, aim, hold } = this, ware = hold === 'geen' ? null : HOLDS[hold], act = ACTS[this.mode], { foot } = kind, m = MOMENT;
    m.t = this.t; m.beat = stage.beat + (this.seed % 1 - 0.5) * 0.05; m.seed = this.seed; m.troop = this.troop; m.stride = this.stride; m.going = this.going; m.act = this.mode; m.perch = this.flat && this.doing === 'sit'; m.air = this.air; m.fall = this.air > 0 ? Math.max(0, -this.vy) : 0; m.hold = hold; m.carry = ware; m.low = kind.seat; m.deep = kind.deep; m.upright = !!kind.upright;
    now.fill(0); (stage.calm && act.planted ? ACTS.idle : act).pose(now, m);
    if (this.clip) play(now, this.clip, this.clipT, this.mirror, !ware?.both || !this.mirror);
    if (this.blend > 0) mix(now, this.was, ease(this.blend));

    // Stappen, vallen, kijken en knipperen komen er los overheen: die mogen nooit vertraagd zijn.
    const p = KEEP; p.set(now);
    if (foot) {
      const [l, r] = this.feet, k = 0.45 + 0.55 * this.going, sway = r.up - l.up;
      p[P.y] += Math.max(l.up, r.up) * foot.bob * k; p[P.roll] += sway * foot.roll * k; p[P.x] += sway * 0.035 * k; p[P.tilt] -= sway * foot.roll * 0.55 * k; p[P.sway] += sway * 0.2 * k;
    }
    if (this.air > 0) {
      const fall = clamp(-this.vy * 0.25, -0.5, 1), up = ease(this.air / 0.12), arms = (0.5 + 0.7 * fall) * up;
      p[P.upL] += arms; p[P.upR] += arms; p[P.tuft] -= this.vy * 0.09 * up; p[P.stepL] += 0.05 * up; p[P.stepR] -= 0.05 * up; p[P.toeL] += 0.5 * up; p[P.toeR] += 0.6 * up;
    }
    p[P.turn] += this.headYaw; p[P.nod] += this.headNod; p[P.gazeX] = clamp(p[P.gazeX] + this.eyeX, -1, 1); p[P.gazeY] = clamp(p[P.gazeY] + this.eyeY, -1, 1);
    p[P.squash] = clamp(p[P.squash] + this.q, -0.36, 0.32); p[P.tuft] += this.qv * 0.09;
    const shut = this.blink > 0 ? Math.sin(Math.PI * this.blink / BLINK) ** 0.5 : 0;
    rig.dt = this.debt; rig.mem = this.mem; rig.dig = this.dig; rig.pool.r = 0;

    const y = at.y + this.air, spin = aim + p[P.spin]; rig.kind = kind; rig.root(at.x, y, at.z, spin, s); kind.pose(rig, p, m);
    if (foot) {
      const g = this.dig ? 0 : this.grounded, c = Math.cos(spin) * s, n = Math.sin(spin) * s, cs = Math.cos(p[P.spin]), sn = Math.sin(p[P.spin]);
      for (const f of this.feet) {
        const left = f.side > 0, step = p[left ? P.stepL : P.stepR], lift = p[left ? P.liftL : P.liftR] * s, dx = f.x - at.x, dz = f.z - at.z, x = f.side * foot.x + p[P.x] * 0.8, z = foot.z + step;
        rig.foot(left ? BONE.legL : BONE.legR, f.side, at.x + lerp(x * c + z * n, dx * cs + dz * sn + step * n, g), lerp(y, f.y, g) + lift, at.z + lerp(z * c - x * n, dz * cs - dx * sn + step * c, g), lerp(spin, f.yaw + p[P.spin], g), p[left ? P.toeL : P.toeR] + f.toe * g, s);
      }
    }
    rig.face(p); rig.hat(this.hat !== 'geen' && HATS[this.hat].closed);
    if (ware) { rig.hand(BONE.handR, -1, ware.grip, p, s); if (ware.both) rig.hand(BONE.handL, 1, ware.grip, p, s); if (ware.front) rig.front(ware.front === 'mond', p); if (ware.shine) rig.shine(BONE.handR, FLAME, ware.shine); }

    if (!this.flat && Math.abs(at.x + at.z * 1.3 - this.slopeAt) > 0.1) this.incline(stage.ground);
    const { b } = rig, n = BONES * 12, on = this.on?.matrixWorld.elements, o = ROOT * 12;
    if (on) for (let i = 0; i < n; i += 12) for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) row[i + r * 4 + c] = on[r] * b[i + c] + on[r + 4] * b[i + 4 + c] + on[r + 8] * b[i + 8 + c] + (c === 3 ? on[r + 12] : 0);
    else for (let i = 0; i < n; i++) row[i] = b[i];
    row[ROW.lids] = Math.max(p[P.shutL], shut); row[ROW.lids + 1] = Math.max(p[P.shutR], shut); row[ROW.lids + 2] = shut > p[P.shutL] ? p[P.arc] * p[P.shutL] : p[P.arc]; row[ROW.lips] = p[P.gape]; row[ROW.lips + 1] = p[P.smile]; row[ROW.lips + 2] = kind.eye.w / (kind.eye.r * 0.84); row[ROW.lips + 3] = kind.eye.h ** 2 / (kind.eye.r * kind.eye.w * 0.84);
    row[ROW.spot] = at.x + b[o] * p[P.x] + b[o + 2] * p[P.z]; row[ROW.spot + 1] = at.y; row[ROW.spot + 2] = at.z + b[o + 8] * p[P.x] + b[o + 10] * p[P.z];
    // Op een bankje, een rand of een voertuig zou de vlek ernaast in de lucht hangen.
    row[ROW.spot + 3] = on || this.doing === 'swim' || (this.flat && this.doing === 'sit') ? 0 : kind.shade * s * (1 - 0.45 * clamp(this.air / 0.5)) * (this.dig ? clamp(Math.abs(this.dig - 1) * 5) : 1);
    const { pool: [px, pz, pr] } = ROW; row[px] = rig.pool.x; row[pz] = rig.pool.z; row[pr] = on ? 0 : rig.pool.r;
    this.debt = 0;
  }
  /** Legt de schaduwvlek op de helling waar hij staat. */
  private incline(ground: Stage['ground']) {
    const { x, z } = this.position, r = this.kind.shade * this.scale; this.slopeAt = x + z * 1.3;
    this.row[ROW.tint + 3] = clamp((ground(x + r, z) - ground(x - r, z)) / (2 * r), -0.7, 0.7); this.row[ROW.tint + 7] = clamp((ground(x, z + r) - ground(x, z - r)) / (2 * r), -0.7, 0.7);
  }
  /** Werkt bij waar hij in de wereld staat. Zijn voertuig is dit beeld misschien al verder gereden dan de rest van de wereld weet. */
  locate() {
    const { on } = this; this.world.copy(this.position); if (!on) return;
    on.updateWorldMatrix(true, false); this.world.applyMatrix4(on.matrixWorld); const e = on.matrixWorld.elements; this.turned = Math.atan2(e[8], e[10]);
  }
}
const SPOT = { x: 0, z: 0 }, KEEP = newPose(), BLINK = 0.15, DIVE = 0.85, RISE = 1.05;
/** Waar het licht van een lantaarn vandaan komt, gerekend vanaf de hand. */
const FLAME = [0, 0.2, 0.3] as const;
const MOMENT: Moment = { t: 0, beat: 0, seed: 0, troop: 0, stride: 0, going: 0, act: 'idle', perch: false, air: 0, fall: 0, hold: 'geen', carry: null, low: 0, deep: 0, upright: false };
