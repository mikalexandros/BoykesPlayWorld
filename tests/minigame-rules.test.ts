import { describe, expect, it } from 'vitest';
import { makeRandom } from '../src/core/rng';
import { botCommand } from '../src/game/ai';
import { distancesToFinish } from '../src/game/board';
import { DIFFICULTIES, LEVELS } from '../src/game/difficulty';
import { PRIZE_GEMS } from '../src/game/items';
import { DEFAULT_RULES, Match, type Command, type GameEvent } from '../src/game/match';
import { drawGame, drawMinigame, GAMES, modesFor, placeMinigames, rankMinigame, STEPS, validResult, type GameId, type MiniResult, type MinigameSetup, type Mode } from '../src/game/minigame-rules';
import { boardOf, MAPS } from '../src/world/maps';
import { anyResult, board, kinds, mean, place, play as race } from './helpers/board';

const boykes = boardOf(MAPS[0].id);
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
  it('geeft na een duelhandschoen geen stappen, en zegt of de uitdager won', () => {
    const duel = setup({ mode: 'duel', prize: 'duel', players: [1, 2], teams: [0, 1], host: 2 });
    expect(steps(duel, points(900, 100))).toEqual({ 1: 0, 2: 0 });
    expect(rankMinigame(duel, points(900, 100)).hostWon).toBe(false); expect(rankMinigame(duel, points(100, 900)).hostWon).toBe(true);
    // Gelijk eindigen is ook winnen.
    expect(rankMinigame(duel, points(500, 500)).hostWon).toBe(true);
  });
  it('keurt een kapotte uitslag af', () => {
    expect(validResult(setup(), points(1, 2, 3, 4))).toBe(true);
    for (const bad of [null, {}, points(1), points(1, 2, 3, NaN), { ...points(1, 2, 3, 4), teams: ['x'] }, { seats: [1, 2, 3, 4] }]) expect(validResult(setup(), bad as never), JSON.stringify(bad)).toBe(false);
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
    const random = makeRandom(9), size: Record<string, number[]> = { ffa: [1, 1, 1, 1], duel: [1, 1], teams: [2, 2] };
    for (const mode of modesFor(4)) for (let host = 0; host < 4; host++) {
      const s = drawMinigame(random, 4, host, { game: 'line-rush', mode });
      expect(s.players).toContain(host);
      expect(Array.from({ length: Math.max(...s.teams) + 1 }, (_, t) => s.teams.filter((x) => x === t).length)).toEqual(size[mode]);
      expect(new Set(s.players).size).toBe(s.players.length);
    }
    const seen = new Set(Array.from({ length: 200 }, () => drawMinigame(random, 4, 0, { game: 'line-rush' }).mode));
    expect(seen.size).toBe(3);
    // De handschoen kiest zelf wie de tegenstander is.
    for (const opponent of [0, 1, 3]) expect(drawMinigame(random, 4, 2, { game: 'line-rush', mode: 'duel', prize: 'duel', opponent }).players).toEqual([2, opponent].sort());
  });
  it('kiest met minder spelers alleen vormen die dan kunnen; met zijn tweeën altijd een duel', () => {
    const random = makeRandom(4), count = (n: number) => { const c: Partial<Record<Mode, number>> = {}; for (let i = 0; i < 1000; i++) { const s = drawMinigame(random, n, i % n, { game: 'line-rush' }); c[s.mode] = (c[s.mode] ?? 0) + 1; expect(s.players.every((p) => p < n)).toBe(true); expect(s.players).toContain(s.host); } return c; };
    const two = count(2), three = count(3);
    expect(Object.keys(two).sort()).toEqual(['duel']);
    expect(Object.keys(three).sort()).toEqual(['duel', 'ffa']); expect(three.ffa).toBeGreaterThan(500);
    expect(drawMinigame(random, 3, 0, { game: 'line-rush', mode: 'teams' }).mode).toBe('ffa');
  });
});

describe.each(MAPS.map((m) => m.id))('minigamevakjes op %s', (id) => {
  const board = boardOf(id), dist = distancesToFinish(board);
  it.each(DIFFICULTIES)('liggen op %s verspreid, elke race anders, nooit op een bijzonder vakje en nooit naast elkaar', (difficulty) => {
    const seen = new Set<string>(), hits = board.tiles.map(() => 0), share = LEVELS[difficulty].spots;
    for (let seed = 1; seed <= 400; seed++) {
      const spots = placeMinigames(board, dist, makeRandom(seed), share);
      expect(spots.length).toBeGreaterThanOrEqual(4); expect(spots.length).toBeLessThanOrEqual(14);
      for (const s of spots) {
        const t = board.tiles[s]; hits[s]++;
        expect([t.kind, t.gems, t.shop]).toEqual(['normal', 0, null]); expect([...t.next, ...t.prev].some((n) => spots.includes(n))).toBe(false);
        expect(dist[s]).toBeGreaterThan(3); expect(dist[s]).toBeLessThan(dist[board.start] - 1);
      }
      seen.add(spots.join());
    }
    expect(seen.size).toBeGreaterThan(360);
    // Elk gewoon vakje komt ongeveer even vaak aan de beurt.
    const used = hits.filter(Boolean); expect(used.length).toBeGreaterThan(15); expect(Math.max(...used) / Math.min(...used)).toBeLessThan(3);
  });
});

describe('wedstrijd met minigames', () => {
  const done = new Map<string, ReturnType<typeof race>>();
  const move = (m: Match, random: () => number): Command => (m.state.phase === 'minigame' ? anyResult(m, random) : botCommand(m, random));
  /** Speelt een race met willekeurige uitslagen, en onthoudt hem voor de volgende test. */
  function play(seed: number, players = 4) { const key = `${seed}-${players}`; if (!done.has(key)) done.set(key, race(seed, { players })); return done.get(key)!; }
  const setups = (log: GameEvent[]) => log.flatMap((e) => (e.type === 'minigame' ? [e.setup] : []));
  it('loopt altijd uit en start drie tot vijf minigames per wedstrijd', () => {
    const games = Array.from({ length: 200 }, (_, i) => { const { m, log } = play(i + 1); expect(m.state.players[m.state.winner!].tile).toBe(board.finish); return setups(log).length; });
    expect(mean(games)).toBeGreaterThan(2); expect(mean(games)).toBeLessThan(5.5);
  });
  it('loopt ook met twee of drie spelers uit, en geeft na elke uitslag de beurt door', () => {
    for (const n of [2, 3]) for (let seed = 1; seed <= 60; seed++) {
      const { m, log } = play(seed, n), turns = log.flatMap((e) => (e.type === 'turn' || e.type === 'skipped' ? [e.player] : []));
      expect(m.state.players[m.state.winner!].tile).toBe(board.finish);
      turns.forEach((p, i) => expect(p).toBe((i + 1) % n));
      for (const s of setups(log)) { expect(modesFor(n)).toContain(s.mode); expect(s.players.every((p) => p < n)).toBe(true); expect(new Set(s.players).size).toBe(s.players.length); }
    }
  });
  it('laat alle vijf de games langskomen voordat er één terugkomt, en kiest op een vakje elke vorm', () => {
    const modes = new Set<string>(), games = new Set<string>();
    for (let seed = 1; seed <= 200; seed++) {
      const all = setups(play(seed).log);
      expect(new Set(all.slice(0, 5).map((s) => s.game)).size).toBe(Math.min(5, all.length));
      all.forEach((s, i) => { expect(s.players).toContain(s.host); if (i) expect(s.game).not.toBe(all[i - 1].game); if (s.prize === 'steps') { modes.add(s.mode); games.add(s.game); } else expect(s.mode).toBe('duel'); });
    }
    expect(modes.size).toBe(3); expect(games.size).toBe(GAMES.length);
  });
  it('verplaatst spelers precies zoals de uitslag zegt, behalve bij start en finish', () => {
    for (let seed = 1; seed <= 80; seed++) for (const e of play(seed).log) {
      if (e.type !== 'bonus') continue;
      expect([3, 2, 1, -1]).toContain(e.amount);
      const end = e.path.at(-1);
      if (e.path.length !== Math.abs(e.amount)) expect(end === undefined || end === board.finish || end === board.start).toBe(true);
    }
  });
  it('geeft na een duelhandschoen alleen de uitdager een schelp, en alleen als die wint; gems zijn er voor allebei', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const { log } = play(seed);
      log.forEach((e, i) => {
        if (e.type !== 'placed' || e.setup.prize === 'steps') return;
        const { placings } = e.outcome, paid = log.slice(i + 1, i + 1 + placings.length);
        expect(paid.map((g) => g.type === 'gems' && [g.player, g.amount])).toEqual(placings.map((p) => [p.player, PRIZE_GEMS[e.setup.prize][p.place - 1]]));
        const next = log[i + 1 + placings.length]; if (e.outcome.hostWon) { expect(next.type).toBe('treasure'); expect(next.player).toBe(e.setup.host); }
        // Dezelfde speler draait daarna nog.
        else { expect(next.type).toBe('spun'); expect(next.player).toBe(e.setup.host); }
      });
    }
  });
  /** Zet spelers op vakjes van het hoofdpad, terwijl er een minigame loopt die speler 0 begon. */
  function stage(tiles: number[]) {
    const m = new Match(board, tiles.length, 5); tiles.forEach((t, i) => place(m.state.players[i], t));
    Object.assign(m.state, { phase: 'minigame', mini: setup(), spots: [] }); return m;
  }
  const { finish } = board;
  it('laat bij twee spelers op de finish de hoogste plaats winnen', () => {
    const m = stage([10, finish - 1, finish - 2, 0]);
    const log = m.dispatch({ type: 'result', player: 0, result: points(1, 500, 900, 0) }), moves = log.flatMap((e) => (e.type === 'bonus' ? [e] : []));
    expect(moves.map((e) => [e.player, e.amount, e.path.length])).toEqual([[2, 3, 2], [1, 2, 1], [0, 1, 1], [3, -1, 0]]);
    expect(log.at(-1)).toEqual({ type: 'won', player: 2 }); expect(m.state.phase).toBe('over'); expect(m.state.players.map((p) => p.tile).slice(1)).toEqual([finish, finish, 0]);
    expect(() => m.dispatch({ type: 'spin', player: 0 })).toThrow();
  });
  it('laat bij een gedeelde plaats winnen wie het dichtst bij de finish was', () => {
    const m = stage([10, finish - 3, finish - 1, 20]); m.dispatch({ type: 'result', player: 0, result: points(9, 900, 900, 3) }); expect(m.state.winner).toBe(2);
  });
  it('start door bonusstappen geen effect of nieuwe minigame, en geeft de beurt aan de volgende', () => {
    // Speler 2 komt op een minigamevakje, speler 3 staat voor een winkel en speler 1 loopt langs een karamel.
    const m = stage([5, 46, 30, 43]), s = m.state; s.spots = [33]; s.traps = [{ tile: 47, by: 0 }];
    const log = m.dispatch({ type: 'result', player: 0, result: points(0, 500, 900, 100) });
    expect(log.map((e) => e.type)).toEqual(['placed', 'gems', 'gems', 'gems', 'gems', 'bonus', 'bonus', 'bonus', 'bonus', 'turn']);
    expect(s.players.map((p) => p.tile)).toEqual([4, 48, 33, 44]); expect([s.current, s.phase, s.mini]).toEqual([1, 'spin', null]);
  });
  it('gaat na de schatschelp verder met de gewone regels: langs een splitsing, op een minigamevakje of over de finish', () => {
    const split = board.tiles.find((t) => t.kind === 'split')!, win = (tile: number, spots: number[] = []) => {
      const m = new Match(board, 4, 1), s = m.state;
      Object.assign(s, { phase: 'treasure', spots, mini: setup({ prize: 'duel' }), lastGame: 'color-crash' }); place(s.players[0], tile);
      return { s, m, log: m.dispatch({ type: 'open', player: 0, shell: 2 }) };
    };
    const a = win(split.id - 1); expect(a.s.phase).toBe('choose'); expect(a.s.remaining).toBeGreaterThanOrEqual(3); expect(a.s.mini).toBe(null);
    a.m.dispatch({ type: 'choose', player: 0, to: split.next[0] }); expect(a.s.remaining).toBe(0);
    const b = win(46, [50, 52, 54]); expect(b.s.phase).toBe('minigame'); expect(b.s.mini).toMatchObject({ prize: 'steps', host: 0 }); expect(b.s.mini!.game).not.toBe('color-crash'); expect(b.s.current).toBe(0);
    const c = win(finish - 4); expect(c.log.at(-1)).toEqual({ type: 'won', player: 0 });
  });
  it('houdt elk apparaat gelijk, op elk niveau: dezelfde commando’s via de lijn geven precies dezelfde stand', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const rules = { ...DEFAULT_RULES, difficulty: DIFFICULTIES[seed % 3] }, a = new Match(board, 4, seed, rules), b = new Match(board, 4, seed, rules), random = makeRandom(seed);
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
    refuse(at('spin'), [null, 3, {}, { type: 'spin' }, { type: 'spin', player: '0' }, { type: 'spin', player: 1 }, { type: 'toString', player: 0 }]);
    refuse(at('choose', { remaining: 3 }), [{ type: 'choose', player: 0 }, { type: 'choose', player: 0, to: '1' }, { type: 'choose', player: 0, to: 9 }, { type: 'choose', player: 0, to: [1] }, { type: 'spin', player: 0 }]);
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
    expect(on.state.spots.length).toBeGreaterThan(3); expect(off.state.spots).toEqual([]);
    const slot = (m: Match) => { const [e] = m.dispatch({ type: 'spin', player: 0 }); return e.type === 'spun' ? e.steps : null; };
    expect(slot(on)).toEqual(slot(off));
  });
});

describe('minigames uit', () => {
  it('verkoopt de Duelhandschoen niet, maar houdt wel vier dingen op de toonbank', () => {
    const shop = boykes.shops.find((w) => w.special === 'duel')!, stock = (minigames: boolean, seed: number) => {
      const m = new Match(boykes, 2, seed, { ...DEFAULT_RULES, minigames }), out: string[][] = [];
      for (const { id } of boykes.shops) { const events: GameEvent[] = []; m.state.players[0].gems = 99; (m as unknown as { enter(p: unknown, id: string, e: GameEvent[]): void }).enter(m.state.players[0], id, events); const e = events[0]; if (e.type === 'shop') out.push(e.stock); }
      return out;
    };
    expect(shop).toBeTruthy();
    for (let seed = 1; seed <= 40; seed++) { const off = stock(false, seed); expect(off.flat()).not.toContain('duel'); for (const s of off) expect(new Set(s).size).toBe(4); }
    expect(stock(true, 1).flat()).toContain('duel');
  });
});

describe('de laatste loodjes', () => {
  it('slaat na een minigame alleen over wie een wolk heeft, ook als die al bijna won', () => {
    const m = new Match(board, 3, 5); m.state.players.forEach((p) => place(p, 46)); m.state.players[1].cloud = true;
    Object.assign(m.state, { phase: 'minigame', mini: setup({ players: [0, 1, 2], teams: [0, 1, 2] }) });
    expect(kinds(m.dispatch({ type: 'result', player: 0, result: points(1, 2, 3) })).slice(-2)).toEqual(['skipped', 'turn']); expect(m.state.current).toBe(2);
  });
});
