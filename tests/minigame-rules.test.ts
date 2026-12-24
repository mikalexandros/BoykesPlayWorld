import { describe, expect, it } from 'vitest';
import { makeRandom } from '../src/core/rng';
import { botCommand } from '../src/game/ai';
import { distancesToFinish } from '../src/game/board';
import { DEFAULT_RULES, Match, type Command, type GameEvent } from '../src/game/match';
import { drawGame, drawMinigame, fromRanking, GAMES, isBig, modesFor, placeMinigames, rankMinigame, STEPS, validResult, type AnyGame, type GameId, type MiniResult, type MinigameSetup, type Mode } from '../src/game/minigame-rules';
import { PRIZE_GEMS } from '../src/game/items';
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
  it('telt wat op het scherm gelijk staat ook als gelijk', () => {
    expect(rankMinigame(setup(), { seats: [{ score: 500.4, tie: 1 }, { score: 499.6, tie: 2 }, { score: 9, tie: 0 }, { score: 8, tie: 0 }] }).placings[0].player).toBe(1);
  });
  it('slaat na een gedeelde plaats plaatsen over, en laat bij een gelijke stand iedereen winnen', () => {
    expect(steps(setup(), points(900, 900, 300, 100))).toEqual({ 0: 3, 1: 3, 2: 1, 3: -1 });
    expect(steps(setup(), points(900, 300, 300, 300))).toEqual({ 0: 3, 1: 2, 2: 2, 3: 2 });
    const all = rankMinigame(setup(), points(5, 5, 5, 5));
    expect(all.placings.map((p) => p.steps)).toEqual([3, 3, 3, 3]); expect(all.winner).toBe(null);
  });
  it('kent met twee of drie spelers alleen de plaatsen die er zijn', () => {
    const two = setup({ mode: 'duel', players: [1, 3], teams: [0, 1] }), three = setup({ players: [0, 1, 2], teams: [0, 1, 2] });
    expect(steps(two, points(10, 20))).toEqual({ 3: 3, 1: 2 }); expect(steps(two, points(10, 10))).toEqual({ 1: 3, 3: 3 });
    expect(steps(three, points(10, 30, 20))).toEqual({ 1: 3, 2: 2, 0: 1 });
    expect(steps(setup({ mode: 'coop', players: [0, 1], teams: [0, 0] }), { ...points(1, 2), success: true })).toEqual({ 0: 3, 1: 3 });
  });
  it('laat bij gelijke teams de beste speler beslissen, en anders niemand', () => {
    const s = setup({ mode: 'teams', teams: [0, 1, 1, 0], host: 3 }), o = rankMinigame(s, points(100, 500, 300, 700));
    expect(o.teamScores).toEqual([400, 400]); expect(o.winner).toBe(0); expect(o.hostWon).toBe(true);
    expect(rankMinigame(s, points(500, 500, 300, 300)).winner).toBe(null);
    // Een eigen teamscore van de game gaat voor het gemiddelde.
    expect(rankMinigame(s, { ...points(100, 500, 300, 700), teams: [200, 300] }).placings.map((p) => p.player)).toEqual([1, 2, 3, 0]);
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
    const random = makeRandom(3), seen: GameId[] = [];
    let bag: GameId[] = [];
    for (let i = 0; i < 200; i++) { const g = drawGame(bag, GAMES, (n) => Math.floor(random() * n), seen[i - 1] ?? null); bag = bag.filter((b) => b !== g); seen.push(g); }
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
  });
  it('kiest met minder spelers alleen vormen die dan kunnen; met zijn tweeën meestal een duel', () => {
    const random = makeRandom(4), count = (n: number) => { const c: Partial<Record<Mode, number>> = {}; for (let i = 0; i < 1000; i++) { const s = drawMinigame(random, n, i % n, { game: 'lucky-spin' }); c[s.mode] = (c[s.mode] ?? 0) + 1; expect(s.players.every((p) => p < n)).toBe(true); expect(s.players).toContain(s.host); } return c; };
    const two = count(2), three = count(3);
    expect(Object.keys(two).sort()).toEqual(['coop', 'duel']); expect(two.duel).toBeGreaterThan(700);
    expect(Object.keys(three).sort()).toEqual(['coop', 'duel', 'ffa']); expect(three.ffa).toBeGreaterThan(500);
    expect(drawMinigame(random, 3, 0, { game: 'lucky-spin', mode: 'teams' }).mode).toBe('ffa');
  });
});

describe('minigamevakjes', () => {
  it('liggen elke wedstrijd ergens anders, nooit op een bijzonder vakje en nooit naast elkaar', () => {
    const seen = new Set<string>(), gaps = new Set<number>();
    for (let seed = 1; seed <= 60; seed++) {
      const spots = placeMinigames(board, dist, makeRandom(seed));
      expect(spots.length).toBeGreaterThanOrEqual(8); expect(spots.length).toBeLessThanOrEqual(13);
      for (const id of spots) { const t = board.tiles[id]; expect(t.kind).toBe('normal'); expect(t.gems).toBe(0); expect(t.shop).toBe(null); expect([...t.next, ...t.prev].some((n) => spots.includes(n))).toBe(false); }
      spots.forEach((id, i) => i && gaps.add(id - spots[i - 1])); seen.add(spots.join());
    }
    expect(seen.size).toBe(60); expect(gaps.size).toBeGreaterThan(6);
  });
  it('liggen verspreid: nergens een lang leeg stuk, en elk vakje is ongeveer even vaak aan de beurt', () => {
    const hits = board.tiles.map(() => 0), routes = new Set<string | null>();
    for (let seed = 1; seed <= 1500; seed++) {
      const spots = placeMinigames(board, dist, makeRandom(seed)), main = spots.filter((id) => board.tiles[id].route === null);
      [...main, board.finish].forEach((id, i) => expect(id - (main[i - 1] ?? board.start)).toBeLessThan(20));
      for (const id of spots) { hits[id]++; routes.add(board.tiles[id].route); expect(dist[id]).toBeGreaterThan(3); expect(dist[id]).toBeLessThan(dist[board.start] - 1); }
    }
    // Hoofdpad en zijroutes; alleen in de lagune is elk vakje al iets bijzonders.
    expect(routes.size).toBe(4);
    const used = hits.filter(Boolean); expect(used.length).toBeGreaterThan(35); expect(Math.max(...used) / Math.min(...used)).toBeLessThan(2);
  });
});

describe('wedstrijd met minigames', () => {
  const done = new Map<string, { m: Match; log: GameEvent[] }>();
  const move = (m: Match, random: () => number): Command => (m.state.phase === 'minigame'
    ? { type: 'result', player: m.state.current, result: { seats: m.state.mini!.players.map(() => ({ score: Math.round(random() * 1000), tie: random() })), success: random() < 0.6 } }
    : botCommand(m, random));
  /** Speelt een race met willekeurige uitslagen. */
  function play(seed: number, players = 4) {
    const key = `${seed}-${players}`, old = done.get(key);
    if (old) return old;
    const m = new Match(board, players, seed), random = makeRandom(seed), log: GameEvent[] = [];
    for (let guard = 0; m.state.phase !== 'over' && guard < 4000; guard++) log.push(...m.dispatch(move(m, random)));
    done.set(key, { m, log });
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
  it('loopt ook met twee of drie spelers uit, en geeft na elke uitslag de beurt door', () => {
    for (const n of [2, 3]) for (let seed = 1; seed <= 60; seed++) {
      const { m, log } = play(seed, n), turns = log.flatMap((e) => (e.type === 'turn' || e.type === 'skipped' ? [e.player] : []));
      expect(m.state.players[m.state.winner!].tile).toBe(board.finish);
      turns.forEach((p, i) => expect(p).toBe((i + 1) % n));
      for (const s of setups(log)) { expect(modesFor(n)).toContain(s.mode); expect(s.players.every((p) => p < n)).toBe(true); expect(new Set(s.players).size).toBe(s.players.length); }
    }
  });
  it('laat alle negen games van het rad langskomen voordat er één terugkomt', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const m = new Match(board, 4, seed, { ...DEFAULT_RULES, minigames: false }), random = makeRandom(seed), games: AnyGame[] = [];
      while (m.state.phase !== 'over') {
        if (m.state.phase === 'minigame') { games.push(m.state.mini!.game); m.dispatch({ type: 'result', player: m.state.current, result: fromRanking(m.state.mini!.players.map((_, i) => i)) }); } else m.dispatch(botCommand(m, random));
      }
      for (let i = 0; i + 9 <= games.length; i += 9) expect(new Set(games.slice(i, i + 9)).size).toBe(9);
    }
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
  it('geeft bij een game van het rad alleen de draaier een schelp, en alleen als die wint; gems zijn er voor iedereen', () => {
    for (let seed = 1; seed <= 80; seed++) {
      const { log } = play(seed);
      log.forEach((e, i) => {
        if (e.type !== 'placed' || e.setup.prize === 'steps') return;
        const { placings } = e.outcome, paid = log.slice(i + 1, i + 1 + placings.length);
        expect(paid.map((g) => g.type === 'gems' && [g.player, g.amount])).toEqual(placings.map((p) => [p.player, PRIZE_GEMS[e.setup.prize][p.place - 1]]));
        const next = log[i + 1 + placings.length]; if (e.outcome.hostWon) { expect(next.type).toBe('treasure'); expect(next.player).toBe(e.setup.host); }
        // Na een duelhandschoen draait dezelfde speler nog, en wie een donderwolk heeft slaat over.
        else expect(['turn', 'skipped', 'spun']).toContain(next.type);
      });
    }
  });
  /** Zet spelers op vakjes van het hoofdpad en start een minigame op het vakje van speler 0. */
  function stage(tiles: number[], mode: Mode, seed = 5) {
    for (let k = seed; ; k++) {
      const m = new Match(board, tiles.length, k), s = m.state;
      tiles.forEach((t, i) => { s.players[i].tile = t; s.players[i].trail = Array.from({ length: t + 1 }, (_, j) => j); });
      s.spots = [tiles[0] + 1, tiles[0] + 2, tiles[0] + 3, tiles[0] + 4, tiles[0] + 5];
      m.dispatch({ type: 'spin', player: 0 });
      if (s.phase === 'minigame' && s.mini!.prize === 'steps' && s.mini!.mode === mode) return m;
    }
  }
  const { finish } = board;
  it('laat bij twee spelers op de finish de hoogste plaats winnen', () => {
    const m = stage([10, finish - 1, finish - 2, 0], 'ffa');
    const log = m.dispatch({ type: 'result', player: 0, result: points(1, 500, 900, 0) }), moves = log.flatMap((e) => (e.type === 'bonus' ? [e] : []));
    expect(moves.map((e) => [e.player, e.amount, e.path.length])).toEqual([[2, 3, 2], [1, 2, 1], [0, 1, 1], [3, -1, 0]]);
    expect(log.at(-1)).toEqual({ type: 'won', player: 2 }); expect(m.state.phase).toBe('over'); expect(m.state.players.map((p) => p.tile).slice(1)).toEqual([finish, finish, 0]);
    expect(() => m.dispatch({ type: 'spin', player: 0 })).toThrow();
  });
  it('laat bij een gedeelde plaats en na samenwerken winnen wie het dichtst bij de finish was', () => {
    const coop = stage([10, finish - 3, finish - 1, finish - 2], 'coop'), log = coop.dispatch({ type: 'result', player: 0, result: { ...points(9, 900, 5, 3), success: true } });
    expect(coop.state.winner).toBe(2); expect(log.flatMap((e) => (e.type === 'bonus' ? [e.player] : []))).toEqual([2, 3, 1, 0]);
    const ffa = stage([10, finish - 3, finish - 1, 20], 'ffa'); ffa.dispatch({ type: 'result', player: 0, result: points(9, 900, 900, 3) }); expect(ffa.state.winner).toBe(2);
    // Is samen de finish precies even ver, dan telt wie het meeste deed.
    const even = stage([10, finish - 2, finish - 2, 20], 'coop'); even.dispatch({ type: 'result', player: 0, result: { ...points(9, 4, 5, 3), success: true } }); expect(even.state.winner).toBe(2);
  });
  it('start door bonusstappen geen effect of nieuwe minigame, en geeft de beurt aan de volgende', () => {
    const slip = board.tiles.find((t) => t.kind === 'slip')!, m = stage([10, 20, 30, 40], 'ffa'), s = m.state;
    s.players[1].tile = slip.prev[0]; s.players[1].trail = [0, slip.prev[0]]; s.spots = [23, 31, 32, 33];
    const log = m.dispatch({ type: 'result', player: 0, result: points(100, 0, 900, 500) });
    expect(log.map((e) => e.type)).toEqual(['placed', 'gems', 'gems', 'gems', 'gems', 'bonus', 'bonus', 'bonus', 'bonus', 'turn']);
    expect(s.players[2].tile).toBe(33); expect(s.players[1].tile).toBe(0); expect([s.current, s.phase, s.mini]).toEqual([1, 'spin', null]);
  });
  it('gaat na de schatschelp verder met de gewone regels: langs een splitsing, op een minigamevakje of over de finish', () => {
    const split = board.tiles.find((t) => t.kind === 'split')!, win = (tile: number, spots: number[] = []) => {
      const m = new Match(board, 4, 1), s = m.state;
      Object.assign(s, { phase: 'treasure', spots, mini: setup({ prize: 'party' }), lastGame: 'color-crash' }); s.players[0].tile = tile; s.players[0].trail = [0, tile];
      return { s, m, log: m.dispatch({ type: 'open', player: 0, shell: 2 }) };
    };
    const a = win(split.id - 1); expect(a.s.phase).toBe('choose'); expect(a.s.remaining).toBeGreaterThanOrEqual(5); expect(a.s.mini).toBe(null);
    a.m.dispatch({ type: 'choose', player: 0, to: split.next[0] }); expect(a.s.remaining).toBe(0);
    const b = win(56, [62, 64, 66]); expect(b.s.phase).toBe('minigame'); expect(b.s.mini).toMatchObject({ prize: 'steps', host: 0 }); expect(b.s.mini!.game).not.toBe('color-crash'); expect(b.s.current).toBe(0);
    const c = win(finish - 4); expect(c.log.at(-1)).toEqual({ type: 'won', player: 0 });
  });
  it('houdt elk apparaat gelijk: dezelfde commando’s via de lijn geven precies dezelfde stand', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const a = new Match(board, 4, seed), b = new Match(board, 4, seed), random = makeRandom(seed);
      while (a.state.phase !== 'over') {
        const cmd = move(a, random);
        expect(b.dispatch(JSON.parse(JSON.stringify(cmd)))).toEqual(a.dispatch(cmd));
        expect(JSON.parse(JSON.stringify(a.state))).toStrictEqual(b.state);
      }
    }
  });
  it('weigert onzin van een ander apparaat zonder dat de stand verandert', () => {
    const refuse = (m: Match, list: unknown[]) => { const before = JSON.stringify(m.state); for (const cmd of list) expect(() => m.dispatch(cmd as Command), JSON.stringify(cmd)).toThrow(); expect(JSON.stringify(m.state)).toBe(before); };
    const at = (phase: string, extra: object = {}) => { const m = new Match(board, 4, 3); Object.assign(m.state, { phase }, extra); return m; };
    refuse(at('spin'), [null, 3, {}, { type: 'spin' }, { type: 'spin', player: '0' }, { type: 'spin', player: 1 }, { type: 'roll', player: 0 }, { type: 'toString', player: 0 }]);
    refuse(at('choose', { remaining: 3 }), [{ type: 'choose', player: 0 }, { type: 'choose', player: 0, to: '1' }, { type: 'choose', player: 0, to: 9 }, { type: 'choose', player: 0, to: [1] }, { type: 'spin', player: 0 }]);
    refuse(at('opponent'), [0, 4, -1, 1.5, '1', null].map((opponent) => ({ type: 'challenge', player: 0, opponent })));
    refuse(at('treasure', { mini: setup({ prize: 'duel' }) }), [3, -1, 0.5, '0', null].map((shell) => ({ type: 'open', player: 0, shell })));
    refuse(at('minigame', { mini: setup() }), [undefined, null, [], points(1, 2, 3), points(1, 2, 3, Infinity), { seats: [null, null, null, null] }, { ...points(1, 2, 3, 4), teams: [1, 2] }].map((result) => ({ type: 'result', player: 0, result })));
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
