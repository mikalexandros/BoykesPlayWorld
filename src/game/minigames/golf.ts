import { MiniGame, wobble } from './base';

export interface Wave {
  /** Moment waarop de golf bij de spelers is, en hoeveel seconden hij daarvoor in beeld komt. */
  at: number; lead: number;
}
/** Duur en hoogte van een sprong. */
export const HOP = 0.66, HOP_HEIGHT = 1.7;

/** Golfspringen: steeds snellere golven, wie als laatste overeind staat wint. */
export class Golf extends MiniGame {
  readonly id = 'golf';
  readonly waves: Wave[] = [];
  /** Voortgang van de sprong (0-1) of null, en het moment van omvallen of null. */
  readonly hop: (number | null)[] = this.fill(() => null);
  readonly outAt: (number | null)[] = this.fill(() => null);
  /** Aantal golven dat al voorbij is. */
  passed = 0;
  private plan: ({ wave: number; at: number } | null)[] = this.fill(() => null);

  constructor(seats: number, seed: number) {
    super(seats, seed);
    // De laatste golven volgen sneller op elkaar dan je kunt springen: er komt altijd een winnaar.
    for (let i = 0, t = 2.6; i < 60; i++) {
      const k = Math.min(1, i / 24), gap = (1.9 - 1.12 * k) * (0.82 + this.random() * 0.4);
      this.waves.push({ at: t, lead: 1.9 - 0.9 * k });
      t += i > 30 ? 0.5 : Math.max(HOP + 0.1, gap);
    }
  }

  height(seat: number) { const h = this.hop[seat]; return h === null ? 0 : 4 * h * (1 - h) * HOP_HEIGHT; }
  private get standing() { return this.outAt.filter((o) => o === null).length; }
  get done() { return this.standing <= (this.seats > 1 ? 1 : 0) || this.passed >= this.waves.length; }

  press(seat: number) {
    if (this.hop[seat] !== null || this.outAt[seat] !== null || this.done) return false;
    this.hop[seat] = 0; this.cue('jump', seat);
    return true;
  }

  protected step(dt: number) {
    this.hop.forEach((h, i) => { if (h !== null) this.hop[i] = h + dt / HOP >= 1 ? null : h + dt / HOP; });
    while (this.passed < this.waves.length && this.time >= this.waves[this.passed].at) {
      for (let i = 0; i < this.seats; i++) {
        if (this.outAt[i] !== null || !this.owned[i]) continue;
        const h = this.hop[i];
        if (h !== null && h > 0.13 && h < 0.87) this.cue('clear', i); else this.fall(i, this.waves[this.passed].at);
      }
      this.passed++;
    }
  }
  private fall(seat: number, at: number) { this.outAt[seat] = at; this.hop[seat] = null; this.cue('out', seat); }

  score(seat: number) { return this.outAt[seat] ?? 1000; }
  label(seat: number) { return this.outAt[seat] === null ? 'Droog' : 'Nat!'; }

  bot(seat: number, skill: number, random: () => number) {
    const wave = this.waves[this.passed];
    if (!wave || this.outAt[seat] !== null) return false;
    if (this.plan[seat]?.wave !== this.passed) this.plan[seat] = { wave: this.passed, at: wave.at - HOP / 2 + wobble(random) * (0.17 - 0.09 * skill + this.passed * 0.003) };
    return this.hop[seat] === null && this.time >= this.plan[seat]!.at;
  }

  snapshot(seat: number) { return [this.hop[seat] ?? -1, this.outAt[seat] ?? -1]; }
  protected accept(seat: number, [hop, out]: number[]) {
    if (out >= 0) { if (this.outAt[seat] === null) this.fall(seat, out); return; }
    // Een verlaat staartje van een sprong die hier al geland is, telt niet als nieuwe sprong.
    if (hop > 0.6 && this.hop[seat] === null) return;
    if (hop >= 0 && this.hop[seat] === null) this.cue('jump', seat);
    this.hop[seat] = hop >= 0 && hop < 1 ? hop : null;
  }
}
