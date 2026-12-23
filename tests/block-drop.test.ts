import { describe, expect, it, vi } from 'vitest';
import type { Mode } from '../src/game/minigame-rules';
import { NO_INPUT, runToEnd, STEP, type PlayerInput } from '../src/minigames/sim';
import { CALM, RUSH } from '../src/minigames/block-drop/music';
import { balance, BASE, bend, FALL, PATIENCE, PLAY, swingX, topX, type Storey } from '../src/minigames/block-drop/rules';
import { BlockDropSim, FLAG } from '../src/minigames/block-drop/sim';

const TEAMS: Record<Mode, number[]> = { ffa: [0, 1, 2, 3], duel: [0, 1], teams: [0, 1, 1, 0], onevsthree: [0, 1, 1, 1], coop: [0, 0, 0, 0] };
const MODES = Object.keys(TEAMS) as Mode[];
const make = (mode: Mode, seed: number, skill: number | null | (number | null)[] = 0.7, teams = TEAMS[mode]) => new BlockDropSim({ seed: seed * 7919, mode, teams, bots: Array.isArray(skill) ? skill : teams.map(() => skill) });
const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
const storey = (x: number, w = BASE): Storey => ({ x, w, kind: 0, by: 0, q: 1, perfect: false });
const A: PlayerInput = { ...NO_INPUT, a: true };
/** Speelt plek 0 met één knop, zoals een mens: drukt zodra `press` waar is. */
const play = (sim: BlockDropSim, press: () => boolean) => runToEnd(sim, () => [press() ? A : NO_INPUT]);
const over = (sim: BlockDropSim, ahead: number) => { const t = sim.state.towers[0], c = t.crane; return c.stage === 'swing' ? swingX(c, c.t + ahead) - topX(t, t.sway + 2.3 * (ahead + FALL)) : NaN; };
const solo = (seed: number) => make('ffa', seed, null, [0]);
const step = (sim: BlockDropSim, input: PlayerInput, seconds: number) => { for (let i = 0; i < Math.round(seconds / STEP); i++) sim.step([input]); };

describe('balans van een toren', () => {
  it('houdt een rechte toren in evenwicht en kiept zodra het zwaartepunt naast de steun ligt', () => {
    expect(balance([storey(0), storey(0), storey(0)])).toMatchObject({ margin: 1, fall: -1 });
    expect(balance([storey(BASE * 0.3)]).margin).toBeGreaterThan(0);
    const steps = [0, 1, 2, 3, 4, 5].map((i) => storey(i * BASE * 0.3)), b = balance(steps);
    expect(b.fall).toBeGreaterThan(0); expect(b.side).toBe(1);
  });
  it('geeft minder speling naarmate een blok schever ligt, en wijst de zwakste verdieping aan', () => {
    const m = [0.05, 0.15, 0.3].map((f) => balance([storey(0), storey(BASE * f)]).margin);
    expect(m[0]).toBeGreaterThan(m[1]); expect(m[1]).toBeGreaterThan(m[2]);
    expect(balance([storey(0), storey(0), storey(BASE * 0.4)]).weak).toBe(2);
  });
  it('kan door een tegenwicht aan de andere kant weer steviger worden', () => {
    const off = [storey(0), storey(BASE * 0.3), storey(BASE * 0.3)];
    expect(balance([...off, storey(0)]).margin).toBeGreaterThan(balance([...off, storey(BASE * 0.5)]).margin);
  });
});

describe('Block Drop', () => {
  it('verloopt bij dezelfde seed en invoer precies gelijk, met een toestand van gewone JSON', () => {
    for (const mode of MODES) {
      const a = make(mode, 5), b = make(mode, 5);
      while (!a.done) { a.step([]); b.step([]); if (Math.round(a.time / STEP) % 400 === 0) expect(JSON.parse(JSON.stringify(a.state))).toEqual(a.state); }
      expect(b.state).toEqual(a.state); expect(b.results()).toEqual(a.results()); expect(b.events).toEqual(a.events);
    }
  });
  it('is in elke speelvorm en met elk aantal spelers op tijd klaar, met geldige punten', () => {
    for (const mode of MODES) for (let seed = 1; seed <= 6; seed++) {
      const sim = make(mode, seed, seed % 2 ? 0.6 : null), r = runToEnd(sim, undefined, 60), live = sim.live();
      expect(sim.time).toBeLessThan(PLAY + 2); expect(r.seats).toHaveLength(TEAMS[mode].length); expect(r.success !== undefined).toBe(mode === 'coop'); expect(sim.goal() !== null).toBe(mode === 'coop');
      r.seats.forEach((s, i) => { expect(Number.isInteger(s.score)).toBe(true); expect(s.score).toBeGreaterThanOrEqual(0); expect(s.score).toBeLessThanOrEqual(1000); expect(live[i].points).toBe(s.score); });
      expect(!!r.teams).toBe(mode === 'teams' || mode === 'onevsthree');
      // De punten van de leden tellen op tot die van hun team.
      r.teams?.forEach((total, team) => expect(sim.members(team).reduce((n, i) => n + r.seats[i].score, 0)).toBe(total));
    }
    for (let n = 1; n <= 4; n++) for (const mode of ['ffa', 'coop'] as const) expect(runToEnd(make(mode, n, 0.7, Array.from({ length: n }, (_, i) => (mode === 'coop' ? 0 : i)))).seats).toHaveLength(n);
  });
  it('geeft elke toren dezelfde blokken, met duidelijk verschillende breedtes', () => {
    const { plan } = make('ffa', 3), widths = plan.map((b) => b.w / BASE);
    expect(Math.min(...widths)).toBeGreaterThanOrEqual(0.64); expect(Math.max(...widths)).toBeLessThanOrEqual(1.26); expect(Math.max(...widths) - Math.min(...widths)).toBeGreaterThan(0.4);
    const sim = make('ffa', 3); runToEnd(sim);
    for (const t of sim.state.towers) expect(t.used).toBeGreaterThan(8);
  });
  it('klikt een goed getimed blok recht en geeft een reeks', () => {
    const sim = solo(4); play(sim, () => Math.abs(over(sim, 0)) < 0.045);
    const lands = sim.events.filter((e) => e.type === 'land'), perfect = lands.filter((e) => e.perfect);
    expect(perfect.length / lands.length).toBeGreaterThan(0.9); expect(sim.state.towers[0].streak).toBeGreaterThan(5);
    expect(sim.state.towers[0].storeys.every((s) => !s.perfect || Math.abs(s.x) < BASE)).toBe(true);
    expect(sim.results().seats[0].score).toBeGreaterThan(850);
    // Alles recht: dan staat de toren vrijwel stil.
    expect(Math.abs(bend(sim.state.towers[0], sim.state.towers[0].storeys.length))).toBeLessThan(0.15);
  });
  it('verliest een blok dat naast de toren valt, en een toren die te scheef wordt', () => {
    const miss = solo(2); while (miss.state.towers[0].crane.stage !== 'swing') miss.step([NO_INPUT]);
    // Alleen de begane grond is zo breed dat je er bijna niet naast gooit; zet er eerst een smal blok op.
    miss.state.towers[0].storeys.push(storey(-1, 1.6)); miss.step([NO_INPUT]); miss.step([A]); step(miss, NO_INPUT, 0.8);
    expect(miss.events.filter((e) => ['land', 'miss', 'topple'].includes(e.type)).map((e) => e.type)).toEqual(['miss']);
    expect(miss.state.towers[0].storeys).toHaveLength(1); expect(miss.state.towers[0].crane.stage).toBe('wait');
    const lean = solo(2), t = lean.state.towers[0]; for (let i = 0; i < 4; i++) t.storeys.push(storey(i * BASE * 0.32));
    while (!lean.events.some((e) => e.type === 'land')) { const c = t.crane; if (c.stage === 'swing') { c.side = 1; c.reach = t.storeys[t.storeys.length - 1].x + 0.9; c.t = 0; c.y = t.storeys.length * 1.12 + 0.5; } lean.step([c.stage === 'swing' && c.x > 1 ? A : NO_INPUT]); }
    const toppled = lean.events.find((e) => e.type === 'topple')!;
    expect(toppled).toBeDefined(); expect((toppled.lost as Storey[]).length).toBeGreaterThan(0); expect(t.storeys.length).toBe(toppled.from);
    expect(balance(t.storeys).fall).toBe(-1);
  });
  it('laat een blok na het aftellen vanzelf vallen', () => {
    const sim = solo(7); step(sim, NO_INPUT, PATIENCE + 1.2);
    expect(sim.events.filter((e) => e.type === 'tick').map((e) => e.n)).toEqual([3, 2, 1]);
    expect(sim.events.find((e) => e.type === 'drop')).toMatchObject({ auto: true });
  });
  it('telt alleen een nieuwe druk: vasthouden laat maar één blok vallen', () => {
    const sim = solo(7); step(sim, A, 4);
    expect(sim.events.filter((e) => e.type === 'drop').length).toBeLessThanOrEqual(1);
  });
  it('wisselt op een gedeelde toren na elk blok van bouwer, en luistert alleen naar wie er aan de beurt is', () => {
    const sim = make('coop', 3); runToEnd(sim);
    sim.events.filter((e) => e.type === 'drop').forEach((e, i) => expect(e.seat).toBe(i % 4));
    const two = make('coop', 3, null); for (let i = 0; i < 100; i++) two.step([NO_INPUT, i % 2 ? A : NO_INPUT, NO_INPUT, NO_INPUT]);
    expect(two.events.some((e) => e.type === 'drop')).toBe(false); expect(two.live().filter((l) => l.note).length).toBe(1);
  });
  it('stopt bij samenwerken zodra de vlag gehaald is', () => {
    const sim = make('coop', 1, 1), r = runToEnd(sim);
    expect(r.success).toBe(true); expect(sim.state.towers[0].storeys).toHaveLength(FLAG); expect(sim.time).toBeLessThan(PLAY); expect(sim.live().every((l) => !l.note)).toBe(true);
  });
  it('heeft deuntjes zonder fouten', async () => {
    // De geluidskant kijkt bij het laden naar het apparaat; dat bestaat in een test niet.
    vi.stubGlobal('matchMedia', () => ({ matches: false })); const { parseTrack } = await import('../src/minigames/synth');
    for (const tune of [CALM, RUSH]) for (const t of tune.tracks) { const n = parseTrack(t).length; expect(n % 16).toBe(0); }
  });
});

describe('eerlijkheid', () => {
  it('geeft in ffa goede punten zonder voordeel voor een plek', () => {
    const score: number[][] = [[], [], [], []], wins = [0, 0, 0, 0], spread: number[] = []; let ties = 0;
    for (let seed = 1; seed <= 100; seed++) {
      const { seats } = runToEnd(make('ffa', seed)), own = seats.map((s) => s.score + s.tie), best = Math.max(...own);
      seats.forEach((s, i) => score[i].push(s.score)); wins[own.indexOf(best)]++; spread.push(Math.max(...seats.map((s) => s.score)) - Math.min(...seats.map((s) => s.score))); if (new Set(own).size < 4) ties++;
    }
    const all = mean(score.flat());
    expect(all).toBeGreaterThan(480); expect(all).toBeLessThan(740); expect(mean(spread)).toBeGreaterThan(120); expect(ties).toBeLessThan(2);
    for (const s of score) expect(Math.abs(mean(s) - all)).toBeLessThan(35);
    for (const w of wins) { expect(w / 100).toBeGreaterThan(0.14); expect(w / 100).toBeLessThan(0.37); }
  });
  it('beloont vaardigheid duidelijk', () => {
    const m = [0.3, 0.6, 0.9].map((skill) => mean(Array.from({ length: 16 }, (_, i) => runToEnd(make('ffa', i + 1, skill)).seats.map((s) => s.score)).flat()));
    expect(m[1] - m[0]).toBeGreaterThan(50); expect(m[2] - m[1]).toBeGreaterThan(50);
  });
  it('is in 1 tegen 3, 2 tegen 2 en samenwerken in balans', () => {
    const share = (mode: Mode, n: number) => { let w = 0; for (let seed = 1; seed <= n; seed++) { const r = runToEnd(make(mode, seed + 500)); if (mode === 'coop' ? r.success : r.teams![0] > r.teams![1]) w++; } return w / n; };
    const lone = share('onevsthree', 90), even = share('teams', 70), flag = share('coop', 90);
    expect(lone).toBeGreaterThan(0.35); expect(lone).toBeLessThan(0.65); expect(even).toBeGreaterThan(0.35); expect(even).toBeLessThan(0.65);
    expect(flag).toBeGreaterThan(0.45); expect(flag).toBeLessThan(0.8);
  });
  it('laat een vlotte mens (timingfout van 60 ms) gemiddelde bots vaker wel dan niet verslaan', () => {
    let first = 0; const own: number[] = [];
    for (let seed = 1; seed <= 40; seed++) {
      const sim = make('duel', seed, [null, 0.65]); let slip = 0, k = seed;
      const next = () => { k = (k * 1103515245 + 12345) % 2147483648; return k / 2147483648; };
      const r = play(sim, () => {
        const t = sim.state.towers[0], c = t.crane;
        if (c.stage !== 'swing') { slip = (next() + next() + next() - 1.5) * 0.12; return false; }
        const u = Math.max(-c.t, -slip), gap = (ahead: number) => swingX(c, c.t + u + ahead) - topX(t);
        return gap(0) * gap(STEP) <= 0;
      });
      own.push(r.seats[0].score); if (r.seats[0].score > r.seats[1].score) first++;
    }
    expect(first / 40).toBeGreaterThan(0.5); expect(first / 40).toBeLessThan(0.95); expect(mean(own)).toBeGreaterThan(550);
  });
});
