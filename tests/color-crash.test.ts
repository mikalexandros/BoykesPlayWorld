import { describe, expect, it, vi } from 'vitest';
import { makeRandom } from '../src/core/rng';
import { botSkill, type Difficulty } from '../src/game/difficulty';
import type { Mode } from '../src/game/minigame-rules';
import { TUNE } from '../src/minigames/color-crash/music';
import { ColorCrashSim, createSim, EARLY, gap, LEVEL, RIGHT, ROUNDS, SPEED, tileX, tileY } from '../src/minigames/color-crash/sim';
import { NO_INPUT, runToEnd, STEP, turnTo, type PlayerInput } from '../src/minigames/sim';

const LEVELS: Difficulty[] = ['easy', 'normal', 'hard'];
const make = (seed: number, teams = [0, 1, 2, 3], difficulty: Difficulty = 'normal', mode: Mode = 'ffa', humans: number[] = []) => createSim({ seed, mode, teams, difficulty, bots: teams.map((_, i) => (humans.includes(i) ? null : botSkill(difficulty, seed * 7919, i))) });

/** Een beginner: schrikt even, draait op zijn gemak, zoekt een tegel in de buurt en ziet hem soms gewoon niet. Hij duwt nooit. */
function beginner(seed: number, seat = 0) {
  const r = makeRandom(seed); let key = '', wait = 0, goal = -1, yaw: number | null = null;
  return (sim: ColorCrashSim): PlayerInput => {
    const s = sim.state, me = s.runners[seat]; yaw ??= me.yaw;
    if (key !== `${s.round}${s.phase}`) { key = `${s.round}${s.phase}`; goal = -1; wait = 0.8 + r() * 0.8 + (r() < 0.12 ? 1.6 : 0); }
    if (s.phase !== 'call' || s.t < wait) return { ...NO_INPUT, yaw };
    if (goal < 0) { let least = Infinity; s.tiles.forEach((c, i) => { const v = gap(me.x, me.y, i) * (0.8 + r()); if (c === s.color && v < least) { least = v; goal = i; } }); }
    const dx = tileX(goal) - me.x, dy = tileY(goal) - me.y, d = Math.hypot(dx, dy); if (d < 0.5) return { ...NO_INPUT, yaw };
    const turn = turnTo(yaw, Math.atan2(dx, dy)); yaw += Math.sign(turn) * Math.min(Math.abs(turn), 2.4 * STEP);
    return { x: 0, y: Math.abs(turn) < 0.7 ? 0.9 : 0, a: false, b: false, yaw };
  };
}

describe('Kleurenklap', () => {
  it.each<[Mode, number[]]>([['ffa', [0, 1, 2, 3]], ['ffa', [0, 1, 2]], ['ffa', [0, 1]], ['duel', [0, 1]], ['teams', [0, 1, 0, 1]]])('geeft in %s met teams %j een geldige uitslag, op tijd', (mode, teams) => {
    for (const level of LEVELS) for (let seed = 1; seed <= 4; seed++) {
      const sim = make(seed, teams, level, mode), { seats } = runToEnd(sim);
      expect(seats).toHaveLength(teams.length); expect(sim.time).toBeGreaterThan(45); expect(sim.time).toBeLessThan(75);
      for (const p of seats) { expect(p.score).toBeGreaterThanOrEqual(0); expect(p.score).toBeLessThanOrEqual(1000); expect(Number.isInteger(p.score)).toBe(true); expect(Number.isFinite(p.tie)).toBe(true); }
    }
  });
  it('is met dezelfde seed precies hetzelfde', () => {
    const [a, b] = [make(9), make(9)]; runToEnd(a); runToEnd(b); expect(JSON.stringify(a.state)).toBe(JSON.stringify(b.state));
    const c = make(10); runToEnd(c); expect(JSON.stringify(c.state)).not.toBe(JSON.stringify(a.state));
  });
  it('is nooit meer dan 1000 punten waard, ook als alles perfect gaat', () => { expect((RIGHT + EARLY) * (ROUNDS + 1)).toBeGreaterThanOrEqual(995); expect((RIGHT + EARLY) * (ROUNDS + 1)).toBeLessThanOrEqual(1000); });

  it.each(LEVELS)('legt op %s het juiste aantal goede tegels, en iedereen kan er een halen', (level) => {
    for (let seed = 1; seed <= 12; seed++) {
      const sim = make(seed, undefined, level); let round = -1;
      runToEnd(sim, () => {
        const s = sim.state; if (s.phase !== 'call' || s.round === round) return []; round = s.round;
        const good = s.tiles.flatMap((c, i) => (c === s.color ? [i] : [])); expect(good).toHaveLength(LEVEL[level].good[round]);
        for (const p of s.runners) expect(Math.min(...good.map((i) => gap(p.x, p.y, i))) / SPEED).toBeLessThan(s.span - 0.4);
        return [];
      });
      expect(round).toBe(ROUNDS - 1);
    }
  });

  it('laat wie verkeerd staat vallen en binnen drie seconden weer landen', () => {
    const sim = make(3, [0, 1], 'easy', 'duel', [0, 1]); let deep = 0, fell = 0;
    while (!sim.done) {
      const s = sim.state;
      if (s.phase === 'call' && s.span - s.t < 0.05) {
        // De eerste staat goed, de tweede fout.
        const put = (seat: number, ok: boolean) => { const i = s.tiles.findIndex((c) => (c === s.color) === ok); Object.assign(s.runners[seat], { x: tileX(i), y: tileY(i) }); };
        put(0, true); put(1, false);
      }
      sim.step([NO_INPUT, NO_INPUT]); deep = Math.min(deep, s.runners[1].h);
      if (s.runners[1].air !== 'none') fell += STEP;
      expect(s.runners[0].h).toBe(0);
      if (s.phase === 'call') expect(s.runners[1].air).toBe('none');
    }
    expect(deep).toBeLessThan(-14); expect(fell / ROUNDS).toBeLessThan(3);
    expect(sim.state.runners[0].hits).toBe(ROUNDS); expect(sim.state.runners[1]).toMatchObject({ hits: 0, points: 0 });
  });

  it('duwt een tegenstander van zijn tegel, maar geen teamgenoot en niet wie achter je staat', () => {
    const shove = (teams: number[], yaw: number) => {
      const sim = make(1, teams, 'normal', 'ffa', [0, 1]), [a, b] = sim.state.runners; Object.assign(a, { x: 0, y: -2 }); Object.assign(b, { x: 0, y: 0 });
      for (let i = 0; i < 90; i++) sim.step([{ ...NO_INPUT, yaw, a: i === 5 }, NO_INPUT]);
      return b.y;
    };
    expect(shove([0, 1], 0.3)).toBeGreaterThan(1.3); expect(Math.abs(shove([0, 0], 0))).toBeLessThan(0.01); expect(Math.abs(shove([0, 1], Math.PI))).toBeLessThan(0.01);
  });

  it('heeft bots die op easy sukkelen en op hard goed zijn', () => {
    const hits = LEVELS.map((level) => { let n = 0; for (let seed = 1; seed <= 24; seed++) { const sim = make(seed, undefined, level); runToEnd(sim); n += sim.state.runners.reduce((a, p) => a + p.hits, 0); } return n / 24 / 4 / ROUNDS; });
    console.info('deel van de rondes goed', hits.map((v) => v.toFixed(2)).join(' '));
    expect(hits[0]).toBeGreaterThan(0.25); expect(hits[0]).toBeLessThan(0.6); expect(hits[1]).toBeGreaterThan(hits[0] + 0.1); expect(hits[2]).toBeGreaterThan(hits[1] + 0.05); expect(hits[2]).toBeLessThan(0.97);
  }, 30_000);
  it('laat een beginner op easy meestal winnen, en op hard zelden', () => {
    const wins = LEVELS.map((level) => {
      let n = 0, own = 0; for (let seed = 1; seed <= 30; seed++) { const sim = make(seed, undefined, level, 'ffa', [0]), me = beginner(seed); const { seats } = runToEnd(sim, () => [me(sim)]); n += +seats.every((p, i) => !i || p.score < seats[0].score); own += sim.state.runners[0].hits / ROUNDS; }
      return [n / 30, own / 30];
    });
    console.info('beginner wint, en staat goed', wins.map((w) => w.map((v) => v.toFixed(2)).join('/')).join(' '));
    expect(wins[0][0]).toBeGreaterThan(0.65); expect(wins[2][0]).toBeLessThan(0.3);
  }, 30_000);
  it('heeft muziek die klopt', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false })); const { parseTrack } = await import('../src/minigames/synth'); vi.unstubAllGlobals();
    for (const t of TUNE.tracks) expect(parseTrack(t).length % 16).toBe(0);
  });
});
