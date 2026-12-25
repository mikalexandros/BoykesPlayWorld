import type { MiniResult } from '../../game/minigame-rules';
import type { Difficulty } from '../../game/difficulty';
import { heading, Sim, STEP, type LiveSeat, type Mover, type PlayerInput, type SimConfig } from '../sim';
import { Mind } from './bots';

/** Plein van 6 bij 6 tegels; het midden is (0, 0) en tegel 0 ligt linksvoor. */
export const SIZE = 6, TILE = 2.6, HALF = SIZE * TILE / 2, ROUNDS = 8, KINDS = 5;
export const SPEED = 6;
/** Rust voor de roep, en hoe lang de goede tegels alleen blijven liggen. */
export const READY = 1.7, DROP = 2.2;
/** Vanaf dit moment van de rust ligt het hele plein weer vast. */
export const SOLID = 0.4;
/** Vallen: zo lang zak je weg, en van zo hoog kom je weer naar beneden. */
export const SINK = 1.25, SKY = 14;
const GRAVITY = 24, FLOAT = SKY / 1.35;
/** Duwen: bereik, halve hoek waarin je iemand raakt, tijd tot de volgende duw en hoe lang je na een duw niet zelf stuurt. */
const REACH = 2.7, CONE = Math.cos(0.95), KNOCK = 9.5, DAZE = 0.38;
/** Na de druk op de knop strek je eerst je armen; zo is een duw te zien aankomen. */
export const REST = 1.3, WIND = 0.2;
const GRIP = 1 - Math.exp(-15 * STEP), SLIP = 1 - Math.exp(-4 * STEP), RADIUS = 0.7, EDGE = HALF - 0.45, COUNT = SIZE * SIZE;

/** Per ronde: tijd om te kiezen, en hoeveel goede tegels er zijn. `mercy` = zo ver mag je naast een goede tegel staan. */
const COLORS = [3, 3, 4, 4, 5, 5, 5, 5];
export const LEVEL: Record<Difficulty, { time: number[]; good: number[]; mercy: number }> = {
  easy: { time: [5.6, 5.2, 4.9, 4.6, 4.3, 4, 3.8, 3.6], good: [12, 11, 10, 9, 8, 7, 6, 6], mercy: 0.4 },
  normal: { time: [4.4, 4, 3.7, 3.4, 3.1, 2.85, 2.65, 2.45], good: [11, 9, 8, 7, 6, 5, 4, 4], mercy: 0.25 },
  hard: { time: [3.9, 3.5, 3.2, 2.9, 2.7, 2.5, 2.35, 2.2], good: [10, 8, 6, 5, 4, 4, 3, 2], mercy: 0.15 },
};
/** Goed staan is bijna alles waard, vroeg staan een beetje. De laatste ronde telt dubbel; alles perfect is 1000 punten. */
export const RIGHT = 94, EARLY = 17;

export interface Runner {
  x: number; y: number; vx: number; vy: number; yaw: number;
  /** Hoogte boven het plein, en of hij staat, wegzakt of weer neerdaalt. */
  h: number; air: 'none' | 'sink' | 'float'; fall: number;
  tile: number;
  /** Staat op de geroepen kleur, en sinds welk moment in de ronde. */
  ok: boolean; since: number;
  /** Tijd tot de volgende duw. Boven nul is `daze` hoe lang hij na een duw nog glijdt, onder nul hoe lang dat geleden is (hooguit 1). */
  rest: number; daze: number;
  points: number; hits: number; early: number; gain: number;
}
export interface CrashState {
  phase: 'ready' | 'call' | 'drop'; round: number;
  /** Verstreken tijd in deze fase, en hoe lang die duurt. */
  t: number; span: number;
  /** Kleur per tegel nu en in de vorige ronde, en welke er weggeklapt zijn. */
  tiles: number[]; old: number[]; gone: boolean[];
  /** De kleur van deze ronde; pas bij 'call' te zien. */
  color: number;
  /** De vorige kleur: die tegels bleven liggen, de rest komt nu weer omhoog. */
  was: number;
  runners: Runner[];
}

export const tileAt = (x: number, y: number) => cell(x) + SIZE * cell(y);
const cell = (v: number) => Math.min(SIZE - 1, Math.max(0, Math.floor((v + HALF) / TILE)));
export const tileX = (i: number) => (i % SIZE + 0.5) * TILE - HALF;
export const tileY = (i: number) => (Math.floor(i / SIZE) + 0.5) * TILE - HALF;
/** Afstand van een punt tot de rand van een tegel; 0 als het punt erop ligt. */
export const gap = (x: number, y: number, i: number) => Math.hypot(Math.max(0, Math.abs(x - tileX(i)) - TILE / 2), Math.max(0, Math.abs(y - tileY(i)) - TILE / 2));
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Acht rondes: het plein krijgt nieuwe kleuren, er wordt er één geroepen, en even later klapt de rest weg. Wie valt, landt meteen weer op het plein. */
export class ColorCrashSim extends Sim<CrashState> {
  readonly state: CrashState;
  private minds: (Mind | null)[];

  constructor(config: SimConfig) {
    super(config);
    this.minds = config.bots.map((skill) => (skill === null ? null : new Mind(this, skill, this.botRandom)));
    this.state = {
      phase: 'ready', round: 0, t: 0, span: READY, tiles: [], old: [], gone: Array<boolean>(COUNT).fill(false), color: -1, was: -1,
      runners: config.teams.map((_, i) => { const { x, y } = this.spot(i); return { x, y, vx: 0, vy: 0, yaw: this.facing(i), h: 0, air: 'none', fall: 0, tile: tileAt(x, y), ok: false, since: 0, rest: 0, daze: -1, points: 0, hits: 0, early: 0, gain: 0 }; }),
    };
    this.lay(); this.state.old = [...this.state.tiles];
  }

  /** Vaste plek rond het midden, met je gezicht naar binnen: daar begin je en daar land je. */
  private spot(seat: number) { const a = this.turn(seat); return { x: -Math.sin(a) * 3.4, y: -Math.cos(a) * 3.4 }; }
  private turn(seat: number) { return seat / this.seats * Math.PI * 2; }
  override facing(seat: number) { const a = this.turn(seat); return Math.atan2(Math.sin(a), Math.cos(a)); }
  private get level() { return LEVEL[this.config.difficulty]; }

  /** Kiest een kleur en een verdeling waarbij iedereen even ver moet lopen, en het altijd kan halen. */
  private lay() {
    const s = this.state, r = s.round, good = this.level.good[r], reach = (this.level.time[r] - 1.1) * SPEED * 0.8;
    const mixed = <T,>(list: T[]) => { for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(this.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } return list; };
    const use = mixed(Array.from({ length: KINDS }, (_, i) => i).filter((c) => c !== s.color)).slice(0, COLORS[r]), color = use[0];
    let best: number[] = [], least = Infinity;
    for (let k = 0; k < 12; k++) {
      const bag = mixed(Array.from({ length: COUNT }, (_, i) => i)), spots: number[] = [];
      // Eerst tegels die elkaar niet raken, zodat er overal een in de buurt ligt; lukt dat niet, dan de rest.
      for (const loose of [true, false]) for (const c of bag) if (spots.length < good && !spots.includes(c) && !(loose && spots.some((p) => Math.abs(p % SIZE - c % SIZE) < 2 && Math.abs(Math.floor(p / SIZE) - Math.floor(c / SIZE)) < 2))) spots.push(c);
      const far = s.runners.map((p) => Math.min(...spots.map((c) => gap(p.x, p.y, c)))), most = Math.max(...far);
      const cost = most - Math.min(...far) + 0.6 * far.filter((d) => d === 0).length + 4 * Math.max(0, most - reach);
      if (cost < least) { least = cost; best = spots; }
    }
    // De andere kleuren zijn ongeveer gelijk verdeeld, dus aan het plein zie je niet welke er geroepen gaat worden.
    const rest = mixed(Array.from({ length: COUNT }, (_, i) => i).filter((i) => !best.includes(i)));
    s.color = color; s.tiles = Array<number>(COUNT).fill(color); rest.forEach((i, k) => { s.tiles[i] = use[1 + k % (use.length - 1)]; });
  }

  protected tick() {
    const s = this.state; s.t += STEP;
    this.move();
    if (s.phase === 'call') {
      s.runners.forEach((p, i) => {
        const ok = p.air === 'none' && s.tiles[p.tile] === s.color;
        if (ok && !p.ok) { if (!p.since) this.emit('on', i); p.since = s.t; }
        p.ok = ok;
      });
      if (s.t >= s.span) this.judge();
    } else if (s.t < s.span) { if (s.phase === 'ready' && s.t >= SOLID && s.gone.includes(true)) s.gone.fill(false); }
    else if (s.phase === 'ready') {
      this.enter('call', this.level.time[s.round]); s.runners.forEach((p) => { p.ok = false; p.since = 0; });
      this.emit('call', undefined, { color: s.color });
    } else if (s.round === ROUNDS - 1) this.done = true;
    else { s.round++; s.old = [...s.tiles]; s.was = s.color; this.enter('ready', READY); this.lay(); this.emit('lay', undefined, { round: s.round }); }
  }
  private enter(phase: CrashState['phase'], span: number) { const s = this.state; s.phase = phase; s.t = 0; s.span = span; }

  private judge() {
    const s = this.state, worth = s.round === ROUNDS - 1 ? 2 : 1; let right = 0;
    s.runners.forEach((p) => {
      // Wie er net naast staat krijgt het voordeel van de twijfel, maar was in elk geval niet vroeg.
      let near: number = this.level.mercy, tile = p.ok ? p.tile : -1;
      if (tile < 0 && p.air === 'none') s.tiles.forEach((c, k) => { const d = gap(p.x, p.y, k); if (c === s.color && d < near) { near = d; tile = k; } });
      const early = p.ok ? Math.min(1, (1 - p.since / s.span) * 2) : 0;
      p.ok = tile >= 0;
      if (p.ok) { p.gain = Math.round((RIGHT + EARLY * early) * worth); p.points += p.gain; p.hits++; p.early += early; p.tile = tile; right++; }
      else { p.gain = 0; if (p.air === 'none') { p.air = 'sink'; p.fall = 0; } }
    });
    s.gone = s.tiles.map((c) => c !== s.color);
    this.enter('drop', DROP); this.emit('drop', undefined, { right });
    s.runners.forEach((p, i) => this.emit(p.ok ? 'safe' : 'fall', i, { gain: p.gain }));
  }

  private move() {
    const s = this.state, list = s.runners;
    list.forEach((p, i) => {
      const input = this.inputs[i]; p.rest = Math.max(0, p.rest - STEP); p.daze = Math.max(-1, p.daze - STEP);
      if (Number.isFinite(input.yaw)) p.yaw = Math.atan2(Math.sin(input.yaw!), Math.cos(input.yaw!));
      const go = p.air === 'sink' || p.daze > 0 ? { x: 0, y: 0 } : heading(input, p.yaw), k = p.daze > 0 ? SLIP : GRIP;
      p.vx += (go.x * SPEED - p.vx) * k; p.vy += (go.y * SPEED - p.vy) * k; p.x += p.vx * STEP; p.y += p.vy * STEP;
      if (p.air !== 'none') this.fly(p, i);
      else if (this.pressed(i, 'a') && p.rest <= 0 && p.daze <= 0) { p.rest = REST; this.emit('push', i); }
      else if (p.daze <= 0 && p.rest < REST - WIND && p.rest >= REST - WIND - STEP) this.push(i);
    });
    // Zacht uit elkaar: je kunt langs elkaar schuiven en samen op een tegel staan.
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.001, over = 2 * RADIUS - d;
      if (over <= 0 || Math.abs(a.h - b.h) > 1.6) continue;
      const f = over * 0.1 / d; a.x -= dx * f; a.y -= dy * f; b.x += dx * f; b.y += dy * f;
    }
    for (const p of list) {
      p.x = clamp(p.x, -EDGE, EDGE); p.y = clamp(p.y, -EDGE, EDGE);
      if (p.air !== 'none') continue;
      const on = tileAt(p.x, p.y);
      if (!s.gone[on]) { p.tile = on; continue; }
      // Naast de tegel is niets meer: hij wordt er vlot weer op getrokken.
      const pull = 9 * STEP, r = TILE / 2 - 0.12, tx = clamp(p.x, tileX(p.tile) - r, tileX(p.tile) + r), ty = clamp(p.y, tileY(p.tile) - r, tileY(p.tile) + r);
      p.x += clamp(tx - p.x, -pull, pull); p.y += clamp(ty - p.y, -pull, pull);
    }
  }

  /** Eerst door het wolkendek naar beneden, dan van boven weer rustig naar het plein. */
  private fly(p: Runner, seat: number) {
    p.fall += STEP;
    if (p.air === 'sink') {
      p.h = -GRAVITY / 2 * p.fall ** 2;
      if (p.fall >= SINK) { p.air = 'float'; p.h = SKY; p.vx = p.vy = 0; Object.assign(p, this.spot(seat)); }
    } else {
      p.h -= Math.min(FLOAT, 3 + p.h * 2.4) * STEP;
      if (p.h <= 0) { p.h = 0; p.air = 'none'; p.tile = tileAt(p.x, p.y); this.emit('land', seat); }
    }
  }

  /** Wie recht voor je staat krijgt een zet. Een beetje ernaast mikken geeft niet. */
  private push(seat: number) {
    const { runners } = this.state, { teams } = this.config, me = runners[seat], to = this.target(seat);
    if (to < 0) return;
    const p = runners[to], fx = Math.sin(me.yaw), fy = Math.cos(me.yaw), d = Math.hypot(p.x - me.x, p.y - me.y) || 1, x = fx + (p.x - me.x) / d, y = fy + (p.y - me.y) / d, n = Math.hypot(x, y) || 1;
    p.vx = x / n * KNOCK; p.vy = y / n * KNOCK; p.daze = DAZE;
    this.emit('shove', to, { by: seat, team: teams[seat] });
  }
  /** Wie een duw nu zou raken, of -1. Teamgenoten en wie net geduwd is blijven staan. */
  target(seat: number) {
    const { runners } = this.state, { teams } = this.config, me = runners[seat]; let best = -1, near = REACH;
    runners.forEach((p, i) => {
      const dx = p.x - me.x, dy = p.y - me.y, d = Math.hypot(dx, dy);
      if (i === seat || teams[i] === teams[seat] || p.air !== 'none' || p.daze > -0.7 || d >= near || dx * Math.sin(me.yaw) + dy * Math.cos(me.yaw) < CONE * d) return;
      near = d; best = i;
    });
    return best;
  }

  override movers(): Mover[] { return this.state.runners.map((r, i) => ({ id: `p${i}`, at: r, keys: ['x', 'y', 'h'], leap: 3 })); }
  override adopt(seat: number, skill: number) { super.adopt(seat, skill); this.minds[seat] = new Mind(this, skill, this.botRandom); }
  protected bot(seat: number): PlayerInput { return this.minds[seat]!.act(seat); }

  results(): MiniResult { return { seats: this.state.runners.map((p) => ({ score: Math.min(1000, p.points), tie: p.early })) }; }
  live(): LiveSeat[] { const { phase, runners } = this.state; return runners.map((p) => ({ points: Math.min(1000, p.points), out: false, note: phase === 'drop' ? (p.ok ? `+${p.gain}` : 'Mis') : `${p.hits} goed` })); }
  /** De aftelbalk per ronde zegt genoeg. */
  clock() { return null; }
  /** Zodra er geroepen is staat op die plek de kleur. */
  label() { return this.state.phase !== 'ready' ? '' : this.state.round === ROUNDS - 1 ? 'Laatste ronde' : `Ronde ${this.state.round + 1} van ${ROUNDS}`; }
}
export const createSim = (c: SimConfig) => new ColorCrashSim(c);
