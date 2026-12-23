import { describe, expect, it } from 'vitest';
import { makeRandom } from '../src/core/rng';
import { botCommand } from '../src/game/ai';
import { distancesToFinish } from '../src/game/board';
import { Match, type GameEvent } from '../src/game/match';
import { drawGame, drawMinigame, fromRanking, GAMES, isBig, modesFor, placeMinigames, rankMinigame, STEPS, validResult, type AnyGame, type GameId, type MiniResult, type MinigameSetup } from '../src/game/minigame-rules';
import { MINIGAMES } from '../src/game/minigames/list';
import { WHEEL } from '../src/game/wheel';
import { buildWorldMap } from '../src/world/islandMap';

const { board } = buildWorldMap(), dist = distancesToFinish(board);
const setup = (o: Partial<MinigameSetup> = {}): MinigameSetup => ({ game: 'color-crash', mode: 'ffa', players: [0, 1, 2, 3], teams: [0, 1, 2, 3], host: 0, prize: 'steps', seed: 1, ...o });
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
  it('geeft bij een game van het rad geen stappen, en zegt of de draaier won', () => {
    const party = setup({ prize: 'party', host: 2 });
    expect(steps(party, points(900, 100, 500, 50))).toEqual({ 0: 0, 1: 0, 2: 0, 3: 0 });
    expect(rankMinigame(party, points(900, 100, 500, 50)).hostWon).toBe(false);
    expect(rankMinigame(party, points(900, 100, 950, 50)).hostWon).toBe(true);
    // Gelijk eindigen met de besten is ook winnen.
    expect(rankMinigame(party, points(900, 100, 900, 50)).hostWon).toBe(true);
  });
  it('zet de volgorde van een strandspel om in dezelfde uitslag', () => {
    expect(rankMinigame(setup(), fromRanking([2, 0, 3, 1])).placings.map((p) => p.seat)).toEqual([2, 0, 3, 1]);
  });
  it('keurt een kapotte uitslag af', () => {
    expect(validResult(setup(), points(1, 2, 3, 4))).toBe(true);
    for (const bad of [null, {}, points(1), points(1, 2, 3, NaN), { ...points(1, 2, 3, 4), teams: ['x'] }, { seats: [1, 2, 3, 4] }]) expect(validResult(setup(), bad as never), JSON.stringify(bad)).toBe(false);
    const coop = setup({ mode: 'coop', teams: [0, 0, 0, 0] });
    expect(validResult(coop, points(1, 2, 3, 4))).toBe(false); expect(validResult(coop, { ...points(1, 2, 3, 4), success: true })).toBe(true);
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
      expect(spots.length).toBeGreaterThanOrEqual(8); expect(spots.length).toBeLessThanOrEqual(13);
      for (const id of spots) { const t = board.tiles[id]; expect(t.kind).toBe('normal'); expect([...t.next, ...t.prev].some((n) => spots.includes(n))).toBe(false); }
      spots.forEach((id, i) => i && gaps.add(id - spots[i - 1])); seen.add(spots.join());
    }
    expect(seen.size).toBe(60); expect(gaps.size).toBeGreaterThan(6);
  });
});

describe('wedstrijd met minigames', () => {
  /** Speelt een race met willekeurige uitslagen. */
  function play(seed: number) {
    const m = new Match(board, 4, seed), random = makeRandom(seed), log: GameEvent[] = [];
    for (let guard = 0; m.state.phase !== 'over' && guard < 4000; guard++) {
      const player = m.state.current;
      if (m.state.phase === 'minigame') log.push(...m.dispatch({ type: 'result', player, result: { seats: m.state.mini!.players.map(() => ({ score: Math.round(random() * 1000), tie: random() })), success: random() < 0.6 } }));
      else log.push(...m.dispatch(botCommand(m, random)));
      expect(JSON.parse(JSON.stringify(m.state))).toEqual(m.state);
    }
    return { m, log };
  }
  const setups = (log: GameEvent[]) => log.flatMap((e) => (e.type === 'minigame' ? [e.setup] : []));
  it('loopt altijd uit en start een paar minigames per wedstrijd', () => {
    let tiles = 0, wheel = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const { m, log } = play(seed), all = setups(log);
      expect(m.state.phase).toBe('over'); expect(m.state.players[m.state.winner!].tile).toBe(board.finish);
      tiles += all.filter((s) => s.prize === 'steps').length; wheel += all.filter((s) => s.prize !== 'steps').length;
    }
    expect(tiles / 200).toBeGreaterThan(3); expect(tiles / 200).toBeLessThan(9);
    expect((tiles + wheel) / 200).toBeLessThan(26);
  });
  it('kiest op een vakje uit de vijf grote games en op het rad uit alle games, nooit twee keer dezelfde na elkaar', () => {
    const onTile = new Set<AnyGame>(), onWheel = new Set<AnyGame>(), modes = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) {
      const all = setups(play(seed).log);
      all.forEach((s, i) => {
        expect(s.players).toContain(s.host); if (i) expect(s.game).not.toBe(all[i - 1].game);
        if (s.prize === 'steps') { onTile.add(s.game); modes.add(s.mode); expect(isBig(s.game)).toBe(true); } else { onWheel.add(s.game); expect(s.mode).toBe(s.prize === 'duel' ? 'duel' : 'ffa'); if (!isBig(s.game)) expect(s.players[0]).toBe(s.host); }
      });
    }
    expect(onTile.size).toBe(GAMES.length); expect(onWheel.size).toBe(GAMES.length + MINIGAMES.length); expect(modes.size).toBe(5);
  });
  it('verplaatst spelers precies zoals de uitslag zegt, behalve bij start en finish', () => {
    for (let seed = 1; seed <= 80; seed++) for (const e of play(seed).log) {
      if (e.type !== 'bonus') continue;
      expect([3, 2, 1, -1]).toContain(e.amount);
      const end = e.path.at(-1);
      if (e.path.length !== Math.abs(e.amount)) expect(end === undefined || end === board.finish || end === board.start).toBe(true);
    }
  });
  it('geeft bij een game van het rad alleen de draaier iets, en alleen als die wint', () => {
    for (let seed = 1; seed <= 80; seed++) {
      const { log } = play(seed);
      log.forEach((e, i) => {
        if (e.type !== 'placed' || e.setup.prize === 'steps') return;
        const next = log[i + 1]; expect(next.type).toBe(e.outcome.hostWon ? 'treasure' : 'turn');
        if (e.outcome.hostWon) expect(next.player).toBe(e.setup.host);
      });
    }
  });
  it('weigert een uitslag buiten een minigame, en draaien tijdens een minigame', () => {
    const m = new Match(board, 4, 5), random = makeRandom(5);
    expect(() => m.dispatch({ type: 'result', player: 0, result: points(1, 2, 3, 4) })).toThrow();
    while (m.state.phase !== 'minigame') m.dispatch(botCommand(m, random));
    const player = m.state.current, before = JSON.stringify(m.state);
    expect(() => m.dispatch({ type: 'spin', player })).toThrow();
    expect(() => m.dispatch({ type: 'result', player, result: points(1) })).toThrow();
    expect(() => m.dispatch({ type: 'result', player: (player + 1) % 4, result: points(1, 2, 3, 4) })).toThrow();
    expect(JSON.stringify(m.state)).toBe(before);
  });
  it('laat vakjes en rad met rust als de minigamevakjes uitstaan', () => {
    const on = new Match(board, 4, 9), off = new Match(board, 4, 9, { ...on.rules, minigames: false });
    expect(on.state.spots.length).toBeGreaterThan(5); expect(off.state.spots).toEqual([]);
    const slot = (m: Match) => { const [e] = m.dispatch({ type: 'spin', player: 0 }); return e.type === 'spun' ? WHEEL[e.slot] : null; };
    expect(slot(on)).toEqual(slot(off));
  });
});
