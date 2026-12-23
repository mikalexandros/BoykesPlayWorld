import { describe, expect, it, vi } from 'vitest';
import type { Mode } from '../src/game/minigame-rules';
import { TUNE } from '../src/minigames/lucky-spin/music';
import { BET, CONSOLATION, LuckySpinSim, RAIN, ROUNDS, THEFT, TOGETHER, type Landing } from '../src/minigames/lucky-spin/sim';
import { BETS, buildWheel, EMERALD, forRound, gap, GOLDEN, KINDS, middle, segmentAt, under, type Bet } from '../src/minigames/lucky-spin/wheel';
import { NO_INPUT, runToEnd, STEP, type PlayerInput, type SimEvent } from '../src/minigames/sim';
import { makeRandom } from '../src/core/rng';

const TEAMS: Record<Mode, number[]> = { ffa: [0, 1, 2, 3], duel: [0, 1], teams: [0, 1, 1, 0], onevsthree: [1, 0, 1, 1], coop: [0, 0, 0, 0] };
const MODES = Object.keys(TEAMS) as Mode[];
type Skill = number | null;
const make = (mode: Mode, seed: number, skill: Skill | Skill[] = 0.7, teams = TEAMS[mode]) => new LuckySpinSim({ seed, mode, teams, bots: teams.map((_, i) => (Array.isArray(skill) ? skill[i] : skill)) });
const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
const best = (sim: LuckySpinSim) => { const { seats } = sim.results(), v = seats.map((s) => s.score * 1e4 + s.tie); return v.indexOf(Math.max(...v)); };

/** Speelt één seat als mens: kiest per ronde een vak en drukt `off` seconden na het juiste moment. */
function human(sim: LuckySpinSim, seat: number, pick: (round: number) => Bet, off: () => number) {
  let fire = -1, round = -1, was = false;
  return (): PlayerInput[] => {
    const { state } = sim, p = state.seats[seat], out: PlayerInput[] = sim.config.teams.map(() => NO_INPUT);
    if (round !== state.round) { round = state.round; fire = -1; }
    const goal = BETS.indexOf(pick(round)); was = !was;
    if (was) return out;
    if (state.phase === 'bet' && state.t > 0.5 && !p.locked) out[seat] = p.bet === goal ? { ...NO_INPUT, a: true } : { ...NO_INPUT, x: Math.sign(goal - p.bet) };
    if (p.stage === 'spin') {
      if (fire < 0) fire = p.angle + Math.min(...sim.wheelOf(seat).filter((g) => g.kind === BETS[p.bet]).map((g) => { const d = gap(middle(g), under(p.angle)); return d < 0.25 ? d + 1 : d; })) + off() * p.speed;
      if (p.angle >= fire) out[seat] = { ...NO_INPUT, a: true };
    }
    return out;
  };
}
/** Speelt uit en bewaart de gebeurtenissen. */
function record(sim: LuckySpinSim, inputs: () => PlayerInput[] = () => []) {
  const log: SimEvent[] = [];
  runToEnd(sim, () => { log.push(...sim.events); sim.events.length = 0; return inputs(); });
  log.push(...sim.events);
  return log;
}

describe('het rad', () => {
  it('is precies rond, heeft de beloofde vakken en nooit twee dezelfde naast elkaar', () => {
    for (const spec of [EMERALD, GOLDEN]) for (let seed = 1; seed <= 120; seed++) {
      const w = buildWheel(spec, makeRandom(seed));
      expect(w.reduce((s, g) => s + g.size, 0)).toBeCloseTo(1, 9);
      for (const k of KINDS) expect(w.filter((g) => g.kind === k).length).toBe(spec.parts[k].count);
      w.forEach((g, i) => { const n = w[(i + 1) % w.length]; expect(n.kind).not.toBe(g.kind); expect(gap(n.at, g.at + g.size)).toBeCloseTo(0, 9); });
      const gem = w.findIndex((g) => g.kind === 'gem');
      expect([w.at(gem - 1)!.kind, w[(gem + 1) % w.length].kind]).toEqual(['blank', 'blank']);
    }
  });
  it('betaalt zeldzame vakken beter, en in de finale worden verdubbelaars verrassingen', () => {
    for (const { pay, parts } of [EMERALD, GOLDEN]) BETS.forEach((b, i) => { if (i) { expect(pay[b]).toBeGreaterThan(pay[BETS[i - 1]]); expect(parts[b].count).toBeLessThan(parts[BETS[i - 1]].count); } });
    for (const b of BETS) expect(GOLDEN.pay[b]).toBeGreaterThan(EMERALD.pay[b]);
    expect(GOLDEN.parts.blank.count).toBeGreaterThan(EMERALD.parts.blank.count);
    const last = forRound(buildWheel(EMERALD, makeRandom(4)), true);
    expect(last.some((g) => g.kind === 'double')).toBe(false); expect(last.filter((g) => g.kind === 'gift').length).toBe(4);
  });
});

describe('verloop', () => {
  it('geeft met dezelfde seed hetzelfde verloop en een staat van gewone JSON', () => {
    for (const mode of MODES) {
      const a = make(mode, 77), b = make(mode, 77);
      while (!a.done) { a.step([]); b.step([]); if (Math.round(a.time / STEP) % 240 === 0) expect(JSON.parse(JSON.stringify(a.state))).toEqual(a.state); }
      expect(b.done).toBe(true); expect(b.state).toEqual(a.state); expect(b.results()).toEqual(a.results());
    }
  });
  it('duurt in elke speelvorm en met 1 tot 4 spelers tussen 35 en 66 seconden, ook als niemand iets doet', () => {
    for (const mode of MODES) for (const skill of [0, 0.7, null]) {
      const sim = make(mode, 5, skill), { seats, success } = (runToEnd(sim), sim.results());
      expect(sim.time).toBeGreaterThan(35); expect(sim.time).toBeLessThan(66);
      for (const s of seats) { expect(Number.isInteger(s.score)).toBe(true); expect(s.score).toBeGreaterThanOrEqual(0); expect(s.score).toBeLessThanOrEqual(1000); }
      expect(success === undefined).toBe(mode !== 'coop'); expect(sim.goal() === null).toBe(mode !== 'coop');
      expect(sim.live().map((l) => l.points)).toEqual(seats.map((s) => s.score));
    }
    for (const teams of [[0], [0, 1, 2], [0, 0]]) { const sim = make(teams.length === 2 ? 'coop' : 'ffa', 9, 0.6, teams); runToEnd(sim); expect(sim.results().seats.length).toBe(teams.length); }
  });
  it('gaat meteen door als iedereen gekozen heeft', () => {
    const sim = make('duel', 3, null), ask = (a: boolean, x = 0) => sim.step([0, 1].map(() => ({ ...NO_INPUT, a, x })));
    while (sim.time < 0.5) ask(false);
    ask(false, 1); expect(sim.state.seats.map((p) => p.bet)).toEqual([2, 2]);
    for (let i = 0; i < 30; i++) ask(false, 1); expect(sim.state.seats[0].bet).toBe(2);
    ask(true); expect(sim.state.seats.every((p) => p.locked)).toBe(true);
    while (sim.state.phase === 'bet') ask(false, -1);
    expect(sim.time).toBeLessThan(BET / 4); expect(sim.state.seats[0].bet).toBe(2);
  });
});

describe('remmen', () => {
  it('laat het rad altijd precies één rondje uitlopen, op een paar graden na', () => {
    const sim = make('ffa', 21, null), press = human(sim, 0, () => 'star', () => 0), overs: number[] = [];
    runToEnd(sim, () => { const p = sim.state.seats[0]; if (p.stage === 'brake' && p.at === 0) overs.push(gap(p.mark, under(p.to))); return press(); });
    expect(overs.length).toBe(ROUNDS); for (const o of overs) expect(Math.abs(o)).toBeLessThan(5 / 360);
  });
  it('beloont op tijd drukken: wie precies remt is bijna altijd raak, ook in de finale', () => {
    let hits = 0; const n = 40;
    for (let seed = 1; seed <= n; seed++) { const sim = make('duel', seed, [null, 0.7]); runToEnd(sim, human(sim, 0, () => 'coin', () => 0)); hits += sim.state.seats[0].hits; }
    expect(hits / n / ROUNDS).toBeGreaterThan(0.97);
  });
  it('stopt nooit op een scheiding en geeft wat er onder de wijzer staat', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const sim = make('ffa', seed);
      runToEnd(sim, () => {
        if (sim.state.phase === 'show' && sim.state.t === 0) for (let i = 0; i < 4; i++) {
          const p = sim.state.seats[i], w = sim.wheelOf(i), g = w[segmentAt(w, p.angle)], off = gap(g.at, under(p.angle));
          expect(p.landing!.kind).toBe(g.kind); expect(off).toBeGreaterThan(0.003); expect(off).toBeLessThan(g.size - 0.003);
        }
        return [];
      });
    }
  });
});

describe('punten', () => {
  it('volgen bij elke stop precies uit de regels', () => {
    let doubled = 0; const gifts = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) for (const mode of ['ffa', 'onevsthree'] as const) {
      const sim = make(mode, seed), log = record(sim); let round = 0; const times = [1, 1, 1, 1];
      for (const e of log) {
        if (e.type === 'round') round = e.round as number;
        if (e.type !== 'land') continue;
        const l = e as unknown as Landing, seat = e.seat!, worth = round === ROUNDS - 1 ? 2 : 1;
        if (l.gift) gifts.add(l.gift);
        if (l.hit) { expect(Object.values(sim.payOf(seat)).map((v) => v * worth * times[seat])).toContain(l.gain); expect(l.times).toBe(times[seat]); if (times[seat] > 1) doubled++; times[seat] = 1; }
        else if (l.kind === 'double') { expect(l.gain).toBe(0); times[seat] = Math.min(4, times[seat] * 2); }
        else if (l.kind === 'blank') expect(l.gain).toBe(0);
        else if (l.gift === 'rain') expect(l.gain).toBe(RAIN * worth);
        else if (l.gift === 'thief') { expect(l.gain).toBeGreaterThan(0); expect(l.gain).toBeLessThanOrEqual(THEFT * worth); }
        else if (!l.gift) expect(l.gain).toBe(CONSOLATION * worth);
      }
    }
    expect(doubled).toBeGreaterThan(5); expect([...gifts].sort()).toEqual(['joker', 'magnet', 'rain', 'thief']);
  });
  it('geven teamgenoten die samen raak draaien een bonus, en tellen in een team op', () => {
    let seen = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const sim = make('teams', seed), log = record(sim), { seats, teams } = sim.results();
      expect(teams).toEqual([seats[0].score + seats[3].score, seats[1].score + seats[2].score]);
      for (const e of log) if (e.type === 'together') { seen++; expect((e.seats as number[]).length).toBe(2); expect([TOGETHER.teams, TOGETHER.teams * 2]).toContain(e.gain); }
    }
    expect(seen).toBeGreaterThan(5);
  });
});

describe('balans met bots van 0,7', () => {
  const N = 200, play = (mode: Mode, skill: Skill | Skill[] = 0.7, n = N, from = 1) => Array.from({ length: n }, (_, i) => { const s = make(mode, from + i * 7919, skill); runToEnd(s); return s; });
  it('heeft geen voorkeur voor een plek en geeft een mooie spreiding', () => {
    const games = play('ffa', 0.7, 300), wins = [0, 0, 0, 0], scores = games.flatMap((g) => g.results().seats.map((s) => s.score)).sort((a, b) => a - b);
    for (const g of games) wins[best(g)]++;
    for (const w of wins) { expect(w / games.length).toBeGreaterThan(0.18); expect(w / games.length).toBeLessThan(0.32); }
    expect(mean(scores)).toBeGreaterThan(380); expect(mean(scores)).toBeLessThan(620);
    expect(scores[Math.floor(scores.length * 0.8)] - scores[Math.floor(scores.length * 0.2)]).toBeGreaterThan(220);
    expect(scores.filter((s) => s === 1000).length / scores.length).toBeLessThan(0.08);
    // Echte gelijke standen komen bijna niet voor.
    expect(games.filter((g) => { const v = g.results().seats.map((s) => `${s.score}|${s.tie}`); return new Set(v).size < 4; }).length).toBe(0);
  });
  it('laat betere bots duidelijk vaker winnen', () => {
    const games = play('ffa', [0.4, 0.95, 0.6, 0.8], 130), avg = [0, 1, 2, 3].map((i) => mean(games.map((g) => g.results().seats[i].score)));
    expect(avg[1]).toBeGreaterThan(avg[0] + 110); expect(avg[3]).toBeGreaterThan(avg[2]); expect(avg[2]).toBeGreaterThan(avg[0]);
  });
  it('geeft de uitdager en het trio ongeveer evenveel kans', () => {
    const won = play('onevsthree').filter((g) => { const v = g.results().seats.map((s) => s.score); return v[1] > (v[0] + v[2] + v[3]) / 3; }).length / N;
    expect(won).toBeGreaterThan(0.4); expect(won).toBeLessThan(0.65);
  });
  it('laat samenwerken vaker lukken dan mislukken, met 2, 3 en 4 spelers', () => {
    for (const n of [2, 3, 4]) {
      const ok = mean(Array.from({ length: 100 }, (_, i) => { const s = make('coop', 11 + i * 104729, 0.7, Array(n).fill(0)); runToEnd(s); return +s.results().success!; }));
      expect(ok).toBeGreaterThan(0.45); expect(ok).toBeLessThan(0.8);
    }
  });
  it('maakt elke inzet ongeveer evenveel waard voor een gemiddelde speler; precies remmen loont vooral bij zeldzame vakken', () => {
    const value = (b: Bet, spread: number, n: number) => mean(Array.from({ length: n }, (_, i) => {
      const s = make('duel', 3 + i * 6007, [null, 0.7]), r = makeRandom(i + 1), gauss = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.2832 * r());
      runToEnd(s, human(s, 0, () => b, () => gauss() * spread)); return s.results().seats[0].score;
    }));
    const usual = BETS.map((b) => value(b, 0.055, 90)), middling = mean(usual);
    for (const v of usual) { expect(v).toBeGreaterThan(middling * 0.8); expect(v).toBeLessThan(middling * 1.2); }
    expect(value('crown', 0.02, 60) - value('coin', 0.02, 60)).toBeGreaterThan(60);
  });
  it('laat een mens met gewone timing vaker winnen dan een gemiddelde bot', () => {
    const picks: Bet[] = ['crown', 'star', 'clover', 'clover'];
    let won = 0; const n = 150;
    for (let i = 0; i < n; i++) {
      const s = make('ffa', 17 + i * 4099, [null, 0.6, 0.7, 0.8]), r = makeRandom(i + 5), gauss = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.2832 * r());
      runToEnd(s, human(s, 0, (k) => picks[k], () => gauss() * 0.04)); won += +(best(s) === 0);
    }
    expect(won / n).toBeGreaterThan(0.26); expect(won / n).toBeLessThan(0.6);
  });
});

it('heeft muziek die klopt', async () => {
  // De synthesizer leest de instellingen van de browser; die is er hier niet.
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  const { parseTrack } = await import('../src/minigames/synth');
  for (const t of TUNE.tracks) expect(64 % parseTrack(t).length, t.voice).toBe(0);
  expect(TUNE.swing).toBeGreaterThanOrEqual(0.2);
});
