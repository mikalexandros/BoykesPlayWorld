import { describe, expect, it } from 'vitest';
import { makeRandom } from '../src/core/rng';
import { botSkill, type Difficulty } from '../src/game/difficulty';
import type { Mode } from '../src/game/minigame-rules';
import { AFTER, createSim, HIT, READY, ROUNDS, type LineRushSim } from '../src/minigames/line-rush/sim';
import { count, mark, nearest, px, py, walk } from '../src/minigames/line-rush/trail';
import { NO_INPUT, runToEnd, STEP, type PlayerInput } from '../src/minigames/sim';

const TEAMS: Record<string, [Mode, number[]]> = { ffa: ['ffa', [0, 1, 2, 3]], drie: ['ffa', [0, 1, 2]], duel: ['duel', [0, 1]], teams: ['teams', [0, 1, 0, 1]] };
const make = (kind: string, difficulty: Difficulty, seed: number, bots?: (number | null)[]) => { const [mode, teams] = TEAMS[kind]; return createSim({ seed, mode, teams, difficulty, bots: bots ?? teams.map((_, i) => botSkill(difficulty, seed, i)) }); };
/** Laat een potje beginnen met stilstaande handen en de spelers op vaste plekken. */
function stage(kind: string, spots: [x: number, y: number, a: number][]) {
  const sim = make(kind, 'normal', 1, spots.map(() => null)), { racers } = sim.state;
  while (sim.state.phase === 'ready') sim.step([]);
  racers.forEach((r, i) => { const [x, y, a] = spots[i]; Object.assign(r, { x, y, a, w: 0, trail: '', ink: false, left: 99, clear: 0 }); }); sim.state.next = 0; sim.events.length = 0;
  return sim;
}
const run = (sim: LineRushSim, seconds: number, inputs: PlayerInput[] = []) => { for (let t = 0; t < seconds; t += STEP) sim.step(inputs); };

/**
 * Een nagebootste beginner: ziet de rand en lijnen pas vlak voor zijn neus, kijkt vier keer per seconde, stuurt hard naar de kant die het vrijst lijkt
 * en is daar altijd wat laat mee. In paniek springt hij soms, zonder te kijken waar hij landt.
 */
function beginner(seed: number, seat = 0) {
  const r = makeRandom(seed); let look = 0, act = 0, next = 0, x = 0, panic = false;
  const free = (sim: LineRushSim, a: number) => {
    const me = sim.state.racers[seat];
    for (let d = 0.4; d < 5; d += 0.35) {
      const nx = me.x + Math.cos(a) * d, ny = me.y + Math.sin(a) * d;
      if (Math.hypot(nx, ny) > sim.state.size - 0.3 || sim.state.racers.some((o, i) => walk(o.trail, o.x, o.y, o.ink, (ax, ay, bx, by, back) => (i !== seat || back > 1.8) && nearest(nx, ny, ax, ay, bx, by) < HIT + 0.05))) return d;
    }
    return 5;
  };
  return (sim: LineRushSim): PlayerInput => {
    if (sim.time > act) x = next;
    if (sim.time > look) {
      look = sim.time + 0.22 + r() * 0.12; act = sim.time + 0.16; const { a } = sim.state.racers[seat];
      const ahead = Math.min(free(sim, a), free(sim, a + 0.12), free(sim, a - 0.12)), left = free(sim, a + 0.8) + free(sim, a + 1.4), right = free(sim, a - 0.8) + free(sim, a - 1.4);
      panic = ahead < 1.2 && r() < 0.5;
      // Is hij eenmaal aan het draaien, dan draait hij door tot het vrij is.
      next = ahead > 3.6 ? (r() < 0.15 ? Math.sign(r() - 0.5) : 0) : next && (next < 0 ? left : right) > 2 ? next : left > right ? -1 : 1;
    }
    return { ...NO_INPUT, x, a: panic };
  };
}

describe('spoor', () => {
  it('bewaart punten op een halve honderdste nauwkeurig, zonder dure tekens', () => {
    const r = makeRandom(1), at = Array.from({ length: 400 }, () => [r() * 22 - 11, r() * 22 - 11]), trail = at.map(([x, y]) => mark(x, y)).join('');
    expect(count(trail)).toBe(400); expect(JSON.stringify(trail).length).toBe(1602);
    at.forEach(([x, y], i) => { expect(Math.abs(px(trail, i) - x)).toBeLessThan(0.005); expect(Math.abs(py(trail, i) - y)).toBeLessThan(0.005); });
  });
});

describe('Lijnrace', () => {
  it('geeft in elke speelvorm een geldige uitslag in ongeveer een minuut', () => {
    for (const kind of Object.keys(TEAMS)) for (const difficulty of ['easy', 'normal', 'hard'] as const) {
      let sum = 0; const n = 4;
      for (let seed = 1; seed <= n; seed++) {
        const sim = make(kind, difficulty, seed * 977), { seats } = runToEnd(sim); sum += sim.time;
        for (const s of seats) { expect(s.score).toBeGreaterThanOrEqual(0); expect(s.score).toBeLessThanOrEqual(1000); expect(Number.isFinite(s.tie)).toBe(true); }
        expect(sim.state.round).toBe(ROUNDS - 1); expect(sim.time).toBeLessThan(85);
      }
      expect(sum / n, `${kind} ${difficulty}`).toBeGreaterThan(25); expect(sum / n, `${kind} ${difficulty}`).toBeLessThan(70);
    }
  });
  it('is met dezelfde seed en invoer altijd hetzelfde', () => {
    const [a, b, c] = [3, 3, 4].map((seed) => { const sim = make('ffa', 'normal', seed); runToEnd(sim); return JSON.stringify([sim.time, sim.state]); });
    expect(a).toBe(b); expect(a).not.toBe(c);
  });
  it('duurt nooit te lang, ook niet als iedereen alleen maar rondjes draait', () => {
    const sim = make('ffa', 'easy', 2, [null, null, null, null]);
    runToEnd(sim, () => [1, 1, -1, -1].map((x) => ({ ...NO_INPUT, x }))); expect(sim.time).toBeLessThan(100);
  });

  it('laat je nooit over je eigen nek struikelen, hoe hard je ook draait of zwiept', () => {
    const sim = stage('duel', [[-4, 0, 0], [4, 0, 0]]), [me, other] = sim.state.racers;
    Object.assign(me, { left: 0 }); let flip = 1;
    for (let i = 0; i < 260; i++) { if (i % 23 === 0) flip = -flip; Object.assign(other, { x: 4, y: 4 }); sim.step([{ ...NO_INPUT, x: flip }]); expect(me.alive).toBe(true); }
    // Een volle cirkel over je eigen lijn telt wel.
    for (let i = 0; i < 400 && me.alive; i++) { Object.assign(other, { x: 4, y: 4 }); sim.step([{ ...NO_INPUT, x: 1 }]); }
    expect(me.alive).toBe(false);
  });
  it('laat je door een gat en langs een lijn, maar niet erdoorheen', () => {
    const wall = (y0: number, y1: number) => mark(0, y0) + mark(0, y1);
    const drive = (trail: string) => { const sim = stage('duel', [[-2, 0, 0], [6, 0, Math.PI / 2]]); sim.state.racers[1].trail = trail; run(sim, 0.7); return sim.state.racers[0].alive; };
    expect(drive(wall(-3, 3))).toBe(false);
    expect(drive(`${wall(-3, -1)}    ${wall(1, 3)}`)).toBe(true);
    // Rakelings langs het uiteinde.
    expect(drive(wall(HIT + 0.03, 4))).toBe(true); expect(drive(wall(HIT - 0.03, 4))).toBe(false);
  });
  it('springt over een lijn, en daarna pas weer als de sprong is opgeladen', () => {
    const sim = stage('duel', [[-2, 0, 0], [6, 0, Math.PI / 2]]), [me, other] = sim.state.racers; other.trail = mark(-0.4, -3) + mark(-0.4, 3);
    run(sim, 0.12); sim.step([{ ...NO_INPUT, a: true }]); expect(me.air).toBeGreaterThan(0); expect(me.charge).toBe(0);
    run(sim, 0.6); expect(me.alive).toBe(true); expect(me.x).toBeGreaterThan(0.5); expect(sim.events.map((e) => e.type)).toEqual(['jump', 'land']);
    sim.step([{ ...NO_INPUT, a: true }]); expect(me.air).toBe(0);
  });
  it('veegt met de gum alle lijnen weg', () => {
    const sim = stage('ffa', [[-2, 0, 0], [4, 0, 1.5], [-4, 4, 1], [4, -4, 0]]); sim.state.racers[1].trail = mark(1, -3) + mark(1, 3); sim.state.gum = { x: -1, y: 0 };
    run(sim, 0.8); expect(sim.state.racers[0].alive).toBe(true); expect(sim.state.racers.every((r) => count(r.trail) < 4)).toBe(true); expect(sim.events.some((e) => e.type === 'wipe' && e.seat === 0)).toBe(true);
  });
  it('telt een botsing met wie net landt voor allebei', () => {
    for (let gap = 1; gap < 3; gap += 0.09) {
      const sim = stage('duel', [[-1, 0, 0], [gap, 0, Math.PI]]), [me, other] = sim.state.racers; other.air = 0.2; me.charge = other.charge = 0;
      while (other.air > 0) sim.step([]); const ahead = other.x - me.x; if (ahead < HIT) continue;
      run(sim, 0.4); expect([me.alive, other.alive], gap.toFixed(2)).toEqual([false, false]);
    }
  });
  it('geeft punten per overleefde tegenstander, en niets voor je maat', () => {
    const wall = mark(0, -9) + mark(0, 9), start: [number, number, number][] = [[-1, 0, 0], [-4, 3, Math.PI], [-3, 0, Math.PI / 2], [-2.2, -5, Math.PI / 2]];
    const solo = stage('ffa', start); solo.state.racers[3].trail = wall; run(solo, 0.4);
    expect(solo.state.racers.map((r) => r.points)).toEqual([0, 60, 60, 60]);
    const team = stage('teams', start); team.state.racers[3].trail = wall; run(team, 0.4);
    expect(team.state.racers.map((r) => r.points)).toEqual([0, 90, 0, 90]); expect(team.state.phase).toBe('run');
  });
  it('laat bij een frontale botsing allebei verliezen', () => {
    const sim = stage('duel', [[-2, 0, 0], [2, 0, Math.PI]]); run(sim, 0.8);
    expect(sim.state.racers.map((r) => r.alive)).toEqual([false, false]); expect(sim.state.winners).toEqual([]); expect(sim.state.phase).toBe('after');
    run(sim, AFTER + 0.1); expect(sim.state.round).toBe(1); expect(sim.state.racers.every((r) => r.alive && r.trail === '')).toBe(true); expect(READY).toBeGreaterThan(0.5);
  });

  it('houdt easy-bots veel zwakker dan bots op hard', () => {
    let easy = 0, hard = 0;
    for (let seed = 1; seed <= 16; seed++) { const s = runToEnd(make('ffa', 'normal', seed, [0.17, 0.82, 0.17, 0.82])).seats; easy += s[0].score + s[2].score; hard += s[1].score + s[3].score; }
    expect(hard).toBeGreaterThan(easy * 2.2);
  });
  /** Hoe vaak de beginner als enige bovenaan eindigt tegen bots van deze moeilijkheid. */
  function wins(kind: string, difficulty: Difficulty, n: number) {
    let won = 0;
    for (let seed = 1; seed <= n; seed++) {
      const bots = TEAMS[kind][1].map((_, i) => (i ? botSkill(difficulty, seed * 7919, i) : null)), sim = make(kind, difficulty, seed, bots), hand = beginner(seed), { seats } = runToEnd(sim, () => [hand(sim)]);
      if (seats.every((s, i) => !i || s.score < seats[0].score)) won++;
    }
    return won / n;
  }
  it('laat een beginner op easy meestal winnen', () => { expect(wins('ffa', 'easy', 30)).toBeGreaterThan(0.55); expect(wins('duel', 'easy', 20)).toBeGreaterThan(0.7); }, 30_000);
  it('laat een beginner op hard bijna nooit winnen', () => { expect(wins('ffa', 'hard', 10)).toBeLessThan(0.2); }, 30_000);
});
