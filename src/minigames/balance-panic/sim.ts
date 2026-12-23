import type { MiniResult } from '../../game/minigame-rules';
import { Sim, STEP, type Goal, type LiveSeat, type Mover, type PlayerInput, type SimConfig } from '../sim';
import { Minds } from './bots';

/** Maten in meters. x = rechts, y = van de camera af; het midden van de plaat is (0, 0). */
export const R = 6.5, BODY = 0.52;
/** Zoveel seconden brandt de rand al rood voordat de plaat die kant op gaat, en zo lang is een bal al te zien voordat hij neerkomt. */
export const WARN = 0.9, THROW = 1.4;
export const SPEED = 4.8;
/** Bij 1 tegen 3 en samenwerken is er een vaste speeltijd; anders dwingt de finale vóór `LIMIT` een einde af. */
export const LIMIT = 55, FINALE = 34, SHIFT = 40;
/** Hoeveel grip je hebt met en zonder bijsturen. Stilstaan is dus glijden. */
const GRIP = 4.6, SLIDE = 3.4, ROLL = 15, RAD = Math.PI / 180;
/** Zo hard glijd je per radiaal helling omlaag terwijl je tegenstuurt. Loopt op, zodat een flauwe helling speels blijft en een steile sneller is dan je kunt rennen. */
export const drift = (tilt: number) => 7.8 + 25 * tilt;

export interface Vec { x: number; y: number }
export interface Stand extends Vec {
  vx: number; vy: number;
  /** Waar iemand heen rent, los van waar hij heen glijdt. */
  go: Vec;
  /** Seconden waarin iemand na een botsing nog weinig grip heeft. */
  daze: number;
  /** Tijdstip van de val, of null zolang iemand nog staat. Plek en snelheid blijven dan staan zoals ze op dat moment waren. */
  out: number | null;
  /** Hoeveel anderen er toen al lagen. */
  beaten: number;
}
export interface Ball extends Vec {
  id: number; r: number; vx: number; vy: number;
  /** Gewicht; een speler weegt 1. */
  m: number;
  /** Seconden tot de bal op de rand neerkomt, daarna 0. */
  wait: number;
}
export interface BalanceState {
  /** Helling in radialen: de vector wijst omlaag. */
  tilt: Vec; swing: Vec;
  /** Waar de plaat heen wil, en het deel daarvan dat het circus bepaalt. */
  aim: Vec; push: Vec;
  /** Aangekondigde volgende duw. */
  next: Vec | null;
  /** Seconden tot de volgende omslag, en tot de volgende bal. */
  turn: number; drop: number;
  /** Per seat; null voor de uitdager, die niet op de plaat staat. */
  people: (Stand | null)[];
  balls: Ball[]; made: number;
}

export const size = (v: Vec) => Math.sqrt(v.x * v.x + v.y * v.y);
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

/**
 * Iedereen staat op één kantelende plaat. De helling trekt spelers en ballen omlaag; wie over de rand gaat ligt eruit.
 * Wat de plaat kantelt hangt af van de speelvorm: het grillige circus, de uitdager aan het stuur, of het circus plus het gewicht van de spelers.
 */
export class BalancePanicSim extends Sim<BalanceState> {
  readonly state: BalanceState;
  /** De uitdager bestuurt de plaat. */
  readonly boss: number | null;
  /** Zoveel spelers mogen er bij samenwerken vallen. */
  readonly spare: number;
  /** Seats die nog op de plaat staan, en hoeveel er begonnen. */
  private up: number[]; private started: number;
  private minds: Minds; private bumped = new Map<string, number>(); private finale = false;

  constructor(config: SimConfig) {
    super(config);
    const { mode, teams } = config, spin = this.random() * Math.PI * 2;
    this.boss = mode === 'onevsthree' ? teams.indexOf(0) : null;
    this.spare = this.seats > 1 ? 1 : 0;
    const on = teams.flatMap((_, i) => (i === this.boss ? [] : [i])), people: (Stand | null)[] = teams.map(() => null);
    // Teams staan om en om in de kring, zodat niemand een betere buur heeft.
    if (mode === 'teams') { const rank = (i: number) => teams.slice(0, i).filter((t) => t === teams[i]).length * 2 + teams[i]; on.sort((a, b) => rank(a) - rank(b)); }
    on.forEach((seat, k) => { const a = spin + k / on.length * Math.PI * 2, d = on.length > 1 ? 2.7 : 0; people[seat] = { x: Math.cos(a) * d, y: Math.sin(a) * d, vx: 0, vy: 0, go: { x: 0, y: 0 }, daze: 0, out: null, beaten: 0 }; });
    this.state = { tilt: { x: 0, y: 0 }, swing: { x: 0, y: 0 }, aim: { x: 0, y: 0 }, push: { x: 0, y: 0 }, next: null, turn: 1.7, drop: mode === 'onevsthree' ? 3.5 : 5.5, people, balls: [], made: 0 };
    this.started = on.length; this.up = on.sort((a, b) => a - b);
    this.minds = new Minds(this, this.botRandom);
  }

  get length() { return this.config.mode === 'onevsthree' || this.config.mode === 'coop' ? SHIFT : LIMIT; }
  override movers(): Mover[] {
    const { people, balls, tilt } = this.state;
    return [{ id: 't', at: tilt, keys: ['x', 'y'], leap: 1 }, ...people.flatMap((p, i) => (p ? [{ id: `p${i}`, at: p, keys: ['x', 'y'], leap: 3 }] : [])), ...balls.map((b) => ({ id: `b${b.id}`, at: b, keys: ['x', 'y'], leap: 3 }))];
  }
  standing(): readonly number[] { return this.up; }
  fallen() { return this.started - this.up.length; }
  /** Spanning van 0 tot 1. */
  danger() { return clamp(this.time / Math.min(this.length, FINALE)); }

  /** Steilste helling van dit moment in radialen. De eerste seconden zijn mild, zodat iedereen zijn personage kan vinden. */
  reach() {
    const { time: t, config: { mode } } = this, soft = RAD * (0.6 + 0.4 * clamp(t / 7));
    if (mode === 'onevsthree') return soft * (8 + 8.7 * clamp(t / 36));
    // Met zijn tweeën is elke fout meteen raak; dan mag de plaat iets rustiger zijn.
    const pair = this.started === 2 ? 0.92 : 1;
    if (mode === 'coop') return soft * pair * (5 + 4.4 * clamp(t / 34));
    return soft * pair * (7 + 14 * clamp(t / FINALE) ** 0.85 + 14 * clamp((t - FINALE) / 12));
  }

  protected tick() {
    const { state: s, config: { mode, teams } } = this, d = this.danger();
    this.steer(d);
    // De plaat is zwaar: hij komt langzaam op gang, schiet iets door en wiebelt na.
    const w = 2.7 + 0.9 * d;
    for (const k of ['x', 'y'] as const) { s.swing[k] += ((s.aim[k] - s.tilt[k]) * w * w - s.swing[k] * w * 1.05) * STEP; s.tilt[k] += s.swing[k] * STEP; }
    this.walk(); this.roll(d); this.collide(); this.falls();
    const { up } = this, none = mode === 'coop' ? this.fallen() > this.spare
      : mode === 'teams' ? up.every((i) => teams[i] === teams[up[0]])
      : mode === 'onevsthree' || this.started === 1 ? !up.length : up.length < 2;
    if (!this.finale && this.length === LIMIT && this.time >= FINALE) { this.finale = true; this.emit('finale'); }
    this.done = none || this.time >= this.length;
  }

  /** Bepaalt waar de plaat heen wil. */
  private steer(d: number) {
    const { state: s } = this, max = this.reach();
    if (this.boss !== null) {
      const i = this.inputs[this.boss], rate = (0.42 + 0.5 * d) * STEP, dx = i.x * max - s.aim.x, dy = i.y * max - s.aim.y, far = Math.hypot(dx, dy), f = far > rate ? rate / far : 1;
      s.aim = { x: s.aim.x + dx * f, y: s.aim.y + dy * f };
      return;
    }
    s.turn -= STEP;
    if (!s.next && s.turn <= WARN) {
      // De eerste keer alle kanten op, daarna altijd duidelijk een andere kant.
      const a = size(s.push) ? Math.atan2(s.push.y, s.push.x) + (this.random() < 0.5 ? -1 : 1) * this.range(1.1, Math.PI) : this.range(0, Math.PI * 2), m = max * this.range(0.75, 1);
      s.next = { x: Math.cos(a) * m, y: Math.sin(a) * m };
      this.emit('warn', undefined, { x: s.next.x, y: s.next.y });
    }
    if (s.turn <= 0 && s.next) { s.push = s.next; s.next = null; s.turn = this.range(0.85, 1.15) * (3.8 - 2 * d); this.emit('turn', undefined, { x: s.push.x, y: s.push.y }); }
    const load = this.config.mode === 'coop' ? this.load() : { x: 0, y: 0 };
    s.aim = { x: s.push.x + load.x, y: s.push.y + load.y };
  }

  /** Bij samenwerken telt gewicht mee: wie ver van het midden staat, drukt die kant omlaag. Ballen wegen ook. */
  private load(): Vec {
    const sum = { x: 0, y: 0 }, k = 21 * RAD / R * 2 / (this.started + this.up.length);
    for (const i of this.up) { const p = this.state.people[i]!; sum.x += p.x; sum.y += p.y; }
    for (const b of this.state.balls) if (!b.wait) { sum.x += b.x * b.m / 5; sum.y += b.y * b.m / 5; }
    return { x: sum.x * k, y: sum.y * k };
  }

  private walk() {
    const { tilt, people } = this.state, pull = GRIP * drift(size(tilt));
    for (const i of this.up) {
      const p = people[i]!, { x, y } = this.inputs[i], on = Math.min(1, Math.sqrt(x * x + y * y)), grip = (SLIDE + (GRIP - SLIDE) * on) * (p.daze > 0 ? 0.35 : 1);
      p.daze = Math.max(0, p.daze - STEP); p.go = { x, y };
      p.vx += (tilt.x * pull + (x * SPEED - p.vx) * grip) * STEP; p.vy += (tilt.y * pull + (y * SPEED - p.vy) * grip) * STEP;
      p.x += p.vx * STEP; p.y += p.vy * STEP;
    }
  }

  private roll(d: number) {
    const { state: s } = this;
    s.drop -= STEP;
    if (s.drop <= 0 && s.balls.length < 6) {
      s.drop = this.range(0.8, 1.2) * (4.6 - 2.8 * d);
      this.throwBall(d);
    }
    for (const b of s.balls) {
      if (b.wait > 0) { b.wait = Math.max(0, b.wait - STEP); if (!b.wait) this.emit('land', undefined, { id: b.id, x: b.x, y: b.y, r: b.r }); continue; }
      b.vx += (s.tilt.x * ROLL - b.vx * 0.12) * STEP; b.vy += (s.tilt.y * ROLL - b.vy * 0.12) * STEP;
      b.x += b.vx * STEP; b.y += b.vy * STEP;
    }
    for (let i = s.balls.length - 1; i >= 0; i--) { const b = s.balls[i]; if (size(b) > R + 0.3) { s.balls.splice(i, 1); this.emit('off', undefined, { id: b.id, x: b.x, y: b.y }); } }
  }

  /** Een bal komt aan de hoge kant binnen, zodat hij over de plaat rolt in plaats van er meteen weer af. */
  private throwBall(d: number) {
    const { state: s } = this, low = s.next ?? s.aim, a = size(low) > 0.03 ? Math.atan2(-low.y, -low.x) + this.range(-1.1, 1.1) : this.range(0, Math.PI * 2);
    const x = Math.cos(a) * (R - 0.2), y = Math.sin(a) * (R - 0.2), { up } = this, goal = this.random() < 0.6 && up.length ? s.people[up[Math.floor(this.random() * up.length)]]! : { x: this.range(-2.5, 2.5), y: this.range(-2.5, 2.5) };
    const dx = goal.x - x, dy = goal.y - y, far = Math.hypot(dx, dy) || 1, v = this.range(3.6, 4.8) + 1.4 * d, r = this.range(0.55, 0.75 + 0.2 * d);
    s.balls.push({ id: ++s.made, r, m: 2.6 * (r / 0.75) ** 3, x, y, vx: dx / far * v, vy: dy / far * v, wait: THROW });
    this.emit('throw', undefined, { id: s.made, x, y, r });
  }

  private collide() {
    const { people, balls } = this.state, { up } = this;
    for (let k = 0; k < up.length; k++) {
      const i = up[k], p = people[i]!;
      for (let n = k + 1; n < up.length; n++) {
        const o = people[up[n]]!, power = this.knock(p, o, BODY * 2, 1, 1, 0.8, 1.2);
        if (power < 0.8 || !this.fresh(`${i}-${up[n]}`)) continue;
        if (power > 2.4) { p.daze = Math.max(p.daze, 0.16); o.daze = Math.max(o.daze, 0.16); }
        this.emit('bump', i, { other: up[n], x: (p.x + o.x) / 2, y: (p.y + o.y) / 2, power });
      }
      for (const b of balls) {
        const power = b.wait ? 0 : this.knock(b, p, b.r + BODY - 0.06, b.m, 1, 0.6, 1.6);
        if (power < 0.9 || !this.fresh(`${i}b${b.id}`)) continue;
        p.daze = 0.5; this.emit('hit', i, { id: b.id, x: b.x + (p.x - b.x) * 0.6, y: b.y + (p.y - b.y) * 0.6, r: b.r, power });
      }
    }
    for (let k = 0; k < balls.length; k++) for (let n = k + 1; n < balls.length; n++) {
      const a = balls[k], b = balls[n], power = a.wait || b.wait ? 0 : this.knock(a, b, a.r + b.r, a.m, b.m, 0.8, 0);
      if (power > 1 && this.fresh(`b${a.id}-${b.id}`)) this.emit('clack', undefined, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, power });
    }
  }

  /** Botsing tussen twee schijven: schuift ze uit elkaar en verdeelt de klap naar gewicht. Geeft de snelheid van de klap. */
  private knock(a: Vec & { vx: number; vy: number }, b: Vec & { vx: number; vy: number }, reach: number, ma: number, mb: number, bounce: number, kick: number) {
    const dx = b.x - a.x, dy = b.y - a.y, dd = dx * dx + dy * dy;
    if (dd >= reach * reach) return 0;
    const d = Math.sqrt(dd) || 1e-6, nx = dx / d, ny = dy / d, over = reach - d, sum = ma + mb, v = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
    a.x -= nx * over * mb / sum; a.y -= ny * over * mb / sum; b.x += nx * over * ma / sum; b.y += ny * over * ma / sum;
    if (v <= 0) return 0;
    const j = ((1 + bounce) * v + Math.min(kick, v)) * ma * mb / sum;
    a.vx -= nx * j / ma; a.vy -= ny * j / ma; b.vx += nx * j / mb; b.vy += ny * j / mb;
    return v;
  }
  /** Blijven duwen telt niet steeds opnieuw als botsing. */
  private fresh(key: string) { const last = this.bumped.get(key) ?? -1; this.bumped.set(key, this.time); return this.time - last > 0.25; }

  private falls() {
    const { people } = this.state, lost = (i: number) => size(people[i]!) > R + 0.12;
    if (!this.up.some(lost)) return;
    const over = this.up.filter(lost), before = this.fallen();
    this.up = this.up.filter((i) => !over.includes(i));
    for (const i of over) { const p = people[i]!; p.out = this.time; p.beaten = before; this.emit('fall', i, { x: p.x, y: p.y, vx: p.vx, vy: p.vy, left: this.up.length }); }
  }

  protected bot(seat: number, skill: number): PlayerInput { return this.minds.act(seat, skill); }

  /** Een deel voor de tijd, een deel voor iedereen die je overleefde. Wie het langst staat heeft dus altijd de meeste punten. */
  private worth(out: number | null, beaten: number, rivals: number) { return 550 * clamp((out ?? this.time) / 48) + 450 * beaten / Math.max(1, rivals); }

  private points(seat: number) {
    const p = this.state.people[seat], { mode } = this.config;
    if (!p) { const down = this.fallen(); return down * 200 + (down === 3 ? 100 + 300 * clamp(1 - this.time / SHIFT) : 0); }
    if (this.length === SHIFT) return 700 * clamp((p.out ?? this.time) / SHIFT) + (p.out === null && this.time >= SHIFT ? 300 : 0) - (mode === 'coop' && this.done && !this.success() ? 100 : 0);
    return this.worth(p.out, p.out === null ? this.fallen() : p.beaten, this.seats - 1);
  }
  private success() { return this.done && this.fallen() <= this.spare; }

  results(): MiniResult {
    const { mode } = this.config, { people } = this.state;
    const seats = people.map((p, i) => ({ score: Math.max(0, Math.round(this.points(i))), tie: !p ? 0 : p.out === null ? 100 + R - size(p) : p.out - (size(p) - R) }));
    // Het trio wint zodra er aan het eind nog iemand staat; de uitdager kan daar alleen bovenuit komen door iedereen eraf te schudden.
    if (mode === 'onevsthree') return { seats, teams: [seats[this.boss!].score, Math.round(500 * clamp(this.time / SHIFT) + (this.time >= SHIFT && this.up.length ? 200 + 100 * this.up.length : 0))] };
    // Een team leeft zolang er nog iemand staat; het team dat overblijft krijgt de punten voor de overwinning.
    if (mode === 'teams') {
      const last = [0, 1].map((t) => Math.max(...this.members(t).map((i) => people[i]!.out ?? Infinity))), avg = [0, 1].map((t) => { const m = this.members(t); return m.reduce((a, i) => a + seats[i].score, 0) / m.length; });
      return { seats, teams: [0, 1].map((t) => Math.round(this.worth(last[t] === Infinity ? null : last[t], last[t] > last[1 - t] ? 1 : 0, 1) * 0.9 + avg[t] * 0.1)) };
    }
    return { seats, success: mode === 'coop' ? this.success() : undefined };
  }
  live(): LiveSeat[] {
    return this.state.people.map((p, i) => ({ points: Math.max(0, Math.round(this.points(i))), out: !!p && p.out !== null, note: !p ? 'Stuurt de plaat' : p.out !== null ? 'Gevallen' : undefined }));
  }
  /** Bij samenwerken telt de doelbalk de seconden al. */
  clock() { return this.config.mode === 'coop' ? null : this.length - this.time; }
  label() {
    const n = this.up.length;
    if (this.config.mode === 'coop') return n && this.fallen() < this.spare ? 'Er mag er nog één vallen' : 'Niemand mag meer vallen';
    return `Nog ${n} op de plaat`;
  }
  goal(): Goal | null { return this.config.mode === 'coop' ? { label: 'Seconden samen staan', value: Math.min(SHIFT, this.time), target: SHIFT } : null; }
}
