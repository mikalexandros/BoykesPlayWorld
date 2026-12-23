import { describe, expect, it, vi } from 'vitest';
import { rankMinigame, type Mode } from '../src/game/minigame-rules';
import { balancePanic } from '../src/minigames/balance-panic/meta';
import { BalancePanicSim, FINALE, LIMIT, SHIFT, size } from '../src/minigames/balance-panic/sim';
import { TUNE } from '../src/minigames/balance-panic/tune';
import { NO_INPUT, runToEnd, STEP, type PlayerInput } from '../src/minigames/sim';
import { parseTrack } from '../src/minigames/synth';

// De notatie van muziek zit in de synthesizer, en die kijkt bij het laden al naar het scherm.
vi.hoisted(() => { vi.stubGlobal('matchMedia', () => ({ matches: false })); });

const TEAMS: Record<Mode, number[]> = { ffa: [0, 1, 2, 3], duel: [0, 1], teams: [0, 1, 1, 0], onevsthree: [0, 1, 1, 1], coop: [0, 0, 0, 0] }, MODES = Object.keys(TEAMS) as Mode[];
const make = (mode: Mode, seed: number, bots: (number | null)[] = TEAMS[mode].map(() => 0.7), teams = TEAMS[mode]) => new BalancePanicSim({ seed: seed * 7919, mode, teams, bots });
const play = (mode: Mode, seed: number, bots?: (number | null)[], teams?: number[]) => { const sim = make(mode, seed, bots, teams), result = runToEnd(sim, () => [], LIMIT + 1); return { sim, result }; };
const many = (mode: Mode, n: number, bots?: (number | null)[], teams?: number[]) => Array.from({ length: n }, (_, i) => play(mode, i + 1, bots, teams));
const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
const stick = (x: number, y: number): PlayerInput => ({ x, y, a: false, b: false });
const run = (sim: BalancePanicSim, seconds: number, input: () => PlayerInput[]) => { for (let t = 0; t < seconds && !sim.done; t += STEP) sim.step(input()); };

const ffa = many('ffa', 50);

describe('simulatie', () => {
  it('geeft met dezelfde seed en invoer precies hetzelfde verloop', () => {
    for (const mode of MODES) {
      const a = play(mode, 5), b = play(mode, 5);
      expect(a.sim.state).toEqual(b.sim.state); expect(a.sim.events).toEqual(b.sim.events); expect(a.result).toEqual(b.result);
      expect(play(mode, 6).sim.state).not.toEqual(a.sim.state);
    }
  });
  it('heeft een staat van gewone JSON, op elk moment', () => {
    for (const mode of MODES) { const sim = make(mode, 3, TEAMS[mode].map((_, i) => (i ? 0.7 : null))); for (let k = 0; k < 12; k++) { run(sim, 2.5, () => [k % 2 ? stick(0.6, -0.8) : NO_INPUT]); expect(JSON.parse(JSON.stringify(sim.state))).toEqual(sim.state); } }
  });
  it('eindigt in elke speelvorm en met elk aantal spelers op tijd, met punten van 0 tot 1000', () => {
    const casts: [Mode, number[]][] = [...MODES.map((m): [Mode, number[]] => [m, TEAMS[m]]), ['ffa', [0, 1, 2]], ['coop', [0, 0]], ['coop', [0, 0, 0]], ['coop', [0]], ['ffa', [0]]];
    for (const [mode, teams] of casts) for (const { sim, result } of many(mode, 6, teams.map(() => 0.6), teams)) {
      expect(sim.time).toBeLessThanOrEqual((mode === 'coop' || mode === 'onevsthree' ? SHIFT : LIMIT) + 0.1);
      expect(result.seats).toHaveLength(teams.length);
      for (const s of [...result.seats.map((v) => v.score), ...(result.teams ?? [])]) { expect(Number.isInteger(s)).toBe(true); expect(s).toBeGreaterThanOrEqual(0); expect(s).toBeLessThanOrEqual(1000); }
      sim.live().forEach((l, i) => expect(l.points).toBe(result.seats[i].score));
    }
  });
});

describe('regels', () => {
  it('geeft de laatste die blijft staan altijd de meeste punten, en verder op volgorde van vallen', () => {
    for (const { sim, result } of ffa) {
      const order = sim.state.people.map((p, i) => ({ i, out: p!.out ?? Infinity })).sort((a, b) => b.out - a.out).map((p) => p.i), scores = order.map((i) => result.seats[i].score);
      expect(scores).toEqual([...scores].sort((a, b) => b - a)); expect(scores[0]).toBeGreaterThan(scores[1]); expect(sim.state.people.filter((p) => p!.out === null).length).toBeLessThanOrEqual(1);
    }
  });
  it('laat wie niets doet vallen, maar niet meteen', () => {
    const falls = Array.from({ length: 12 }, (_, i) => { const sim = make('ffa', i + 1, [null, 0.7, 0.7, 0.7]); runToEnd(sim, () => []); return sim.state.people[0]!.out ?? sim.time; });
    expect(Math.min(...falls)).toBeGreaterThan(3); expect(mean(falls)).toBeLessThan(20);
  });
  it('kondigt elke omslag en elke bal ruim van tevoren aan', () => {
    const sim = make('ffa', 4); let warned = -1, turns = 0; const thrown = new Map<unknown, number>();
    while (!sim.done) {
      sim.step([]);
      for (const e of sim.events.splice(0)) {
        if (e.type === 'warn') warned = sim.time;
        if (e.type === 'turn') { turns++; expect(sim.time - warned).toBeGreaterThan(0.85); }
        if (e.type === 'throw') thrown.set(e.id, sim.time);
        if (e.type === 'land') expect(sim.time - thrown.get(e.id)!).toBeGreaterThan(1.3);
      }
    }
    expect(turns).toBeGreaterThan(5); expect(thrown.size).toBeGreaterThan(4);
  });
  it('kantelt steeds steiler, tot het in de finale niet meer te houden is', () => {
    const sim = make('ffa', 2), steep = [2, 10, 20, FINALE, LIMIT - 5].map((t) => { sim.time = t; return sim.reach() * 180 / Math.PI; });
    expect(steep).toEqual([...steep].sort((a, b) => a - b)); expect(steep[0]).toBeLessThan(7); expect(steep[3]).toBeGreaterThan(18); expect(steep[4]).toBeGreaterThan(30);
  });
  it('laat bij 1 tegen 3 de uitdager de plaat sturen, en telt alleen iedereen eraf als winst', () => {
    const sim = make('onevsthree', 1, [null, 0.7, 0.7, 0.7]); run(sim, 2, () => [stick(1, 0)]);
    expect(sim.state.people[0]).toBeNull(); expect(sim.state.tilt.x).toBeGreaterThan(0.05); expect(Math.abs(sim.state.tilt.y)).toBeLessThan(0.01);
    run(sim, 2, () => [stick(0, 1)]); expect(sim.state.tilt.y).toBeGreaterThan(0.05);
    for (const { sim: s, result } of many('onevsthree', 12)) { const [c, t] = result.teams!; expect(c > t).toBe(s.standing().length === 0); }
  });
  it('laat bij samenwerken het gewicht meetellen en staat één val toe', () => {
    const lean = (x: number) => { const sim = make('coop', 1, [null, null, null, null]); sim.state.turn = 99; for (const p of sim.state.people) Object.assign(p!, { x, y: 0 }); run(sim, 0.8, () => [0, 1, 2, 3].map(() => NO_INPUT)); return sim.state.tilt.x; };
    expect(lean(3)).toBeGreaterThan(0.05); expect(lean(-3)).toBeLessThan(-0.05);
    for (const { sim, result } of many('coop', 12)) { expect(result.success).toBe(sim.fallen() <= 1); expect(sim.goal()!.value >= sim.goal()!.target).toBe(result.success); }
  });
  it('laat bij teams het team winnen dat het langst iemand op de plaat heeft', () => {
    for (const { sim, result } of many('teams', 12)) {
      const last = [0, 1].map((t) => Math.max(...sim.members(t).map((i) => sim.state.people[i]!.out ?? Infinity)));
      expect(result.teams![0] > result.teams![1]).toBe(last[0] > last[1]);
      expect(rankMinigame({ game: 'balance-panic', mode: 'teams', players: [0, 1, 2, 3], teams: TEAMS.teams, host: 0, prize: 'steps', seed: 1 }, result).winner).toBe(last[0] > last[1] ? 0 : 1);
    }
  });
});

describe('besturing', () => {
  it('reageert meteen: binnen een kwart seconde meer dan de helft van de topsnelheid', () => {
    const sim = make('ffa', 1, [null, null, null, null]), p = sim.state.people[0]!; run(sim, 0.25, () => [stick(1, 0)]);
    expect(p.vx).toBeGreaterThan(2.6); run(sim, 0.5, () => [stick(-1, 0)]); expect(p.vx).toBeLessThan(-2.4);
  });
  it('is te winnen voor een gewone speler met acht richtingen en een kwart seconde reactietijd', () => {
    let wins = 0; const mine: number[] = [], theirs: number[] = [], N = 40;
    for (let seed = 1; seed <= N; seed++) {
      const seat = seed % 4, sim = make('ffa', seed + 100, [0, 1, 2, 3].map((i) => (i === seat ? null : 0.7))), past: { x: number; y: number }[] = []; let hold = NO_INPUT, wait = 0;
      const result = runToEnd(sim, () => {
        const { tilt, next, turn, people } = sim.state, p = people[seat]!; past.push({ ...tilt }); wait -= STEP;
        if (wait <= 0) {
          wait = 0.1; const seen = past[Math.max(0, past.length - 31)], t = next && turn < 0.6 ? next : seen, k = Math.min(2.6, size(t) * 11) / (size(t) || 1), dx = -t.x * k - p.x - seen.x * 5, dy = -t.y * k - p.y - seen.y * 5, a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * Math.PI / 4;
          hold = Math.hypot(dx, dy) < 0.35 ? NO_INPUT : stick(Math.cos(a), Math.sin(a));
        }
        return [0, 1, 2, 3].map((i) => (i === seat ? hold : NO_INPUT));
      });
      const scores = result.seats.map((s) => s.score); wins += +(scores[seat] === Math.max(...scores)); mine.push(scores[seat]); theirs.push(...scores.filter((_, i) => i !== seat));
    }
    expect(wins / N).toBeGreaterThan(0.3); expect(wins / N).toBeLessThan(0.85); expect(mean(mine)).toBeGreaterThan(mean(theirs));
  });
});

describe('balans', () => {
  it('duurt meestal een halve tot driekwart minuut, met een duidelijke spreiding in punten', () => {
    const times = ffa.map((g) => g.sim.time), scores = ffa.flatMap((g) => g.result.seats.map((s) => s.score));
    expect(mean(times)).toBeGreaterThan(33); expect(mean(times)).toBeLessThan(45); expect(Math.min(...times)).toBeGreaterThan(20);
    expect(mean(scores)).toBeGreaterThan(450); expect(mean(scores)).toBeLessThan(720); expect(Math.sqrt(mean(scores.map((s) => (s - mean(scores)) ** 2)))).toBeGreaterThan(150);
  });
  it('bevoordeelt geen plek', () => {
    const per = [0, 1, 2, 3].map((i) => mean(ffa.map((g) => g.result.seats[i].score))); expect(Math.max(...per) - Math.min(...per)).toBeLessThan(110);
  });
  it('beloont betere bots', () => {
    const games = many('ffa', 24, [0.9, 0.5, 0.9, 0.5]), of = (k: number) => mean(games.flatMap((g) => [g.result.seats[k].score, g.result.seats[k + 2].score])); expect(of(0) - of(1)).toBeGreaterThan(80);
  });
  it('geeft de uitdager 35 tot 65 procent kans', () => {
    const rate = mean(many('onevsthree', 80).map((g) => +(g.result.teams![0] > g.result.teams![1]))); expect(rate).toBeGreaterThan(0.35); expect(rate).toBeLessThan(0.65);
  });
  it('laat samenwerken 45 tot 80 procent van de keren lukken', () => {
    const rate = mean(many('coop', 70).map((g) => +g.result.success!)); expect(rate).toBeGreaterThan(0.45); expect(rate).toBeLessThan(0.8);
  });
});

describe('muziek en tekst', () => {
  it('heeft een galop waarvan alle sporen gelijk lopen', () => {
    const lengths = TUNE.tracks.map((t) => parseTrack(t).length), whole = Math.max(...lengths); expect(whole).toBe(256);
    for (const n of lengths) { expect(whole % n).toBe(0); expect(n % 16).toBe(0); }
  });
  it('legt elke speelvorm uit', () => { for (const m of MODES) expect(balancePanic.modes[m].length).toBeGreaterThan(15); expect(balancePanic.how.length).toBeLessThanOrEqual(3); });
});
