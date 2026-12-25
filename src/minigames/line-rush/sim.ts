import type { MiniResult } from '../../game/minigame-rules';
import { Sim, STEP, type LiveSeat, type Mover, type SimConfig } from '../sim';
import { Mind } from './bots';
import { GAP, mark, near, nearest, walk } from './trail';

export const ROUNDS = 5;
/** Klaarstaan, en nagenieten van een ronde. */
export const READY = 1.15, AFTER = 1.25;
/** Halve dikte van een lijn, en hoe dicht het midden van een kop erbij mag komen: de kop mag er dus zichtbaar langs schampen. */
export const LINE = 0.19, HIT = 0.27;
/** Straal van het veld per aantal spelers. */
const FIELD = [0, 12, 12, 12.5, 13];
/** Het veld houdt even stand en krimpt dan tot er niemand meer past. */
const HOLD = 6, SHRINK = 12;
/** Snelheid per moeilijkheid, hoeveel er per seconde bij komt, en hoe vlot je draait. */
const PACE = { easy: 3.3, normal: 4, hard: 4.5 }, RUSH = 0.055, TURN = 2.95, GRIP = 1 - Math.exp(-22 * STEP);
/** Zoveel eigen lijn achter je kop telt niet, zodat je nooit over je eigen nek struikelt. */
export const NECK = 1.5;
/** Een sprong in seconden, en hoelang je daarna op de volgende wacht. */
export const AIR = 0.46, LOAD = 5;
/** Lijn en gat in eenheden. */
const DRAW = [5.5, 9], HOLE = 2;
/** Nieuw punt in het spoor na zoveel bocht of zoveel weg. */
const BEND = 0.2, STRETCH = 2.4;
/** Een ronde is 200 punten waard: het meeste voor elke tegenstander die je overleeft, de rest voor wie overblijft. */
const ROUND = 1000 / ROUNDS, LAST = 20;
export const GUM = 0.85;

export interface Racer {
  x: number; y: number;
  /** Richting in radialen, en hoe hard hij nu draait. */
  a: number; w: number;
  alive: boolean;
  /** Resterende tijd in de lucht, en hoe vol de volgende sprong is (0..1). */
  air: number; charge: number;
  /** Trekt nu een lijn; over `left` eenheden wisselt dat. */
  ink: boolean; left: number;
  trail: string;
  /** Bocht en weg sinds het laatste punt van het spoor. */
  bent: number; gone: number;
  /** Zoveel eenheden kan er zeker niets geraakt worden. */
  clear: number;
  points: number; /** Punten in deze ronde. */ gain: number;
  /** Seconden overleefd, over alle rondes. */
  lived: number; wins: number;
}
export interface RushState {
  phase: 'ready' | 'run' | 'after';
  round: number;
  /** Tijd in deze fase. */
  t: number;
  /** Straal van het veld nu. */
  size: number;
  racers: Racer[];
  /** Gum: pak hem en alle lijnen zijn weg. `next` is wanneer er weer een komt. */
  gum: { x: number; y: number } | null; next: number;
  /** Wie de ronde overleefde. */
  winners: number[];
}

export class LineRushSim extends Sim<RushState> {
  readonly state: RushState;
  private minds: (Mind | null)[];

  constructor(config: SimConfig) {
    super(config);
    this.minds = config.teams.map(() => null);
    this.state = { phase: 'ready', round: 0, t: READY - 0.8, size: this.field, gum: null, next: 0, winners: [],
      racers: config.teams.map(() => ({ x: 0, y: 0, a: 0, w: 0, alive: true, air: 0, charge: 1, ink: false, left: 0, trail: '', bent: 0, gone: 0, clear: 0, points: 0, gain: 0, lived: 0, wins: 0 })) };
    this.place();
  }

  get field() { return FIELD[Math.min(4, this.seats)]; }
  /** Vaart op dit moment van de ronde. */
  get speed() { return PACE[this.config.difficulty] * (1 + RUSH * (this.state.phase === 'run' ? this.state.t : 0)); }
  get turn() { return TURN * Math.sqrt(this.speed / PACE.normal); }
  /** Straal van het veld na `t` seconden in de ronde. */
  sizeAt(t: number) { return Math.max(0.6, this.field * (1 - 0.94 * Math.max(0, t - HOLD) / SHRINK)); }

  /** Iedereen op een kring, schuin naar binnen; elke ronde een andere draai en kant. */
  private place() {
    const s = this.state, spin = this.range(0, Math.PI * 2), side = this.random() < 0.5 ? 1 : -1, { teams } = this.config, order = teams.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(this.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    // Maten staan om en om met het andere team.
    const turn = (seat: number) => order.filter((o) => teams[o] === teams[seat]).indexOf(seat) * this.seats + teams[seat];
    if (new Set(teams).size < this.seats) order.sort((p, q) => turn(p) - turn(q));
    s.size = this.field; s.gum = null; s.next = this.range(4.5, 7.5); s.winners = [];
    order.forEach((seat, i) => {
      const at = spin + i / this.seats * Math.PI * 2, r = this.field * 0.66;
      Object.assign(s.racers[seat], { x: Math.cos(at) * r, y: Math.sin(at) * r, a: at + side * (Math.PI / 2 + 0.5), w: 0, alive: true, air: 0, charge: 1, ink: false, left: 1.6, trail: '', bent: 0, gone: 0, clear: 0, gain: 0 });
    });
  }

  protected tick() {
    const s = this.state; s.t += STEP;
    if (s.phase === 'run') return this.run();
    if (s.phase === 'ready') { if (s.t >= READY) { s.phase = 'run'; s.t = 0; this.emit('start'); } return; }
    if (s.t < AFTER) return;
    if (s.round + 1 >= ROUNDS) { this.done = true; return; }
    s.round++; s.phase = 'ready'; s.t = 0; this.place(); this.emit('round');
  }

  private run() {
    const s = this.state, v = this.speed * STEP, turn = this.turn;
    s.size = this.sizeAt(s.t);
    s.racers.forEach((r, i) => {
      if (!r.alive) return;
      r.lived += STEP; r.w += (-this.input(i).x * turn - r.w) * GRIP; r.a += r.w * STEP;
      r.x += Math.cos(r.a) * v; r.y += Math.sin(r.a) * v;
      if (r.air > 0) { r.air -= STEP; if (r.air <= 0) { r.air = 0; r.left = 0; this.emit('land', i); } } else {
        r.charge = Math.min(1, r.charge + STEP / LOAD);
        if (r.charge >= 1 && this.pressed(i, 'a')) { this.stop(r); r.air = AIR; r.charge = 0; this.emit('jump', i); }
      }
      if (r.air <= 0) this.lay(r, v);
    });
    this.erase();
    const down = s.racers.flatMap((r, i) => (r.alive && this.hits(i) ? [i] : []));
    if (down.length) this.crash(down);
  }

  /** Trekt de lijn verder, met om de zoveel tijd een gat. */
  private lay(r: Racer, v: number) {
    r.left -= v;
    if (r.left <= 0) { if (r.ink) { this.stop(r); r.left = HOLE; } else { this.begin(r); r.left = this.range(DRAW[0], DRAW[1]); } return; }
    if (!r.ink) return;
    r.gone += v; r.bent += Math.abs(r.w) * STEP;
    if (r.gone > STRETCH || r.bent > BEND) this.dot(r);
  }
  private dot(r: Racer) { r.trail += mark(r.x, r.y); r.gone = r.bent = 0; }
  private begin(r: Racer) { if (r.trail) r.trail += GAP; r.ink = true; this.dot(r); }
  private stop(r: Racer) { if (r.ink) this.dot(r); r.ink = false; }

  /** De gum komt op een open plek; wie hem pakt veegt alle lijnen weg. */
  private erase() {
    const s = this.state;
    if (!s.gum && s.next > 0 && s.t >= s.next) {
      const a = this.range(0, 6.28), d = this.range(0, s.size * 0.55); s.gum = { x: Math.cos(a) * d, y: Math.sin(a) * d }; s.next = 0; this.emit('gum');
    }
    if (!s.gum) return;
    if (Math.hypot(s.gum.x, s.gum.y) > s.size - 0.7) { s.gum = null; return; }
    const by = s.racers.findIndex((r) => r.alive && Math.hypot(r.x - s.gum!.x, r.y - s.gum!.y) < GUM);
    if (by < 0) return;
    s.gum = null; s.next = s.t + 4;
    for (const r of s.racers) { r.trail = ''; if (r.ink) this.dot(r); }
    this.emit('wipe', by);
  }

  /** Ligt hij eruit? Een lijn die al naast of achter zijn kop ligt telt niet: dan was hij er net langs. */
  private hits(i: number) {
    const s = this.state, me = s.racers[i], cx = Math.cos(me.a), cy = Math.sin(me.a);
    if (Math.hypot(me.x, me.y) > s.size - 0.12) return true;
    // Zolang er niets in de buurt kan zijn hoeft hij niet alle sporen na te lopen.
    me.clear -= this.speed * STEP * 2;
    if (me.air > 0 || me.clear > 0) return false;
    let room = 1 + HIT, hit = false;
    const meet = (x: number, y: number, d: number) => { room = Math.min(room, d); hit ||= d < HIT && (x - me.x) * cx + (y - me.y) * cy > -0.04; };
    for (const o of s.racers) {
      // Wie in de lucht is raak je niet, maar hij kan zo vlak voor je landen.
      if (o !== me && o.alive) if (o.air > 0) room = Math.min(room, Math.hypot(o.x - me.x, o.y - me.y)); else meet(o.x, o.y, Math.hypot(o.x - me.x, o.y - me.y));
      walk(o.trail, o.x, o.y, o.ink, (ax, ay, bx, by, back) => { if (o !== me || back > NECK) { nearest(me.x, me.y, ax, ay, bx, by); meet(near.x, near.y, near.d); } return hit; });
    }
    me.clear = room - HIT;
    return hit;
  }

  private crash(down: number[]) {
    const s = this.state, { teams } = this.config;
    for (const i of down) { const r = s.racers[i]; this.stop(r); r.alive = false; r.air = 0; this.emit('crash', i); }
    const left = s.racers.flatMap((r, i) => (r.alive ? [i] : [])), over = new Set(left.map((i) => teams[i])).size < 2;
    // Punten voor elke tegenstander die nu wegvalt terwijl jij nog rijdt.
    for (const i of left) this.score(i, down.filter((d) => teams[d] !== teams[i]).length * (ROUND - LAST) / teams.filter((t) => t !== teams[i]).length + (over ? LAST : 0));
    if (!over) return;
    s.phase = 'after'; s.t = 0; s.winners = left; for (const i of left) s.racers[i].wins++;
    this.emit('end');
  }
  private score(i: number, n: number) { const r = this.state.racers[i]; r.points += n; r.gain += n; }

  protected bot(seat: number, skill: number) { return (this.minds[seat] ??= new Mind(this, seat, this.botRandom)).act(skill); }
  override movers(): Mover[] { return this.state.racers.map((r, i) => ({ id: `p${i}`, at: r, keys: ['x', 'y'], leap: 2.5 })); }
  results(): MiniResult { return { seats: this.state.racers.map((r) => ({ score: Math.min(1000, Math.round(r.points)), tie: Math.round(r.lived * 10) / 10 })) }; }
  live(): LiveSeat[] { return this.state.racers.map((r) => ({ points: Math.round(r.points), out: !r.alive })); }
  clock() { return null; }
  override label() { return `Ronde ${this.state.round + 1} van ${ROUNDS}`; }
}
export const createSim = (c: SimConfig) => new LineRushSim(c);
