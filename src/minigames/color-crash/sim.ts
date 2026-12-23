import type { MiniResult } from '../../game/minigame-rules';
import { NO_INPUT, Sim, STEP, type Goal, type LiveSeat, type Mover, type PlayerInput, type SimConfig } from '../sim';
import { Mind } from './bots';
import { TINTS } from './palette';

/** Vloer van 8 bij 8 tegels; het midden is (0, 0) en tegel 0 ligt linksvoor. */
export const SIZE = 8, TILE = 1.5, HALF = SIZE * TILE / 2, ROUNDS = 10;
/** Zo lang flikkert een tegel voordat hij verspringt. */
export const WARN = 0.6;
/** Pas op dit moment van het opnieuw leggen kun je weer overal lopen. */
export const SOLID = 0.45;
export const SPEED = 5.2;
/** Hoe snel je op volle snelheid bent (of stilstaat): bijna direct. */
const GRIP = 1 - Math.exp(-17 * STEP), RADIUS = 0.46, EDGE = HALF - 0.42;
/** Wie net over de rand van een goede tegel staat, krijgt het voordeel van de twijfel. */
const MERCY = 0.14;

/** Verloop over de tien rondes: tijd om te kiezen, aantal kleuren, en hoeveel tegels verspringen. */
export const SHOW = [4, 3.3, 2.8, 2.5, 2.25, 2.05, 1.9, 1.78, 1.68, 1.6], JUDGE = 1.5, SHUFFLE = 0.95;
const COLORS = [3, 3, 4, 5, 5, 6, 6, 7, 8, 8], STEAL = [0, 0, 0.2, 0.25, 0.3, 0.3, 0.35, 0.35, 0.4, 0.4], NOISE = [0, 0, 2, 3, 3, 4, 5, 5, 6, 7];
/** Goede tegels per ronde. `rare` is de kleur van de uitdager bij 1 tegen 3; `spread` geldt als er maar één speler op een tegel past. */
const SHARE = {
  open: [14, 11, 9, 8, 7, 6, 5, 4, 4, 3],
  team: [12, 10, 8, 7, 6, 5, 4, 4, 3, 3],
  rare: [6, 5, 4, 4, 3, 3, 2, 2, 2, 1],
  spread: [14, 12, 10, 9, 8, 8, 7, 6, 6, 5],
};
/** Goed staan is bijna alles waard; de rest is voor wie er vroeg stond. Tien perfecte rondes zijn 1000 punten. */
export const RIGHT = 88, EARLY = 12;
/** Bij 1 tegen 3 telt een ronde van het trio minder dan een ronde van de uitdager. */
const TRIO = 0.86;
/** Deel van alle mogelijke landingen dat je samen nodig hebt. */
const COOP = 0.72;

export interface Runner {
  x: number; y: number; vx: number; vy: number;
  /** Laatste tegel waar hij op stond. */
  tile: number;
  /** Staat nu op zijn eigen kleur. Na het oordeel: stond goed. */
  ok: boolean;
  /** Moment in de ronde waarop hij goed ging staan. */
  since: number;
  /** Door de vloer gezakt. */
  down: boolean;
  points: number; hits: number; streak: number; tie: number;
  /** Punten van de laatste ronde. */
  gain: number;
}
export interface Flip { tile: number; to: number; at: number; done: boolean }
export interface CrashState {
  phase: 'shuffle' | 'show' | 'judge';
  round: number;
  /** Verstreken tijd in deze fase, en hoe lang de fase duurt. */
  t: number; span: number;
  tiles: number[]; gone: boolean[]; flips: Flip[];
  /** Gevraagde kleur per kant: één voor iedereen, of één per team. */
  calls: number[];
  /** Bij samenwerken: wie een goede tegel bezet houdt, of -1. */
  owner: number[];
  runners: Runner[];
  /** Goede landingen van iedereen samen. */
  landed: number;
}

const COUNT = SIZE * SIZE, ALL = Array.from({ length: COUNT }, (_, i) => i);
export const tileAt = (x: number, y: number) => Math.min(SIZE - 1, Math.max(0, Math.floor((x + HALF) / TILE))) + SIZE * Math.min(SIZE - 1, Math.max(0, Math.floor((y + HALF) / TILE)));
export const tileX = (i: number) => (i % SIZE + 0.5) * TILE - HALF;
export const tileY = (i: number) => (Math.floor(i / SIZE) + 0.5) * TILE - HALF;
/** Afstand van een punt tot de rand van een tegel; 0 als het punt erop ligt. */
export const gap = (x: number, y: number, i: number) => Math.hypot(Math.max(0, Math.abs(x - tileX(i)) - TILE / 2), Math.max(0, Math.abs(y - tileY(i)) - TILE / 2));
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Tien rondes van drie stukken: de vloer wordt opnieuw gelegd, het scherm toont een kleur, en dan zakken alle foute tegels weg.
 * Vanaf ronde drie verspringen er tegels terwijl je al onderweg bent; ze flikkeren eerst.
 */
export class ColorCrashSim extends Sim<CrashState> {
  readonly state: CrashState;
  /** Volgorde waarin de kleuren in dit potje meedoen. */
  private order: number[];
  private minds: (Mind | null)[];
  /** Goede landingen die nodig zijn bij samenwerken. */
  readonly target: number;

  constructor(config: SimConfig) {
    super(config);
    this.order = this.mixed(TINTS.map((_, i) => i));
    this.minds = config.bots.map((skill) => (skill === null ? null : new Mind(this, skill, this.botRandom)));
    this.target = Math.round(ROUNDS * this.seats * COOP);
    const spin = this.range(0, 6.28);
    this.state = {
      phase: 'shuffle', round: 0, t: 0, span: SHUFFLE, tiles: [], gone: Array<boolean>(COUNT).fill(false), flips: [], calls: [], owner: Array<number>(COUNT).fill(-1), landed: 0,
      runners: config.teams.map((_, i) => {
        // Iedereen begint even ver van het midden, in een kring met een willekeurige draai.
        const a = spin + i / this.seats * Math.PI * 2, x = Math.cos(a) * 1.7, y = Math.sin(a) * 1.7;
        return { x, y, vx: 0, vy: 0, tile: tileAt(x, y), ok: false, since: 0, down: false, points: 0, hits: 0, streak: 0, tie: 0, gain: 0 };
      }),
    };
    this.lay();
  }

  /** Welke van de gevraagde kleuren voor deze speler geldt. */
  side(seat: number) { return this.state.calls.length > 1 ? this.config.teams[seat] : 0; }
  call(seat: number) { return this.state.calls[this.side(seat)]; }
  colorCount() { return COLORS[this.state.round]; }
  private mixed<T>(list: T[]) { for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(this.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } return list; }

  /** Legt een nieuwe vloer: kiest de kleuren van deze ronde en zoekt een verdeling waarbij niemand veel dichterbij begint dan de rest. */
  private lay() {
    const s = this.state, { mode } = this.config, r = s.round, use = this.order.slice(0, COLORS[r]), span = SHOW[r];
    const kinds: (keyof typeof SHARE)[] = mode === 'teams' ? ['team', 'team'] : mode === 'onevsthree' ? ['rare', 'team'] : [mode === 'coop' ? 'spread' : 'open'];
    const calls: number[] = [];
    kinds.forEach((_, side) => { const free = use.filter((c) => !calls.includes(c)), fresh = free.filter((c) => c !== s.calls[side]); calls.push((fresh.length ? fresh : free)[Math.floor(this.random() * (fresh.length || free.length))]); });

    interface Plan { spots: number[][]; steals: number[][]; gifts: number[][]; cost: number }
    let best: Plan | null = null;
    for (let k = 0; k < 16; k++) {
      const bag = this.mixed([...ALL]), plan: Plan = { spots: [], steals: [], gifts: [], cost: 0 };
      for (const kind of kinds) {
        const n = SHARE[kind][r], picked: number[] = [];
        // Eerst tegels die elkaar niet raken, zodat er overal wel een goede in de buurt ligt; lukt dat niet, dan de rest.
        for (const loose of [true, false]) for (let i = bag.length - 1; i >= 0 && picked.length < n; i--) {
          const c = bag[i];
          if (loose && picked.some((p) => Math.abs(p % SIZE - c % SIZE) < 2 && Math.abs((p - p % SIZE) - (c - c % SIZE)) < 2 * SIZE)) continue;
          picked.push(c); bag.splice(i, 1);
        }
        plan.spots.push(picked); plan.steals.push(picked.slice(0, Math.round(n * STEAL[r])));
      }
      plan.steals.forEach((l) => plan.gifts.push(bag.splice(0, l.length)));
      const reach = s.runners.map((p, i) => {
        const side = kinds.length > 1 ? this.config.teams[i] : 0, last = [...plan.spots[side].filter((c) => !plan.steals[side].includes(c)), ...plan.gifts[side]];
        if (r > 0 && plan.spots[side].includes(p.tile)) plan.cost += 0.7;
        return Math.min(...last.map((c) => gap(p.x, p.y, c)));
      }), far = Math.max(...reach);
      // De uitdager zoekt altijd wat verder; de anderen beginnen onderling eerlijk. Iedereen moet echt lopen, maar het kan altijd nog net.
      if (mode === 'onevsthree') plan.cost += Math.abs(reach.splice(this.config.teams.indexOf(0), 1)[0] - 3.6);
      plan.cost += Math.max(...reach) - Math.min(...reach) + Math.abs(reach.reduce((a, b) => a + b, 0) / reach.length - 2.9) + 3 * Math.max(0, far - (span - 0.75) * SPEED * 0.85);
      if (!best || plan.cost < best.cost) best = plan;
    }
    const { spots, steals, gifts } = best!, others = use.filter((c) => !calls.includes(c));
    // De overige kleuren; eentje is ook schaars, zodat je aan de vloer niet ziet welke kleur er komt.
    const rest = this.mixed(ALL.filter((i) => !spots.some((l) => l.includes(i)))), scarce = others.length > 1 ? Math.min(spots[0].length, Math.floor(rest.length / others.length)) : 0;
    s.tiles = Array<number>(COUNT).fill(0); s.calls = calls;
    spots.forEach((l, side) => l.forEach((i) => { s.tiles[i] = calls[side]; }));
    rest.forEach((i, k) => { s.tiles[i] = k < scarce ? others[0] : others.length > 1 ? others[1 + k % (others.length - 1)] : others[0]; });

    const open = span - WARN - 0.6, first = Math.min(open, Math.max(0.35, span * 0.25)), waves = [this.range(first, open), this.range(first, open)];
    const flip = (tile: number, to: number) => ({ tile, to, at: waves[Math.floor(this.random() * 2)] + this.range(-0.08, 0.08) + WARN, done: false });
    const other = (not: number) => { const l = others.filter((c) => c !== not); return l.length ? l[Math.floor(this.random() * l.length)] : not; };
    const free = rest.filter((i) => !gifts.some((l) => l.includes(i)));
    s.flips = [
      ...steals.flatMap((l) => l.map((i) => flip(i, other(-1)))), ...gifts.flatMap((l, side) => l.map((i) => flip(i, calls[side]))),
      ...free.slice(0, NOISE[r]).map((i) => flip(i, other(s.tiles[i]))).filter((f) => f.to !== s.tiles[f.tile]),
    ].sort((a, b) => a.at - b.at);
  }

  /** De tegel waarop deze speler goed staat, of -1. */
  private safe(seat: number) {
    const s = this.state, p = s.runners[seat], fits = (i: number) => s.tiles[i] === this.call(seat) && (s.owner[i] < 0 || s.owner[i] === seat);
    if (fits(p.tile)) return p.tile;
    let best = -1, near = MERCY;
    for (const dx of [-MERCY, MERCY]) for (const dy of [-MERCY, MERCY]) { const i = tileAt(p.x + dx, p.y + dy), d = gap(p.x, p.y, i); if (d < near && fits(i)) { near = d; best = i; } }
    return best;
  }

  protected tick() {
    const s = this.state;
    s.t += STEP;
    this.move();
    if (s.phase === 'show') {
      for (const f of s.flips) {
        if (!f.done && s.t >= f.at) { const from = s.tiles[f.tile]; f.done = true; s.tiles[f.tile] = f.to; s.owner[f.tile] = -1; this.emit('flip', undefined, { tile: f.tile, from, to: f.to }); }
        else if (s.t >= f.at - WARN && s.t < f.at - WARN + STEP) this.emit('warn', undefined, { tile: f.tile });
      }
      s.runners.forEach((p, i) => {
        const ok = s.tiles[p.tile] === this.call(i) && (s.owner[p.tile] < 0 || s.owner[p.tile] === i);
        if (this.config.mode === 'coop') { const had = s.owner.indexOf(i); if (had >= 0 && (had !== p.tile || !ok)) s.owner[had] = -1; if (ok && s.owner[p.tile] !== i) { s.owner[p.tile] = i; this.emit('claim', i, { tile: p.tile }); } }
        if (ok && !p.ok) { p.since = s.t; this.emit('on', i); }
        p.ok = ok;
      });
      if (s.t >= s.span) this.judge();
    } else if (s.phase === 'judge') {
      if (s.t < s.span) return;
      if (s.round === ROUNDS - 1) { this.done = true; return; }
      s.round++; this.enter('shuffle', SHUFFLE); this.lay();
      this.emit('shuffle', undefined, { round: s.round });
    } else {
      if (s.t >= SOLID && s.t < SOLID + STEP) { s.gone.fill(false); s.runners.forEach((p, i) => { if (p.down) { p.down = false; this.emit('back', i); } }); }
      if (s.t >= s.span) { this.enter('show', SHOW[s.round]); s.runners.forEach((p) => { p.ok = false; p.since = 0; }); this.emit('show', undefined, { round: s.round, calls: [...s.calls] }); }
    }
  }
  private enter(phase: CrashState['phase'], span: number) { const s = this.state; s.phase = phase; s.t = 0; s.span = span; }

  private judge() {
    const s = this.state, { mode, teams } = this.config;
    let right = 0;
    s.runners.forEach((p, i) => {
      // Wie er net naast staat en het voordeel van de twijfel krijgt, was in elk geval niet vroeg.
      const tile = this.safe(i), k = p.ok ? clamp(1 - p.since / s.span, 0, 1) : 0;
      p.ok = tile >= 0; p.gain = 0;
      if (p.ok) {
        if (mode === 'coop') s.owner[tile] = i;
        // Wie in de eerste helft al goed stond, krijgt het volle deel voor snelheid; `tie` telt de precieze tijd.
        p.gain = Math.round((RIGHT + EARLY * Math.min(1, k / 0.5)) * (mode === 'onevsthree' && teams[i] === 1 ? TRIO : 1));
        p.points += p.gain; p.tie += k; p.hits++; p.streak++; p.tile = tile; right++;
        p.x = clamp(p.x, tileX(tile) - TILE / 2 + 0.2, tileX(tile) + TILE / 2 - 0.2); p.y = clamp(p.y, tileY(tile) - TILE / 2 + 0.2, tileY(tile) + TILE / 2 - 0.2);
      } else { p.streak = 0; p.down = true; p.vx = p.vy = 0; }
    });
    const before = s.landed; s.landed += right;
    s.gone = s.tiles.map((c) => !s.calls.includes(c)); s.owner.fill(-1);
    this.enter('judge', JUDGE);
    this.emit('judge', undefined, { right, round: s.round });
    s.runners.forEach((p, i) => this.emit(p.ok ? 'right' : 'wrong', i, { gain: p.gain, streak: p.streak }));
    if (mode === 'coop' && before < this.target && s.landed >= this.target) this.emit('goal');
  }

  private move() {
    const s = this.state, list = s.runners, coop = this.config.mode === 'coop';
    list.forEach((p, i) => {
      const { x, y } = p.down ? NO_INPUT : this.inputs[i];
      p.vx += (x * SPEED - p.vx) * GRIP; p.vy += (y * SPEED - p.vy) * GRIP;
      p.x += p.vx * STEP; p.y += p.vy * STEP;
    });
    // Zacht uit elkaar duwen: je kunt iemand opzij drukken, maar niet wegschieten.
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j], dx = b.x - a.x, dy = b.y - a.y;
      if (Math.abs(dx) > 2 * RADIUS || Math.abs(dy) > 2 * RADIUS || a.down || b.down) continue;
      const d = Math.hypot(dx, dy) || 0.001, over = 2 * RADIUS - d;
      if (over <= 0) continue;
      const f = over * 0.16 / d, hit = ((a.vx - b.vx) * dx + (a.vy - b.vy) * dy) / d;
      a.x -= dx * f; a.y -= dy * f; b.x += dx * f; b.y += dy * f;
      if (hit > 3.5) { this.emit('bump', i, { other: j, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }); const g = hit * 0.3 / d; a.vx -= dx * g; a.vy -= dy * g; b.vx += dx * g; b.vy += dy * g; }
    }
    list.forEach((p, i) => {
      if (p.down) return;
      p.x = clamp(p.x, -EDGE, EDGE); p.y = clamp(p.y, -EDGE, EDGE);
      const on = tileAt(p.x, p.y), full = coop && s.owner[on] >= 0 && s.owner[on] !== i;
      if (s.gone[on]) { p.x = clamp(p.x, tileX(p.tile) - TILE / 2 + 0.06, tileX(p.tile) + TILE / 2 - 0.06); p.y = clamp(p.y, tileY(p.tile) - TILE / 2 + 0.06, tileY(p.tile) + TILE / 2 - 0.06); return; }
      if (full) {
        // Een bezette tegel duwt anderen naar de dichtstbijzijnde rand.
        const dx = p.x - tileX(on), dy = p.y - tileY(on), side = Math.abs(dx) > Math.abs(dy), out = TILE / 2 + 0.01, push = 9 * STEP;
        if (side) { p.x += Math.sign(dx || 1) * Math.min(push, out - Math.abs(dx)); if (p.vx * dx < 0) p.vx = 0; } else { p.y += Math.sign(dy || 1) * Math.min(push, out - Math.abs(dy)); if (p.vy * dy < 0) p.vy = 0; }
      }
      p.tile = tileAt(p.x, p.y);
    });
  }

  override movers(): Mover[] { return this.state.runners.map((r, i) => ({ id: `r${i}`, at: r, keys: ['x', 'y'], leap: 3 })); }
  override adopt(seat: number, skill: number) { super.adopt(seat, skill); this.minds[seat] = new Mind(this, skill, this.botRandom); }
  protected bot(seat: number): PlayerInput { return this.minds[seat]!.act(seat); }

  results(): MiniResult {
    const s = this.state;
    return { seats: s.runners.map((p) => ({ score: Math.min(1000, p.points), tie: p.tie })), success: this.config.mode === 'coop' ? s.landed >= this.target : undefined };
  }
  live(): LiveSeat[] {
    const { phase, runners } = this.state;
    return runners.map((p) => ({ points: Math.min(1000, p.points), out: false, note: phase === 'judge' ? (p.ok ? `+${p.gain}` : 'Mis!') : `${p.hits} goed` }));
  }
  /** De tijd per ronde staat op het grote scherm; een tweede klok zou alleen afleiden. */
  clock() { return null; }
  label() { return `Ronde ${this.state.round + 1} van ${ROUNDS}`; }
  goal(): Goal | null { return this.config.mode === 'coop' ? { label: 'Samen goed', value: this.state.landed, target: this.target } : null; }
}
