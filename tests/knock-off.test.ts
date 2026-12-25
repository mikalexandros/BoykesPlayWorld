import { describe, expect, it } from 'vitest';
import { makeRandom } from '../src/core/rng';
import { botSkill, type Difficulty } from '../src/game/difficulty';
import type { Mode } from '../src/game/minigame-rules';
import { createSim, DASH, FALL, KO, LENGTH, SINK, type KnockOffSim } from '../src/minigames/knock-off/sim';
import { NO_INPUT, runToEnd, STEP, turnTo, type PlayerInput, type SimConfig } from '../src/minigames/sim';

const TEAMS: Record<string, number[]> = { ffa: [0, 1, 2, 3], drie: [0, 1, 2], duel: [0, 1], teams: [0, 1, 0, 1] };
const seeds = (n: number) => Array.from({ length: n }, (_, i) => 100 + i * 7919);
const make = (seed: number, o: Partial<SimConfig> & { form?: keyof typeof TEAMS } = {}) => {
  const teams = TEAMS[o.form ?? 'ffa'], mode: Mode = o.form === 'drie' ? 'ffa' : ((o.form ?? 'ffa') as Mode);
  return createSim({ seed, mode, teams, difficulty: 'normal', bots: teams.map((_, i) => botSkill(o.difficulty ?? 'normal', seed, i)), ...o });
};
/** Twee spelers tegenover elkaar, zonder bots; `a` kijkt naar `b`. */
function facing(gap = 1.6) {
  const sim = make(1, { form: 'duel', bots: [null, null] }), [a, b] = sim.state.boxers;
  Object.assign(a, { x: 0, y: 0 }); Object.assign(b, { x: 0, y: gap });
  const run = (time: number, mine: Partial<PlayerInput> = {}, theirs: Partial<PlayerInput> = {}) => { for (let t = 0; t < time; t += STEP) sim.step([{ ...NO_INPUT, yaw: 0, ...mine }, { ...NO_INPUT, yaw: Math.PI, ...theirs }]); };
  return { sim, a, b, run };
}
/** Iemand die het voor het eerst speelt: loopt op de dichtstbijzijnde af, kijkt er een beetje naast, tikt zonder plan, en duikt nooit. */
function beginner(seed: number) {
  const r = makeRandom(seed); let yaw: number | null = null, off = 0, think = 0, press = 0.8, foe = -1;
  return (sim: KnockOffSim): PlayerInput => {
    const p = sim.state.boxers[0]; yaw ??= p.yaw; think -= STEP; press -= STEP;
    if (p.out) { yaw = p.home + Math.PI; return NO_INPUT; }
    if (think <= 0) { think = 0.5 + r() * 0.4; off = (r() - 0.5) * 0.6; let d = 99; sim.state.boxers.forEach((q, i) => { const e = Math.hypot(q.x - p.x, q.y - p.y); if (i && !q.out && sim.foe(0, i) && e < d) { d = e; foe = i; } }); }
    const q = sim.state.boxers[foe]; if (!q) return { ...NO_INPUT, yaw };
    const d = Math.hypot(q.x - p.x, q.y - p.y), by = turnTo(yaw, Math.atan2(q.x - p.x, q.y - p.y) + off);
    yaw += Math.max(-2.4 * STEP, Math.min(2.4 * STEP, by));
    if (press <= -0.06) press = 0.45 + r() * 0.4;
    return { x: 0, y: d > 1.6 ? 1 : 0, a: press <= 0 && d < 3, b: false, yaw };
  };
}
const best = (scores: { score: number; tie: number }[]) => scores.map((s, i) => [s.score + s.tie / 1000, i]).sort((a, b) => b[0] - a[0])[0][1];

describe('Bokseiland', () => {
  it.each(Object.keys(TEAMS))('%s: geldige uitslag, na precies een minuut', (form) => {
    for (const seed of seeds(12)) {
      const sim = make(seed, { form }), { seats } = runToEnd(sim);
      expect(seats).toHaveLength(TEAMS[form].length); expect(sim.time).toBeCloseTo(LENGTH, 1);
      for (const s of seats) { expect(s.score).toBeGreaterThanOrEqual(0); expect(s.score).toBeLessThanOrEqual(1000); expect(Number.isFinite(s.tie)).toBe(true); }
    }
  });
  it('verloopt met dezelfde seed altijd hetzelfde', () => { const a = make(9), b = make(9); expect(runToEnd(a)).toEqual(runToEnd(b)); expect(a.state).toEqual(b.state); });
  it('is nooit saai: elk potje vliegt er regelmatig iemand af', () => {
    let falls = 0; const all = seeds(20); for (const seed of all) { const sim = make(seed); runToEnd(sim); const n = sim.state.boxers.reduce((s, p) => s + p.falls, 0); expect(n).toBeGreaterThan(2); falls += n; }
    expect(falls / all.length).toBeGreaterThan(7); expect(falls / all.length).toBeLessThan(26);
  });

  it('raakt wie voor je staat, niet wie achter je staat', () => {
    const { b, run } = facing(); run(0.05, { a: true }); run(0.4); expect(b.dmg).toBeGreaterThan(0);
    const back = facing(); back.run(0.05, { a: true, yaw: Math.PI }); back.run(0.4, { yaw: Math.PI }); expect(back.b.dmg).toBe(0);
  });
  it('slaat met een uithaal verder dan met een stoot, en verder naarmate je vaker geraakt bent', () => {
    const far = (hold: number, dmg = 0) => { const { b, run } = facing(); b.dmg = dmg; if (hold > 0.2) { run(0.01, { a: true }); b.dash = 0.35; run(0.3, { a: true }); b.dash = 0; b.x = 0; b.y = 1.6; run(hold, { a: true }); } else run(0.05, { a: true }); b.dash = 0; b.x = 0; b.y = 1.6; run(0.9); return b.falls ? 99 : b.y; };
    expect(far(0)).toBeGreaterThan(2.4); expect(far(1)).toBeGreaterThan(far(0) + 1); expect(far(0, 120)).toBeGreaterThan(far(0) + 1);
  });
  it('onthoudt een tik die net te vroeg komt', () => { const { a, run } = facing(4); run(0.05, { a: true }); run(0.2); run(0.05, { a: true }); run(0.1); expect(a.act).toBe('jab'); expect(a.at).toBeLessThan(0.1); });
  it('laat je er nooit zelf af lopen of duiken', () => {
    const { sim, a, run } = facing(); run(3, { y: -1 }); run(0.1, { y: -1, b: true }); run(1, { y: -1 });
    expect(a.falls).toBe(0); expect(Math.hypot(a.x, a.y)).toBeLessThanOrEqual(sim.radius);
  });
  it('mist wie op tijd wegduikt', () => { const { b, run } = facing(); run(0.05, { a: true }); run(DASH - 0.05, {}, { b: true, x: 1 }); run(0.3); expect(b.dmg).toBe(0); });
  it('geeft punten voor eraf slaan, en zet je na de val weer terug', () => {
    const { sim, a, b, run } = facing(); a.y = 4; b.y = 5.6; b.score = 30; b.dmg = 150; run(0.05, { a: true }); run(1.2);
    expect(a.score).toBe(KO); expect(b.score).toBe(Math.max(0, 30 - FALL)); expect(b.out).toBeGreaterThan(0);
    run(SINK); expect(b.out).toBe(0); expect(b.dmg).toBe(0); expect(Math.hypot(b.x, b.y)).toBeLessThan(sim.radius); expect(b.shield).toBeGreaterThan(0);
  });
  it('raakt je teamgenoot niet', () => { const sim = make(3, { form: 'teams', bots: [null, null, null, null] }), [a, , c] = sim.state.boxers; Object.assign(a, { x: 0, y: 0 }); Object.assign(c, { x: 0, y: 1.5 }); for (let i = 0; i < 60; i++) sim.step([{ ...NO_INPUT, yaw: 0, a: i < 6 }]); expect(c.dmg).toBe(0); });
  it('wordt in drie stappen kleiner, steeds na een waarschuwing', () => {
    const sim = make(4, { bots: [null, null, null, null] }), log: string[] = [];
    while (!sim.done) { sim.step([]); for (const e of sim.events.splice(0)) if (e.type === 'crack' || e.type === 'crumble') log.push(e.type); }
    expect(log).toEqual(['crack', 'crumble', 'crack', 'crumble', 'crack', 'crumble']);
  });

  /** Aandeel gewonnen potjes van plek 0. */
  const share = (n: number, play: (seed: number) => boolean) => seeds(n).filter(play).length / n;
  it('maakt bots op easy veel zwakker dan op hard', () => {
    // Eén sterke tussen drie zwakke, en andersom.
    const mixed = (one: Difficulty, rest: Difficulty) => share(30, (seed) => best(runToEnd(make(seed, { bots: [0, 1, 2, 3].map((i) => botSkill(i ? rest : one, seed, i)) })).seats) === 0);
    expect(mixed('hard', 'easy')).toBeGreaterThan(0.85); expect(mixed('easy', 'hard')).toBeLessThan(0.05);
  }, 40_000);
  it('laat een beginner op easy meestal winnen, en op hard bijna nooit', () => {
    const rate = (difficulty: Difficulty, form: keyof typeof TEAMS) => share(30, (seed) => { const play = beginner(seed), skills = TEAMS[form].map((_, i) => (i ? botSkill(difficulty, seed, i) : null)); return best(runToEnd(make(seed, { form, difficulty, bots: skills }), (s) => [play(s as KnockOffSim)]).seats) === 0; });
    const got = { easy: rate('easy', 'ffa'), duel: rate('easy', 'duel'), normal: rate('normal', 'ffa'), hard: rate('hard', 'ffa') };
    expect(got.easy, JSON.stringify(got)).toBeGreaterThan(0.6); expect(got.duel).toBeGreaterThan(0.7); expect(got.hard).toBeLessThan(0.15); expect(got.normal).toBeLessThan(got.easy);
  }, 40_000);
});
