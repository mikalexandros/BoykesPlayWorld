import { MiniGame, within } from './base';

export interface Look {
  /** Moment waarop de conducteur begint te draaien, en hoelang die daarna kijkt. */
  at: number; hold: number;
  /** Schijnbeweging: de conducteur draait toch niet om. */
  fake: boolean;
}
/** Waarschuwing voor het omkijken, en hoeveel later wie nog loopt gezien wordt. */
export const TURN = 0.55, GRACE = 0.12;
/** Deel van het perron per seconde, hoe ver je terug moet en hoelang je dan stilstaat. */
export const WALK = 1 / 10.5, BACK = 0.16;
const SCOLD = 1.1, LIMIT = 40;

/** Perronsluipen: lopen als de conducteur niet kijkt, stilstaan zodra die omdraait. */
export class Perron extends MiniGame {
  readonly id = 'perron';
  /** Plek op het perron, 0 (hek) tot 1 (treindeur). */
  readonly pos: number[] = this.fill(() => 0);
  readonly going: boolean[] = this.fill(() => false);
  readonly stun: number[] = this.fill(() => 0);
  readonly inAt: (number | null)[] = this.fill(() => null);
  readonly looks: Look[] = [];
  private phase: 'weg' | 'draait' | 'kijkt' = 'weg';
  private mind: { look: number; stop: number; go: number }[] = this.fill(() => ({ look: -1, stop: 0, go: 0 }));

  constructor(seats: number, seed: number) {
    super(seats, seed);
    for (let t = 2.2 + this.random() * 1.2; t < LIMIT;) {
      // Nooit twee keer achter elkaar een schijnbeweging, en nooit als eerste.
      const last = this.looks.at(-1), fake = !!last && !last.fake && this.random() < 0.3, hold = fake ? 0 : 0.8 + this.random() * 0.9;
      this.looks.push({ at: t, hold, fake });
      t += TURN + hold + 1.1 + this.random() * 2.1;
    }
  }

  /** De blik die nu bezig is of als eerste komt. */
  get turn() { const i = this.looks.findIndex((l) => this.time < l.at + TURN + l.hold); return i < 0 ? this.looks.length - 1 : i; }
  get gaze() {
    const l = this.looks[this.turn], t = this.time - l.at;
    return t < 0 || t >= TURN + l.hold ? 'weg' : t < TURN ? 'draait' : 'kijkt';
  }
  get done() { return this.time >= LIMIT || this.inAt.some((t) => t !== null && this.time > t + 0.9); }

  press(seat: number) {
    if (this.stun[seat] > 0 || this.inAt[seat] !== null || this.done) return false;
    this.going[seat] = !this.going[seat]; this.cue('turn', seat, this.going[seat] ? 1 : 0);
    return true;
  }

  protected step(dt: number) {
    const gaze = this.gaze, look = this.looks[this.turn], seen = gaze === 'kijkt' && this.time - look.at > TURN + GRACE;
    if (gaze !== this.phase) { this.phase = gaze; this.cue(gaze === 'weg' ? 'away' : gaze === 'draait' ? 'warn' : 'look', -1, this.turn); }
    for (let i = 0; i < this.seats; i++) {
      this.stun[i] = Math.max(0, this.stun[i] - dt);
      if (!this.going[i] || this.inAt[i] !== null) continue;
      if (seen) {
        // Of iemand op een ander apparaat op tijd stilstond, vertelt dat apparaat zelf.
        if (this.owned[i]) { this.pos[i] = Math.max(0, this.pos[i] - BACK); this.stun[i] = SCOLD; this.going[i] = false; this.cue('bonk', i, this.pos[i]); }
        continue;
      }
      this.pos[i] = Math.min(1, this.pos[i] + WALK * dt);
      if (this.pos[i] >= 1 && this.owned[i]) { this.inAt[i] = this.time; this.going[i] = false; this.cue('top', i); }
    }
  }

  score(seat: number) { const t = this.inAt[seat]; return t === null ? this.pos[seat] * 100 : 1000 - t; }
  label(seat: number) { return this.inAt[seat] === null ? `Nog ${Math.max(1, Math.ceil((1 - this.pos[seat]) * 12))} m` : 'Ingestapt!'; }

  bot(seat: number, skill: number, random: () => number) {
    if (this.stun[seat] > 0 || this.inAt[seat] !== null) return false;
    const { turn } = this, look = this.looks[turn], end = turn ? this.looks[turn - 1].at + TURN + this.looks[turn - 1].hold : 0;
    // Per keer omkijken: hoe snel deze bot stopt (soms te laat), en hoe snel die daarna weer durft.
    if (this.mind[seat].look !== turn) this.mind[seat] = { look: turn, stop: look.at + 0.2 + (1 - skill) * 0.22 + random() * 0.16 + (random() < 0.2 - 0.17 * skill ? 0.4 : 0), go: end + 0.12 + random() * (0.75 - 0.5 * skill) };
    const { stop, go } = this.mind[seat];
    return this.going[seat] ? this.time >= stop : this.gaze === 'weg' && this.time >= go;
  }

  snapshot(seat: number) { return [this.pos[seat], this.going[seat] ? 1 : 0, this.stun[seat], this.inAt[seat] ?? -1]; }
  protected accept(seat: number, [pos, going, stun, inAt]: number[]) {
    const s = within(stun, 0, SCOLD), go = going > 0;
    if (s > this.stun[seat] + 0.3) this.cue('bonk', seat, within(pos, 0, 1)); else if (go !== this.going[seat] && inAt < 0) this.cue('turn', seat, go ? 1 : 0);
    this.pos[seat] = within(pos, 0, 1); this.going[seat] = go; this.stun[seat] = s;
    if (inAt >= 0 && this.inAt[seat] === null) { this.inAt[seat] = inAt; this.going[seat] = false; this.cue('top', seat); }
  }
}
