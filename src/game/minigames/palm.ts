import { MiniGame, within } from './base';

const STEP = 1 / 64, SLIDE = 0.018, STUN = 0.75, LIMIT = 32;
/** Eerst een waarschuwing, dan even echt gevaar. */
export const WARN = 0.55, SHAKE = 0.95;

/** Palmklimmen: tikken om te klimmen, stil hangen als de palm trilt. */
export class Palm extends MiniGame {
  readonly id = 'palm';
  /** Hoogte in de palm, 0 (zand) tot 1 (top). */
  readonly height: number[] = this.fill(() => 0);
  readonly stun: number[] = this.fill(() => 0);
  readonly topAt: (number | null)[] = this.fill(() => null);
  /** Momenten waarop de palmen beginnen te trillen. */
  readonly shakes: number[] = [];
  private beat = this.fill(() => 0);
  private slip: { shake: number; at: number }[] = this.fill(() => ({ shake: -1, at: Infinity }));

  constructor(seats: number, seed: number) {
    super(seats, seed);
    for (let t = 2.4 + this.random() * 1.2; t < LIMIT; t += WARN + SHAKE + 1.7 + this.random() * 1.8) this.shakes.push(t);
  }

  /** 'warn' = de palm begint te ritselen, 'shake' = niet tikken. */
  get danger(): 'none' | 'warn' | 'shake' {
    const s = this.shakes.find((t) => this.time >= t && this.time < t + WARN + SHAKE);
    return s === undefined ? 'none' : this.time < s + WARN ? 'warn' : 'shake';
  }
  get done() { return this.time >= LIMIT || this.topAt.some((t) => t !== null && this.time > t + 0.9); }

  press(seat: number) {
    if (this.stun[seat] > 0 || this.topAt[seat] !== null || this.done) return false;
    if (this.danger === 'shake') {
      this.height[seat] = Math.max(0, this.height[seat] - 0.11); this.stun[seat] = STUN; this.cue('bonk', seat);
      return true;
    }
    this.height[seat] = Math.min(1, this.height[seat] + STEP);
    this.cue('climb', seat, this.height[seat]);
    if (this.height[seat] >= 1 - 1e-6 && this.owned[seat]) { this.topAt[seat] = this.time; this.cue('top', seat); }
    return true;
  }

  protected step(dt: number) {
    for (let i = 0; i < this.seats; i++) {
      this.stun[i] = Math.max(0, this.stun[i] - dt);
      if (this.topAt[i] === null) this.height[i] = Math.max(0, this.height[i] - SLIDE * dt);
    }
  }

  score(seat: number) { const t = this.topAt[seat]; return t === null ? this.height[seat] * 100 : 1000 - t; }
  label(seat: number) { return this.topAt[seat] === null ? `${Math.round(this.height[seat] * 100)}%` : 'Top!'; }

  bot(seat: number, skill: number, random: () => number) {
    const k = this.shakes.findIndex((t) => this.time >= t + WARN && this.time < t + WARN + SHAKE);
    if (k >= 0) {
      const s = this.slip[seat];
      if (s.shake !== k) this.slip[seat] = { shake: k, at: random() < 0.42 - 0.34 * skill ? this.time + random() * 0.25 : Infinity };
      if (this.time < this.slip[seat].at) return false;
      this.slip[seat].at = Infinity;
      return true;
    }
    if (this.time < this.beat[seat]) return false;
    this.beat[seat] = this.time + (0.8 + random() * 0.4) / (4.6 + skill * 2.4);
    return true;
  }

  snapshot(seat: number) { return [this.height[seat], this.stun[seat], this.topAt[seat] ?? -1]; }
  protected accept(seat: number, [h, s, top]: number[]) {
    const height = within(h, 0, 1), stun = within(s, 0, STUN);
    // Een verlate stand met een restje duizeligheid is geen nieuwe kokosnoot.
    if (stun > this.stun[seat] + 0.3) this.cue('bonk', seat); else if (height > this.height[seat] + STEP / 2) this.cue('climb', seat, height);
    this.height[seat] = height; this.stun[seat] = stun;
    if (top >= 0 && this.topAt[seat] === null) { this.topAt[seat] = top; this.cue('top', seat); }
  }
}
