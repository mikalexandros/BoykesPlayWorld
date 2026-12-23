import { MiniGame, within } from './base';

export interface Drop {
  /** Moment van landen en de plek op de strook (-1 tot 1). */
  at: number; x: number;
  kind: 'noot' | 'goud' | 'egel';
}
/** Seconden dat een voorwerp valt, loopsnelheid en vangafstand. */
export const FALL = 1.55, PACE = 1.2, REACH = 0.19;
const LENGTH = 26, EDGE = 0.94, STUN = 0.55, WORTH = { noot: 1, goud: 3, egel: -2 };

/** Kokosvangen: je rent vanzelf, een tik draait je om. */
export class Vang extends MiniGame {
  readonly id = 'vang';
  /** Voor iedereen vallen dezelfde dingen op dezelfde plek. */
  readonly drops: Drop[] = [];
  readonly x: number[] = this.fill(() => 0);
  readonly dir: number[] = this.fill(() => 1);
  readonly stun: number[] = this.fill(() => 0);
  readonly points: number[] = this.fill(() => 0);
  /** Aantal voorwerpen dat al geland is. */
  landed = 0;
  private gained = this.fill(() => 0);
  private think = this.fill(() => 0);

  constructor(seats: number, seed: number) {
    super(seats, seed);
    for (let t = 1.9, x = 0; t < LENGTH - 0.6; t += 0.78 - 0.3 * (t / LENGTH)) {
      // Nooit twee keer op dezelfde plek, zodat je moet blijven bewegen.
      let to = x; while (Math.abs(to - x) < 0.3) to = (this.random() * 2 - 1) * 0.88;
      const k = this.random(); x = to;
      this.drops.push({ at: t, x, kind: k < 0.27 && t > 4 ? 'egel' : k > 0.89 ? 'goud' : 'noot' });
    }
  }

  get done() { return this.time >= LENGTH; }

  press(seat: number) {
    if (this.stun[seat] > 0 || this.done) return false;
    this.dir[seat] *= -1; this.cue('turn', seat);
    return true;
  }

  protected step(dt: number) {
    for (let i = 0; i < this.seats; i++) {
      if (this.stun[i] > 0) { this.stun[i] = Math.max(0, this.stun[i] - dt); continue; }
      this.x[i] += this.dir[i] * PACE * dt;
      if (Math.abs(this.x[i]) > EDGE) { this.x[i] = Math.sign(this.x[i]) * EDGE; this.dir[i] = -Math.sign(this.x[i]); }
    }
    while (this.landed < this.drops.length && this.time >= this.drops[this.landed].at) {
      const d = this.drops[this.landed];
      for (let i = 0; i < this.seats; i++) {
        if (Math.abs(this.x[i] - d.x) > REACH) continue;
        // Van een ander apparaat komt de echte stand later binnen; het vangen is wel meteen te zien.
        if (this.owned[i]) {
          this.points[i] = Math.max(0, this.points[i] + WORTH[d.kind]); this.gained[i] = this.time;
          if (d.kind === 'egel') this.stun[i] = STUN;
        }
        this.cue(d.kind === 'egel' ? 'hurt' : d.kind === 'goud' ? 'gold' : 'catch', i, this.landed);
      }
      this.landed++;
    }
  }

  /** Bij gelijke punten wint wie ze het eerst had. */
  score(seat: number) { return this.points[seat] + (1 - this.gained[seat] / LENGTH) * 0.5; }
  label(seat: number) { return `${this.points[seat]} ${this.points[seat] === 1 ? 'punt' : 'punten'}`; }

  bot(seat: number, skill: number, random: () => number) {
    if (this.time < this.think[seat] || this.stun[seat] > 0) return false;
    this.think[seat] = this.time + 0.1 + (1 - skill) * 0.26 * (0.6 + random() * 0.8);
    const x = this.x[seat], dir = this.dir[seat], soon = this.drops.slice(this.landed, this.landed + 5).filter((d) => d.at - this.time < FALL);
    const hit = (sign: number, d: Drop) => Math.abs(x + sign * PACE * (d.at - this.time) - d.x) < REACH;
    if (soon.some((d) => d.kind === 'egel' && d.at - this.time < 0.6 && hit(dir, d))) return !soon.some((d) => d.kind === 'egel' && hit(-dir, d));
    const goal = soon.find((d) => d.kind !== 'egel' && Math.abs(d.x - x) <= PACE * (d.at - this.time) + REACH);
    if (!goal) return Math.abs(x) > 0.7 && Math.sign(x) === dir;
    // Te vroeg? Dan eerst nog even de andere kant op.
    const need = Math.abs(goal.x - x), spare = PACE * (goal.at - this.time) - need, toward = Math.sign(goal.x - x) || dir;
    return spare > 0.3 && need < 0.3 ? false : toward !== dir;
  }

  snapshot(seat: number) { return [this.x[seat], this.dir[seat], this.stun[seat], this.points[seat], this.gained[seat]]; }
  protected accept(seat: number, [at, dir, stun, points, gained]: number[]) {
    const x = within(at, -EDGE, EDGE);
    this.x[seat] = Math.abs(x - this.x[seat]) > 0.35 ? x : this.x[seat] + (x - this.x[seat]) * 0.4;
    this.dir[seat] = dir < 0 ? -1 : 1; this.stun[seat] = within(stun, 0, STUN); this.points[seat] = Math.round(within(points, 0, 3 * this.drops.length)); this.gained[seat] = within(gained, 0, LENGTH);
  }
}
