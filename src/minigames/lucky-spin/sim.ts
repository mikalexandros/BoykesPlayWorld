import type { MiniResult } from '../../game/minigame-rules';
import { NO_INPUT, Sim, STEP, type Goal, type LiveSeat, type Mover, type PlayerInput, type SimConfig } from '../sim';
import { BETS, buildWheel, EMERALD, forRound, gap, GOLDEN, middle, segmentAt, under, type Kind, type Segment } from './wheel';

export const ROUNDS = 4;
/** Seconden per onderdeel van een ronde. Na `SPIN` remt het rad vanzelf. */
export const BET = 6, RISE = 1, SPIN = 3.8, SHOW = 2.1;
/** Omwentelingen per seconde per ronde, en hoeveel daar tijdens het draaien nog bij komt. */
const SPEED = [0.55, 0.68, 0.84, 1.08], SURGE = 0.18;
/** Hoe het rad uitloopt: hoger is een langere, spannendere staart. De remweg blijft precies één rondje. */
const TAIL = [2, 2.1, 2.3, 2.7];
/** Toeval in de remweg en de kleinste afstand tot een scheiding, in omwentelingen. */
const WOBBLE = 2.4 / 360, CLEAR = 1.2 / 360;
/** Een mens ziet het rad een fractie later dan de simulatie; wat je zag telt. */
const SEEN = 0.025;
/** Troostprijs voor een ander puntenvak, de vaste verrassingen en het bereik van de magneet (in omwentelingen). */
export const CONSOLATION = 30, RAIN = 80, THEFT = 60, MAGNET = 15 / 360;
/** Bonus per teamgenoot die in dezelfde ronde ook raak draait. */
export const TOGETHER = { teams: 40, coop: 15 };
/** Doel per speler bij samenwerken. */
const TARGET = 430;

export type Gift = 'rain' | 'joker' | 'thief' | 'magnet';
export interface Landing { kind: Kind; /** De inzet betaalt uit (ook via de joker). */ hit: boolean; gain: number; gift: Gift | null; /** Vermenigvuldiger die in `gain` zit. */ times: number }
export interface SeatState {
  /** Gekozen vak, als plek in BETS. */
  bet: number; locked: boolean;
  stage: 'bet' | 'rise' | 'spin' | 'brake' | 'still';
  /** Totaal gedraaid en snelheid, in omwentelingen (per seconde), met de klok mee. */
  angle: number; speed: number;
  /** Uitlopen: van hoek naar hoek, verstreken tijd en duur. */
  from: number; to: number; at: number; span: number;
  /** Plek op het rad die bij het remmen onder de wijzer zat, of -1. */
  mark: number;
  points: number; /** Vermenigvuldiger voor de volgende keer raak. */ times: number; magnet: boolean;
  hits: number; /** Som van hoe dicht je bij je vak zat; beslist bij gelijke punten. */ near: number;
  landing: Landing | null;
}
interface SpinState { phase: 'bet' | 'spin' | 'show'; round: number; /** Seconden in deze fase. */ t: number; wheel: Segment[]; golden: Segment[] | null; seats: SeatState[] }

/** Kans dat een normaal verdeelde fout met spreiding `s` binnen `half` blijft. */
const within = (half: number, s: number) => { const x = half / s / Math.SQRT2, t = 1 / (1 + 0.3275911 * x); return 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); };

/** Wat een bot van plan is; hoort niet bij de spelstand. */
interface Plan { nerve: number; bias: number; round: number; goal: number; next: number; ready: number; fire: number; wait: number; tilt: boolean }

export class LuckySpinSim extends Sim<SpinState> {
  readonly state: SpinState;
  private minds: Plan[]; private held: number[]; private base: Segment[]; private gold: Segment[] | null;

  constructor(config: SimConfig) {
    super(config);
    this.base = buildWheel(EMERALD, this.random); this.gold = config.mode === 'onevsthree' ? buildWheel(GOLDEN, this.random) : null;
    this.state = {
      phase: 'bet', round: 0, t: 0, wheel: structuredClone(this.base), golden: structuredClone(this.gold),
      seats: config.teams.map(() => ({ bet: 1, locked: false, stage: 'bet', angle: this.random(), speed: 0, from: 0, to: 0, at: 0, span: 0, mark: -1, points: 0, times: 1, magnet: false, hits: 0, near: 0, landing: null })),
    };
    this.held = config.teams.map(() => 0);
    this.minds = config.teams.map(() => ({ nerve: this.botRandom(), bias: (this.botRandom() - 0.5) * 0.02, round: -1, goal: 0, next: 0, ready: 0, fire: -1, wait: 0, tilt: false }));
  }

  override movers(): Mover[] { return this.state.seats.map((p, i) => ({ id: `w${i}`, at: p, keys: ['angle'], leap: 0.5 })); }
  get last() { return this.state.round === ROUNDS - 1; }
  /** In de laatste ronde telt alles dubbel. */
  get worth() { return this.last ? 2 : 1; }
  isGolden(seat: number) { return this.gold !== null && this.config.teams[seat] === 0; }
  wheelOf(seat: number) { return this.isGolden(seat) ? this.state.golden! : this.state.wheel; }
  payOf(seat: number) { return (this.isGolden(seat) ? GOLDEN : EMERALD).pay; }

  protected tick() {
    const s = this.state;
    if (this.time <= STEP * 1.5) this.emit('round', undefined, { round: 0 });
    s.t += STEP;
    if (s.phase === 'bet') this.betting();
    else if (s.phase === 'spin') this.spinning();
    else if (s.t >= SHOW) this.advance();
  }

  private advance() {
    const s = this.state;
    if (this.last) { this.done = true; return; }
    s.round++; s.phase = 'bet'; s.t = 0;
    s.wheel = structuredClone(forRound(this.base, this.last)); s.golden = this.gold && structuredClone(forRound(this.gold, this.last));
    for (const p of s.seats) Object.assign(p, { locked: false, stage: 'bet', mark: -1, landing: null });
    this.emit('round', undefined, { round: s.round });
  }

  private betting() {
    const s = this.state;
    s.seats.forEach((p, i) => {
      if (p.locked || s.t < 0.3) return;
      const x = this.inputs[i].x, dir = x > 0.5 ? 1 : x < -0.5 ? -1 : 0;
      const held = this.held[i] = dir ? this.held[i] + 1 : 0, to = p.bet + dir;
      // Eerste stap meteen, daarna herhalen zolang je vasthoudt.
      if (held === 1 || (held > 45 && held % 24 === 0)) {
        if (to < 0 || to >= BETS.length) this.emit('edge', i, { dir }); else { p.bet = to; this.emit('move', i, { dir }); }
      }
      if (this.pressed(i, 'a')) { p.locked = true; this.emit('lock', i, { auto: false }); }
    });
    const all = s.seats.every((p) => p.locked);
    if (all && s.t < BET - 0.45) s.t = BET - 0.45;
    if (s.t < BET) return;
    s.seats.forEach((p, i) => { if (!p.locked) { p.locked = true; this.emit('lock', i, { auto: true }); } p.stage = 'rise'; });
    s.phase = 'spin'; s.t = 0; this.emit('launch');
  }

  private spinning() {
    const s = this.state, top = SPEED[s.round];
    if (s.t >= RISE && s.t - STEP < RISE) this.emit('free');
    s.seats.forEach((p, i) => {
      if (p.stage === 'rise' || p.stage === 'spin') {
        const k = Math.min(1, s.t / RISE), late = Math.min(1, Math.max(0, (s.t - RISE) / SPIN));
        p.speed = top * k * k * (3 - 2 * k) * (1 + SURGE * late); p.angle += p.speed * STEP;
        if (s.t < RISE) return;
        p.stage = 'spin';
        const auto = s.t >= RISE + SPIN;
        if (auto || this.pressed(i, 'a')) this.brake(i, auto);
      } else if (p.stage === 'brake') {
        p.at += STEP;
        const k = Math.min(1, p.at / p.span), n = TAIL[s.round], before = p.angle;
        p.angle = p.to - (p.to - p.from) * (1 - k) ** n; p.speed = Math.max(0, p.angle - before) / STEP;
        if (k === 1) { p.speed = 0; p.stage = 'still'; this.land(i); }
      }
    });
    if (s.seats.every((p) => p.stage === 'still')) { this.together(); s.phase = 'show'; s.t = 0; this.emit('show'); }
  }

  /** Vanaf hier ligt vast waar het rad stopt: precies één rondje verder, plus een klein beetje toeval. */
  private brake(i: number, auto: boolean) {
    const s = this.state, p = s.seats[i], wheel = this.wheelOf(i), human = this.config.bots[i] === null;
    const start = auto ? p.angle + this.random() * 0.4 : p.angle - (human ? SEEN * p.speed : 0);
    let to = start + 1 + (this.random() + this.random() - 1) * WOBBLE;
    if (p.magnet) {
      // De magneet trekt het dichtstbijzijnde eigen vak onder de wijzer als dat net gemist zou worden.
      const u = under(to), kind = BETS[p.bet];
      const pull = wheel.filter((g) => g.kind === kind).map((g) => { const d = gap(u, middle(g)), over = Math.abs(d) - g.size * 0.3; return over > 0 ? Math.sign(d) * over : 0; }).sort((a, b) => Math.abs(a) - Math.abs(b))[0];
      if (Math.abs(pull) <= MAGNET) to -= pull;
    }
    // Nooit precies op een scheiding stoppen; dan is niet te zien wat het is.
    const seg = wheel[segmentAt(wheel, to)], off = gap(seg.at, under(to)), clear = Math.min(CLEAR, seg.size * 0.2);
    if (off < clear) to -= clear - off; else if (off > seg.size - clear) to += off - (seg.size - clear);
    p.stage = 'brake'; p.from = p.angle; p.to = to; p.at = 0; p.span = TAIL[s.round] * (to - p.angle) / p.speed; p.mark = under(start);
    this.emit('brake', i, { auto, span: p.span });
  }

  private land(i: number) {
    const s = this.state, p = s.seats[i], wheel = this.wheelOf(i), u = under(p.to), kind = wheel[segmentAt(wheel, p.to)].kind, bet = BETS[p.bet];
    const out: Landing = { kind, hit: kind === bet, gain: 0, gift: null, times: 1 };
    p.near += 1 - 2 * Math.min(...wheel.filter((g) => g.kind === bet).map((g) => Math.abs(gap(u, middle(g)))));
    p.magnet = false;
    if (kind === 'double') p.times = Math.min(4, p.times * 2);
    else if (kind === 'gift') {
      out.gift = this.drawGift(i); out.hit = out.gift === 'joker';
      if (out.gift === 'rain') out.gain = RAIN * this.worth;
      if (out.gift === 'magnet') p.magnet = true;
      if (out.gift === 'thief') { const from = this.richest(i)!; out.gain = Math.min(s.seats[from].points, THEFT * this.worth); s.seats[from].points -= out.gain; this.emit('steal', i, { from, amount: out.gain }); }
    } else if (!out.hit && kind !== 'blank') out.gain = CONSOLATION * this.worth;
    if (out.hit) { out.times = p.times; out.gain = this.payOf(i)[bet] * this.worth * p.times; p.times = 1; p.hits++; }
    p.points += out.gain; p.landing = out;
    this.emit('land', i, { ...out });
  }

  /** Tegenstander met de meeste punten, als daar genoeg te halen valt. */
  private richest(i: number): number | null {
    const { teams } = this.config, foes = this.state.seats.flatMap((p, k) => (teams[k] !== teams[i] && p.points >= THEFT ? [k] : []));
    return foes.sort((a, b) => this.state.seats[b].points - this.state.seats[a].points)[0] ?? null;
  }
  private drawGift(i: number): Gift {
    const pool: Gift[] = ['rain', 'rain', 'joker'];
    if (!this.last) pool.push('magnet');
    if (this.richest(i) !== null) pool.push('thief');
    return pool[Math.floor(this.random() * pool.length)];
  }

  /** Teamgenoten die in dezelfde ronde raak draaien krijgen allemaal een bonus. */
  private together() {
    const { mode, teams } = this.config;
    if (mode !== 'teams' && mode !== 'coop') return;
    for (const team of new Set(teams)) {
      const lucky = this.members(team).filter((i) => this.state.seats[i].landing?.hit), gain = TOGETHER[mode] * (lucky.length - 1) * this.worth;
      if (lucky.length < 2) continue;
      for (const i of lucky) this.state.seats[i].points += gain;
      this.emit('together', undefined, { seats: lucky, gain });
    }
  }

  private score(i: number) { return Math.min(1000, this.state.seats[i].points); }
  results(): MiniResult {
    const seats = this.state.seats.map((p, i) => ({ score: this.score(i), tie: p.points + p.near / ROUNDS })), { mode } = this.config, g = this.goal();
    return {
      seats, success: g ? g.value >= g.target : undefined,
      teams: mode === 'teams' ? [0, 1].map((t) => this.members(t).reduce((n, i) => n + seats[i].score, 0)) : undefined,
    };
  }
  live(): LiveSeat[] { return this.state.seats.map((_, i) => ({ points: this.score(i), out: false })); }
  clock() { return null; }
  label() { return this.last ? 'Finale: alles telt dubbel' : `Ronde ${this.state.round + 1} van ${ROUNDS}`; }
  goal(): Goal | null { return this.config.mode === 'coop' ? { label: 'Samen', value: this.state.seats.reduce((n, _, i) => n + this.score(i), 0), target: TARGET * this.seats } : null; }

  // ---- Bots ----
  /** Spreiding van de timing in seconden. */
  private blur(skill: number) { return 0.034 + 0.12 * (1 - skill) ** 1.2; }
  private gauss() { return Math.sqrt(-2 * Math.log(1 - this.botRandom())) * Math.cos(6.2832 * this.botRandom()); }

  protected bot(i: number, skill: number): PlayerInput {
    const s = this.state, p = s.seats[i], plan = this.minds[i];
    if (plan.round !== s.round) this.think(i, skill);
    if (s.phase === 'bet' && !p.locked) {
      if (s.t < plan.next) return NO_INPUT;
      if (p.bet !== plan.goal || plan.tilt) {
        plan.next = s.t + 0.2 + this.botRandom() * 0.3; plan.ready = s.t + 0.45 + this.botRandom() * 0.9;
        const dir = Math.sign(plan.goal - p.bet) || (plan.goal ? -1 : 1);
        // Twijfel: één stap te ver en weer terug.
        if (plan.tilt && Math.abs(plan.goal - p.bet) <= 1) plan.tilt = false;
        return { ...NO_INPUT, x: dir };
      }
      return s.t >= plan.ready ? { ...NO_INPUT, a: true } : NO_INPUT;
    }
    if (p.stage !== 'spin') return NO_INPUT;
    if (plan.fire < 0) {
      if (s.t < RISE + plan.wait) return NO_INPUT;
      const kind = BETS[p.bet], lead = Math.min(...this.wheelOf(i).filter((g) => g.kind === kind).map((g) => { const d = gap(middle(g), under(p.angle)); return d < p.speed * 0.12 ? d + 1 : d; }));
      plan.fire = p.angle + lead + (this.gauss() * this.blur(skill) + plan.bias * (1.3 - skill)) * p.speed;
    }
    return p.angle >= plan.fire ? { ...NO_INPUT, a: true } : NO_INPUT;
  }

  /** Weegt de inzetten: verwachte opbrengst bij de eigen vastheid, eigen lef, en de stand vlak voor het eind. */
  private think(i: number, skill: number) {
    const s = this.state, p = s.seats[i], plan = this.minds[i], pay = this.payOf(i), wheel = this.wheelOf(i), spread = this.blur(skill) * SPEED[s.round];
    const best = Math.max(0, ...s.seats.filter((_, k) => this.config.teams[k] !== this.config.teams[i]).map((o) => o.points)), behind = Math.max(-1, Math.min(1, (best - p.points) / 300));
    // Elke bot heeft een lievelingsplek tussen veilig (munt) en gewaagd (diamant); achterstand maakt gewaagder.
    const taste = plan.nerve * 4 + (s.round >= ROUNDS - 2 ? behind * 1.5 : 0);
    const worth = BETS.map((b, k) => pay[b] * within(wheel.find((g) => g.kind === b)!.size / 2, spread) / 100 * (1 - Math.abs(k - taste) * 0.14) + this.gauss() * 0.13);
    const start = 0.45 + this.botRandom() * 1.1;
    Object.assign(plan, { round: s.round, goal: worth.indexOf(Math.max(...worth)), next: start, ready: start + 0.3 + this.botRandom() * 1.1, fire: -1, wait: 0.35 + this.botRandom() * 1.7, tilt: this.botRandom() < 0.22 });
  }
}
