import type { MiniResult } from '../../game/minigame-rules';
import { Sim, STEP, type Mover, type PlayerInput, type SimConfig } from '../sim';
import { guard, type Mind } from './bots';
import { along, court, inside, type Court, type Edge } from './court';

/** Zo lang duurt een potje hooguit; daarna tellen de levens. */
export const LIMIT = 60;
/** Ligt de laatste mens eruit, dan hoeft niemand nog lang naar bots te kijken. */
export const WRAP = 7;
/** Straal van een bal, en hoe ver de voorkant van een batje van zijn kant af staat. */
export const BALL = 0.28, FRONT = 0.8, THICK = 0.42;
/** Uithalen: zo lang schiet het batje naar voren, zo ver, en zo lang duurt het voordat het weer kan. */
export const SWING = 0.17, REACH = 0.6, COOL = 0.62;
/** Hoe snel een batje schuift, in eenheden per seconde. */
const SLIDE = 9.6, STEEP = 1.02;
/** Op deze momenten komt er een bal bij. */
const EXTRA: Record<number, number[]> = { 2: [0, 14, 30, 42, 50], 3: [0, 13, 28, 41, 50], 4: [0, 9, 23, 36, 47] };
const LIVES: Record<number, number> = { 2: 8, 3: 7, 4: 5 };
const PACE = { easy: 0.84, normal: 1, hard: 1.1 };

export interface Paddle { at: number; v: number; /** Loopt af: tijdens het uithalen, en tot het weer kan. */ swing: number; cool: number }
export interface Ball {
  id: number; x: number; y: number; vx: number; vy: number;
  /** Gewone snelheid, en hoeveel harder hij nu gaat door een smash. */
  pace: number; hot: number;
  /** Draaiing van de baan, in radialen per seconde. */
  spin: number;
  /** Wie hem het laatst raakte (-1 = nog niemand), hoe vaak hij geraakt is, en hoe vaak hij sindsdien een muur raakte. */
  by: number; hits: number; idle: number;
  /** Ligt zo lang nog stil in het midden, met een pijl naar waar hij heen gaat. */
  wait: number;
}
interface State { paddles: Paddle[]; balls: Ball[]; lives: number[]; hits: number[]; /** Tijd waarop iemand uit was, of -1. */ out: number[]; served: number[]; next: number; stage: number; /** Moment waarop de laatste mens uit was, of -1. */ alone: number }

export const lunge = (p: Paddle) => (p.swing > 0 ? Math.sin((1 - p.swing / SWING) * Math.PI) * REACH : 0);
const turn = (b: Ball, a: number) => { const c = Math.cos(a), s = Math.sin(a), { vx, vy } = b; b.vx = vx * c - vy * s; b.vy = vx * s + vy * c; };

/** Rolt een bal een stukje verder en laat hem tegen de vaste muren kaatsen. Geeft true bij een kaats. Bots rekenen hier ook mee vooruit. */
export function roll(field: Court, solid: (e: Edge) => boolean, b: Ball, dt: number) {
  let hit = false;
  if (b.spin) { turn(b, b.spin * dt); b.spin *= Math.exp(-dt * 1.3); }
  b.x += b.vx * dt; b.y += b.vy * dt;
  for (const e of field.edges) {
    const gap = inside(e, b.x, b.y) - BALL, vn = b.vx * e.nx + b.vy * e.ny;
    if (gap >= 0 || vn >= 0 || !solid(e)) continue;
    b.x -= gap * e.nx; b.y -= gap * e.ny; b.vx -= 2 * vn * e.nx; b.vy -= 2 * vn * e.ny; b.spin *= 0.35; b.idle++; hit = true;
  }
  // Blijft een bal tussen de muren hangen, dan buigt hij af naar de kant waar hij toch al het meest heen ging.
  if (hit && b.idle > 2) {
    let best: Edge | null = null, far = -Infinity;
    for (const e of field.edges) { const to = -(b.vx * e.nx + b.vy * e.ny); if (!solid(e) && to > far) { far = to; best = e; } }
    if (best) turn(b, Math.max(-0.4, Math.min(0.4, Math.atan2(-b.vx * best.ny + b.vy * best.nx, far))));
  }
  return hit;
}

export class BounceSim extends Sim<State> {
  readonly field = court(this.config.teams.length); readonly full = LIVES[this.config.teams.length];
  state: State = { paddles: this.zero(() => ({ at: 0, v: 0, swing: 0, cool: 0 })), balls: [], lives: this.zero(() => this.full), hits: this.zero(() => 0), out: this.zero(() => -1), served: this.zero(() => 0), next: 1, stage: 0, alone: -1 };
  minds: Mind[] = this.zero(() => ({ look: 0, key: '', err: 0, aim: 0, smash: false, goal: 0, from: 0 }));

  private zero<T>(make: () => T) { return this.config.teams.map(make); }
  /** Kant van een speler. */
  edge(seat: number) { return this.field.edges.find((e) => e.seat === seat)!; }
  alive(seat: number) { return this.state.lives[seat] > 0; }
  solid = (e: Edge) => e.seat < 0 || !this.alive(e.seat);
  /** Halve breedte van een batje. Tegen het eind worden ze smaller, zodat er altijd een winnaar komt. */
  width() { return this.field.half * 0.3 * (1 - 0.36 * Math.min(1, Math.max(0, this.time - 30) / 26)); }

  /** Moment waarop de tijd om is. */
  private end() { const { alone } = this.state; return alone < 0 ? LIMIT : Math.min(LIMIT, alone + WRAP); }

  protected tick() {
    const { state: s, field } = this, w = this.width(), wide = field.half - w + 0.25, times = EXTRA[this.seats];
    s.paddles.forEach((p, i) => {
      if (!this.alive(i)) { p.v = 0; p.swing = p.cool = 0; return; }
      p.swing = Math.max(0, p.swing - STEP); p.cool = Math.max(0, p.cool - STEP);
      if (this.pressed(i, 'a') && p.cool <= 0) { p.swing = SWING; p.cool = COOL; this.emit('swing', i); }
      // Wie misslaat is even traag: blind blijven slaan helpt dus niet.
      const want = this.input(i).x * SLIDE * (p.cool > 0 ? 0.55 : 1);
      p.v += (want - p.v) * (1 - Math.exp(-STEP * 26)); p.at += p.v * STEP;
      if (Math.abs(p.at) > wide) { p.at = Math.sign(p.at) * wide; p.v = 0; }
    });
    if (s.stage < times.length && this.time >= times[s.stage]) { s.stage++; if (s.stage > 1) this.emit('extra'); }
    // Met minder spelers over blijven er ook minder ballen in het veld.
    const left = s.lives.filter((n) => n > 0).length, want = Math.min(s.stage, left + 1);
    while (s.balls.length < want) this.serve();
    for (const b of [...s.balls]) { this.move(b, w); if (this.done) return; }
    // Kijken er alleen nog mensen toe, dan loopt de tijd snel af. Dat telt vanaf nu, ook als de laatste mens wegviel in plaats van verloor.
    const people = this.config.bots.flatMap((b, i) => (b === null ? [i] : []));
    if (s.alone < 0 && people.length && !people.some((i) => this.alive(i))) s.alone = this.time;
    if (this.time >= this.end()) this.done = true;
  }

  /** Legt een bal klaar in het midden. Iedereen krijgt om de beurt een bal op zich af. */
  private serve() {
    const { state: s } = this, open = s.lives.flatMap((n, i) => (n > 0 ? [i] : [])), least = Math.min(...open.map((i) => s.served[i])), pick = open.filter((i) => s.served[i] === least), to = pick[Math.floor(this.random() * pick.length)], e = this.edge(to);
    const pace = PACE[this.config.difficulty] * (5.3 + this.time * 0.045), t = this.range(-0.8, 0.8) * this.field.half, x = e.tx * t - e.nx * e.d, y = e.ty * t - e.ny * e.d, far = Math.hypot(x, y);
    s.served[to]++;
    s.balls.push({ id: s.next++, x: 0, y: 0, vx: x / far * pace, vy: y / far * pace, pace, hot: 1, spin: 0, by: -1, hits: 0, idle: 0, wait: 0.85 });
    this.emit('serve', to);
  }

  private move(b: Ball, w: number) {
    if (b.wait > 0) { b.wait -= STEP; return; }
    // Hoe harder hij gaat, hoe kleiner de stapjes: zo schiet hij nooit door een batje heen.
    const n = Math.max(1, Math.ceil(Math.hypot(b.vx, b.vy) * STEP / 0.08));
    for (let k = 0; k < n; k++) {
      if (roll(this.field, this.solid, b, STEP / n)) this.emit('wall', b.by < 0 ? 9 : b.by);
      for (const e of this.field.edges) {
        if (this.solid(e)) continue;
        const deep = inside(e, b.x, b.y), vn = b.vx * e.nx + b.vy * e.ny;
        if (deep > FRONT + REACH + BALL || vn >= 0) continue;
        if (this.strike(b, e, deep, w)) continue;
        if (deep < -BALL) { this.goal(b, e.seat); return; }
      }
    }
  }

  /** Komt de bal hier op het batje, dan bepaalt de plek waar hij raakt grotendeels de nieuwe richting. */
  private strike(b: Ball, e: Edge, deep: number, w: number) {
    const { state: s } = this, p = s.paddles[e.seat], front = FRONT + lunge(p), off = along(e, b.x, b.y) - p.at;
    if (deep > front + BALL || deep < FRONT - THICK || Math.abs(off) > w + BALL * 0.8) return false;
    const smash = p.swing > 0, u = Math.max(-1, Math.min(1, off / w)), back = Math.atan2(b.vx * e.tx + b.vy * e.ty, -(b.vx * e.nx + b.vy * e.ny));
    const a = Math.max(-STEEP, Math.min(STEEP, back * 0.35 + u * 0.8)), way = Math.abs(p.v) > 1.5 ? Math.sign(p.v) : 0;
    b.pace = Math.min(15, b.pace * 1.055 + 0.08); b.hot = smash ? 1.6 : 1; b.by = e.seat; b.hits++; b.idle = 0;
    // Een schuivend batje geeft effect: de bal buigt mee in de richting waarin je schoof.
    b.spin = -way * (smash ? 1.05 : 0.3);
    const v = b.pace * b.hot, c = Math.cos(a) * v, t = Math.sin(a) * v;
    b.vx = e.nx * c + e.tx * t; b.vy = e.ny * c + e.ty * t;
    const lift = front + BALL - deep; b.x += e.nx * lift; b.y += e.ny * lift;
    s.hits[e.seat]++; this.emit('hit', e.seat, { smash, v, x: b.x, y: b.y });
    return true;
  }

  private goal(b: Ball, seat: number) {
    const { state: s, config: { teams } } = this, left = --s.lives[seat];
    s.balls.splice(s.balls.indexOf(b), 1);
    this.emit('goal', seat, { left, by: b.by, at: along(this.edge(seat), b.x, b.y) });
    if (left > 0) return;
    s.out[seat] = this.time; this.emit('out', seat);
    if (new Set(teams.filter((_, i) => this.alive(i))).size < 2) this.done = true;
  }

  protected bot(seat: number, skill: number): PlayerInput { return guard(this, this.minds[seat], seat, skill, this.botRandom); }
  override movers(): Mover[] {
    const { paddles, balls } = this.state;
    return [...paddles.map((at, i) => ({ id: `p${i}`, at, keys: ['at'], leap: 4 })), ...balls.map((at) => ({ id: `ball${at.id}`, at, keys: ['x', 'y'], leap: 3 }))];
  }
  /** Wie er nog in staat heeft altijd meer dan wie uit is; daaronder telt hoe lang je het volhield. */
  private points(i: number) { const { lives, out } = this.state; return lives[i] > 0 ? 600 + 400 * lives[i] / this.full : 500 * Math.min(1, out[i] / LIMIT); }
  results(): MiniResult {
    const { hits } = this.state, seats = hits.map((tie, i) => ({ score: this.points(i), tie }));
    if (this.config.mode !== 'teams') return { seats };
    return { seats, teams: [0, 1].map((t) => { const m = this.members(t), up = m.reduce((n, i) => n + this.state.lives[i], 0); return up ? 600 + 400 * up / (m.length * this.full) : Math.max(...m.map((i) => seats[i].score)); }) };
  }
  live() { return this.state.lives.map((n, i) => ({ points: this.points(i), out: n <= 0, note: n > 0 ? `${n} ${n === 1 ? 'leven' : 'levens'}` : 'uit' })); }
  clock() { return Math.max(0, this.end() - this.time); }
}
export const createSim = (c: SimConfig) => new BounceSim(c);
