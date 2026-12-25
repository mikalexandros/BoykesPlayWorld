import { describe, expect, it } from 'vitest';
import { makeRandom } from '../src/core/rng';
import { botCommand } from '../src/game/ai';
import { distancesToFinish } from '../src/game/board';
import { botSkill, DIFFICULTIES } from '../src/game/difficulty';
import { DEFAULT_RULES, Match } from '../src/game/match';
import { GAMES, STEPS } from '../src/game/minigame-rules';
import { WHEELS } from '../src/game/wheel';
import { loadGame } from '../src/minigames/catalog';
import { runToEnd } from '../src/minigames/sim';
import { boardOf, MAPS } from '../src/world/maps';
import { mean, play } from './helpers/board';

const RACES = 60;

describe.each(MAPS.map((m) => m.id))('volledige races op %s', (id) => {
  const board = boardOf(id), long = distancesToFinish(board)[board.start];
  it.each(DIFFICULTIES)('lopen op %s altijd uit en duren niet te kort of te lang', (difficulty) => {
    const all = Array.from({ length: RACES }, (_, s) => play(s * 977 + 5, { on: board, rules: { difficulty, first: s % 4 } }));
    for (const { m } of all) expect(m.state.players[m.state.winner!].tile).toBe(board.finish);
    // In gewone draaien gerekend is de winnaar er iets eerder dan op eigen kracht, door minigames en voorwerpen.
    const turns = long / mean([...WHEELS[difficulty].blauw]), rounds = mean(all.map((r) => r.m.state.round));
    expect(rounds / turns).toBeGreaterThan(0.7); expect(rounds / turns).toBeLessThan(1.25);
    const games = mean(all.map((r) => r.log.filter((e) => e.type === 'minigame').length));
    expect(games).toBeGreaterThan(1.8); expect(games).toBeLessThan(5);
  });
  it('lopen ook met twee en drie spelers uit, en zonder effecten of minigames', () => {
    for (const players of [2, 3]) for (let seed = 1; seed <= 20; seed++) expect(play(seed, { on: board, players }).m.state.phase).toBe('over');
    for (let seed = 1; seed <= 20; seed++) { const { m, log } = play(seed, { on: board, rules: { tileEffects: false, minigames: false } }); expect(m.state.phase).toBe('over'); expect(log.some((e) => e.type === 'effect')).toBe(false); }
  });
  it('laten bij elke splitsing beide wegen winnen', () => {
    for (const route of new Set(board.tiles.flatMap((t) => t.route ?? []))) {
      let side = 0; const n = 400;
      for (let s = 1; s <= n; s++) {
        // Speler 0 en 2 nemen de zijroute, 1 en 3 het hoofdpad.
        const { m } = play(s * 13, { on: board, rules: { first: s % 4 }, pick: (o, next) => { const alt = next.find((t) => board.tiles[t].route === route); return alt !== undefined && o.state.current % 2 === 0 ? alt : next.find((t) => board.tiles[t].route === null)!; } });
        if (m.state.winner! % 2 === 0) side++;
      }
      expect(side / n, route).toBeGreaterThan(0.28); expect(side / n, route).toBeLessThan(0.72);
    }
  });
});

describe('hele race met de echte minigames', () => {
  it('loopt uit; elke uitslag wordt geaccepteerd en iedereen beweegt volgens zijn plaats', async () => {
    const modules = Object.fromEntries(await Promise.all(GAMES.map(async (g) => [g, await loadGame(g)] as const))), played = new Set<string>(), modes = new Set<string>();
    for (let seed = 1; seed <= 6; seed++) {
      const difficulty = DIFFICULTIES[seed % 3], m = new Match(boardOf(MAPS[seed % MAPS.length].id), 4, seed * 7, { ...DEFAULT_RULES, difficulty }), random = makeRandom(seed);
      while (m.state.phase !== 'over') {
        const { mini, current: player } = m.state;
        if (m.state.phase !== 'minigame' || !mini) { m.dispatch(botCommand(m, random)); continue; }
        const { game, mode, teams, players, prize } = mini, before = m.state.players.map((p) => p.tile);
        played.add(game); modes.add(mode);
        const result = runToEnd(modules[game].createSim({ seed: mini.seed, mode, teams, difficulty, bots: teams.map((_, i) => botSkill(difficulty, mini.seed, i)) }));
        for (const s of result.seats) { expect(s.score).toBeGreaterThanOrEqual(0); expect(s.score).toBeLessThanOrEqual(1000); expect(Number.isFinite(s.tie)).toBe(true); }
        const [placed, ...rest] = m.dispatch({ type: 'result', player, result });
        if (placed.type !== 'placed') throw new Error('geen uitslag');
        const { placings, winner } = placed.outcome;
        expect(placings.map((p) => p.player).sort()).toEqual([...players].sort());
        if (prize !== 'steps') { expect(m.state.players.map((p) => p.tile)).toEqual(before); continue; }
        for (const p of placings) expect(p.steps).toBe(STEPS[p.place - 1]);
        // Bij 2 tegen 2 gaat het winnende team altijd als eerste vooruit.
        if (mode === 'teams' && winner !== null) expect(placings.map((p) => p.team === winner)).toEqual([true, true, false, false]);
        expect(rest.filter((e) => e.type === 'bonus').length).toBe(players.length);
      }
    }
    expect(played.size).toBe(GAMES.length); expect(modes.size).toBeGreaterThan(1);
  }, 60_000);
});
