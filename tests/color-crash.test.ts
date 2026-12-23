import { describe, expect, it, vi } from 'vitest';
import type { MiniResult, Mode } from '../src/game/minigame-rules';
import { TUNE } from '../src/minigames/color-crash/music';
import { TINTS } from '../src/minigames/color-crash/palette';
import { ColorCrashSim, EARLY, gap, RIGHT, ROUNDS, SHOW, tileAt, tileX, tileY, WARN } from '../src/minigames/color-crash/sim';
import { NO_INPUT, runToEnd, type PlayerInput, type SimEvent } from '../src/minigames/sim';
import { parseTrack } from '../src/minigames/synth';

// De notenlezer hangt aan de instellingen, en die vragen de browser naar het soort scherm.
vi.hoisted(() => { vi.stubGlobal('matchMedia', () => ({ matches: false })); });

const TEAMS: Record<Mode, number[]> = { ffa: [0, 1, 2, 3], duel: [0, 1], teams: [0, 1, 1, 0], onevsthree: [1, 0, 1, 1], coop: [0, 0, 0, 0] }, MODES = Object.keys(TEAMS) as Mode[];
const make = (mode: Mode, seed: number, bots: (number | null)[] = TEAMS[mode].map(() => 0.7), teams = TEAMS[mode]) => new ColorCrashSim({ seed, mode, teams, bots });
const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
const go = (x: number, y: number): PlayerInput => { const d = Math.hypot(x, y); return d < 0.12 ? NO_INPUT : { x: x / Math.max(d, 0.4), y: y / Math.max(d, 0.4), a: false, b: false }; };

/** Mens met een toetsenbord: acht richtingen, `react` seconden kijken en zoeken, en een derde seconde om op een flikkering te reageren. */
function human(react: number) {
  let key = '', goal = -1, at = 0, notice = Infinity;
  return (sim: ColorCrashSim, seat: number): PlayerInput => {
    const s = sim.state, p = s.runners[seat], want = sim.call(seat), pending = (i: number) => s.flips.some((f) => f.tile === i && !f.done && s.t >= f.at - WARN), taken = (i: number) => s.owner[i] >= 0 && s.owner[i] !== seat;
    if (key !== s.phase + s.round) { key = s.phase + s.round; goal = -1; notice = Infinity; at = react + 0.02 * sim.colorCount() + 0.12 * Math.sin(s.round * 7.3 + sim.config.seed); }
    if (s.phase !== 'show' || s.t < at) return NO_INPUT;
    if (goal >= 0 && notice === Infinity && (s.tiles[goal] !== want || pending(goal) || taken(goal))) notice = s.t + 0.33;
    if (goal < 0 || s.t >= notice) { notice = Infinity; let near = Infinity; s.tiles.forEach((c, i) => { const d = gap(p.x, p.y, i); if (c === want && !pending(i) && !taken(i) && d < near) { near = d; goal = i; } }); }
    if (goal < 0) return NO_INPUT;
    const dx = tileX(goal) - p.x, dy = tileY(goal) - p.y, x = Math.abs(dx) > 0.3 ? Math.sign(dx) : 0, y = Math.abs(dy) > 0.3 ? Math.sign(dy) : 0, d = Math.hypot(x, y) || 1;
    return { x: x / d, y: y / d, a: false, b: false };
  };
}

describe('Color Crash: verloop', () => {
  it('geeft met dezelfde seed en invoer hetzelfde verloop, en bewaart alles als gewone JSON', () => {
    const run = () => { const sim = make('ffa', 11, [null, 0.6, 0.8, 0.7]), h = human(0.6), log: string[] = []; while (!sim.done) { sim.step([h(sim, 0)]); if (Math.round(sim.time * 120) % 240 === 0) { expect(JSON.parse(JSON.stringify(sim.state))).toEqual(sim.state); log.push(JSON.stringify(sim.state)); } } return [log, sim.events, sim.results()]; };
    expect(run()).toEqual(run());
  });
  it('is in elke speelvorm binnen een minuut klaar, met punten van 0 tot 1000 en een kloppende tussenstand', () => {
    for (const mode of MODES) for (let seed = 1; seed <= 4; seed++) {
      const sim = make(mode, seed), r = runToEnd(sim, undefined, 60);
      expect(sim.time).toBeGreaterThan(35);
      r.seats.forEach((s, i) => { expect(Number.isInteger(s.score)).toBe(true); expect(s.score).toBeGreaterThanOrEqual(0); expect(s.score).toBeLessThanOrEqual(1000); expect(sim.live()[i].points).toBe(s.score); });
      expect(typeof r.success).toBe(mode === 'coop' ? 'boolean' : 'undefined'); expect(sim.goal() === null).toBe(mode !== 'coop');
    }
  });
  it('werkt met één, twee en drie spelers', () => {
    for (const [mode, teams] of [['coop', [0]], ['coop', [0, 0]], ['ffa', [0, 1, 2]], ['duel', [0, 1]]] as [Mode, number[]][]) { const r = runToEnd(make(mode, 5, teams.map(() => 0.7), teams), undefined, 60); expect(r.seats).toHaveLength(teams.length); }
  });
  it('heeft een geldig deuntje waarvan alle sporen in de maat blijven', () => { for (const t of TUNE.tracks) expect(parseTrack(t).length % 16).toBe(0); });
});

describe('Color Crash: spelregels', () => {
  it('begint met drie kleuren, eindigt met acht, wordt steeds sneller en laat steeds minder goede tegels liggen', () => {
    const colors: number[] = [], good: number[] = [], sim = make('ffa', 3);
    while (!sim.done) { sim.step([]); for (const e of sim.events) if (e.type === 'show') { colors.push(new Set(sim.state.tiles).size); good.push(sim.state.tiles.filter((c) => c === sim.state.calls[0]).length); } sim.events.length = 0; }
    expect(colors[0]).toBe(3); expect(colors.at(-1)).toBe(TINTS.length); colors.forEach((c, i) => i && expect(c).toBeGreaterThanOrEqual(colors[i - 1]));
    expect(good).toHaveLength(ROUNDS); expect(good[0]).toBeGreaterThan(good[9] * 3); SHOW.forEach((t, i) => i && expect(t).toBeLessThan(SHOW[i - 1]));
  });
  it('waarschuwt vanaf ronde drie elke tegel ruim voordat hij verspringt, en laat daarna nog tijd om te vluchten', () => {
    for (let seed = 1; seed <= 8; seed++) {
      const sim = make('ffa', seed), warned = new Map<number, number>(); let flips = 0;
      while (!sim.done) {
        sim.step([]);
        for (const e of sim.events) {
          if (e.type === 'show') warned.clear();
          if (e.type === 'warn') { expect(sim.state.round).toBeGreaterThanOrEqual(2); warned.set(e.tile as number, sim.state.t); }
          if (e.type === 'flip') { flips++; expect(sim.state.t - warned.get(e.tile as number)!).toBeCloseTo(WARN, 1); expect(sim.state.span - sim.state.t).toBeGreaterThan(0.4); expect(sim.state.tiles[e.tile as number]).toBe(e.to); }
        }
        sim.events.length = 0;
      }
      expect(flips).toBeGreaterThan(30);
    }
  });
  it('laat foute tegels zakken met wie erop staat, zet die speler terug, en laat niemand anders in een gat lopen', () => {
    const sim = make('ffa', 8, [null, 0.7, null, 0.7]); let fell = 0;
    while (!sim.done) {
      sim.step([{ x: 1, y: 0.4, a: false, b: false }, NO_INPUT, { x: -0.7, y: -0.7, a: false, b: false }]);
      const s = sim.state;
      for (const p of s.runners) { if (s.gone.includes(true) && !p.down) expect(s.gone[tileAt(p.x, p.y)]).toBe(false); if (s.phase === 'show') expect(p.down).toBe(false); if (s.phase === 'judge') expect(p.down).toBe(!p.ok); }
      fell += sim.events.filter((e) => e.type === 'wrong').length; sim.events.length = 0;
    }
    expect(fell).toBeGreaterThan(6);
  });
  it('geeft 1000 punten voor tien rondes vroeg en goed, en niets aan wie altijd fout staat', () => {
    // Speelt vals door al tijdens het leggen naar de juiste kleur te lopen
    const sim = make('duel', 21, [null, null]), cheat = (seat: number, right: boolean) => {
      const s = sim.state, p = s.runners[seat], last = s.tiles.map((c, i) => s.flips.find((f) => f.tile === i)?.to ?? c), stays = (i: number) => !s.flips.some((f) => f.tile === i);
      const list = last.flatMap((c, i) => ((c === s.calls[0]) === right && stays(i) ? [i] : [])).sort((a, b) => gap(p.x, p.y, a) - gap(p.x, p.y, b));
      return go(tileX(list[0]) - p.x, tileY(list[0]) - p.y);
    };
    const r = runToEnd(sim, () => [cheat(0, true), cheat(1, false)]);
    expect(r.seats[0].score).toBeGreaterThan(985); expect(RIGHT + EARLY).toBe(100); expect(r.seats[1].score).toBe(0);
  });
  it('spaart wie net naast de rand staat, maar geeft dan niets extra voor snelheid', () => {
    let spared = 0;
    for (let seed = 1; seed <= 40 && spared < 5; seed++) {
      const sim = make('duel', seed, [null, null]), s = sim.state, p = s.runners[0];
      while (s.phase !== 'show' || s.span - s.t > 0.02) sim.step([]);
      const bad = s.tiles.findIndex((c, i) => i % 8 < 7 && c !== s.calls[0] && s.tiles[i + 1] === s.calls[0]);
      if (bad < 0) continue;
      p.x = tileX(bad) + 0.7; p.y = tileY(bad); p.vx = p.vy = 0;
      while (s.phase === 'show') sim.step([]);
      expect(p.ok).toBe(true); expect(p.tile).toBe(bad + 1); expect(p.gain).toBe(RIGHT); spared++;
    }
    expect(spared).toBe(5);
  });
  it('vraagt elk team een eigen kleur, en geeft de uitdager een zeldzamere kleur die meer waard is', () => {
    for (const mode of ['teams', 'onevsthree'] as const) for (let seed = 1; seed <= 8; seed++) {
      const sim = make(mode, seed);
      while (!sim.done) {
        sim.step([]); const s = sim.state;
        for (const e of sim.events) if (e.type === 'show') { expect(s.calls).toHaveLength(2); expect(s.calls[0]).not.toBe(s.calls[1]); if (mode === 'onevsthree') { const n = s.calls.map((c) => s.tiles.filter((t) => t === c).length); expect(n[0]).toBeLessThan(n[1]); } }
        sim.events.length = 0;
      }
      if (mode === 'onevsthree') expect(Math.max(...sim.state.runners.filter((_, i) => sim.config.teams[i] === 1).map((p) => p.points / Math.max(1, p.hits)))).toBeLessThan(RIGHT);
    }
  });
  it('laat bij samenwerken maar één speler op een goede tegel', () => {
    for (let seed = 1; seed <= 8; seed++) {
      const sim = make('coop', seed);
      while (!sim.done) { sim.step([]); for (const e of sim.events as SimEvent[]) if (e.type === 'judge') { const spots = sim.state.runners.filter((p) => p.ok).map((p) => p.tile); expect(new Set(spots).size).toBe(spots.length); } sim.events.length = 0; }
      expect(sim.results().success).toBe(sim.state.landed >= sim.target);
    }
  });
});

describe('Color Crash: balans', () => {
  const N = 80, play = (mode: Mode, skill = 0.7, n = N) => Array.from({ length: n }, (_, i) => runToEnd(make(mode, i * 7919 + 1, TEAMS[mode].map(() => skill)))), first = (r: MiniResult) => { const o = r.seats.map((_, i) => i).sort((a, b) => r.seats[b].score - r.seats[a].score || r.seats[b].tie - r.seats[a].tie); return r.seats[o[0]].score === r.seats[o[1]].score && r.seats[o[0]].tie === r.seats[o[1]].tie ? -1 : o[0]; };
  it('geeft geen voordeel aan een plek, en gemiddelde punten met een zichtbare spreiding', () => {
    const all = play('ffa'), wins = [0, 1, 2, 3].map((s) => all.filter((r) => first(r) === s).length / N), points = all.flatMap((r) => r.seats.map((s) => s.score)), m = mean(points);
    wins.forEach((w) => { expect(w).toBeGreaterThan(0.12); expect(w).toBeLessThan(0.38); });
    [0, 1, 2, 3].forEach((s) => expect(Math.abs(mean(all.map((r) => r.seats[s].score)) - m)).toBeLessThan(40));
    expect(m).toBeGreaterThan(350); expect(m).toBeLessThan(750); expect(Math.sqrt(mean(points.map((p) => (p - m) ** 2)))).toBeGreaterThan(80);
    expect(all.filter((r) => first(r) < 0)).toHaveLength(0);
  });
  it('houdt teams, de uitdager en samenwerken spannend', () => {
    const lead = (mode: Mode) => mean(play(mode, 0.7, 44).map((r) => { const t = [0, 1].map((k) => mean(r.seats.filter((_, i) => TEAMS[mode][i] === k).map((s) => s.score))); return +(t[0] > t[1]); }));
    const teams = lead('teams'), solo = lead('onevsthree'), coop = mean(play('coop', 0.7, 44).map((r) => +!!r.success));
    expect(teams).toBeGreaterThan(0.38); expect(teams).toBeLessThan(0.62); expect(solo).toBeGreaterThan(0.35); expect(solo).toBeLessThan(0.65); expect(coop).toBeGreaterThan(0.45); expect(coop).toBeLessThan(0.8);
  });
  it('beloont betere bots, en een oplettend mens wint vaker dan elke bot', () => {
    const [weak, mid, good] = [0.5, 0.7, 0.9].map((s) => mean(play('ffa', s, 16).flatMap((r) => r.seats.map((q) => q.score))));
    expect(mid - weak).toBeGreaterThan(80); expect(good - mid).toBeGreaterThan(80);
    let wins = 0; const n = 30, own: number[] = [];
    for (let i = 0; i < n; i++) { const h = human(0.7), r = runToEnd(make('ffa', i * 97 + 3, [null, 0.55 + (i % 7) * 0.05, 0.7, 0.85 - (i % 5) * 0.06]), (s) => [h(s as ColorCrashSim, 0)]); own.push(r.seats[0].score); if (first(r) === 0) wins++; }
    expect(mean(own)).toBeGreaterThan(720); expect(wins / n).toBeGreaterThan(0.35); expect(wins / n).toBeLessThan(0.85);
  });
});
