import type { PlayerInput } from '../sim';
import { gap, SIZE, SPEED, TILE, tileX, tileY, WARN, type ColorCrashSim } from './sim';

/**
 * Hoofd van een bot. Hij ziet alleen wat een mens ook ziet: de kleur zodra het scherm die toont, en een flikkering zodra die begint.
 * Hij heeft tijd nodig om te kijken en te zoeken, kiest soms een verkeerde kleur en merkt niet elke flikkering op.
 */
export class Mind {
  private round = -1; private phase = '';
  private ready = 0; private goal = -1; private dx = 0; private dy = 0;
  /** Moment waarop hij een vergissing of een flikkering doorheeft, of null. */
  private notice: number | null = null; private astray = false; private judged = -1;
  /** Karakter: haast, hoe graag hij in het midden wacht en hoe zijn pad slingert. */
  private haste: number; private center: number; private sway: number;

  constructor(private sim: ColorCrashSim, private skill: number, private random: () => number) {
    this.haste = 0.86 + random() * 0.28; this.center = random(); this.sway = random() * 6.28;
  }

  act(seat: number): PlayerInput {
    const { sim } = this, s = sim.state, me = s.runners[seat];
    if (s.round !== this.round || s.phase !== this.phase) { this.round = s.round; this.phase = s.phase; this.begin(s.phase); }
    if (me.down || s.phase === 'judge') return REST;
    if (s.phase === 'show' && s.t >= this.ready) this.think(seat);
    if (this.goal < 0) return REST;
    const tx = tileX(this.goal) + this.dx, ty = tileY(this.goal) + this.dy, x = tx - me.x, y = ty - me.y, d = Math.hypot(x, y);
    if (d < 0.1) return REST;
    // Niet kaarsrecht: het pad slingert een beetje, en vlak voor het doel mindert hij vaart.
    const a = Math.atan2(y, x) + Math.sin(sim.time * 3.1 + this.sway) * 0.16 * Math.min(1, d), v = Math.min(1, d / 0.55) * (s.phase === 'show' ? 1 : 0.45);
    return { x: Math.cos(a) * v, y: Math.sin(a) * v, a: false, b: false };
  }

  private begin(phase: string) {
    const { sim, skill, random } = this, slow = 1 - skill;
    this.goal = -1; this.notice = null; this.astray = false; this.judged = -1;
    if (phase === 'show') this.ready = (0.4 + slow * 0.7 + sim.colorCount() * (0.02 + slow * 0.05) + random() * (0.25 + slow * 0.5)) / this.haste;
    // Tussen de rondes lopen sommige bots alvast naar het midden.
    if (phase === 'shuffle' && random() < this.center * 0.8) this.pick((3 + Math.floor(random() * 2)) + SIZE * (3 + Math.floor(random() * 2)));
  }
  private pick(tile: number) { const r = TILE * 0.3; this.goal = tile; this.dx = (this.random() * 2 - 1) * r; this.dy = (this.random() * 2 - 1) * r; }

  private think(seat: number) {
    const { sim, skill, random } = this, s = sim.state;
    if (this.goal < 0) {
      this.astray = random() < 0.08 + (1 - skill) * 0.5;
      this.choose(seat, this.astray);
      if (this.astray) this.notice = random() < 0.35 + skill * 0.4 ? s.t + 0.45 + random() * 0.6 : Infinity;
      return;
    }
    if (this.notice === null) {
      const f = s.flips.find((q) => q.tile === this.goal && s.t >= q.at - WARN), bad = s.tiles[this.goal] !== sim.call(seat) || s.owner[this.goal] >= 0 && s.owner[this.goal] !== seat;
      // Per flikkering één kans om die op tijd te zien; anders valt het pas op als de tegel echt verandert.
      if (f && !f.done && f.to !== sim.call(seat) && this.judged !== this.goal) { this.judged = this.goal; if (random() < 0.25 + skill * 0.6) this.notice = s.t + 0.16 + (1 - skill) * 0.3 + random() * 0.2; }
      else if (bad && !(f && !f.done)) this.notice = s.t + 0.2 + (1 - skill) * 0.35 + random() * 0.25;
    } else if (s.t >= this.notice) { this.notice = null; this.choose(seat, false); }
  }

  /** Zoekt een tegel: dichtbij is goed, maar de schatting is ruw. */
  private choose(seat: number, astray: boolean) {
    const { sim, skill, random } = this, s = sim.state, me = s.runners[seat], coop = sim.config.mode === 'coop';
    let want = sim.call(seat);
    if (astray) { const seen = [...new Set(s.tiles)].filter((c) => c !== want); want = seen[Math.floor(random() * seen.length)]; }
    let best = -1, cost = Infinity;
    s.tiles.forEach((c, i) => {
      const f = s.flips.find((q) => q.tile === i && !q.done && s.t >= q.at - WARN);
      if (f ? f.to !== want || random() > skill * 0.7 : c !== want) return;
      const d = gap(me.x, me.y, i);
      if (coop && s.owner[i] >= 0 && s.owner[i] !== seat) return;
      let v = d * (0.75 + random() * (0.35 + (1 - skill) * 0.9));
      // Samen: laat een tegel liggen als een ander er dichterbij is. Anders: liever niet op een volle tegel.
      s.runners.forEach((p, j) => { if (j !== seat && !p.down) { const q = gap(p.x, p.y, i); v += coop ? (q < d ? 2.6 * skill : 0) : q < 0.2 ? 0.6 : 0; } });
      if (d / SPEED > s.span - s.t + 0.25) v += 3;
      if (v < cost) { cost = v; best = i; }
    });
    if (best >= 0) this.pick(best);
  }
}
const REST: PlayerInput = { x: 0, y: 0, a: false, b: false };
