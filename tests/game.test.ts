import { describe, expect, it } from 'vitest';
import { makeRandom } from '../src/core/rng';
import { botCommand } from '../src/game/ai';
import { Scorebook } from '../src/game/awards';
import { distancesToFinish } from '../src/game/board';
import { botSkill, DIFFICULTIES, isDifficulty, LEVELS, type Difficulty } from '../src/game/difficulty';
import { BAG, GIFT, itemInfo, ITEMS, LOOT, PINCH, PRIZE_GEMS, RARE, START_GEMS, STICKY, type ItemId } from '../src/game/items';
import { DEFAULT_RULES, Match, type GameEvent } from '../src/game/match';
import { rankMinigame, type MinigameSetup } from '../src/game/minigame-rules';
import { TREASURE, WHEELS, type TileWheel } from '../src/game/wheel';
import { boardOf, MAPS } from '../src/world/maps';
import { board, kinds, mean, place, play, SPLITS } from './helpers/board';

/** Alleen draaien, lopen, winkels en voorwerpen: de minigamevakjes en de vakjes met een rad staan uit, die hebben hun eigen tests. */
const PLAIN = { ...DEFAULT_RULES, minigames: false, tileEffects: false }, dist = distancesToFinish(board), REACH = LEVELS.normal.max;
/** Uitslag waarin deze spelers in deze volgorde eindigen. */
const inOrder = (m: Match, ...ranking: number[]) => ({ seats: m.state.mini!.players.map((p) => ({ score: 1000 - 100 * ranking.indexOf(p), tie: 0 })) });
/** Speler 0 is aan de beurt en heeft deze voorwerpen. */
function holding(bag: ItemId[], tiles = [30, 33, 36, 20], difficulty: Difficulty = 'normal') {
  const m = new Match(board, 4, 5, { ...PLAIN, difficulty }); m.state.players.forEach((p, i) => place(p, tiles[i])); m.state.players[0].bag = bag;
  return m;
}

describe('moeilijkheid', () => {
  it('bepaalt de getallen op het rad: easy 3-10, normal 2-7, hard 1-5', () => {
    const range = { easy: [3, 10], normal: [2, 7], hard: [1, 5] };
    for (const d of DIFFICULTIES) {
      const [lo, hi] = range[d], m = new Match(board, 4, 1, { ...PLAIN, difficulty: d });
      expect([...WHEELS[d].blauw].sort((a, b) => a - b)).toEqual(Array.from({ length: hi - lo + 1 }, (_, i) => lo + i));
      expect(m.wheel).toBe(WHEELS[d].blauw); expect(m.reach).toBe(hi);
    }
  });
  it.each(DIFFICULTIES)('geeft op %s elk getal evenveel kans, ook later in de race', (difficulty) => {
    const first = new Map<number, number>(), later = new Map<number, number>(), n = 20_000, rules = { ...PLAIN, difficulty }, tell = (m: Map<number, number>, k: number) => m.set(k, (m.get(k) ?? 0) + 1);
    for (let seed = 0; seed < n; seed++) {
      const m = new Match(board, 4, seed * 7919, rules);
      for (const book of [first, later]) for (const e of m.dispatch({ type: 'spin', player: m.state.current })) if (e.type === 'spun') { expect(m.wheel[e.slot]).toBe(e.steps); tell(book, e.steps); }
    }
    for (const book of [first, later]) { expect(book.size).toBe(WHEELS[difficulty].blauw.length); for (const h of book.values()) expect(Math.abs(h / n * WHEELS[difficulty].blauw.length - 1)).toBeLessThan(0.1); }
  });
  it('laat bots op easy hun tas vaak vergeten en op hard nooit', () => {
    const uses = DIFFICULTIES.map((d) => { const rand = makeRandom(8), m = holding(['raket'], [46, 50, 50, 50], d); let n = 0; for (let i = 0; i < 1000; i++) if (botCommand(m, rand).type === 'use') n++; return n / 1000; });
    expect(uses[0]).toBeCloseTo(1 - LEVELS.easy.slip, 1); expect(uses[1]).toBeCloseTo(1 - LEVELS.normal.slip, 1); expect(uses[2]).toBe(1);
  });
  it('laat bots op easy een kans op de finish missen die een bot op hard altijd pakt', () => {
    const straight = DIFFICULTIES.map((d) => {
      const rand = makeRandom(4), m = new Match(board, 4, 1, { ...PLAIN, difficulty: d }), s = m.state; let n = 0;
      // Vlak voor de finish een zijweg maken, waarvan alleen de korte kant ver genoeg komt.
      place(s.players[0], 30); s.phase = 'choose'; s.remaining = dist[31] + 1;
      for (let i = 0; i < 500; i++) { const c = botCommand(m, rand); if (c.type === 'choose' && c.to === 31) n++; }
      return n / 500;
    });
    expect(straight[2]).toBe(1); expect(straight[0]).toBeLessThan(0.8);
  });
  it('houdt de bots in een minigame binnen hun niveau, overal gelijk', () => {
    for (const d of DIFFICULTIES) for (let seed = -500; seed < 500; seed++) for (let seat = 0; seat < 4; seat++) {
      const v = botSkill(d, seed * 7919, seat), [lo, hi] = LEVELS[d].skill;
      expect(v).toBeGreaterThanOrEqual(lo); expect(v).toBeLessThanOrEqual(hi); expect(botSkill(d, seed * 7919, seat)).toBe(v);
    }
    expect(LEVELS.easy.skill[1]).toBeLessThan(LEVELS.normal.skill[0]); expect(LEVELS.normal.skill[1]).toBeLessThan(LEVELS.hard.skill[0]);
    for (const v of ['easy', 'normal', 'hard']) expect(isDifficulty(v)).toBe(true);
    for (const v of ['', 'Easy', null, 1, 'toString']) expect(isDifficulty(v)).toBe(false);
  });
});

describe('spelregels', () => {
  it('laat spelers om de beurt draaien tot iemand de finish haalt', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const { m, log } = play(seed, { rules: PLAIN });
      // Wie een donderwolk boven zich heeft, wordt overgeslagen maar houdt zijn plek in de rij.
      const order = [0, ...log.flatMap((e) => (e.type === 'turn' || e.type === 'skipped' ? [e.player] : []))];
      order.forEach((p, i) => expect(p).toBe(i % 4));
      expect(m.state.round).toBe(1 + Math.floor((order.length - 1) / 4));
      const spins = log.flatMap((e) => (e.type === 'spun' ? [e.player] : [])), turns = [0, ...log.flatMap((e) => (e.type === 'turn' ? [e.player] : []))];
      expect(spins).toEqual(turns.slice(0, spins.length));
      expect(turns.length - spins.length).toBeLessThanOrEqual(1); // met een raket kun je finishen zonder te draaien
      expect(m.state.players[m.state.winner!].tile).toBe(board.finish);
    }
  });
  it('zet precies het aantal stappen van het rad, de schelp of de raket', () => {
    for (let seed = 1; seed <= 40; seed++) {
      let owed = 0;
      for (const e of play(seed, { rules: PLAIN }).log) {
        if (e.type === 'used' && e.item === 'raket') owed = REACH;
        if (e.type === 'spun') { expect(owed).toBe(0); owed = e.steps; }
        if (e.type === 'treasure') owed = e.values[e.shell];
        if (e.type === 'step') { owed--; expect(e.left).toBe(owed); }
        if (e.type === 'stuck') owed -= e.lost;
        if (e.type === 'turn') expect(owed).toBe(0);
      }
    }
  });
  it('houdt van iedereen een echte route bij', () => {
    for (let seed = 1; seed <= 20; seed++) for (const q of play(seed).m.state.players) { expect(q.trail.at(-1)).toBe(q.tile); q.trail.slice(1).forEach((t, i) => expect(board.tiles[q.trail[i]].next).toContain(t)); }
  });
  it('finisht ook met een getal dat te groot is: wat over is vervalt', () => {
    for (const [left, difficulty] of [[1, 'easy'], [2, 'easy'], [1, 'normal'], [3, 'hard']] as const) {
      const m = holding(['slinger'], [board.finish - left, 0, 0, 0], difficulty), log = m.dispatch({ type: 'use', player: 0, item: 'slinger', steps: m.reach });
      expect(kinds(log)).toEqual(['used', 'spun', ...Array(left).fill('step'), 'won']);
      expect(m.state).toMatchObject({ phase: 'over', winner: 0, remaining: 0 });
    }
  });
  it('loopt met een groot getal over twee splitsingen heen', () => {
    const m = holding(['slinger'], [13, 0, 0, 0], 'easy'), log = m.dispatch({ type: 'use', player: 0, item: 'slinger', steps: 10 });
    expect(log.at(-1)).toEqual({ type: 'choice', player: 0, options: [15, 60], remaining: 9 });
    m.dispatch({ type: 'choose', player: 0, to: 60 });
    // Via 60, 61, 62 en 20 door naar 25; onderweg glijdt er niets.
    expect(m.state.players[0].tile).toBe(25); expect(m.state).toMatchObject({ phase: 'spin', current: 1 });
  });
  it('laat beginnen wie er geloot is, en telt vanaf die speler de rondes', () => {
    for (let first = 0; first < 4; first++) {
      const { m, log } = play(first + 3, { rules: { ...PLAIN, first } }), order = [first, ...log.flatMap((e) => (e.type === 'turn' || e.type === 'skipped' ? [e.player] : []))];
      order.forEach((p, i) => expect(p).toBe((first + i) % 4));
      expect(m.state.round).toBe(1 + Math.floor((order.length - 1) / 4));
    }
  });
  it('is deterministisch en verandert niets bij een ongeldig commando', () => {
    expect(play(42).log).toEqual(play(42).log);
    const m = new Match(board, 4, 1), before = JSON.stringify(m.state);
    expect(() => m.dispatch({ type: 'spin', player: 2 })).toThrow();
    expect(() => m.dispatch({ type: 'choose', player: 0, to: 1 })).toThrow();
    expect(() => m.dispatch({ type: 'open', player: 0, shell: 0 })).toThrow();
    expect(() => m.dispatch({ type: 'dans', player: 0 } as never)).toThrow();
    expect(JSON.stringify(m.state)).toBe(before);
  });
  it('laat een bot vaker de korte route nemen als hij achterligt', () => {
    const [split] = SPLITS, rand = makeRandom(6), share = (others: number) => {
      const m = new Match(board, 4, 1, { ...PLAIN, difficulty: 'hard' }); m.state.phase = 'choose'; m.state.remaining = 2; m.state.players.forEach((p, i) => { p.tile = i ? others : split.from; });
      let n = 0; for (let i = 0; i < 2000; i++) { const c = botCommand(m, rand); if (c.type === 'choose' && c.to === split.tiles[0]) n++; }
      return n / 2000;
    };
    expect(share(board.start)).toBeCloseTo(0.35, 1); expect(share(50)).toBeCloseTo(0.74, 1);
  });
  it('duurt op easy hoogstens 12 rondes en op hard hoogstens 18, met een paar minigames', () => {
    for (const difficulty of DIFFICULTIES) {
      const all = Array.from({ length: 150 }, (_, s) => play(s * 31 + 1, { rules: { difficulty } })), rounds = mean(all.map((r) => r.m.state.round)), games = mean(all.map((r) => r.log.filter((e) => e.type === 'minigame').length));
      expect(rounds, difficulty).toBeGreaterThan(5); expect(rounds, difficulty).toBeLessThan(difficulty === 'easy' ? 12 : 18);
      expect(games, difficulty).toBeGreaterThan(2.5); expect(games, difficulty).toBeLessThan(6);
    }
  });
});

describe('gouden en rode raden', () => {
  /** Speler 0 staat op 45 en komt met 3 stappen op een vakje met dit rad. */
  function land(wheel: TileWheel, difficulty: Difficulty = 'normal', at = 46) {
    const m = holding(['slinger', 'bel'], [at, 0, 0, 0], difficulty); m.state.wheels[wheel] = [at + 3];
    return { m, me: m.state.players[0], events: m.dispatch({ type: 'use', player: 0, item: 'slinger', steps: 3 }) };
  }
  it('goud gaat van 2 tot twee keer het hoogste getal, op easy dus tot 20; rood blijft kleiner', () => {
    for (const d of DIFFICULTIES) {
      const { goud, rood } = WHEELS[d], up = (l: readonly number[]) => [...l].sort((a, b) => a - b), { max, back } = LEVELS[d];
      expect(up(goud)).toEqual(Array.from({ length: max }, (_, i) => 2 * i + 2)); expect(up(rood)).toEqual(Array.from({ length: back }, (_, i) => i + 1));
      expect(mean([...rood])).toBeLessThan(mean([...WHEELS[d].blauw]));
    }
    expect(Math.max(...WHEELS.easy.goud)).toBe(20);
  });
  it('liggen op elk niveau op het bord, los van elkaar en van de minigames', () => {
    for (const { id } of MAPS) for (const difficulty of DIFFICULTIES) for (let seed = 1; seed <= 60; seed++) {
      const own = boardOf(id), { spots, wheels: { goud, rood } } = new Match(own, 4, seed * 101, { ...DEFAULT_RULES, difficulty }).state, all = [...spots, ...goud, ...rood];
      expect(new Set(all).size).toBe(all.length);
      expect(spots.length).toBeGreaterThan(3); expect(goud.length).toBeGreaterThan(2); expect(rood.length).toBeGreaterThan(1);
      for (const t of all) expect(own.tiles[t]).toMatchObject({ kind: 'normal', gems: 0 });
      for (const t of [...goud, ...rood]) for (const n of own.tiles[t].next) expect([...goud, ...rood]).not.toContain(n);
    }
    expect(new Match(board, 4, 1, PLAIN).state.wheels).toEqual({ goud: [], rood: [] });
  });
  it('laten dezelfde speler meteen nog eens draaien, zonder zijn tas', () => {
    const { m, me, events } = land('goud');
    expect(events.at(-1)).toEqual({ type: 'wheel', player: 0, wheel: 'goud' });
    expect(m.state).toMatchObject({ phase: 'spin', current: 0, wheel: 'goud' }); expect(m.numbers).toBe(WHEELS.normal.goud);
    m.state.used = false; expect(m.usable('bel')).toBe(false); expect(botCommand(m, makeRandom(1))).toEqual({ type: 'spin', player: 0 });
    m.state.wheels.goud = []; const spins = me.spins, [spun] = m.dispatch({ type: 'spin', player: 0 });
    if (spun.type !== 'spun') throw new Error('niet gedraaid');
    expect(spun).toMatchObject({ wheel: 'goud', steps: WHEELS.normal.goud[spun.slot] }); expect(me.spins).toBe(spins);
    expect(me.tile).toBe(Math.min(board.finish, 49 + spun.steps)); expect(m.state.wheel).toBe('blauw');
  });
  it('rood brengt je zoveel vakjes terug, en daar begint niets', () => {
    const { m, me } = land('rood', 'easy'); m.state.spots = m.state.wheels.goud = [48, 47, 46, 43];
    const [spun, back, turn] = m.dispatch({ type: 'spin', player: 0 });
    if (spun.type !== 'spun' || back.type !== 'back') throw new Error('niet terug');
    expect(back).toMatchObject({ player: 0, steps: spun.steps }); expect(back.path).toHaveLength(spun.steps); expect(me.tile).toBe(49 - spun.steps);
    if (!board.tiles[me.tile].shop) expect(turn).toMatchObject({ type: 'turn', player: 1 });
    expect(m.state.wheel).toBe('blauw');
  });
  it('stoppen bij de start en kunnen de race niet laten vastlopen', () => {
    const { m, me } = land('rood', 'easy', 0); m.state.rng = 0;
    for (let i = 0; i < 1; i++) { const e = m.dispatch({ type: 'spin', player: 0 }).find((o) => o.type === 'back')!; expect(e.type === 'back' && e.path.length).toBe(Math.min(3, e.type === 'back' ? e.steps : 0)); expect(me.tile).toBeGreaterThanOrEqual(0); }
    for (let seed = 1; seed <= 200; seed++) { const { m: race, log } = play(seed, { rules: { difficulty: DIFFICULTIES[seed % 3] } }); expect(race.state.phase).toBe('over'); log.forEach((e, i) => { if (e.type === 'wheel') expect(log[i + 1]).toMatchObject({ type: 'spun', player: e.player, wheel: e.wheel }); }); }
  });
  it('werken ook na een raket: karamel plakt weer, en daarna draai je nog gewoon', () => {
    const m = holding(['raket'], [36, 0, 0, 0]); m.state.wheels.goud = [36 + REACH]; m.state.traps = [{ tile: 40, by: 1 }, { tile: 37 + REACH, by: 1 }];
    expect(m.dispatch({ type: 'use', player: 0, item: 'raket' }).at(-1)).toMatchObject({ type: 'wheel', wheel: 'goud' });
    const log = m.dispatch({ type: 'spin', player: 0 });
    expect(kinds(log)).toContain('stuck'); expect(m.state.traps).toHaveLength(1);
    if (m.state.phase === 'shop') m.dispatch({ type: 'leave', player: 0 });
    expect(m.state).toMatchObject({ phase: 'spin', current: 0, wheel: 'blauw', extra: null });
  });
});

describe('gems', () => {
  it('groeien op vaste vakjes en zijn er voor iedereen die langskomt', () => {
    const rich = board.tiles.filter((t) => t.gems);
    expect(rich.length).toBeGreaterThan(5);
    for (const e of play(3).log) if (e.type === 'step') expect(e.gems).toBe(board.tiles[e.to].gems);
    const m = holding(['raket'], [46, 24, 24, 24]);
    m.dispatch({ type: 'use', player: 0, item: 'raket' });
    expect(m.state.players[0].gems).toBe(START_GEMS + 2);
  });
  it('gaan na een duel naar allebei, de winnaar het meest', () => {
    const m = holding(['duel']); m.dispatch({ type: 'use', player: 0, item: 'duel', target: 3 });
    m.dispatch({ type: 'result', player: 0, result: inOrder(m, 3, 0) });
    expect(m.state.players.map((p) => p.gems - START_GEMS)).toEqual([PRIZE_GEMS.duel[1], 0, 0, PRIZE_GEMS.duel[0]]);
  });
  it('zijn er ook na een minigamevakje, en wie daarna stappen krijgt raapt onderweg op wat er groeit', () => {
    const m = new Match(board, 4, 5), s = m.state, [a, b, c, d] = PRIZE_GEMS.steps, rich = board.tiles.find((t) => t.gems && t.route === null)!.id;
    s.players.forEach((p, i) => place(p, [40, rich - 1, 30, 20][i]));
    Object.assign(s, { phase: 'minigame', mini: { game: 'color-crash', mode: 'ffa', players: [0, 1, 2, 3], teams: [0, 1, 2, 3], host: 0, prize: 'steps', seed: 1 } });
    const log = m.dispatch({ type: 'result', player: 0, result: inOrder(m, 1, 3, 2, 0) }), found = (id: number) => log.flatMap((e) => (e.type === 'bonus' && e.player === id ? e.gems : [])).reduce((x, y) => x + y, 0);
    expect(found(1)).toBeGreaterThan(0);
    expect(s.players.map((p) => p.gems - START_GEMS)).toEqual([d, a + found(1), c + found(2), b + found(3)]);
    expect(kinds(log)).toEqual(['placed', ...Array(4).fill('gems'), ...Array(4).fill('bonus'), 'turn']);
  });
  it('zijn gelijk voor wie even goed was, en de schelp is dan voor wie uitdaagde', () => {
    const m = holding(['duel']); m.dispatch({ type: 'use', player: 0, item: 'duel', target: 1 });
    m.dispatch({ type: 'result', player: 0, result: { seats: [{ score: 500, tie: 1 }, { score: 500, tie: 1 }] } });
    expect(m.state.players.map((p) => p.gems - START_GEMS)).toEqual([PRIZE_GEMS.duel[0], PRIZE_GEMS.duel[0], 0, 0]); expect(m.state.phase).toBe('treasure');
  });
  it('kloppen altijd met wat er is verdiend, uitgegeven en gepikt', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const { m, log } = play(seed), purse = [0, 1, 2, 3].map(() => START_GEMS), bags = [0, 1, 2, 3].map(() => [] as ItemId[]);
      const drop = (i: number, item: ItemId) => { expect(bags[i]).toContain(item); bags[i].splice(bags[i].indexOf(item), 1); };
      for (const e of log) {
        if (e.type === 'step') purse[e.player] += e.gems;
        if (e.type === 'effect' || e.type === 'bonus') purse[e.player] += e.gems.reduce((a, b) => a + b, 0);
        if (e.type === 'gems') purse[e.player] += e.amount;
        if (e.type === 'bought') { purse[e.player] -= e.price; bags[e.player].push(e.item); }
        if (e.type === 'used') drop(e.player, e.item);
        if (e.type === 'robbed') { purse[e.player] -= e.gems; purse[e.by] += e.gems; if (e.item) { drop(e.player, e.item); bags[e.by].push(e.item); } }
        if (e.type === 'stuck') { purse[e.player] -= e.gems; purse[e.by] += e.gems; }
        expect(Math.min(...purse)).toBeGreaterThanOrEqual(0);
        expect(Math.max(...bags.map((b) => b.length))).toBeLessThanOrEqual(BAG);
      }
      expect(m.state.players.map((p) => p.gems)).toEqual(purse);
      expect(m.state.players.map((p) => p.bag)).toEqual(bags);
    }
  });
});

describe('winkels', () => {
  /** Speler 0 staat twee stappen voor een winkel en loopt naar binnen. */
  const visit = (id: string, gems: number, bag: ItemId[] = [], seed = 1) => {
    const door = board.tiles.find((t) => t.shop === id)!, m = new Match(board, 4, seed, PLAIN), p = m.state.players[0];
    p.tile = board.tiles[door.prev[0]].prev[0]; p.trail = [p.tile]; p.gems = gems; p.bag = ['slinger', ...bag];
    return { m, p, events: m.dispatch({ type: 'use', player: 0, item: 'slinger', steps: 2 }) };
  };
  it('hebben twee krachten en twee streken, met altijd de specialiteit', () => {
    for (const w of board.shops) for (let seed = 1; seed <= 30; seed++) {
      const { m } = visit(w.id, 50, [], seed), { stock, phase } = m.state;
      expect(phase).toBe('shop'); expect(stock[0]).toBe(w.special); expect(new Set(stock).size).toBe(4);
      expect(stock.filter((i) => itemInfo(i).kind === 'kracht')).toHaveLength(2);
      expect(stock.slice(1).some((i) => RARE.includes(i))).toBe(false);
    }
  });
  it('verkopen wat je kunt betalen en dragen, en sluiten daarna vanzelf', () => {
    const { m, p } = visit('gat', 100), [a, b, c] = m.state.stock;
    m.dispatch({ type: 'buy', player: 0, item: a });
    expect(p.gems).toBe(100 - itemInfo(a).price); expect(m.state.stock).not.toContain(a);
    expect(() => m.dispatch({ type: 'buy', player: 0, item: a })).toThrow();
    m.dispatch({ type: 'buy', player: 0, item: b });
    expect(m.state.phase).toBe('shop');
    expect(kinds(m.dispatch({ type: 'buy', player: 0, item: c }))).toEqual(['bought', 'left', 'turn']);
    expect(p.bag).toEqual([a, b, c]); expect(m.state.current).toBe(1); expect(m.state.stock).toEqual([]);
  });
  it('laten je ook zonder aankoop vertrekken', () => {
    const { m, p } = visit('lucht', 40);
    expect(kinds(m.dispatch({ type: 'leave', player: 0 }))).toEqual(['left', 'turn']);
    expect(p.gems).toBe(40); expect(p.bag).toEqual([]);
  });
  it('weigeren wat te duur is of niet op de toonbank ligt', () => {
    const { m } = visit('gat', 12), before = JSON.stringify(m.state), missing = ITEMS.find((i) => !m.state.stock.includes(i.id))!.id;
    for (const item of ['raket', missing, 'zwaard'] as ItemId[]) expect(() => m.dispatch({ type: 'buy', player: 0, item })).toThrow();
    expect(() => m.dispatch({ type: 'spin', player: 0 })).toThrow();
    expect(() => m.dispatch({ type: 'leave', player: 1 })).toThrow();
    expect(JSON.stringify(m.state)).toBe(before);
  });
  it('geven wie niets kan betalen een handje gems mee', () => {
    const { m, p, events } = visit('schaar', 2);
    expect(events.find((e) => e.type === 'shop')).toMatchObject({ open: false });
    expect(p.gems).toBe(2 + GIFT); expect(m.state.phase).toBe('spin'); expect(m.state.current).toBe(1);
    const full = visit('schaar', 60, ['bel', 'bel', 'krab']);
    expect(full.events.find((e) => e.type === 'shop')).toMatchObject({ open: false });
    expect(full.p.gems).toBe(60);
  });
  it('gaan ook open als je er naartoe glijdt, niet als je blijft staan', () => {
    const m = holding(['slinger'], [13, 0, 0, 0]); m.rules.tileEffects = true; m.state.players[0].gems = 50;
    m.dispatch({ type: 'use', player: 0, item: 'slinger', steps: 3 });
    expect(kinds(m.dispatch({ type: 'choose', player: 0, to: 60 }))).toEqual(['step', 'step', 'effect', 'shop']); expect(m.state.players[0].tile).toBe(13);
    const duel = holding(['duel'], [12, 0, 0, 0]); duel.state.players[0].gems = 50;
    duel.dispatch({ type: 'use', player: 0, item: 'duel', target: 1 });
    expect(kinds(duel.dispatch({ type: 'result', player: 0, result: inOrder(duel, 1, 0) }))).not.toContain('shop');
  });
});

describe('voorwerpen', () => {
  it('mogen één keer per beurt, vóór het draaien, en alleen als het zin heeft', () => {
    const m = holding(['bel', 'krab', 'karamel']);
    m.dispatch({ type: 'use', player: 0, item: 'bel' });
    expect(m.state.phase).toBe('spin'); expect(m.usable('krab')).toBe(false);
    const before = JSON.stringify(m.state);
    expect(() => m.dispatch({ type: 'use', player: 0, item: 'krab', target: 1 })).toThrow();
    expect(JSON.stringify(m.state)).toBe(before);
    const fresh = holding(['krab', 'slinger', 'wissel'], [36, 0, 36, 20]), was = JSON.stringify(fresh.state);
    expect(fresh.targets('krab')).toEqual([2, 3]); expect(fresh.usable('wissel')).toBe(false);
    for (const bad of [{ item: 'raket' }, { item: 'krab' }, { item: 'krab', target: 0 }, { item: 'krab', target: 1 }, { item: 'krab', target: '2' }, { item: 'slinger' }, { item: 'slinger', steps: REACH + 1 }, { item: 'slinger', steps: 1 }, { item: 'slinger', steps: '3' }, { item: 'wissel', target: 3 }])
      expect(() => fresh.dispatch({ type: 'use', player: 0, ...bad } as never), JSON.stringify(bad)).toThrow();
    expect(JSON.stringify(fresh.state)).toBe(was);
  });
  it('toverslinger: het rad stopt op het gekozen getal, op elk niveau', () => {
    for (const d of DIFFICULTIES) for (const steps of WHEELS[d].blauw) {
      const m = holding(['slinger'], [46, 0, 0, 0], d), [, spun] = m.dispatch({ type: 'use', player: 0, item: 'slinger', steps });
      expect(spun).toEqual({ type: 'spun', player: 0, slot: WHEELS[d].blauw.indexOf(steps), steps, wheel: 'blauw' });
      expect(m.state.players[0].tile).toBe(46 + steps);
    }
    const hard = holding(['slinger'], [46, 0, 0, 0], 'hard'); expect(() => hard.dispatch({ type: 'use', player: 0, item: 'slinger', steps: 6 })).toThrow();
  });
  it('toverslinger: een bot kiest een getal dat bestaat, en het hoogste als er niets beters is', () => {
    for (const d of DIFFICULTIES) for (const at of [0, 13, 29, 46, 55]) {
      const m = holding(['slinger'], [at, 50, 50, 50], d), rand = makeRandom(at + 1);
      for (let i = 0; i < 50; i++) { const c = botCommand(m, rand); if (c.type === 'use') { expect(m.wheel).toContain(c.steps); if (at === 46) expect(c.steps).toBe(m.reach); } else expect(c.type).toBe('spin'); }
    }
  });
  it('turboraket: vliegt over karamel, mag bij een winkel naar binnen, en daarna draai je nog', () => {
    const m = holding(['raket'], [5, 0, 0, 0]); m.state.traps = [{ tile: 8, by: 2 }]; m.state.players[0].gems = 60;
    expect(kinds(m.dispatch({ type: 'use', player: 0, item: 'raket' }))).toEqual(['used', ...Array(REACH).fill('step'), 'shop']);
    expect(m.state).toMatchObject({ phase: 'shop', current: 0, traps: [{ tile: 8, by: 2 }] });
    expect(kinds(m.dispatch({ type: 'leave', player: 0 }))).toEqual(['left']);
    expect(m.state).toMatchObject({ phase: 'spin', current: 0, extra: null, used: true });
    // Niets te kopen? Dan een handje gems en ook gewoon verder.
    const poor = holding(['raket'], [5, 0, 0, 0]); poor.state.players[0].gems = 0;
    expect(kinds(poor.dispatch({ type: 'use', player: 0, item: 'raket' })).slice(-2)).toEqual(['shop', 'gems']);
    expect(poor.state).toMatchObject({ phase: 'spin', current: 0, extra: null, used: true });
    const split = holding(['raket'], [12, 0, 0, 0]);
    split.dispatch({ type: 'use', player: 0, item: 'raket' });
    expect(split.state.phase).toBe('choose');
    split.dispatch({ type: 'choose', player: 0, to: 15 });
    expect(split.state).toMatchObject({ phase: 'spin', current: 0 }); expect(split.state.players[0].tile).toBe(19);
    // Op een minigamevakje begint er ook na een raket een spel; wie hem afstak draait daarna nog.
    const game = holding(['raket'], [47, 0, 0, 0]); game.state.spots = [47 + REACH];
    game.dispatch({ type: 'use', player: 0, item: 'raket' }); expect(game.state).toMatchObject({ phase: 'minigame', current: 0, mini: { prize: 'steps', host: 0 } });
    game.dispatch({ type: 'result', player: 0, result: { seats: game.state.mini!.players.map((p) => ({ score: 100 * p, tie: 0 })) } });
    expect(game.state).toMatchObject({ phase: 'spin', current: 0, extra: null, used: true, mini: null });
    const end = holding(['raket'], [55, 0, 0, 0]);
    expect(end.dispatch({ type: 'use', player: 0, item: 'raket' }).at(-1)).toEqual({ type: 'won', player: 0 });
  });
  it('zeepbel: vangt precies één streek op', () => {
    for (const { id } of ITEMS.filter((i) => i.kind === 'streek' && i.ask === 'speler')) {
      const m = holding([id]), q = m.state.players[1]; q.bubble = true; q.bag = ['raket'];
      const was = { tile: q.tile, gems: q.gems, bag: [...q.bag], cloud: q.cloud };
      expect(m.dispatch({ type: 'use', player: 0, item: id, target: 1 })).toEqual([{ type: 'used', player: 0, item: id, target: 1, blocked: true }]);
      expect(q).toMatchObject({ ...was, bubble: false }); expect(m.state.players[0].bag).toEqual([]);
    }
    const m = holding(['slinger'], [54, 0, 0, 0]); m.state.players[0].bubble = true; m.state.traps = [{ tile: 55, by: 1 }];
    m.dispatch({ type: 'use', player: 0, item: 'slinger', steps: 3 });
    expect(m.state.players[0]).toMatchObject({ tile: 57, bubble: false }); expect(m.state.traps).toEqual([]);
  });
  it('duelhandschoen: wie wint loopt de schelp uit en draait daarna nog', () => {
    for (const wins of [true, false]) {
      const m = holding(['duel'], [47, 30, 30, 30]);
      m.dispatch({ type: 'use', player: 0, item: 'duel', target: 2 });
      expect(m.state.mini).toMatchObject({ prize: 'duel', players: [0, 2] });
      m.dispatch({ type: 'result', player: 0, result: wins ? inOrder(m, 0, 2) : inOrder(m, 2, 0) });
      if (wins) m.dispatch({ type: 'open', player: 0, shell: 0 });
      expect(m.state).toMatchObject({ phase: 'spin', current: 0, used: true, extra: null, mini: null });
      if (wins) expect(TREASURE).toContain(m.state.players[0].tile - 47); else expect(m.state.players[0].tile).toBe(47);
    }
  });
  it('plakkaramel: stopt de eerste die erin loopt en betaalt wie hem neerlegde', () => {
    const m = holding(['karamel'], [55, 54, 0, 0]); m.state.players[1].bag = ['slinger']; m.state.players[1].gems = 3;
    m.dispatch({ type: 'use', player: 0, item: 'karamel' });
    expect(m.state.traps).toEqual([{ tile: 55, by: 0 }]);
    m.state.current = 1; m.state.used = false;
    const purse = m.state.players[0].gems, events = m.dispatch({ type: 'use', player: 1, item: 'slinger', steps: 5 });
    expect(events.find((e) => e.type === 'stuck')).toEqual({ type: 'stuck', player: 1, by: 0, tile: 55, lost: 4, gems: Math.min(3, STICKY), blocked: false });
    expect(m.state.players[1]).toMatchObject({ tile: 55, gems: 0 }); expect(m.state.players[0].gems).toBe(purse + 3); expect(m.state.traps).toEqual([]);
    const twice = holding(['karamel', 'karamel']); twice.state.traps = [{ tile: 30, by: 2 }];
    expect(twice.usable('karamel')).toBe(false);
  });
  it('knijpkrab: jaagt een ander terug over de eigen route, nooit voorbij de start', () => {
    const m = holding(['krab', 'krab'], [30, 36, 3, 0]);
    expect(m.dispatch({ type: 'use', player: 0, item: 'krab', target: 1 })[1]).toEqual({ type: 'chased', player: 1, by: 0, path: Array.from({ length: PINCH }, (_, i) => 35 - i) });
    m.state.used = false; m.dispatch({ type: 'use', player: 0, item: 'krab', target: 2 });
    expect(m.state.players[2]).toMatchObject({ tile: 0, trail: [0] });
  });
  it('donderwolk: slaat precies één beurt over', () => {
    const m = holding(['wolk'], [47, 0, 0, 0]);
    m.dispatch({ type: 'use', player: 0, item: 'wolk', target: 1 });
    expect(m.targets('wolk')).toEqual([2, 3]);
    m.state.players[0].bag = ['slinger']; m.state.used = false;
    const events = m.dispatch({ type: 'use', player: 0, item: 'slinger', steps: 2 });
    expect(events.slice(-2)).toEqual([{ type: 'skipped', player: 1 }, { type: 'turn', player: 2, round: 1 }]);
    expect(m.state.players[1].cloud).toBe(false);
    // Wie net oversloeg is nog nat en krijgt er niet meteen weer een; na de eigen beurt mag het wel.
    expect(m.targets('wolk')).toEqual([0, 3]);
    m.state.current = 0; m.state.players[0].bag = ['slinger']; m.state.used = false; m.state.phase = 'spin';
    m.dispatch({ type: 'use', player: 0, item: 'slinger', steps: 2 }); if (m.state.phase !== 'spin') m.state.phase = 'spin';
    expect(m.state.current).toBe(1); expect(m.state.players[1].wet).toBe(false);
    m.state.current = 2;
    expect(m.targets('wolk')).toContain(1);
  });
  it('brutale meeuw: pikt een voorwerp, en anders gems', () => {
    const m = holding(['meeuw', 'meeuw', 'bel']); m.state.players[1].bag = ['raket']; m.state.players[1].gems = 6;
    m.dispatch({ type: 'use', player: 0, item: 'meeuw', target: 1 });
    expect(m.state.players[0].bag).toEqual(['meeuw', 'bel', 'raket']); expect(m.state.players[1]).toMatchObject({ bag: [], gems: 6 });
    m.state.used = false; const purse = m.state.players[0].gems;
    m.dispatch({ type: 'use', player: 0, item: 'meeuw', target: 1 });
    expect(m.state.players[0].gems).toBe(purse + Math.min(LOOT, 6)); expect(m.state.players[1].gems).toBe(0);
    m.state.players[0].bag = ['meeuw']; m.state.used = false;
    expect(m.targets('meeuw')).not.toContain(1);
  });
  it('wisselwind: ruilt plek en route met wie er vlak voor je ligt', () => {
    const m = holding(['wissel'], [30, 33, 36, 20]), [a, b] = m.state.players, trails = [a.trail, b.trail];
    expect(m.targets('wissel')).toEqual([1]);
    expect(kinds(m.dispatch({ type: 'use', player: 0, item: 'wissel', target: 1 }))).toEqual(['used', 'swapped']);
    expect([a.tile, b.tile]).toEqual([33, 30]); expect([a.trail, b.trail]).toEqual([trails[1], trails[0]]);
  });
  it('houden het spel levendig en eerlijk', () => {
    const wins = [0, 0, 0, 0], used = new Map<ItemId, number>(), n = 800;
    let visits = 0;
    for (let seed = 1; seed <= n; seed++) {
      const { m, log } = play(seed * 3, { rules: { first: seed % 4 } });
      wins[m.state.winner!]++;
      for (const e of log) { if (e.type === 'shop') visits++; if (e.type === 'used') used.set(e.item, (used.get(e.item) ?? 0) + 1); }
    }
    // Bijna iedereen komt een keer in een winkel, en geen voorwerp blijft op de plank liggen.
    expect(visits / n / 4).toBeGreaterThan(0.6); expect(visits / n / 4).toBeLessThan(3);
    for (const { id } of ITEMS) expect(used.get(id) ?? 0, id).toBeGreaterThan(n * 0.02);
    for (const w of wins) { expect(w / n).toBeGreaterThan(0.19); expect(w / n).toBeLessThan(0.31); }
  });
});

describe('prijzen na de finish', () => {
  const prizes = (seed: number) => { const { m, log } = play(seed), book = new Scorebook(4); book.add(log); return { m, log, list: book.awards(m.state.winner!, m.state.players.map((p) => p.gems)) }; };
  it('kloppen met wat er gebeurde en gaan altijd naar verschillende spelers, meestal drie', () => {
    let two = 0, three = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const { m, log, list } = prizes(seed);
      expect(new Set(list.map((a) => a.id)).size).toBe(list.length);
      expect(new Set(list.map((a) => a.player)).size).toBe(list.length);
      if (list.length >= 2) two++; if (list.length === 3) three++;
      for (const a of list) {
        if (a.id === 'kampioen') expect(a.text).toContain(String(log.filter((e) => e.type === 'placed' && e.outcome.placings.some((q) => q.player === a.player && q.place === 1)).length));
        if (a.id === 'rijk') expect(a.text).toContain(String(Math.max(...m.state.players.map((p) => p.gems))));
        if (a.id === 'schavuit') expect(a.text).toContain(String(log.filter((e) => e.type === 'used' && e.player === a.player && itemInfo(e.item).kind === 'streek').length));
      }
    }
    expect(two).toBeGreaterThan(48); expect(three).toBeGreaterThan(24);
  });
  it('slaan de winnaar van de race over zolang een ander ook iets bijzonders deed', () => {
    const book = new Scorebook(4), setup: MinigameSetup = { game: 'line-rush', mode: 'ffa', players: [0, 1, 2, 3], teams: [0, 1, 2, 3], host: 0, prize: 'steps', seed: 1 },
      won = (player: number): GameEvent => ({ type: 'placed', player, setup, outcome: rankMinigame(setup, { seats: setup.players.map((p) => ({ score: p === player ? 900 : 100 * p, tie: 0 })) }) });
    // Speler 0 is overal de beste in, behalve in pech, uitgeven en gems overhouden.
    book.add([won(0), won(0), won(0), ...Array.from({ length: 4 }, (): GameEvent => ({ type: 'used', player: 0, item: 'krab', target: 1, blocked: false })),
      { type: 'chased', player: 1, by: 0, path: [6, 5, 4, 3, 2, 1] }, { type: 'bought', player: 2, item: 'wissel', price: 18 }, { type: 'effect', player: 0, amount: 12, path: Array<number>(12).fill(1), gems: [] }]);
    expect(book.awards(0, [5, 5, 5, 20]).map((a) => a.player).sort()).toEqual([1, 2, 3]);
    expect(book.awards(0, [9, 9, 9, 9]).filter((a) => a.id === 'rijk')).toEqual([]);
  });
  it('tellen bij een gouden draai alleen de stappen die echt gezet zijn, ook na een routekeuze', () => {
    const book = new Scorebook(2), steps = (n: number): GameEvent[] => Array.from({ length: n }, (_, i) => ({ type: 'step', player: 0, from: i, to: i + 1, left: 0, gems: 0 }));
    book.add([{ type: 'spun', player: 0, slot: 0, steps: 5, wheel: 'blauw' }, ...steps(5), { type: 'spun', player: 0, slot: 0, steps: 20, wheel: 'goud' }, ...steps(4)]); book.add(steps(3));
    expect(book.awards(1, [0, 0]).find((a) => a.id === 'geluk')?.text).toMatch(/^7 vakjes/);
  });
  it('zijn op elk apparaat hetzelfde, ook als de events in andere porties binnenkomen', () => {
    const { m, log, list } = prizes(7), book = new Scorebook(4);
    for (const e of log) book.add([e]);
    expect(book.awards(m.state.winner!, m.state.players.map((p) => p.gems))).toEqual(list);
  });
});
