import { describe, expect, it } from 'vitest';
import { makeRandom } from '../src/core/rng';
import { chooseRoute } from '../src/game/ai';
import { distancesToFinish } from '../src/game/board';
import { Match, type GameEvent } from '../src/game/match';
import { drawGame, drawMinigame, GAMES, modesFor, placeMinigames, rankMinigame, STEPS, type GameId, type MiniResult, type MinigameSetup } from '../src/game/minigame-rules';
import { buildWorldMap } from '../src/world/islandMap';

const { board } = buildWorldMap(), dist = distancesToFinish(board);
const setup = (o: Partial<MinigameSetup> = {}): MinigameSetup => ({ game: 'color-crash', mode: 'ffa', players: [0, 1, 2, 3], teams: [0, 1, 2, 3], host: 0, stake: 'all', seed: 1, ...o });
const points = (...list: number[]): MiniResult => ({ seats: list.map((score) => ({ score, tie: 0 })) });
const steps = (s: MinigameSetup, r: MiniResult) => { const out: Record<number, number> = {}; for (const p of rankMinigame(s, r).placings) out[p.player] = p.steps; return out; };

describe('uitslag van een minigame', () => {
  it('geeft 3, 2 en 1 stap vooruit en de laatste 1 stap terug', () => {
    expect(STEPS).toEqual([3, 2, 1, -1]);
    expect(steps(setup(), points(200, 900, 500, 0))).toEqual({ 1: 3, 2: 2, 0: 1, 3: -1 });
  });
  it('beslist gelijke punten eerst op `tie` en deelt anders de plaats', () => {
    const o = rankMinigame(setup(), { seats: [{ score: 500, tie: 1 }, { score: 500, tie: 3 }, { score: 100, tie: 0 }, { score: 100, tie: 0 }] });
    expect(o.placings.map((p) => [p.player, p.place])).toEqual([[1, 1], [0, 2], [2, 3], [3, 3]]);
  });
  it('zet bij 2 tegen 2 het winnende team vooraan', () => {
    const s = setup({ mode: 'teams', teams: [0, 1, 0, 1] });
    expect(steps(s, points(100, 600, 900, 300))).toEqual({ 2: 3, 0: 2, 1: 1, 3: -1 });
    expect(rankMinigame(s, points(100, 600, 900, 300)).winner).toBe(0);
  });
  it('laat bij 1 tegen 3 de uitdager alles winnen of alles verliezen', () => {
    const s = setup({ mode: 'onevsthree', teams: [0, 1, 1, 1] });
    expect(steps(s, points(700, 900, 300, 200))[0]).toBe(3);
    expect(steps(s, points(400, 900, 300, 200))).toEqual({ 1: 3, 2: 2, 3: 1, 0: -1 });
  });
  it('laat bij samenwerken iedereen samen winnen of verliezen', () => {
    const s = setup({ mode: 'coop', teams: [0, 0, 0, 0] });
    expect(Object.values(steps(s, { ...points(1, 2, 3, 4), success: true }))).toEqual([3, 3, 3, 3]);
    expect(Object.values(steps(s, { ...points(1, 2, 3, 4), success: false }))).toEqual([-1, -1, -1, -1]);
  });
  it('telt bij een gamevak op een rad alleen voor wie draaide', () => {
    expect(steps(setup({ stake: 'host', host: 2 }), points(900, 100, 500, 50))).toEqual({ 0: 0, 1: 0, 2: 2, 3: 0 });
    const duel = setup({ stake: 'host', mode: 'duel', players: [0, 2], teams: [0, 1] });
    expect(steps(duel, points(800, 100))).toEqual({ 0: 3, 2: 0 });
    expect(steps(duel, points(100, 800))).toEqual({ 0: 0, 2: 0 });
  });
});

describe('loting', () => {
  it('laat alle vijf de games langskomen en nooit twee keer dezelfde achter elkaar', () => {
    const random = makeRandom(3), bag: GameId[] = [], seen: GameId[] = [];
    for (let i = 0; i < 200; i++) seen.push(drawGame(bag, random, seen[i - 1]));
    for (let i = 0; i < 200; i += 5) expect(new Set(seen.slice(i, i + 5)).size).toBe(GAMES.length);
    seen.forEach((g, i) => i && expect(g).not.toBe(seen[i - 1]));
  });
  it('maakt voor elke speelvorm kloppende teams, met de starter erbij', () => {
    const random = makeRandom(9), size: Record<string, number[]> = { ffa: [1, 1, 1, 1], duel: [1, 1], teams: [2, 2], onevsthree: [1, 3], coop: [4] };
    for (const mode of modesFor(4)) for (let host = 0; host < 4; host++) {
      const s = drawMinigame(random, 4, host, { game: 'lucky-spin', mode });
      expect(s.players).toContain(host);
      expect(Array.from({ length: Math.max(...s.teams) + 1 }, (_, t) => s.teams.filter((x) => x === t).length)).toEqual(size[mode]);
      if (mode === 'onevsthree') expect(s.teams[s.players.indexOf(host)]).toBe(0);
    }
    const seen = new Set(Array.from({ length: 200 }, () => drawMinigame(random, 4, 0, { game: 'lucky-spin' }).mode));
    expect(seen.size).toBe(5);
    for (let i = 0; i < 40; i++) expect(['duel', 'coop']).toContain(drawMinigame(random, 2, 0, { game: 'lucky-spin' }).mode);
  });
});

describe('minigamevakjes', () => {
  it('liggen elke wedstrijd ergens anders, nooit op een bijzonder vakje en nooit naast elkaar', () => {
    const seen = new Set<string>(), gaps = new Set<number>();
    for (let seed = 1; seed <= 60; seed++) {
      const spots = placeMinigames(board, dist, makeRandom(seed));
      expect(spots.length).toBeGreaterThanOrEqual(10); expect(spots.length).toBeLessThanOrEqual(16);
      for (const id of spots) { const t = board.tiles[id]; expect(t.kind).toBe('normal'); expect([...t.next, ...t.prev].some((n) => spots.includes(n))).toBe(false); }
      spots.forEach((id, i) => i && gaps.add(id - spots[i - 1])); seen.add(spots.join());
    }
    expect(seen.size).toBe(60); expect(gaps.size).toBeGreaterThan(6);
  });
});

describe('wedstrijd met minigames', () => {
  function play(seed: number) {
    const m = new Match(board, 4, seed), random = makeRandom(seed), log: GameEvent[] = [];
    for (let guard = 0; m.state.phase !== 'over' && guard < 3000; guard++) {
      const player = m.state.current, { phase, pending } = m.state;
      if (phase === 'roll') log.push(...m.dispatch({ type: 'roll', player }));
      else if (phase === 'choose') log.push(...m.dispatch({ type: 'choose', player, to: chooseRoute(m, board.tiles[m.state.players[player].tile].next, random) }));
      else log.push(...m.dispatch({ type: 'minigame', player, result: { seats: pending!.players.map(() => ({ score: Math.round(random() * 1000), tie: random() })), success: random() < 0.6 } }));
      expect(JSON.parse(JSON.stringify(m.state))).toEqual(m.state);
    }
    return { m, log };
  }
  it('loopt altijd uit en start een paar minigames per wedstrijd', () => {
    let games = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const { m, log } = play(seed);
      expect(m.state.phase).toBe('over'); expect(m.state.players[m.state.winner!].tile).toBe(board.finish);
      games += log.filter((e) => e.type === 'minigame').length;
    }
    expect(games / 200).toBeGreaterThan(4); expect(games / 200).toBeLessThan(11);
  });
  it('verplaatst spelers precies zoals de uitslag zegt, behalve bij start en finish', () => {
    for (let seed = 1; seed <= 80; seed++) for (const e of play(seed).log) {
      if (e.type !== 'bonus') continue;
      expect([3, 2, 1, -1]).toContain(e.amount);
      const end = e.path.at(-1);
      if (e.path.length !== Math.abs(e.amount)) expect(end === undefined || end === board.finish || end === board.start).toBe(true);
    }
  });
  it('weigert een uitslag buiten een minigame en gooien tijdens een minigame', () => {
    const m = new Match(board, 4, 5);
    expect(() => m.dispatch({ type: 'minigame', player: 0, result: points(1, 2, 3, 4) })).toThrow();
    while (m.state.phase !== 'minigame') { const p = m.state.current; m.dispatch(m.state.phase === 'roll' ? { type: 'roll', player: p } : { type: 'choose', player: p, to: board.tiles[m.state.players[p].tile].next[0] }); }
    expect(() => m.dispatch({ type: 'roll', player: m.state.current })).toThrow();
    expect(() => m.dispatch({ type: 'minigame', player: m.state.current, result: points(1) })).toThrow();
  });
});
