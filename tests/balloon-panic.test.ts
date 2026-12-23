import { describe, expect, it, vi } from 'vitest';
import { rankMinigame, type MiniResult, type Mode } from '../src/game/minigame-rules';
import { BAND, TUNE } from '../src/minigames/balloon-panic/music';
import { BalloonPanicSim, PUMP_TIME, ROUNDS, ZONES } from '../src/minigames/balloon-panic/sim';
import { NO_INPUT, runToEnd, STEP, type PlayerInput } from '../src/minigames/sim';
import { parseTrack } from '../src/minigames/synth';

// Het deuntje hangt aan de geluidsinstellingen, en die kijken naar het scherm.
vi.hoisted(() => { vi.stubGlobal('matchMedia', () => ({ matches: false })); });

const TEAMS: Record<Mode, number[]> = { ffa: [0, 1, 2, 3], duel: [0, 1], teams: [0, 1, 0, 1], onevsthree: [0, 1, 1, 1], coop: [0, 0, 0, 0] };
const MODES = Object.keys(TEAMS) as Mode[];
const make = (mode: Mode, seed = 1, bots: (number | null)[] = TEAMS[mode].map(() => 0.7), teams = TEAMS[mode]) => new BalloonPanicSim({ seed, mode, teams, bots });
const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;
const winner = (mode: Mode, result: MiniResult) => rankMinigame({ game: 'balloon-panic', mode, teams: TEAMS[mode], players: TEAMS[mode].map((_, i) => i), host: 0, prize: 'steps', seed: 1 }, result).winner;
const many = (mode: Mode, n: number, bots?: (number | null)[], play?: (i: number) => (sim: BalloonPanicSim) => PlayerInput[]) => Array.from({ length: n }, (_, i) => { const sim = make(mode, i * 7919 + 3, bots), f = play?.(i); return { sim, result: runToEnd(sim, f && ((s) => f(s as BalloonPanicSim))) }; });

/** Pompt op stoel 0 zodra de wijzer op `at` staat (in tellen vanaf het midden) en stopt na `stop` pompen. */
const pumper = (at: number, stop = Infinity) => { let last = -1; return (sim: BalloonPanicSim): PlayerInput[] => {
  const s = sim.state, b = s.balloons[0], sweep = sim.sweep();
  if (s.phase !== 'pump' || b.status !== 'open') return [];
  if (b.pumps >= stop) return [{ ...NO_INPUT, b: true }];
  if (sweep === last || s.beat < sweep + at) return [];
  last = sweep; if (s.beat > sweep + at + 0.05) return []; // De eerste slinger van een ballon kan al voorbij zijn
  return [{ ...NO_INPUT, a: true }];
}; };
/** Zet het breekpunt vast, zodat een test precies weet wat er gebeurt. */
const rig = (sim: BalloonPanicSim, limit: number) => { for (const b of sim.state.balloons) Object.assign(b, { limit, hints: [limit * 0.5, limit * 0.8] }); return sim; };

describe('Balloon Panic', () => {
  it('speelt met dezelfde worp precies hetzelfde potje', () => {
    for (const mode of MODES) {
      const a = make(mode, 42), b = make(mode, 42);
      expect(runToEnd(a)).toEqual(runToEnd(b)); expect(a.state).toEqual(b.state); expect(a.time).toBe(b.time);
    }
    expect(runToEnd(make('ffa', 1))).not.toEqual(runToEnd(make('ffa', 2)));
  });

  it('houdt een kale spelstand bij die als tekst bewaard kan worden', () => {
    const sim = make('onevsthree', 5);
    for (let i = 0; i < 9; i++) { for (let k = 0; k < 480 && !sim.done; k++) sim.step([]); expect(JSON.parse(JSON.stringify(sim.state))).toEqual(sim.state); }
  });

  it('is in elke samenstelling op tijd klaar met geldige punten', () => {
    const cases: [Mode, number[], (number | null)[]][] = [...MODES.map((m): [Mode, number[], (number | null)[]] => [m, TEAMS[m], TEAMS[m].map(() => 0.7)]), ['ffa', [0], [0.7]], ['ffa', [0, 1, 2], [0.2, 0.5, 1]], ['ffa', TEAMS.ffa, [null, null, null, null]], ['coop', [0, 0], [null, 0.7]], ['duel', [0, 1], [null, null]]];
    for (const [mode, teams, bots] of cases) for (const seed of [1, 2, 3]) {
      const sim = make(mode, seed, bots, teams), r = runToEnd(sim);
      expect(sim.done).toBe(true); expect(sim.time).toBeGreaterThan(20); expect(sim.time).toBeLessThan(60);
      expect(r.seats).toHaveLength(teams.length);
      for (const s of r.seats) { expect(Number.isInteger(s.score)).toBe(true); expect(s.score).toBeGreaterThanOrEqual(0); expect(s.score).toBeLessThanOrEqual(1000); }
      expect(sim.live().map((l) => l.points)).toEqual(r.seats.map((s) => s.score));
      expect(r.success === undefined).toBe(mode !== 'coop'); expect(sim.goal() === null).toBe(mode !== 'coop');
      expect(sim.state.banked.every((l) => l.length === ROUNDS)).toBe(true);
    }
  });

  it('is spannend en eerlijk voor vier gewone bots', () => {
    const runs = many('ffa', 160), all = runs.flatMap((r) => r.result.seats.map((s) => s.score)), m = mean(all);
    expect(m).toBeGreaterThan(380); expect(m).toBeLessThan(620);
    expect(Math.sqrt(mean(all.map((v) => (v - m) ** 2)))).toBeGreaterThan(80);
    for (const seat of [0, 1, 2, 3]) expect(Math.abs(mean(runs.map((r) => r.result.seats[seat].score)) - m)).toBeLessThan(45);
    const burst = runs.flatMap((r) => r.sim.state.banked.flat()).filter((v) => !v).length / (all.length * ROUNDS);
    expect(burst).toBeGreaterThan(0.08); expect(burst).toBeLessThan(0.3);
    expect(Math.max(...runs.map((r) => r.sim.time))).toBeLessThan(60);
    expect(runs.filter((r) => new Set(r.result.seats.map((s) => `${s.score}/${s.tie}`)).size < 4)).toHaveLength(0);
  });

  it('beloont handigheid', () => {
    const runs = many('ffa', 90, [0.5, 0.6, 0.8, 0.9]), score = [0, 1, 2, 3].map((i) => mean(runs.map((r) => r.result.seats[i].score)));
    expect(score[0]).toBeLessThan(score[2]); expect(score[1]).toBeLessThan(score[3]); expect(score[3] - score[0]).toBeGreaterThan(110);
  });

  it('geeft de uitdager en het trio ongeveer evenveel kans', () => {
    const share = mean(many('onevsthree', 160).map((r) => Number(winner('onevsthree', r.result) === 0)));
    expect(share).toBeGreaterThan(0.35); expect(share).toBeLessThan(0.65);
  });

  it('is samen te halen, maar niet vanzelf', () => {
    const runs = many('coop', 120), share = mean(runs.map((r) => Number(r.result.success)));
    expect(share).toBeGreaterThan(0.45); expect(share).toBeLessThan(0.8);
    for (const { sim, result } of runs.slice(0, 20)) expect(result.success).toBe(sim.goal()!.value >= sim.goal()!.target);
  });

  it('laat een mens met goed gevoel voor ritme vaak winnen, en altijd-maar-doorpompen niet', () => {
    // Gemiddeld 36 ms ernaast, en stoppen zodra het kraakt.
    const player = (i: number) => {
      let sweep = -1, press = Infinity, r = i * 7 + 11; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647;
      return (sim: BalloonPanicSim): PlayerInput[] => {
        const s = sim.state, b = s.balloons[0]; if (s.phase !== 'pump' || b.status !== 'open') return [];
        if (b.stage === 2) return [{ ...NO_INPUT, b: true }];
        if (sim.sweep() !== sweep) { sweep = sim.sweep(); press = sweep + ((rnd() + rnd() + rnd() + rnd() - 2) * 0.0624 + 0.02) * sim.tempo(); }
        if (s.beat < press) return []; press = Infinity; return [{ ...NO_INPUT, a: true }];
      };
    };
    const good = many('ffa', 90, [null, 0.7, 0.7, 0.7], player), wins = mean(good.map((r) => Number(winner('ffa', r.result) === 0)));
    expect(wins).toBeGreaterThan(0.4); expect(wins).toBeLessThan(0.85);
    const greedy = many('ffa', 40, [null, 0.7, 0.7, 0.7], () => pumper(0));
    expect(mean(greedy.map((r) => r.result.seats[0].score))).toBeLessThan(mean(good.map((r) => r.result.seats[0].score)) * 0.6);
  });

  it('geeft in het geel meer lucht en minder spanning dan daarbuiten', () => {
    const after = (at: number) => { const sim = rig(make('ffa', 9, [null, null, null, null]), 99), play = pumper(at); while (!sim.state.balloons[0].pumps) sim.step(play(sim)); return sim.state.balloons[0]; };
    const perfect = after(0.02), good = after(0.16), miss = after(0.4);
    expect(perfect.size).toBeGreaterThan(good.size); expect(good.size).toBeGreaterThan(miss.size * 2);
    expect(perfect.strain).toBeLessThan(good.strain); expect(good.strain).toBeLessThan(miss.strain);
  });

  it('telt een pomp per slinger en laat een reeks steeds harder groeien', () => {
    const sim = rig(make('ffa', 9, [null, null, null, null]), 99), beats: number[] = [], gain: number[] = [];
    for (let on = false; sim.state.round === 0 && sim.state.phase !== 'show';) { on = !on; sim.step([{ ...NO_INPUT, a: on && sim.state.beat % 1 < 0.1 }]); for (const e of sim.events.splice(0)) if (e.type === 'pump') { beats.push(sim.sweep()); gain.push(e.gain as number); } }
    expect(new Set(beats).size).toBe(beats.length); expect(gain.length).toBeGreaterThan(10);
    expect(gain[5]).toBeGreaterThan(gain[0] * 1.35);
  });

  it('bewaart de lucht bij stoppen en bij tijd, en geeft niks na een knal', () => {
    const stop = rig(make('ffa', 3, [null, null, null, null]), 99); let play = pumper(0, 4);
    while (stop.state.balloons[0].status === 'open') stop.step(play(stop));
    const kept = Math.round(stop.state.balloons[0].size); expect(stop.state.banked[0]).toEqual([kept]); expect(kept).toBeGreaterThan(40);
    const late = rig(make('ffa', 3, [null, null, null, null]), 99); play = pumper(0); const events: string[] = [];
    while (late.state.phase !== 'show') { late.step(play(late)); events.push(...late.events.splice(0).filter((e) => e.type === 'bank' && e.late).map((e) => e.type)); }
    expect(events).toHaveLength(4); expect(late.state.banked[0][0]).toBeGreaterThan(200);
    const bang = rig(make('ffa', 3, [null, null, null, null]), 5); play = pumper(0);
    while (bang.state.balloons[0].status === 'open') bang.step(play(bang));
    expect(bang.state.balloons[0].status).toBe('burst'); expect(bang.state.banked[0]).toEqual([0]); expect(bang.state.effort[0]).toBeGreaterThan(40);
  });

  it('haalt met drie prachtige ballonnen bijna duizend punten', () => {
    const sim = make('ffa', 4, [null, null, null, null]), play = pumper(0.02);
    while (!sim.done) { for (const b of sim.state.balloons) Object.assign(b, { limit: 99, hints: [7, 12] }); sim.step(play(sim)); }
    expect(sim.results().seats[0].score).toBeGreaterThan(900);
  });

  it('waarschuwt altijd voor de knal, maar verraadt het moment niet', () => {
    const room: number[] = [];
    for (let seed = 0; seed < 60; seed++) { const b = make('ffa', seed).state.balloons[0]; expect(b.hints[0]).toBeLessThan(b.hints[1]); expect(b.hints[1]).toBeLessThan(b.limit); room.push(b.limit - b.hints[1]); }
    expect(Math.min(...room)).toBeLessThan(1.6); expect(Math.max(...room)).toBeGreaterThan(5);
  });

  it('geeft de uitdager een reuzenballon met een kleinere zone', () => {
    const sim = make('onevsthree'); expect([0, 1, 2, 3].map((i) => sim.giant(i))).toEqual([true, false, false, false]);
    expect(sim.zones(0)).toEqual(ZONES.giant); expect(ZONES.giant.perfect).toBeLessThan(ZONES.normal.perfect);
    expect(make('teams').giant(0)).toBe(false);
  });

  it('telt bij teams de lucht van beide spelers op', () => {
    const r = runToEnd(make('teams', 6)); expect(r.teams).toEqual([r.seats[0].score + r.seats[2].score, r.seats[1].score + r.seats[3].score]);
  });

  it('laat de klok alleen lopen tijdens het pompen en begint op een vaste tel', () => {
    const sim = make('ffa'); expect(sim.clock()).toBeNull(); expect(sim.marker()).toBeCloseTo(1);
    while (sim.state.phase === 'ready') sim.step([]);
    expect(sim.clock()).toBeGreaterThan(PUMP_TIME - STEP * 2); expect(sim.label()).toBe('Ballon 1 van 3');
  });

  it('heeft muziek die klopt en in de maat blijft', () => {
    for (const t of [...TUNE.tracks, ...Object.values(BAND).map((b) => ({ ...b, voice: 'pluck' as const }))]) { const n = parseTrack(t).length; expect(128 % n).toBe(0); }
  });
});
