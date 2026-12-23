import type { MiniResult } from '../../game/minigame-rules';
import { NO_INPUT, Sim, STEP, type Goal, type LiveSeat, type Mover, type PlayerInput, type SimConfig } from '../sim';

/**
 * Drie ballonnen de man. Een wijzer slingert heen en weer; pompen op het midden geeft veel lucht en weinig spanning.
 * Elke ballon heeft een geheim breekpunt. Hij verraadt zich eerlijk maar vaag: eerst trillen, later kraken, en het moment waarop verschilt per ballon.
 */
export const KINDS = ['round', 'star', 'heart', 'rabbit', 'fish'] as const;
export type Kind = (typeof KINDS)[number];
export type Grade = 'perfect' | 'good' | 'miss';
export type Status = 'open' | 'bank' | 'burst';

export const ROUNDS = 3, PUMP_TIME = 12;
const READY = 1.6, SHOW = 2.7, LAST_SHOW = 1.5;
/** Tellen per seconde aan het begin en eind van elke ballon; één tel is één keer door het midden. */
const TEMPO: [number, number][] = [[1.12, 1.7], [1.2, 1.85], [1.28, 2]];
/** Een beeld en een vinger lopen iets achter; het oordeel kijkt daarom een fractie terug. */
const LAG = 0.02;

/** Halve breedte van de zones, waar de wijzer tussen -1 en 1 slingert. */
export const ZONES = { normal: { perfect: 0.29, good: 0.68 }, giant: { perfect: 0.21, good: 0.54 } };
/** Lucht en spanning per pomp. Spanning telt tot aan het breekpunt; één perfecte pomp is 1. */
const GAIN: Record<Grade, number> = { perfect: 15, good: 9, miss: 3 }, STRAIN: Record<Grade, number> = { perfect: 1, good: 1.45, miss: 2.4 };
/** Hoe dichter bij het midden van de zone, hoe meer lucht: zo pompt nooit iemand precies hetzelfde. */
const SHARP = 0.24;
/** Elke perfecte pomp op rij geeft een tiende meer lucht, tot de helft extra. */
const COMBO = 0.1, COMBO_MAX = 5;
/** Lef loont: een trillende ballon geeft per pomp een kwart meer lucht, een krakende de helft meer. */
const DARE = 0.25;
const LIMIT = { normal: [9.5, 18.5], giant: [8, 23] }, GIANT_GAIN = 1.14;
/** Lucht die per speler nodig is om samen te winnen. */
const COOP_AIR = 440;

export interface Balloon {
  /** Lucht in punten. */
  size: number;
  strain: number; limit: number;
  /** Spanning waarbij hij gaat trillen en waarbij hij gaat kraken. */
  hints: [number, number];
  /** 0 = rustig, 1 = trilt, 2 = kraakt. */
  stage: number;
  /** Hoe eng het eruitziet, 0..1. Zegt bewust niet precies hoeveel er nog bij kan. */
  danger: number;
  streak: number; pumps: number;
  status: Status;
  /** Laatste slinger waarin gepompt is; per slinger telt één pomp. */
  used: number;
}
export interface PanicState {
  phase: 'ready' | 'pump' | 'show';
  /** 0, 1 of 2. */
  round: number;
  /** Resterende seconden van deze fase. */
  left: number;
  /** Loopt door over de hele game; bij elk heel getal staat de wijzer in het midden. */
  beat: number;
  kinds: Kind[];
  balloons: Balloon[];
  /** Per speler de punten per ballon, 0 als hij knapte. */
  banked: number[][];
  /** Alle lucht ooit gepompt, ook die van geknapte ballonnen; beslist gelijke punten. */
  effort: number[];
  target: number;
}

/** Wat een bot van plan is. Hoort niet bij de spelstand. */
interface Mind { cool: number; nerve: number; sweep: number; press: number; hold: number; stop: number; late: number }

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const sum = (list: number[]) => list.reduce((s, v) => s + v, 0);

export class BalloonPanicSim extends Sim<PanicState> {
  readonly state: PanicState;
  private minds: Mind[];

  constructor(config: SimConfig) {
    super(config);
    const kinds = [...KINDS], order = Array.from({ length: ROUNDS }, () => kinds.splice(Math.floor(this.random() * kinds.length), 1)[0]);
    this.state = {
      phase: 'ready', round: 0, left: READY, beat: 0.5, kinds: order, balloons: config.teams.map((_, i) => this.fresh(i)),
      banked: config.teams.map(() => []), effort: config.teams.map(() => 0), target: config.mode === 'coop' ? COOP_AIR * config.teams.length : 0,
    };
    this.minds = config.teams.map(() => ({ cool: this.botRandom(), nerve: 0, sweep: -1, press: Infinity, hold: 0, stop: -1, late: 0 }));
  }

  override movers(): Mover[] { return this.state.balloons.map((b, i) => ({ id: `b${i}`, at: b, keys: ['size'], leap: 90 })); }
  /** De uitdager pompt een reuzenballon. */
  giant(seat: number) { return this.config.mode === 'onevsthree' && this.config.teams[seat] === 0; }
  zones(seat: number) { return this.giant(seat) ? ZONES.giant : ZONES.normal; }
  total(seat: number) { return Math.min(1000, sum(this.state.banked[seat])); }
  private air() { return this.config.teams.reduce((s, _, i) => s + this.total(i), 0); }

  private fresh(seat: number): Balloon {
    const [lo, hi] = this.giant(seat) ? LIMIT.giant : LIMIT.normal, limit = this.range(lo, hi);
    return { size: 0, strain: 0, limit, hints: [limit * this.range(0.38, 0.56), limit * this.range(0.6, 0.92)], stage: 0, danger: 0, streak: 0, pumps: 0, status: 'open', used: -1 };
  }

  /** Tellen per seconde op dit moment. */
  tempo() { const { phase, round, left } = this.state, [a, b] = TEMPO[round]; return phase === 'pump' ? a + (b - a) * (1 - left / PUMP_TIME) : a; }
  /** Plek van de wijzer, -1..1. */
  marker(beat = this.state.beat) { return Math.sin(Math.PI * beat); }
  /** Volgnummer van de slinger: van keerpunt tot keerpunt. */
  sweep(beat = this.state.beat) { return Math.floor(beat + 0.5); }

  protected tick() {
    const s = this.state, before = Math.floor(s.beat);
    s.beat += this.tempo() * STEP; s.left -= STEP;
    if (Math.floor(s.beat) > before) this.emit('beat', undefined, { count: Math.floor(s.beat) });
    if (s.phase === 'ready') {
      if (s.left <= 0) { s.phase = 'pump'; s.left = PUMP_TIME; this.emit('start', undefined, { round: s.round }); }
      return;
    }
    if (s.phase === 'show') {
      if (s.left > 0) return;
      if (s.round === ROUNDS - 1) { s.left = 0; this.done = true; return; }
      s.round++; s.phase = 'ready'; s.left = READY; s.balloons = s.balloons.map((_, i) => this.fresh(i));
      this.emit('round', undefined, { round: s.round });
      return;
    }
    s.balloons.forEach((b, i) => {
      if (b.status !== 'open') return;
      if (this.pressed(i, 'b') && b.pumps) this.bank(i, false);
      else if (this.pressed(i, 'a')) this.pump(i);
    });
    if (s.left <= 0) { s.left = 0; s.balloons.forEach((b, i) => { if (b.status === 'open') this.bank(i, true); }); }
    if (s.balloons.every((b) => b.status !== 'open')) { s.phase = 'show'; s.left = s.round === ROUNDS - 1 ? LAST_SHOW : SHOW; this.emit('show', undefined, { round: s.round }); }
  }

  private pump(seat: number) {
    const s = this.state, b = s.balloons[seat], beat = s.beat - LAG * this.tempo(), sweep = this.sweep(beat);
    if (b.used >= sweep) { this.emit('empty', seat); return; }
    const at = this.marker(beat), off = Math.abs(at), z = this.zones(seat), grade: Grade = off <= z.perfect ? 'perfect' : off <= z.good ? 'good' : 'miss';
    const near = grade === 'perfect' ? 1 - off / z.perfect : grade === 'good' ? 1 - (off - z.perfect) / (z.good - z.perfect) : 1 - (off - z.good) / (1 - z.good);
    const gain = GAIN[grade] * (1 + SHARP * (near - 0.5)) * (1 + COMBO * Math.min(COMBO_MAX, b.streak) + DARE * b.stage) * (this.giant(seat) ? GIANT_GAIN : 1);
    b.used = sweep; b.pumps++; b.streak = grade === 'perfect' ? b.streak + 1 : 0;
    b.size += gain; b.strain += STRAIN[grade]; s.effort[seat] += gain;
    if (b.strain >= b.limit) {
      b.status = 'burst'; s.banked[seat].push(0);
      this.emit('burst', seat, { lost: Math.round(b.size), grade });
      return;
    }
    const stage = b.strain >= b.hints[1] ? 2 : b.strain >= b.hints[0] ? 1 : 0;
    b.danger = stage === 2 ? 0.55 + 0.45 * clamp((b.strain - b.hints[1]) / 3.5) : stage === 1 ? 0.12 + 0.34 * clamp((b.strain - b.hints[0]) / 5) : 0;
    this.emit('pump', seat, { grade, gain, at, streak: b.streak });
    if (stage > b.stage) { b.stage = stage; this.emit('strain', seat, { stage }); }
  }

  private bank(seat: number, late: boolean) {
    const s = this.state, b = s.balloons[seat], points = Math.round(b.size), before = this.air();
    b.status = 'bank'; s.banked[seat].push(points);
    // Hoeveel perfecte pompen er nog bij hadden gekund; achteraf mag iedereen dat weten.
    this.emit('bank', seat, { points, late, spare: Math.ceil(b.limit - b.strain) - 1 });
    if (s.target && before < s.target && this.air() >= s.target) this.emit('goal');
  }

  /** Gemiddeld van nul, meestal binnen ±1. */
  private wobble() { return (this.botRandom() + this.botRandom() + this.botRandom()) / 1.5 - 1; }

  protected bot(seat: number, skill: number): PlayerInput {
    const s = this.state, b = s.balloons[seat], m = this.minds[seat];
    if (s.phase !== 'pump' || b.status !== 'open') {
      if (s.phase === 'ready') Object.assign(m, { nerve: clamp(0.26 + m.cool * 0.42 + this.wobble() * 0.4), sweep: -1, press: Infinity, hold: 0, stop: -1, late: 0 });
      return NO_INPUT;
    }
    const sweep = this.sweep();
    if (sweep !== m.sweep) {
      m.sweep = sweep;
      if (b.stage === 2) m.late++;
      if (m.stop < 0 && this.enough(seat, skill)) m.stop = 0.12 + this.botRandom() * 0.25;
      // Af en toe laat iemand een tel lopen; hoe handiger, hoe kleiner de afwijking.
      m.press = s.beat > sweep - 0.1 || this.botRandom() < 0.03 + (1 - skill) * 0.12 ? Infinity : sweep + (LAG + this.wobble() * (0.33 - skill * 0.22)) * this.tempo();
    }
    if (m.stop >= 0 && (m.stop -= STEP) < 0) return { ...NO_INPUT, b: true };
    if (s.beat >= m.press && m.stop < 0) { m.press = Infinity; m.hold = 0.09; }
    m.hold -= STEP;
    return m.hold > 0 ? { ...NO_INPUT, a: true } : NO_INPUT;
  }

  /** Vindt deze bot het genoeg? Elke bot heeft een eigen lef, en wie achterstaat durft in de laatste ronde meer. */
  private enough(seat: number, skill: number) {
    const s = this.state, b = s.balloons[seat], m = this.minds[seat], last = s.round === ROUNDS - 1;
    let dare = m.nerve;
    if (last && this.config.mode === 'coop') {
      const sure = this.air() + sum(s.balloons.map((o) => (o.status === 'open' ? o.size : 0)));
      if (sure >= s.target) return b.stage > 0;
      dare += 0.3;
    } else if (last) {
      const mine = this.total(seat) + b.size, rival = Math.max(0, ...this.config.teams.flatMap((t, i) => (t === this.config.teams[seat] ? [] : [this.total(i) + (s.balloons[i].status === 'open' ? s.balloons[i].size : 0)])));
      dare += clamp((rival - mine) / 400, -0.35, 0.35);
    }
    // Onhandige bots schrikken te vroeg of zien te laat dat het kraakt.
    if (b.stage === 1) return this.botRandom() < (1 - dare) * (0.05 + (1 - skill) * 0.16);
    if (b.stage === 2) return m.late > Math.floor(dare * 2.6) && this.botRandom() > (1 - skill) * 0.5;
    return false;
  }

  results(): MiniResult {
    const { banked, effort, target } = this.state, { mode, teams } = this.config, seats = banked.map((_, i) => ({ score: this.total(i), tie: effort[i] }));
    return {
      seats, teams: mode === 'teams' ? [0, 1].map((t) => sum(seats.filter((_, i) => teams[i] === t).map((r) => r.score))) : undefined,
      success: mode === 'coop' ? this.air() >= target : undefined,
    };
  }
  live(): LiveSeat[] {
    return this.state.balloons.map((b, i) => ({ points: this.total(i), out: b.status === 'burst', note: b.status === 'burst' ? 'Geknapt' : b.status === 'bank' ? 'Binnen' : `+${Math.round(b.size)}` }));
  }
  clock() { return this.state.phase === 'pump' ? this.state.left : null; }
  label() { return `Ballon ${this.state.round + 1} van ${ROUNDS}`; }
  goal(): Goal | null { return this.state.target ? { label: 'Lucht in de zeppelin', value: this.air(), target: this.state.target } : null; }
}
