import { describe, expect, it } from 'vitest';
import { makeRandom } from '../src/core/rng';
import { botSkill, type Difficulty } from '../src/game/difficulty';
import { rankMinigame, validResult, type MinigameSetup, type Mode } from '../src/game/minigame-rules';
import { BODY, BOXES, EYE, ground, HALF, HOP, NODES, push, sees, SPAWNS, trace } from '../src/minigames/paint-clash/arena';
import { createSim, DURATION, OUT, PaintClash } from '../src/minigames/paint-clash/sim';
import { NO_INPUT, runToEnd, STEP, turnTo, type PlayerInput, type SimEvent } from '../src/minigames/sim';

const TEAMS: Record<string, [Mode, number[]]> = { 'met vier': ['ffa', [0, 1, 2, 3]], 'met drie': ['ffa', [0, 1, 2]], 'met twee': ['ffa', [0, 1]], duel: ['duel', [0, 1]], teams: ['teams', [0, 1, 0, 1]], 'andere teams': ['teams', [0, 1, 1, 0]] };
const make = (seed: number, [mode, teams]: [Mode, number[]], difficulty: Difficulty = 'normal', bots: (number | null)[] = teams.map((_, i) => botSkill(difficulty, seed, i))) => createSim({ seed, mode, teams, difficulty, bots });
const seeds = (n: number) => Array.from({ length: n }, (_, i) => i * 7919 + 13);
const idle = (sim: PaintClash, seconds: number, input: PlayerInput[] = [], events: SimEvent[] = []) => { for (let t = 0; t < seconds; t += STEP) { sim.step(input); events.push(...sim.events); sim.events.length = 0; } return events; };

/** Een beginner: dwaalt rond, ziet iemand pas na een tel, draait traag, mikt slordig, staat vaak stil en vergeet de bom. */
function beginner(seed: number, seat = 0) {
  const r = makeRandom(seed); let yaw: number | null = null, off = 0, next = 0, seen = 0, goal = 0, walk = 0;
  return (sim: PaintClash): PlayerInput => {
    const { players } = sim.state, me = players[seat]; yaw = me.out > 0 || yaw === null ? me.yaw : yaw;
    if (me.out > 0) { seen = 0; return { ...NO_INPUT, yaw, pitch: 0 }; }
    if (sim.time > next) { next = sim.time + 0.5 + r() * 0.6; off = (r() * 2 - 1) * 0.13; goal = r() * 6.28; walk = r() < 0.65 ? 1 : 0; }
    const foes = players.filter((q, i) => sim.foe(seat, i) && q.out <= 0 && Math.abs(turnTo(yaw!, Math.atan2(q.x - me.x, q.y - me.y))) < 0.75 && sees(me.x, me.y, me.h + EYE, q.x, q.y, q.h + 1.5)).sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y)), foe = foes[0];
    seen = foe ? seen + STEP : 0;
    const want = foe && seen > 0.45 ? Math.atan2(foe.x - me.x, foe.y - me.y) + off : goal, turn = turnTo(yaw, want), most = 2.2 * STEP; yaw += Math.max(-most, Math.min(most, turn));
    return { x: 0, y: walk, a: seen > 0.6 && Math.abs(turn) < 0.2, b: false, yaw, pitch: 0 };
  };
}
/** Deel van de potjes dat seat 0 wint. */
const wins = (n: number, run: (seed: number) => PaintClash) => seeds(n).filter((s) => { const p = run(s).results().seats.map((x) => x.score + x.tie / 1000); return p.every((v, i) => !i || p[0] > v); }).length / n;

describe('Verfclash: arena', () => {
  it('is gespiegeld, en iedere plek is te bereiken', () => {
    for (const b of BOXES) for (const [mx, my] of [[-1, 1], [1, -1]]) expect(BOXES.some((c) => c.top === b.top && Math.abs(c.x0 + c.x1 - mx * (b.x0 + b.x1)) < 1e-9 && Math.abs(c.y0 + c.y1 - my * (b.y0 + b.y1)) < 1e-9)).toBe(true);
    for (let i = 0; i < NODES.length; i++) for (let j = 0; j < NODES.length; j++) if (i !== j) expect(HOP[i][j], `${JSON.stringify(NODES[i])} naar ${JSON.stringify(NODES[j])}`).toBeGreaterThanOrEqual(0);
    for (const s of SPAWNS) expect(push({ ...s, h: 0 }, BODY + 0.1)).toBe(false);
  });
  it('houdt lijven en ballen tegen', () => {
    const p = { x: 6.2, y: 7.1, h: 0 }; push(p); expect(p.x).toBeCloseTo(6.1 - BODY);
    expect(trace(0, 5, 1, 30, 0, 0)).toMatchObject({ nx: -1, ny: 0 }); expect(trace(5, 8, 3, 0, 0, -9)).toMatchObject({ nh: 1, t: 1 / 3 });
    expect(ground(4, 0, 0)).toBeCloseTo(0.5); expect(ground(0, 1.5, 0)).toBe(0); expect(ground(0, 1.5, 1)).toBe(1);
  });
  it('laat niemand door een muur of uit de arena lopen', () => {
    for (const seed of seeds(4)) {
      const sim = make(seed, ['ffa', [0, 1, 2, 3]], 'easy', [null, null, null, null]), r = makeRandom(seed); let now: PlayerInput[] = [];
      for (let i = 0; i < 40 / STEP; i++) {
        if (i % 60 === 0) now = [0, 1, 2, 3].map(() => { const a = r() * 6.28; return { x: Math.cos(a), y: Math.sin(a), a: false, b: false, yaw: r() * 6 }; });
        sim.step(now);
        for (const p of sim.state.players) { expect(Math.max(Math.abs(p.x), Math.abs(p.y))).toBeLessThanOrEqual(HALF - BODY + 1e-9); expect(BOXES.some((b) => b.top > p.h + 0.5 && p.x > b.x0 && p.x < b.x1 && p.y > b.y0 && p.y < b.y1)).toBe(false); }
      }
    }
  });
});

describe('Verfclash: regels', () => {
  /** Twee mensen recht tegenover elkaar, met vrij zicht. */
  const facing = () => {
    const sim = make(1, ['duel', [0, 1]], 'normal', [null, null]), [a, b] = sim.state.players;
    Object.assign(a, { x: -4, y: 7.6, yaw: Math.PI / 2, safe: 0 }); Object.assign(b, { x: 4, y: 7.6, yaw: -Math.PI / 2, safe: 0 }); return sim;
  };
  it('drie treffers is uit, twee tellen later sta je weer in het veld', () => {
    const sim = facing(), [a, b] = sim.state.players, fire: PlayerInput = { ...NO_INPUT, a: true, yaw: Math.PI / 2 };
    const events = idle(sim, 1.2, [fire]);
    expect(events.filter((e) => e.type === 'hit' && e.seat === 1 && e.by === 0)).toHaveLength(2); expect(events.filter((e) => e.type === 'out')).toHaveLength(1);
    expect(a.points).toBe(65); expect(b.out).toBeGreaterThan(0); expect(sim.live()[1].out).toBe(true);
    const later = idle(sim, OUT + 0.1), face = later.find((e) => e.type === 'face');
    expect(face).toMatchObject({ seat: 1, yaw: b.yaw }); expect(b).toMatchObject({ out: 0, hits: [] }); expect(b.safe).toBeGreaterThan(1);
  });
  it('wie net terug is kan niet geraakt worden, tot hij zelf schiet', () => {
    const sim = facing(), [, b] = sim.state.players, fire: PlayerInput = { ...NO_INPUT, a: true, yaw: Math.PI / 2 };
    b.safe = 1; idle(sim, 0.8, [fire]); expect(b.hits).toHaveLength(0);
    idle(sim, 0.1, [NO_INPUT, { ...NO_INPUT, a: true }]); expect(b.safe).toBe(0);
  });
  it('helpt een beetje met richten, maar niet wie ernaast kijkt', () => {
    for (const [off, hit] of [[0, true], [0.08, true], [0.3, false], [Math.PI, false]] as const) {
      const sim = facing(); idle(sim, 0.5, [{ ...NO_INPUT, a: true, yaw: Math.PI / 2 + off }]); expect(sim.state.players[1].hits.length > 0, String(off)).toBe(hit);
    }
  });
  it('een verfbom spat over een muurtje heen en moet daarna laden', () => {
    const sim = facing(), [a, b] = sim.state.players; Object.assign(a, { bomb: 0, x: -5 }); b.x = 4;
    const events = idle(sim, 1.5, [{ ...NO_INPUT, b: true, yaw: Math.PI / 2 }]);
    expect(events.filter((e) => e.type === 'lob')).toHaveLength(1); expect(events.filter((e) => e.type === 'burst')).toHaveLength(1); expect(b.hits).toEqual([0, 0]);
  });
  it('raakt je eigen teamgenoot niet', () => {
    for (const s of seeds(3)) { const sim = make(s, TEAMS.teams, 'hard'); while (!sim.done) { sim.step([]); for (const e of sim.events) if (e.by !== undefined) expect(sim.foe(e.seat!, e.by as number)).toBe(true); sim.events.length = 0; } }
  });
});

describe('Verfclash: potje', () => {
  it.each(Object.entries(TEAMS))('%s geeft een geldige uitslag, precies op tijd en steeds dezelfde', (_, kind) => {
    for (const d of ['easy', 'normal', 'hard'] as const) {
      const [mode, teams] = kind, setup: MinigameSetup = { game: 'paint-clash', mode, teams, players: teams.map((_, i) => i), host: 0, prize: 'steps', seed: 4 };
      const sim = make(4, kind, d), r = runToEnd(sim);
      expect(sim.time).toBeCloseTo(DURATION, 1); expect(validResult(setup, r)).toBe(true); expect(rankMinigame(setup, r).placings).toHaveLength(teams.length);
      for (const s of r.seats) { expect(s.score).toBeGreaterThanOrEqual(0); expect(s.score).toBeLessThanOrEqual(1000); }
      expect(runToEnd(make(4, kind, d))).toEqual(r); expect(JSON.parse(JSON.stringify(sim.state))).toEqual(sim.state);
    }
  });
  it('hoek maakt niet uit', () => {
    const won = [0, 0, 0, 0]; for (const s of seeds(40)) { const p = runToEnd(make(s, ['ffa', [0, 1, 2, 3]], 'normal', [0.5, 0.5, 0.5, 0.5])).seats.map((x) => x.score); won[p.indexOf(Math.max(...p))]++; }
    expect(Math.min(...won)).toBeGreaterThan(3);
  }, 60_000);
  it('sterke bots winnen bijna altijd van zwakke', () => {
    const rate = wins(24, (s) => { const sim = make(s, ['duel', [0, 1]], 'normal', [0.82, 0.17]); runToEnd(sim); return sim; });
    expect(rate).toBeGreaterThan(0.95);
  });
  it('een beginner wint op easy meestal, en op hard bijna nooit', () => {
    const play = (d: Difficulty, kind: [Mode, number[]]) => (s: number) => { const sim = make(s, kind, d, kind[1].map((_, i) => (i ? botSkill(d, s, i) : null))), me = beginner(s); runToEnd(sim, () => [me(sim)]); return sim; };
    const ffa: [Mode, number[]] = ['ffa', [0, 1, 2, 3]], rate = { easy: wins(30, play('easy', ffa)), duel: wins(30, play('easy', ['duel', [0, 1]])), normal: wins(20, play('normal', ffa)), hard: wins(16, play('hard', ffa)) };
    if (process.env.MEET) console.log(rate);
    expect(rate.easy).toBeGreaterThan(0.6); expect(rate.duel).toBeGreaterThan(0.7); expect(rate.normal).toBeLessThan(rate.easy); expect(rate.hard).toBeLessThan(0.15);
  }, 90_000);
});
