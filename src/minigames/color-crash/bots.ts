import { turnTo, STEP, type PlayerInput } from '../sim';
import { gap, HALF, SPEED, TILE, tileX, tileY, type ColorCrashSim } from './sim';

const STILL: PlayerInput = { x: 0, y: 0, a: false, b: false };

/**
 * Hoofd van een bot. Hij weet de kleur pas als die geroepen is, heeft tijd nodig om te kijken, vergist zich soms en loopt niet kaarsrecht.
 * Onhandige bots slenteren, kiezen vaker verkeerd en duwen bijna nooit.
 */
export class Mind {
  private phase = ''; private ready = 0; private goal: { x: number; y: number; tile: number } | null = null; private notice = Infinity;
  private yaw: number | null = null; private pushAt = Infinity; private sway: number; private skill: number;

  constructor(private sim: ColorCrashSim, level: number, private random: () => number) { this.skill = Math.min(0.86, 1.2 * level - 0.04); this.sway = random() * 6.28; }

  act(seat: number): PlayerInput {
    const { sim, skill } = this, s = sim.state, me = s.runners[seat], key = `${s.round}${s.phase}`;
    this.yaw ??= me.yaw;
    if (key !== this.phase) { this.phase = key; this.begin(); }
    if (me.air === 'sink') return { ...STILL, yaw: this.yaw };
    if (s.phase === 'call') this.think(seat);
    let x = 0, y = 0, a = false;
    if (this.goal) {
      const dx = this.goal.x - me.x, dy = this.goal.y - me.y, d = Math.hypot(dx, dy);
      if (d > 0.15) { const w = Math.atan2(dx, dy) + Math.sin(sim.time * 2.7 + this.sway) * (1 - skill) * 0.35 * Math.min(1, d / 2), v = Math.min(1, d / 0.7) * (s.phase === 'call' ? 0.66 + 0.34 * Math.min(1, skill * 1.3) : 0.4); x = Math.sin(w) * v; y = Math.cos(w) * v; }
    }
    let face = x || y ? Math.atan2(x, y) : this.yaw;
    if (s.phase === 'call' && s.t > this.pushAt && me.rest <= 0) { const to = this.rival(seat); if (to) { face = to.yaw; a = sim.target(seat) >= 0 && Math.abs(turnTo(me.yaw, face)) < 0.4; if (a) this.pushAt = Infinity; } }
    const turn = turnTo(this.yaw, face), most = (3 + skill * 7) * STEP; this.yaw += Math.max(-most, Math.min(most, turn));
    // Van een richting in de wereld naar opzij en vooruit, zoals een stick dat doorgeeft.
    const c = Math.cos(this.yaw), n = Math.sin(this.yaw);
    return { x: x * c - y * n, y: x * n + y * c, a, b: false, yaw: this.yaw, pitch: 0 };
  }

  private begin() {
    const { skill, random, sim: { state: s } } = this, slow = 1 - skill;
    this.goal = null; this.notice = Infinity; this.pushAt = Infinity;
    if (s.phase === 'call') {
      this.ready = 0.3 + slow * 1.75 + random() * (0.2 + slow * 1.3);
      if (random() < skill * skill * 0.75) this.pushAt = s.span * (0.45 + random() * 0.4);
    // Wie handig is wacht in het midden; de rest drentelt maar wat.
    } else if (s.phase === 'ready' && random() < 0.7) { const r = HALF * (0.8 - skill * 0.55); this.goal = { x: (random() * 2 - 1) * r, y: (random() * 2 - 1) * r, tile: -1 }; }
  }

  private think(seat: number) {
    const { sim, skill, random } = this, s = sim.state;
    if (s.t < this.ready) { this.goal = null; return; }
    if (!this.goal) {
      const astray = random() < (1 - skill) ** 2 * 0.75;
      this.choose(seat, astray); if (astray) this.notice = random() < 0.2 + skill * 0.6 ? s.t + 0.6 + random() * 0.8 : Infinity;
    } else if (s.t > this.notice) { this.notice = Infinity; this.choose(seat, false); }
  }

  /** Dichtbij is goed, maar de schatting is ruw. */
  private choose(seat: number, astray: boolean) {
    const { sim: { state: s, seats }, skill, random } = this, me = s.runners[seat], others = [...new Set(s.tiles)].filter((c) => c !== s.color), want = astray ? others[Math.floor(random() * others.length)] : s.color;
    let best = -1, least = Infinity;
    s.tiles.forEach((c, i) => {
      if (c !== want) return;
      let v = gap(me.x, me.y, i) * (0.8 + random() * (0.2 + (1 - skill) * 1.3));
      for (let j = 0; j < seats; j++) if (j !== seat && s.runners[j].tile === i) v += skill * SPEED * 0.4;
      if (v < least) { least = v; best = i; }
    });
    const r = TILE * (0.16 + (1 - skill) * 0.26);
    this.goal = { x: tileX(best) + (random() * 2 - 1) * r, y: tileY(best) + (random() * 2 - 1) * r, tile: best };
  }

  /** De dichtstbijzijnde tegenstander die nu goed staat. */
  private rival(seat: number) {
    const { sim } = this, { runners } = sim.state, { teams } = sim.config, me = runners[seat]; let best: { yaw: number } | null = null, near = 2.6;
    runners.forEach((p, i) => { const d = Math.hypot(p.x - me.x, p.y - me.y); if (i !== seat && teams[i] !== teams[seat] && p.ok && p.air === 'none' && d < near) { near = d; best = { yaw: Math.atan2(p.x - me.x, p.y - me.y) }; } });
    return best as { yaw: number } | null;
  }
}
