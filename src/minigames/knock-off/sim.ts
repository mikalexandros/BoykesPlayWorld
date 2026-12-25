import type { MiniResult } from '../../game/minigame-rules';
import { heading, Sim, STEP, turnTo, type PlayerInput, type SimConfig, type SimEvent } from '../sim';
import { decide, type Mind } from './bots';

/** Bokseiland: een houten ring in zee. Stoot, haal uit of duik weg, en sla de anderen het water in. */

/** Straal van de ring, van heel naar klein. Met twee spelers is alles een maatje kleiner. */
export const RINGS = [7, 5.8, 4.7, 3.7], RINGS_DUEL = [5.8, 4.8, 3.9, 3.1];
/** Wanneer een buitenring gaat kraken, en hoe lang hij dat doet voordat hij valt. */
const CRACK = [11, 25, 39], WARN = { easy: 4.5, normal: 3.5, hard: 3 };
export const LENGTH = 60, WATER = -1.7, KO = 100, FALL = 50;
/** Halve dikte van een lijf; wie dichterbij komt duwt. */
const BODY = 0.6, WALK = 4.7, GRAVITY = 19, DRAG = 2.4;
/** Stoot: zo lang duurt het tot hij raakt, en tot de volgende mag. */
export const HIT_AT = 0.16, HOOK_AT = 0.24, JAB = 0.38, HOOK = 0.66, FULL = 0.85;
/** Vanaf hier telt vasthouden als opladen. */
export const HOLD = 0.2;
export const DASH = 0.2, DASH_WAIT = 1.5, SINK = 2.2, SHIELD = 1.6;
const DASH_SPEED = 12.5;

export type Act = 'idle' | 'jab' | 'charge' | 'hook';
export interface Boxer {
  x: number; y: number; h: number; yaw: number;
  /** Eigen loopsnelheid, en apart daarvan de vaart van een klap. Alleen die laatste kan je over de rand duwen. */
  wx: number; wy: number; kx: number; ky: number; vh: number;
  /** Hoe vaak geraakt, in procenten: hoe hoger, hoe verder je vliegt. */
  dmg: number;
  /** Wat de handen doen en hoe lang al; `hand` is de hand die nu stoot (0 links), `power` hoe ver de uithaal geladen is. */
  act: Act; at: number; hand: number; power: number;
  /** De knop is sinds de stoot niet meer losgelaten, en er is alvast op de volgende stoot gedrukt. */
  held: boolean; next: boolean;
  /** Bevroren door een klap, en daarna even versuft. */
  freeze: number; stun: number;
  dash: number; dx: number; dy: number; wait: number;
  shield: number;
  /** Seconden sinds de val; 0 = op de ring. */
  out: number; wet: boolean; /** Kant waar hij straks terugkomt. */ home: number;
  /** Wie hem het laatst raakte, en hoe lang geleden. */
  by: number; since: number;
  score: number; kos: number; falls: number; hits: number;
}
interface State { boxers: Boxer[]; /** Hoeveel buitenringen er al weg zijn. */ ring: number; /** Seconden tot de buitenste ring valt, of 0. */ warn: number }

export class KnockOffSim extends Sim<State> {
  readonly rings = this.seats === 2 ? RINGS_DUEL : RINGS;
  state: State = {
    ring: 0, warn: 0,
    boxers: this.config.teams.map((_, i) => {
      const a = this.startAngle(i), r = this.rings[2] * 0.82;
      return { x: Math.sin(a) * r, y: Math.cos(a) * r, h: 0, yaw: this.facing(i), wx: 0, wy: 0, kx: 0, ky: 0, vh: 0, dmg: 0, act: 'idle', at: 0, hand: 0, power: 0, held: false, next: false, freeze: 0, stun: 0, dash: 0, dx: 0, dy: 0, wait: 0, shield: 0, out: 0, wet: false, home: 0, by: -1, since: 9, score: 0, kos: 0, falls: 0, hits: 0 };
    }),
  };
  minds: Mind[] = [];

  /** Iedereen begint met het gezicht naar het midden, eerlijk verdeeld; teamgenoten staan naast elkaar. */
  private startAngle(seat: number) {
    const n = this.seats, order = this.config.mode === 'teams' ? [0, 2, 1, 3][seat] : seat;
    return Math.PI + order / n * Math.PI * 2 + (n === 4 ? Math.PI / 4 : 0);
  }
  override facing(seat: number) { return turnTo(0, this.startAngle(seat) + Math.PI); }
  get radius() { return this.rings[this.state.ring]; }
  foe(a: number, b: number) { return this.config.teams[a] !== this.config.teams[b]; }

  protected tick() {
    this.shrink();
    this.state.boxers.forEach((p, i) => this.move(p, i));
    this.part();
    this.state.boxers.forEach((p, i) => this.hands(p, i));
    this.done = this.time >= LENGTH - 1e-6;
  }

  private shrink() {
    const s = this.state;
    if (s.warn > 0) {
      s.warn -= STEP;
      if (s.warn <= 0) { s.warn = 0; s.ring++; this.emit('crumble', undefined, { ring: s.ring }); }
    } else if (s.ring < CRACK.length && this.time >= CRACK[s.ring]) { s.warn = WARN[this.config.difficulty]; this.emit('crack', undefined, { ring: s.ring }); }
  }

  private move(p: Boxer, i: number) {
    const inp = this.input(i);
    if (inp.yaw !== undefined) p.yaw = turnTo(0, inp.yaw);
    p.since += STEP; p.wait = Math.max(0, p.wait - STEP); p.shield = Math.max(0, p.shield - STEP);
    if (p.out > 0) return this.sink(p, i);
    if (p.freeze > 0) { p.freeze -= STEP; return; }
    p.stun = Math.max(0, p.stun - STEP);

    const go = heading(inp, p.yaw), slow = p.stun > 0 ? 0.8 : p.act === 'charge' ? 0.55 : 1, grip = 1 - Math.exp(-(p.h > 0 ? 2 : 13) * STEP);
    p.wx += (go.x * WALK * slow - p.wx) * grip; p.wy += (go.y * WALK * slow - p.wy) * grip;
    if (this.pressed(i, 'b') && p.wait <= 0 && p.stun <= 0 && p.h <= 0) {
      // Zonder richting duik je achteruit, weg van wie er voor je staat.
      const still = Math.hypot(go.x, go.y) < 0.2, d = still ? heading({ ...inp, x: 0, y: -1 }, p.yaw) : go, n = Math.hypot(d.x, d.y);
      p.dash = DASH; p.wait = DASH_WAIT; p.dx = d.x / n; p.dy = d.y / n; p.act = 'idle'; p.at = 0; p.power = 0; p.kx *= 0.3; p.ky *= 0.3;
      this.emit('dash', i);
    }
    let vx = p.wx, vy = p.wy;
    if (p.dash > 0) { p.dash = Math.max(0, p.dash - STEP); vx = p.dx * DASH_SPEED; vy = p.dy * DASH_SPEED; p.wx = p.dx * WALK; p.wy = p.dy * WALK; }

    // Lopen en duiken houden vanzelf op bij de rand: je gaat er alleen af als je geslagen wordt of als het hout onder je wegvalt.
    this.walkTo(p, p.x + vx * STEP, p.y + vy * STEP);
    p.x += p.kx * STEP; p.y += p.ky * STEP;
    const drag = Math.exp(-(p.h > 0 ? 1.2 : DRAG) * STEP); p.kx *= drag; p.ky *= drag;
    if (p.h > 0 || p.vh > 0) { p.vh -= GRAVITY * STEP; p.h = Math.max(0, p.h + p.vh * STEP); if (p.h === 0) p.vh = 0; }
    if (p.h === 0 && Math.hypot(p.x, p.y) > this.radius + 0.15) this.fall(p, i);
  }
  private walkTo(p: Boxer, x: number, y: number) {
    const edge = Math.max(this.radius - 0.12, Math.hypot(p.x, p.y)), r = Math.hypot(x, y), k = r > edge ? edge / r : 1;
    p.x = x * k; p.y = y * k;
  }

  private fall(p: Boxer, i: number) {
    const by = p.since < 5 ? p.by : -1;
    p.out = STEP; p.wet = false; p.falls++; p.score = Math.max(0, p.score - FALL); p.act = 'idle'; p.at = 0; p.power = 0; p.next = false; p.dash = 0; p.stun = 0;
    // Altijd een stukje van de ring af, zodat niemand door het hout zakt.
    const r = Math.hypot(p.x, p.y) || 1, out = Math.max(3, (p.kx * p.x + p.ky * p.y) / r); p.kx = p.x / r * out; p.ky = p.y / r * out;
    if (by >= 0) { const a = this.state.boxers[by]; a.score += KO; a.kos++; }
    this.emit('fall', i, { by });
    if (by >= 0) this.emit('ko', by, { who: i });
  }
  private sink(p: Boxer, i: number) {
    p.out += STEP;
    if (!p.wet) {
      p.vh -= GRAVITY * STEP; p.h += p.vh * STEP; p.x += p.kx * STEP; p.y += p.ky * STEP;
      if (p.h <= WATER) { p.h = WATER; p.wet = true; p.vh = 0; p.home = this.quiet(p); this.emit('splash', i); }
    } else { const drag = Math.exp(-4 * STEP); p.kx *= drag; p.ky *= drag; p.x += p.kx * STEP; p.y += p.ky * STEP; }
    if (p.out < SINK) return;
    const r = Math.min(this.radius * 0.6, 3.4);
    Object.assign(p, { x: Math.sin(p.home) * r, y: Math.cos(p.home) * r, h: 0, vh: 0, wx: 0, wy: 0, kx: 0, ky: 0, out: 0, wet: false, dmg: 0, shield: SHIELD, wait: 0, by: -1, since: 9, yaw: turnTo(0, p.home + Math.PI) });
    this.emit('face', i, { yaw: p.yaw }); this.emit('back', i);
  }

  /** De kant van de ring die het verst van de anderen ligt: daar komt hij straks terug. */
  private quiet(p: Boxer) {
    const r = Math.min(this.radius * 0.6, 3.4); let best = 0, far = -1;
    for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4, x = Math.sin(a) * r, y = Math.cos(a) * r, d = Math.min(...this.state.boxers.map((q) => (q === p || q.out ? 9 : Math.hypot(q.x - x, q.y - y))));
      if (d > far + 1e-6) { far = d; best = a; }
    }
    return best;
  }

  /** Lijven duwen elkaar zacht opzij, maar nooit over de rand. */
  private part() {
    const { boxers } = this.state;
    for (let i = 0; i < boxers.length; i++) for (let j = i + 1; j < boxers.length; j++) {
      const a = boxers[i], b = boxers[j]; if (a.out || b.out || a.dash || b.dash || a.freeze > 0 || b.freeze > 0) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d >= BODY * 2) continue;
      // Tussen een mens en een bot gaat de bot opzij: niemand vindt het leuk om door bots rondgeduwd te worden.
      const soft = (n: number, m: number) => (this.config.bots[n] === null && this.config.bots[m] !== null ? 0 : 1), k = (BODY * 2 - d) * 0.05 / (d || 1), x = d ? dx * k : 0.01, y = dy * k, ka = soft(i, j), kb = soft(j, i);
      this.walkTo(a, a.x - x * ka, a.y - y * ka); this.walkTo(b, b.x + x * kb, b.y + y * kb);
    }
  }

  private hands(p: Boxer, i: number) {
    if (p.out || p.freeze > 0) return;
    const { a } = this.input(i);
    p.held &&= a; if (this.pressed(i, 'a') && p.act !== 'charge') p.next = true;
    if (p.act !== 'idle') p.at += STEP;
    if (p.stun > 0) return;
    switch (p.act) {
      case 'idle': if (p.next) this.swing(p, i, 'jab'); break;
      case 'jab':
        if (p.at >= HIT_AT && p.at - STEP < HIT_AT) this.land(p, i);
        if (p.at >= HOLD && p.held) { p.act = 'charge'; p.at = 0; p.power = 0; p.hand = 1 - p.hand; } else if (p.at >= JAB) { p.act = 'idle'; p.at = 0; } break;
      case 'charge': {
        const was = p.power; p.power = Math.min(1, p.at / FULL);
        if (p.power === 1 && was < 1) this.emit('full', i);
        // Wie alleen wat lang op de knop bleef, krijgt nog gewoon een snelle stoot.
        if (!a) { if (p.power < 0.22) { p.act = 'idle'; p.at = 0; p.power = 0; } else this.swing(p, i, 'hook'); }
        break;
      }
      case 'hook':
        if (p.at >= HOOK_AT && p.at - STEP < HOOK_AT) this.land(p, i);
        if (p.at >= HOOK) { p.act = 'idle'; p.at = 0; p.power = 0; } break;
    }
  }

  private swing(p: Boxer, i: number, act: 'jab' | 'hook') {
    p.next = false; if (act === 'jab') { p.hand = 1 - p.hand; p.power = 0; p.held = true; }
    p.act = act; p.at = 0; p.shield = 0;
    // Een stapje naar voren, naar wie je waarschijnlijk bedoelt.
    const t = this.aim(p, i, 1.1), d = t ? { x: t.x - p.x, y: t.y - p.y } : heading({ x: 0, y: 1, a: false, b: false }, p.yaw), n = Math.hypot(d.x, d.y) || 1, v = t && n < 1.9 ? 0 : act === 'hook' ? 3 + 4 * p.power : 1.8;
    p.wx += d.x / n * v; p.wy += d.y / n * v;
    this.emit('swing', i, { hand: p.hand, power: p.power });
  }

  /** De tegenstander die je waarschijnlijk bedoelt: ongeveer voor je en dichtbij. Van dichtbij hoef je minder precies te kijken. */
  aim(p: Boxer, i: number, more = 0) {
    const reach = this.reach(p) + more; let best: Boxer | null = null, least = Infinity;
    this.state.boxers.forEach((q, j) => {
      if (j === i || q.out || !this.foe(i, j)) return;
      const d = Math.hypot(q.x - p.x, q.y - p.y), off = Math.abs(turnTo(p.yaw, Math.atan2(q.x - p.x, q.y - p.y)));
      if (d > reach || off > 0.55 + 0.75 / Math.max(1, d)) return;
      const cost = d + off * 1.6; if (cost < least) { least = cost; best = q; }
    });
    return best as Boxer | null;
  }
  reach(p: Boxer) { return 2.65 + p.power * 0.75; }

  private land(p: Boxer, i: number) {
    const q = this.aim(p, i); if (!q) return;
    const j = this.state.boxers.indexOf(q);
    if (q.dash > 0 || q.shield > 0) { this.emit('dodge', j, { by: i }); return; }
    const { power } = p, d = Math.hypot(q.x - p.x, q.y - p.y) || 1, look = heading({ x: 0, y: 1, a: false, b: false }, p.yaw);
    let x = (q.x - p.x) / d + look.x, y = (q.y - p.y) / d + look.y; const n = Math.hypot(x, y) || 1; x /= n; y /= n;
    q.dmg = Math.min(199, q.dmg + 8 + Math.round(power * 14));
    const v = (2.9 + power * 3.8) * (0.7 + q.dmg / 100 * 1.5);
    // Een nieuwe klap vervangt wat er nog aan vaart was, zodat snel stoten niet optelt tot iets oneerlijks.
    q.kx = x * v; q.ky = y * v; q.vh = 1.6 + power * 3 + Math.min(2.5, q.dmg * 0.018);
    q.freeze = 0.05; q.stun = 0.2 + power * 0.25; q.act = 'idle'; q.next = false; q.at = 0; q.power = 0; q.by = i; q.since = 0; p.hits++;
    this.emit('hit', i, { who: j, power, dmg: q.dmg }); this.emit('hurt', j, { by: i, power });
  }

  protected bot(seat: number, skill: number): PlayerInput { return decide(this, seat, skill, (this.minds[seat] ??= { think: 0, foe: -1, off: 0, side: 1, hold: 0, press: 0.6, near: 2, dodge: 0, rest: 0, wander: 0 }), this.botRandom); }

  results(): MiniResult { return { seats: this.state.boxers.map((p) => ({ score: Math.min(1000, p.score), tie: p.hits })) }; }
  live() { return this.state.boxers.map((p) => ({ points: Math.min(1000, p.score), out: p.out > 0, note: p.out ? 'In het water' : '' })); }
  clock() { return Math.max(0, LENGTH - this.time); }
  override label() { return this.state.warn > 0 ? 'De rand breekt af!' : ''; }
  override movers() { return this.state.boxers.map((p, i) => ({ id: `p${i}`, at: p, keys: ['x', 'y'], leap: 3 })); }
  override urgent(e: SimEvent) { return e.type === 'swing' || e.type === 'hurt' || e.type === 'dash'; }
}

export const createSim = (c: SimConfig) => new KnockOffSim(c);
