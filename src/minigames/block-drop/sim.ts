import type { MiniResult } from '../../game/minigame-rules';
import { NO_INPUT, Sim, STEP, type Goal, type LiveSeat, type Mover, type PlayerInput, type SimConfig } from '../sim';
import { balance, BASE, below, DROP, FALL, GRAVITY, lerp, LEVEL, PATIENCE, PERFECT, PLAY, swingX, topX, WARN_LEFT, type Block, type Tower } from './rules';

/** Zo hoog hangt de vlag bij samenwerken. */
export const FLAG = 19;
/** Punten per staande verdieping, plus een deel voor hoe netjes hij ligt. */
const STOREY = 21, NEAT = 18;
const KINDS = 7;

export interface BlockDropState {
  left: number;
  towers: Tower[];
  /** Per seat: aantal geplaatste blokken, som van de kwaliteit en som van de precisie (voor gelijke standen). */
  made: number[]; quality: number[]; exact: number[];
  won: boolean;
  /** Korte pauze na het laatste blok, zodat je het nog ziet landen. */
  rest: number;
}
/** Kraan per toren: een snelle kraan levert vlugger blokken, maar zwaait ook harder. */
interface Pace { speed: number; hoist: number }
/** Eigen karakter van een bot, per potje anders verdeeld over de seats. */
interface Temper { noise: number; second: number; counter: number }
const TEMPERS: Temper[] = [
  { noise: 1.12, second: 0.05, counter: 0.1 }, // haast zich
  { noise: 0.92, second: 0.45, counter: 0.3 }, // wacht op het mooiste moment
  { noise: 1, second: 0.2, counter: 0.55 }, // houdt de balans in de gaten
  { noise: 1.04, second: 0.2, counter: 0.25 },
];

export class BlockDropSim extends Sim<BlockDropState> {
  readonly state: BlockDropState;
  /** Dezelfde blokken in dezelfde volgorde voor elke toren, zodat geluk geen rol speelt. */
  readonly plan: Block[];
  private pace: Pace[]; private minds: Temper[];
  /** Per seat: wanneer de bot dit blok loslaat (seconden na het begin van de zwaai). */
  private aim: (number | null)[];

  constructor(config: SimConfig) {
    super(config);
    const { mode, teams } = config, n = teams.length;
    let last = 1, kind = -1;
    this.plan = Array.from({ length: 64 }, (_, i) => {
      let f = i < 2 ? this.range(0.95, 1.2) : this.range(0.65, 1.25);
      if (i > 1 && Math.abs(f - last) < 0.12) f = f > 0.95 ? f - 0.25 : f + 0.25;
      last = f; kind = (kind + 1 + Math.floor(this.random() * (KINDS - 1))) % KINDS;
      return { w: Math.round(f * BASE * 100) / 100, kind };
    });
    const count = Math.max(...teams) + 1, own = Array.from({ length: count }, (_, t) => this.members(t)).filter((m) => m.length);
    this.pace = own.map((_, t) => (mode === 'onevsthree' ? (t ? { speed: 0.97, hoist: 0.48 } : { speed: 1.05, hoist: 0.42 }) : { speed: 1, hoist: mode === 'coop' ? 0.67 : 0.46 }));
    this.state = {
      left: PLAY, won: false, rest: 0.5, made: teams.map(() => 0), quality: teams.map(() => 0), exact: teams.map(() => 0),
      towers: own.map((builders, i) => {
        const t: Tower = { builders, turn: 0, storeys: [], used: 0, lean: 0, amp: 0, sway: 0, calm: 0, streak: 0, margin: 1, weak: 0, side: 0, crane: { w: 0, kind: 0, stage: 'idle', t: 0, side: i % 2 ? 1 : -1, reach: 0, omega: 0, x: 0, y: 0, vy: 0, left: PATIENCE, wait: 0 } };
        this.supply(t, i);
        return t;
      }),
    };
    const off = Math.floor(this.botRandom() * TEMPERS.length), flip = this.botRandom() < 0.5 ? 1 : 3;
    this.minds = Array.from({ length: n }, (_, i) => TEMPERS[(off + i * flip) % TEMPERS.length]);
    this.aim = teams.map(() => null);
  }

  override movers(): Mover[] { return this.state.towers.map((t, i) => ({ id: `c${i}|${t.used}|${t.crane.stage}`, at: t.crane, keys: ['x', 'y'], leap: 2 })); }
  /** Wie er aan zet is bij een toren. */
  builder(t: Tower) { return t.builders[t.turn]; }
  /** Toren waar een seat aan bouwt. */
  towerOf(seat: number) { return this.state.towers.findIndex((t) => t.builders.includes(seat)); }

  /** Hangt het volgende blok aan de kraan. Hoe hoger de toren, hoe wijder en sneller de zwaai. */
  private supply(t: Tower, i: number) {
    const c = t.crane, h = t.storeys.length, pace = this.pace[i];
    Object.assign(c, this.plan[t.used % this.plan.length], { stage: 'hoist', t: 0, side: -c.side, reach: lerp(1.4, 1.9, h / 18), omega: 2 * Math.PI / lerp(3.2, 2.2, h / 20) * pace.speed, vy: 0, left: PATIENCE, y: h * LEVEL + DROP });
    c.x = c.side * c.reach; t.used++;
    this.emit('hoist', this.builder(t), { tower: i });
  }

  protected tick() {
    const s = this.state, before = s.left;
    if (s.won) { s.rest -= STEP; if (s.rest <= 0) this.done = true; s.towers.forEach((t) => this.sway(t)); return; }
    s.left = Math.max(0, PLAY - this.time);
    if (before > 10 && s.left <= 10) this.emit('last');
    if (before > 0 && s.left === 0) this.emit('time');
    s.towers.forEach((t, i) => { this.crane(t, i); this.sway(t); });
    // Wat al valt mag nog landen; hangende blokken tellen niet meer.
    if (s.left === 0 && s.towers.every((t) => t.crane.stage !== 'fall')) { s.rest -= STEP; if (s.rest <= 0) this.done = true; }
  }

  private crane(t: Tower, i: number) {
    const c = t.crane, seat = this.builder(t), over = this.state.left === 0;
    c.t += STEP;
    if (over && c.stage !== 'fall') { c.stage = 'idle'; return; }
    if (c.stage === 'hoist' && c.t >= this.pace[i].hoist) { c.stage = 'swing'; c.t = 0; }
    if (c.stage === 'swing') {
      c.x = swingX(c, c.t);
      const left = c.left; c.left -= STEP;
      if (Math.ceil(left) !== Math.ceil(c.left) && c.left > 0 && c.left < WARN_LEFT) this.emit('tick', seat, { tower: i, n: Math.ceil(c.left) });
      const auto = c.left <= 0;
      if (auto || this.pressed(seat, 'a')) { c.stage = 'fall'; c.t = 0; c.vy = 0; this.emit('drop', seat, { tower: i, auto }); }
    } else if (c.stage === 'fall') {
      c.vy += GRAVITY * STEP; c.y -= c.vy * STEP;
      if (c.y <= t.storeys.length * LEVEL) this.land(t, i);
    } else if (c.stage === 'wait' && c.t >= c.wait) this.supply(t, i);
  }

  private land(t: Tower, i: number) {
    const s = this.state, c = t.crane, seat = this.builder(t), under = below(t.storeys, t.storeys.length), off = c.x - topX(t), limit = under.w / 2, gap = Math.abs(off), dir = Math.sign(off) || 1;
    let q = 0; c.wait = 0.26;
    if (gap >= limit) {
      // Het zwaartepunt ligt naast de steun: het blok kiept eraf en is weg.
      t.streak = 0; t.calm *= 0.6; t.amp += 0.12; c.wait = 0.85;
      this.emit('miss', seat, { tower: i, dir, off, w: c.w, kind: c.kind, level: t.storeys.length });
    } else {
      const perfect = gap <= PERFECT;
      q = perfect ? 1 : Math.max(0.05, 0.75 * (1 - gap / (BASE * 0.5)));
      t.storeys.push({ x: under.x + (perfect ? 0 : off), w: c.w, kind: c.kind, by: seat, q, perfect });
      t.streak = perfect ? t.streak + 1 : 0; t.calm = perfect ? Math.min(1, t.calm + 0.36) : t.calm * (1 - gap / BASE);
      t.amp = perfect ? t.amp * 0.55 : t.amp + gap * 0.3;
      const level = t.storeys.length, b = balance(t.storeys);
      this.emit('land', seat, { tower: i, level, perfect, streak: t.streak, off, q });
      if (b.fall >= 0) {
        const lost = t.storeys.splice(b.fall), keep = t.storeys.length;
        q = 0; t.streak = 0; t.calm = 0; c.wait = 1.15;
        // Wat overblijft veert na; de hoogte telt vanaf hier opnieuw.
        t.amp = Math.min(0.35, 0.06 * keep); t.lean = 0;
        this.emit('topple', seat, { tower: i, from: keep, dir: b.side || dir, lost });
      }
      Object.assign(t, (({ margin, weak, side }) => ({ margin, weak, side }))(balance(t.storeys)));
    }
    s.made[seat]++; s.quality[seat] += q; s.exact[seat] += 1 - Math.min(1, gap / BASE);
    c.stage = 'wait'; c.t = 0;
    if (this.config.mode === 'coop' && t.storeys.length >= FLAG) { s.won = true; s.rest = 1; this.emit('flag', seat, { tower: i }); }
    if (t.builders.length > 1) { t.turn = (t.turn + 1) % t.builders.length; if (!s.won) this.emit('turn', this.builder(t), { tower: i }); }
  }

  /** Scheef staan volgt het zwaartepunt; weinig speling laat de toren wiegen, perfecte landingen brengen rust. */
  private sway(t: Tower) {
    const tall = Math.min(1, t.storeys.length / 9), risk = (1 - t.margin) ** 1.3;
    const lean = t.side * risk * 0.9 * tall, amp = (0.06 + 1 * risk) * tall * (1 - 0.7 * t.calm);
    t.lean += (lean - t.lean) * 3 * STEP; t.amp += (amp - t.amp) * 1.1 * STEP;
    t.sway = (t.sway + 2.3 * STEP) % (Math.PI * 2);
  }

  // ---- Bots

  protected bot(seat: number, skill: number): PlayerInput {
    const t = this.state.towers[this.towerOf(seat)], c = t.crane;
    if (this.builder(t) !== seat || c.stage !== 'swing') { this.aim[seat] = null; return NO_INPUT; }
    const at = this.aim[seat] ??= this.plotDrop(t, seat, skill);
    return c.t >= at ? { ...NO_INPUT, a: true } : NO_INPUT;
  }

  /** Kiest een doorgang boven de toren en mikt daarop, met een menselijke timingfout. */
  private plotDrop(t: Tower, seat: number, skill: number) {
    const c = t.crane, me = this.minds[seat], r = this.botRandom, gauss = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
    // Wie op de balans let, legt een blok bij gevaar bewust iets terug.
    const worry = t.margin < 0.55 && r() < me.counter * (0.4 + skill) ? -t.side * BASE * 0.1 : 0;
    let skip = r() < me.second ? 1 : 0, noise = (0.13 - 0.09 * skill) * me.noise * (1 + t.amp * 0.5);
    if (r() < (1 - skill) * 0.16) noise *= 2.4;
    const error = gauss() * noise + (1 - skill) * 0.012;
    const gap = (u: number) => swingX(c, c.t + u) - topX(t, t.sway + 2.3 * (u + FALL)) - worry;
    let prev = gap(0.2);
    for (let u = 0.2 + 1 / 60; u < c.left; u += 1 / 60) {
      const now = gap(u);
      if (prev * now <= 0 && skip-- <= 0) return c.t + Math.max(0.05, u - 1 / 120 + error);
      prev = now;
    }
    return c.t + c.left;
  }

  // ---- Punten

  /** Punten van wat er staat: hoogte telt, netjes bouwen geeft per verdieping een beetje extra. */
  towerScore(t: Tower, by?: number) { return Math.min(1000, t.storeys.reduce((n, s) => n + (by === undefined || s.by === by ? Math.round(STOREY + NEAT * s.q) : 0), 0)); }

  /** Op een gedeelde toren tellen je eigen verdiepingen, zodat de punten van het team precies optellen. Samen tegen de vlag telt hoe goed je blokken vielen. */
  private score(seat: number) {
    const { towers, made, quality } = this.state;
    return this.config.mode === 'coop' ? Math.min(1000, Math.round(1000 * quality[seat] / Math.max(3, made[seat]))) : this.towerScore(towers[this.towerOf(seat)], seat);
  }
  results(): MiniResult {
    const { towers, exact, made, won } = this.state, shared = towers.some((t) => t.builders.length > 1);
    return {
      seats: this.config.teams.map((_, i) => ({ score: this.score(i), tie: Math.round(1e6 * exact[i] / Math.max(1, made[i])) / 1e6 })),
      teams: shared && towers.length > 1 ? towers.map((t) => this.towerScore(t)) : undefined,
      success: this.config.mode === 'coop' ? won : undefined,
    };
  }
  live(): LiveSeat[] {
    return this.config.teams.map((_, i) => {
      const t = this.state.towers[this.towerOf(i)];
      return { points: this.score(i), out: false, note: t.builders.length === 1 ? `${t.storeys.length} hoog` : this.builder(t) === i && this.state.left > 0 && !this.state.won ? 'bouwt' : '' };
    });
  }
  clock() { return this.state.left; }
  goal(): Goal | null { return this.config.mode === 'coop' ? { label: 'Verdiepingen', value: this.state.towers[0].storeys.length, target: FLAG } : null; }
}
