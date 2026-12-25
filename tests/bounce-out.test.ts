import { describe, expect, it, vi } from 'vitest';
import { botSkill, type Difficulty } from '../src/game/difficulty';
import { validResult, type MinigameSetup, type Mode } from '../src/game/minigame-rules';
import { along, court, inside, mirrored, outlook } from '../src/minigames/bounce-out/court';
import { BALL, createSim, FRONT, LIMIT, SWING, WRAP, type Ball, type BounceSim } from '../src/minigames/bounce-out/sim';
import { TUNE } from '../src/minigames/bounce-out/tune';
import { NO_INPUT, runToEnd, STEP, type PlayerInput } from '../src/minigames/sim';

const FORMS: [name: string, mode: Mode, teams: number[]][] = [['ffa met 4', 'ffa', [0, 1, 2, 3]], ['ffa met 3', 'ffa', [0, 1, 2]], ['ffa met 2', 'ffa', [0, 1]], ['duel', 'duel', [0, 1]], ['teams', 'teams', [0, 1, 0, 1]]];
/** Potje met bots; `skills` vervangt de gewone vaardigheid per plek (null = mens). */
const make = (seed: number, mode: Mode, teams: number[], difficulty: Difficulty = 'normal', skills?: (number | null)[]) => createSim({ seed, mode, teams, difficulty, bots: skills ?? teams.map((_, i) => botSkill(difficulty, seed, i)) });
const seeds = (n: number) => Array.from({ length: n }, (_, i) => (i + 1) * 7919);
const best = (sim: BounceSim, seat: number) => { const r = sim.results(), v = r.seats.map((s) => Math.round(s.score) + s.tie / 1000); return r.teams ? r.teams[sim.config.teams[seat]] === Math.max(...r.teams) : v[seat] === Math.max(...v); };

/** Beginner op seat 0: ziet alles een kwart seconde te laat, loopt achter de dichtstbijzijnde bal aan en smasht nooit. */
function beginner(sim: BounceSim) {
  const seen: Ball[][] = [], e = sim.edge(0); let x = 0;
  return (): PlayerInput[] => {
    seen.push(sim.state.balls.filter((b) => b.wait <= 0).map((b) => ({ ...b }))); if (seen.length > 30) seen.shift();
    if (sim.ticks % 6 === 0) { const near = seen[0].filter((b) => b.vx * e.nx + b.vy * e.ny < 0).sort((a, b) => inside(e, a.x, a.y) - inside(e, b.x, b.y))[0], off = near ? along(e, near.x, near.y) - sim.state.paddles[0].at : 0; x = Math.abs(off) < 0.45 ? 0 : Math.sign(off); }
    return [{ ...NO_INPUT, x }];
  };
}
/** Hoe vaak seat 0 wint over veel potjes. */
const share = (n: number, start: (seed: number) => BounceSim, hands?: (s: BounceSim) => () => PlayerInput[]) => seeds(n).filter((seed) => { const sim = start(seed); runToEnd(sim, hands?.(sim)); return best(sim, 0); }).length / n;

/** Eén bal recht op seat 0 af, zonder dat er nog andere ballen komen. */
function alone(ball: Partial<Ball> = {}) {
  const sim = make(1, 'ffa', [0, 1, 2, 3], 'normal', [null, null, null, null]);
  sim.step([]); Object.assign(sim.state.balls[0], { x: 0, y: 0, vx: 0, vy: -6, pace: 6, wait: 0, ...ball });
  return { sim, ball: sim.state.balls[0], run: (seconds: number, input: () => PlayerInput = () => NO_INPUT) => { for (let i = 0; i < seconds / STEP; i++) sim.step([input()]); } };
}

describe('bounce-out: veld', () => {
  it('geeft iedereen een even grote kant op gelijke afstand', () => {
    for (const n of [2, 3, 4]) { const { edges } = court(n), own = edges.filter((e) => e.seat >= 0); expect(own.map((e) => e.seat).sort()).toEqual(Array.from({ length: n }, (_, i) => i)); expect(new Set(own.map((e) => `${e.d}|${e.half}`)).size).toBe(1); }
  });
  it('zet één mens altijd onderaan, met links links', () => {
    for (const n of [2, 3, 4]) for (let s = 0; s < n; s++) {
      const c = court(n), e = c.edges.find((q) => q.seat === s)!, turn = outlook(c, [s]);
      expect(Math.atan2(-e.ny, -e.nx) + turn).toBeCloseTo(-Math.PI / 2); expect(mirrored(e, turn)).toBe(false);
      // Rechts voor de speler is rechts op het scherm.
      expect(e.tx * Math.cos(turn) - e.ty * Math.sin(turn)).toBeCloseTo(1);
    }
  });
  it('zet met meer mensen niemand op een rechtopstaande kant', () => {
    for (const [n, who] of [[2, [0, 1]], [3, [0, 1]], [3, [0, 1, 2]], [4, [0, 1]], [4, [0, 2]], [4, [1, 2, 3]], [4, [0, 1, 2, 3]]] as [number, number[]][]) {
      const c = court(n), turn = outlook(c, who);
      for (const s of who) { const e = c.edges.find((q) => q.seat === s)!; expect(Math.abs(e.tx * Math.cos(turn) - e.ty * Math.sin(turn))).toBeGreaterThan(0.29); }
    }
    // Tegenover elkaar: speler 1 recht onderaan, speler 2 bovenaan.
    const duel = court(2); expect(Math.sin(outlook(duel, [0, 1]))).toBeCloseTo(0); expect(Math.cos(outlook(duel, [0, 1]))).toBeCloseTo(1);
    // Speler 1 zit linksonder en speler 2 rechtsonder, net als hun toetsen.
    const c = court(4), turn = outlook(c, [0, 1]), at = (s: number) => { const e = c.edges.find((q) => q.seat === s)!; return Math.atan2(-e.ny, -e.nx) + turn; };
    expect(Math.cos(at(0))).toBeLessThan(0); expect(Math.sin(at(0))).toBeLessThan(0); expect(Math.cos(at(1))).toBeGreaterThan(0); expect(Math.sin(at(1))).toBeLessThan(0);
  });
});

describe('bounce-out: slaan', () => {
  it('kaatst van een batje, en wordt bij elke klap sneller', () => {
    const { sim, ball, run } = alone(); run(0.75);
    expect(ball.vy).toBeGreaterThan(6); expect(ball.by).toBe(0); expect(sim.state.hits[0]).toBe(1); expect(sim.state.lives[0]).toBe(sim.full);
  });
  it('gaat schuin weg als je hem met de punt raakt', () => {
    const { sim, ball, run } = alone({ x: 0.7 }); run(0.75);
    expect(ball.vx).toBeGreaterThan(2); expect(sim.state.hits[0]).toBe(1);
  });
  it('kost een leven als je hem mist, en daarna komt er een nieuwe', () => {
    const { sim, ball, run } = alone({ x: 2.4 }); run(1.1);
    expect(sim.state.lives[0]).toBe(sim.full - 1); expect(sim.state.balls).toHaveLength(1); expect(sim.state.balls[0].id).not.toBe(ball.id);
  });
  it('een smash op tijd gaat harder dan een gewone klap; te vroeg slaan levert niets op', () => {
    const speed = (press: number) => { const { sim, ball, run } = alone(); run(0.8, () => ({ ...NO_INPUT, a: sim.time > press })); return Math.hypot(ball.vx, ball.vy); };
    const plain = speed(9), good = speed((5 - FRONT - 0.45) / 6 - SWING / 2);
    expect(good).toBeGreaterThan(plain * 1.35); expect(speed(0.1)).toBeCloseTo(plain, 5);
  });
  it('een smash met een schuivend batje krijgt een bocht die kant op', () => {
    const { sim, ball, run } = alone(); run(0.72, () => ({ ...NO_INPUT, x: sim.time > 0.5 ? 1 : 0, a: sim.time > 0.57 }));
    expect(sim.state.hits[0]).toBe(1); expect(ball.hot).toBeGreaterThan(1); expect(ball.spin).toBeLessThan(0);
  });
  it('schiet ook op topsnelheid nooit door een batje of muur heen', () => {
    for (let i = 0; i < 40; i++) {
      const { sim, ball, run } = alone({ x: (i - 20) * 0.04, vy: -24, pace: 15 }); run(0.3); expect(sim.state.lives[0], String(i)).toBe(sim.full);
      expect(Math.hypot(ball.x, ball.y)).toBeLessThan(7);
    }
    // Met alle kanten dicht op één na blijft een bal binnen en vindt hij die ene kant.
    for (let i = 0; i < 30; i++) {
      const { sim, ball, run } = alone({ vx: Math.cos(i) * 14, vy: Math.sin(i) * 14, pace: 14 }); sim.state.lives.fill(0, 1); sim.state.paddles[0].at = 2.6; let far = 0, t = 0;
      const { hits, lives } = sim.state; while (!hits[0] && lives[0] === sim.full && t++ < 8 / STEP) { run(STEP); far = Math.max(far, ...sim.field.edges.filter((e) => e.seat).map((e) => -inside(e, ball.x, ball.y))); }
      expect(t, String(i)).toBeLessThan(8 / STEP); expect(far).toBeLessThan(BALL);
    }
  });
});

describe('bounce-out: potje', () => {
  it.each(FORMS)('%s: geldige uitslag, elke keer dezelfde, en op tijd klaar', (_, mode, teams) => {
    const lengths: number[] = [];
    for (const seed of seeds(12)) for (const d of ['easy', 'hard'] as const) {
      const sim = make(seed, mode, teams, d), r = runToEnd(sim); lengths.push(sim.time);
      const setup: MinigameSetup = { game: 'bounce-out', mode, players: teams.map((_t, i) => i), teams, host: 0, prize: 'steps', seed };
      expect(validResult(setup, r)).toBe(true); expect(sim.time).toBeLessThanOrEqual(LIMIT + STEP);
      for (const s of r.seats) { expect(s.score).toBeGreaterThanOrEqual(0); expect(s.score).toBeLessThanOrEqual(1000); }
      // Wie er nog in staat, staat boven wie uit is; wie later uitviel boven wie eerder ging.
      const { out, lives } = sim.state; r.seats.forEach((a, i) => r.seats.forEach((b, j) => { if (lives[i] > 0 && lives[j] <= 0) expect(a.score).toBeGreaterThan(b.score); if (out[i] > out[j] && out[j] >= 0) expect(a.score).toBeGreaterThan(b.score); }));
      if (r.teams) { const up = [0, 1].map((t) => sim.members(t).reduce((n, i) => n + lives[i], 0)); if (up[0] !== up[1]) expect(r.teams[0] > r.teams[1]).toBe(up[0] > up[1]); }
    }
    lengths.sort((a, b) => a - b); expect(lengths[lengths.length >> 1]).toBeGreaterThan(31); expect(lengths[lengths.length >> 1]).toBeLessThan(55);
    const [a, b] = [0, 1].map(() => { const s = make(77, mode, teams); runToEnd(s); return JSON.stringify([s.state, s.time]); }); expect(a).toBe(b);
  }, 30_000);
  it('zet een muur op de kant van wie uit is, en stopt als er één over is', () => {
    const sim = make(3, 'ffa', [0, 1, 2, 3]); let walls = 0;
    while (!sim.done) { sim.step([]); const out = sim.state.lives.filter((n) => n <= 0).length; if (out) { walls = Math.max(walls, sim.field.edges.filter((e) => e.seat >= 0 && sim.solid(e)).length); expect(walls).toBe(out); } }
    expect(sim.state.lives.filter((n) => n > 0)).toHaveLength(1);
  });
  it('houdt ook met alleen perfecte spelers op na een minuut', () => {
    const sim = make(5, 'duel', [0, 1], 'hard', [1, 1]); runToEnd(sim); expect(sim.time).toBeLessThanOrEqual(LIMIT + STEP);
  });
  it('stopt vlot als de laatste mens eruit ligt, en anders pas als de tijd om is', () => {
    const sim = make(4, 'ffa', [0, 1, 2, 3], 'hard', [null, 1, 1, 1]); sim.state.lives[0] = 1; const at = () => sim.state.out[0];
    while (at() < 0) sim.step([]); expect(at()).toBeLessThan(40); expect(sim.clock()).toBeCloseTo(WRAP, 1); runToEnd(sim); expect(sim.time).toBeLessThanOrEqual(at() + WRAP + 2 * STEP); expect(sim.live().filter((l) => !l.out).length).toBeGreaterThan(0);
    const two = make(4, 'ffa', [0, 1, 2, 3], 'hard', [null, null, 1, 1]); two.state.lives[0] = 0; two.state.out[0] = 1; two.step([]); expect(two.clock()).toBeGreaterThan(LIMIT - 1);
    // Valt de laatste spelende mens weg terwijl een ander al lang uit is, dan begint het aftellen pas op dat moment.
    while (two.time < 12) { two.state.lives[1] = two.state.lives[2] = two.state.lives[3] = 5; two.step([]); } two.adopt(1, 0.6); two.step([]); expect(two.done).toBe(false); expect(two.clock()).toBeCloseTo(WRAP, 1);
  });
  it('laat stilstaan nooit lonen', () => {
    expect(share(60, (s) => make(s, 'duel', [0, 1], 'easy', [null, botSkill('easy', s, 1)]))).toBeLessThan(0.4);
    expect(share(30, (s) => make(s, 'ffa', [0, 1, 2, 3], 'normal', [null, ...[1, 2, 3].map((i) => botSkill('normal', s, i))]))).toBeLessThan(0.15);
  }, 30_000);
});

describe('bounce-out: bots', () => {
  it('hard is veel sterker dan easy', () => {
    const rate = share(40, (s) => make(s, 'duel', [0, 1], 'normal', [botSkill('hard', s, 0), botSkill('easy', s, 1)])); expect(rate).toBeGreaterThan(0.95);
  });
  it('easy laat veel meer ballen door dan hard', () => {
    // Aandeel van de ballen op een kant dat teruggeslagen wordt.
    const saves = (d: Difficulty) => { let hits = 0, lost = 0; for (const seed of seeds(20)) { const s = make(seed, 'ffa', [0, 1, 2, 3], d); runToEnd(s); hits += s.state.hits.reduce((a, b) => a + b); lost += s.state.lives.reduce((n, l) => n + s.full - l, 0); } return hits / (hits + lost); };
    const easy = saves('easy'), hard = saves('hard'); expect(easy).toBeLessThan(0.7); expect(hard).toBeGreaterThan(0.8);
  }, 30_000);
  it('een beginner wint op easy meestal, en op hard zelden', () => {
    const play = (d: Difficulty, mode: Mode, teams: number[]) => share(40, (s) => make(s, mode, teams, d, teams.map((_, i) => (i ? botSkill(d, s, i) : null))), beginner);
    expect(play('easy', 'ffa', [0, 1, 2, 3])).toBeGreaterThan(0.5); expect(play('easy', 'duel', [0, 1])).toBeGreaterThan(0.8);
    expect(play('hard', 'ffa', [0, 1, 2, 3])).toBeLessThan(0.2); expect(play('hard', 'duel', [0, 1])).toBeLessThan(0.35);
  }, 30_000);
});

it('bounce-out: het deuntje klopt', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {} })); vi.stubGlobal('localStorage', { getItem: () => null, setItem() {} });
  const { parseTrack } = await import('../src/minigames/synth');
  for (const t of TUNE.tracks) expect(parseTrack(t).length % 16, t.voice).toBe(0);
  vi.unstubAllGlobals();
});
