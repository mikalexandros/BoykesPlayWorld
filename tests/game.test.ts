import { describe, expect, it } from 'vitest';
import { Scorebook } from '../src/game/awards';
import { distancesToFinish } from '../src/game/board';
import { DEFAULT_RULES, Match, type GameEvent, type PlayerState } from '../src/game/match';
import { fromRanking, rankMinigame, type MinigameSetup } from '../src/game/minigame-rules';
import { botCommand } from '../src/game/ai';
import { BAG, GIFT, itemInfo, ITEMS, LOOT, PINCH, PRIZE_GEMS, RARE, ROCKET, START_GEMS, STICKY, type ItemId } from '../src/game/items';
import { TREASURE, WHEEL } from '../src/game/wheel';
import { makeRandom } from '../src/core/rng';
import { buildWorldMap } from '../src/world/islandMap';

const map = buildWorldMap();
const { board } = map;

/** Alleen draaien, lopen, winkels en voorwerpen: de minigamevakjes staan uit, die hebben hun eigen tests in minigame-rules.test.ts. */
const PLAIN = { ...DEFAULT_RULES, minigames: false };
/** Uitslag waarin deze spelers in deze volgorde eindigen. */
const inOrder = (m: Match, ...ranking: number[]) => fromRanking(ranking.map((p) => m.state.mini!.players.indexOf(p)));
/** Speelt een hele race uit; minigames eindigen in een willekeurige volgorde. */
function play(seed: number, pick?: (m: Match, options: number[]) => number, rules = PLAIN) {
  const m = new Match(board, 4, seed, rules), rand = makeRandom(seed), log: GameEvent[] = [];
  for (let guard = 0; m.state.phase !== 'over' && guard < 4000; guard++) {
    const s = m.state, player = s.current;
    if (s.phase === 'minigame') {
      const order = s.mini!.players.map((_, i) => ({ i, v: rand() })).sort((a, b) => a.v - b.v).map((o) => o.i);
      log.push(...m.dispatch({ type: 'result', player, result: { ...fromRanking(order), success: rand() < 0.6 } }));
    } else if (s.phase === 'choose' && pick) log.push(...m.dispatch({ type: 'choose', player, to: pick(m, board.tiles[s.players[player].tile].next) }));
    else log.push(...m.dispatch(botCommand(m, rand)));
  }
  return { m, log };
}
/** Zoekt een seed waarvan de eerste draai op `slot` uitkomt. */
function spinTo(slot: number) {
  for (let seed = 1; ; seed++) { const m = new Match(board, 4, seed, PLAIN), [e] = m.dispatch({ type: 'spin', player: 0 }); if (e.type === 'spun' && e.slot === slot) return { m, seed }; }
}
const slotOf = (kind: string) => WHEEL.findIndex((s) => s.kind === kind);

describe('bord', () => {
  it('heeft 60-80 vakjes op het hoofdpad en meerdere splitsingen', () => {
    const main = board.tiles.filter((t) => t.route === null);
    expect(main.length).toBeGreaterThanOrEqual(60);
    expect(main.length).toBeLessThanOrEqual(80);
    expect(board.tiles.filter((t) => t.kind === 'split').length).toBeGreaterThanOrEqual(3);
  });
  it('is overal verbonden met start en finish', () => {
    expect(distancesToFinish(board).every(Number.isFinite)).toBe(true);
    expect(board.tiles.every((t) => t.id === board.start || t.prev.length > 0)).toBe(true);
  });
  it('laat vakjes nergens overlappen', () => {
    const p = map.positions;
    for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) {
      expect(p[i].distanceTo(p[j]), `vakjes ${i} en ${j}`).toBeGreaterThan(3);
    }
  });
});

describe('rad', () => {
  it('heeft 1 tot en met 5, achteruit, dubbel gooien en twee minigames', () => {
    expect(WHEEL.flatMap((s) => (s.kind === 'steps' ? [s.steps] : [])).sort()).toEqual([1, 2, 3, 4, 5]);
    expect(WHEEL.filter((s) => s.kind !== 'steps').map((s) => s.kind).sort()).toEqual(['back', 'double', 'duel', 'party']);
  });
  it('geeft elk vak evenveel kans', () => {
    const hits = WHEEL.map(() => 0), n = 90_000;
    for (let seed = 0; seed < n; seed++) { const [e] = new Match(board, 4, seed * 7919, PLAIN).dispatch({ type: 'spin', player: 0 }); if (e.type === 'spun') hits[e.slot]++; }
    for (const h of hits) expect(h / n).toBeCloseTo(1 / WHEEL.length, 2);
  });
});

describe('spelregels', () => {
  it('laat spelers om de beurt draaien tot iemand de finish haalt', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const { m, log } = play(seed);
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
  it('zet precies het aantal stappen van het rad, de dobbelstenen, de schelp of de raket', () => {
    for (let seed = 1; seed <= 40; seed++) {
      let owed = 0;
      for (const e of play(seed).log) {
        if (e.type === 'used' && e.item === 'raket') owed = ROCKET;
        if (e.type === 'spun') { expect(owed).toBe(0); const s = WHEEL[e.slot]; owed = s.kind === 'steps' ? s.steps : 0; }
        if (e.type === 'rolled' && !e.back) { expect(e.dice).toHaveLength(2); owed = e.dice[0] + e.dice[1]; }
        if (e.type === 'treasure') owed = e.values[e.shell];
        if (e.type === 'step') { owed--; expect(e.left).toBe(owed); }
        if (e.type === 'stuck') owed -= e.lost;
        if (e.type === 'turn') expect(owed).toBe(0);
      }
    }
  });
  it('gaat achteruit over de eigen route en nooit voorbij de start', () => {
    const { m } = spinTo(slotOf('back')), p = m.state.players[0];
    p.trail = [0, 1, 2]; p.tile = 2;
    const [rolled, back] = m.dispatch({ type: 'roll', player: 0 });
    expect(rolled.type === 'rolled' && rolled.back && rolled.dice.length).toBe(1);
    if (back.type !== 'back') throw new Error('geen stap terug');
    expect(back.path).toEqual([1, 0].slice(0, back.amount));
    expect(m.state.current).toBe(1);
    // Na elke zet eindigt het spoor op het eigen vakje en is het een echte route.
    const end = play(23).m.state.players;
    for (const q of end) { expect(q.trail.at(-1)).toBe(q.tile); q.trail.slice(1).forEach((t, i) => expect(board.tiles[q.trail[i]].next).toContain(t)); }
  });
  it('laat de draaier een tegenstander kiezen en beloont alleen de draaier', () => {
    for (const wins of [true, false]) {
      const { m } = spinTo(slotOf('duel'));
      expect(m.state.phase).toBe('opponent');
      expect(() => m.dispatch({ type: 'challenge', player: 0, opponent: 0 })).toThrow();
      m.dispatch({ type: 'challenge', player: 0, opponent: 2 });
      expect([...m.state.mini!.players].sort()).toEqual([0, 2]);
      expect(() => m.dispatch({ type: 'result', player: 0, result: fromRanking([0, 1, 2]) })).toThrow();
      m.dispatch({ type: 'result', player: 0, result: wins ? inOrder(m, 0, 2) : inOrder(m, 2, 0) });
      expect(m.state.phase).toBe(wins ? 'treasure' : 'spin');
      if (wins) { const e = m.dispatch({ type: 'open', player: 0, shell: 1 })[0]; expect(e.type === 'treasure' && [...e.values].sort()).toEqual([...TREASURE.duel].sort()); }
      expect(m.state.players[2].tile).toBe(0);
    }
  });
  it('laat bij ieder-voor-zich iedereen meedoen', () => {
    const { m } = spinTo(slotOf('party'));
    expect(m.state.phase).toBe('minigame');
    expect([...m.state.mini!.players].sort()).toEqual([0, 1, 2, 3]);
  });
  it('is deterministisch en verandert niets bij een ongeldig commando', () => {
    expect(play(42).log).toEqual(play(42).log);
    const m = new Match(board, 4, 1), before = JSON.stringify(m.state);
    expect(() => m.dispatch({ type: 'spin', player: 2 })).toThrow();
    expect(() => m.dispatch({ type: 'choose', player: 0, to: 1 })).toThrow();
    expect(() => m.dispatch({ type: 'open', player: 0, shell: 0 })).toThrow();
    expect(() => m.dispatch({ type: 'dans', player: 0 } as never)).toThrow();
    expect(JSON.stringify(m.state)).toBe(before);
    const duel = spinTo(slotOf('duel')).m;
    expect(() => duel.dispatch({ type: 'challenge', player: 0, opponent: '1' as never })).toThrow();
  });
  it('laat een bot vaker de korte route nemen als hij achterligt', () => {
    const split = board.tiles.find((t) => t.kind === 'split')!, dist = distancesToFinish(board), short = [...split.next].sort((a, b) => dist[a] - dist[b])[0], rand = makeRandom(6);
    const share = (others: number) => {
      const m = new Match(board, 4, 1, PLAIN); m.state.phase = 'choose'; m.state.remaining = 2; m.state.players.forEach((p, i) => { p.tile = i ? others : split.id; });
      let n = 0; for (let i = 0; i < 2000; i++) { const c = botCommand(m, rand); if (c.type === 'choose' && c.to === short) n++; }
      return n / 2000;
    };
    expect(share(board.start)).toBeCloseTo(0.35, 1); expect(share(60)).toBeCloseTo(0.74, 1);
  });
  it('duurt lang genoeg en houdt beide routes aantrekkelijk', () => {
    let rounds = 0;
    for (let s = 1; s <= 300; s++) rounds += play(s).m.state.round;
    expect(rounds / 300).toBeGreaterThan(12);
    expect(rounds / 300).toBeLessThan(26);
    // Speler 0 en 2 nemen altijd de zijroute, 1 en 3 altijd het hoofdpad.
    for (const b of map.def.branches) {
      let side = 0;
      for (let s = 1; s <= 1200; s++) {
        const { m } = play(s * 13, (mm, o) => {
          const alt = o.find((i) => board.tiles[i].route === b.id);
          return alt !== undefined && mm.state.current % 2 === 0 ? alt : o.find((i) => board.tiles[i].route === null)!;
        });
        if (m.state.winner! % 2 === 0) side++;
      }
      expect(side / 1200, b.id).toBeGreaterThan(0.38);
      expect(side / 1200, b.id).toBeLessThan(0.68);
    }
  }, 30_000);
});

/** Zet een speler ergens neer, met een spoor dat bij het hoofdpad hoort. */
function place(p: PlayerState, tile: number) { p.tile = tile; p.trail = Array.from({ length: tile + 1 }, (_, i) => i); }
/** Speler 0 is aan de beurt en heeft deze voorwerpen. */
function holding(bag: ItemId[], tiles = [30, 33, 36, 20]) {
  const m = new Match(board, 4, 5, PLAIN); m.state.players.forEach((p, i) => place(p, tiles[i])); m.state.players[0].bag = bag;
  return m;
}
const kinds = (events: GameEvent[]) => events.map((e) => e.type);

describe('gems', () => {
  it('groeien op vaste vakjes en zijn er voor iedereen die langskomt', () => {
    const rich = board.tiles.filter((t) => t.gems);
    expect(rich.length).toBeGreaterThan(20);
    expect(rich.every((t) => t.kind === 'normal')).toBe(true);
    for (const e of play(3).log) if (e.type === 'step') expect(e.gems).toBe(board.tiles[e.to].gems);
    const m = holding(['raket'], [24, 24, 24, 24]);
    m.dispatch({ type: 'use', player: 0, item: 'raket' });
    expect(m.state.players[0].gems).toBe(START_GEMS + [25, 26, 27, 28, 29].reduce((n, t) => n + board.tiles[t].gems, 0));
  });
  it('gaan na een minigame naar iedereen die meedeed, de winnaar het meest', () => {
    const { m } = spinTo(slotOf('party'));
    const events = m.dispatch({ type: 'result', player: 0, result: inOrder(m, 2, 0, 3, 1) });
    expect(m.state.players.map((p) => p.gems - START_GEMS)).toEqual([PRIZE_GEMS.party[1], PRIZE_GEMS.party[3], PRIZE_GEMS.party[0], PRIZE_GEMS.party[2]]);
    expect(events.filter((e) => e.type === 'gems')).toHaveLength(4);
    const duel = spinTo(slotOf('duel')).m;
    duel.dispatch({ type: 'challenge', player: 0, opponent: 3 });
    duel.dispatch({ type: 'result', player: 0, result: inOrder(duel, 3, 0) });
    expect(duel.state.players.map((p) => p.gems - START_GEMS)).toEqual([PRIZE_GEMS.duel[1], 0, 0, PRIZE_GEMS.duel[0]]);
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
  it('zijn gelijk voor wie even goed was, en de schelp is dan voor wie draaide', () => {
    const { m } = spinTo(slotOf('party')), [a, b] = PRIZE_GEMS.party;
    m.dispatch({ type: 'result', player: 0, result: { seats: m.state.mini!.players.map((p) => ({ score: p % 2 ? 300 : 800, tie: 0 })) } });
    expect(m.state.players.map((p) => p.gems - START_GEMS)).toEqual([a, PRIZE_GEMS.party[2], a, PRIZE_GEMS.party[2]]);
    expect(m.state.phase).toBe('treasure'); expect(b).toBeLessThan(a);
  });
  it('kloppen altijd met wat er is verdiend, uitgegeven en gepikt', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const { m, log } = play(seed, undefined, DEFAULT_RULES), purse = [0, 1, 2, 3].map(() => START_GEMS), bags = [0, 1, 2, 3].map(() => [] as ItemId[]);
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
  /** Speler 0 staat één stap voor een winkel en loopt naar binnen. */
  const visit = (id: string, gems: number, bag: ItemId[] = [], seed = 1) => {
    const door = board.tiles.find((t) => t.shop === id)!, m = new Match(board, 4, seed, PLAIN), p = m.state.players[0];
    p.tile = door.prev[0]; p.trail = [p.tile]; p.gems = gems; p.bag = ['slinger', ...bag];
    return { m, p, events: m.dispatch({ type: 'use', player: 0, item: 'slinger', steps: 1 }) };
  };
  it('staan verspreid over de kaart, elk met een eigen specialiteit', () => {
    expect(new Set(board.shops.map((w) => w.special)).size).toBe(board.shops.length);
    expect(new Set(board.shops.map((w) => board.tiles.find((t) => t.shop === w.id)!.region)).size).toBe(6);
    for (const w of board.shops) {
      const doors = board.tiles.filter((t) => t.shop === w.id);
      expect(doors).toHaveLength(2);
      expect(doors.every((t) => t.kind === 'shop' && !t.amount && !t.gems && t.next.length === 1)).toBe(true);
    }
  });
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
    const { m, p } = visit('toko', 40);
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
  it('gaan ook open als je er achteruit of met de stroming terechtkomt, niet als je blijft staan', () => {
    const back = spinTo(slotOf('back')).m, p = back.state.players[0];
    place(p, 12); p.gems = 50; p.trail = [8, 9, 10, 11, 10, 11, 10, 11, 10, 11, 12];
    expect(kinds(back.dispatch({ type: 'roll', player: 0 }))).toEqual(['rolled', 'back', 'shop']);
    const { m } = spinTo(slotOf('duel')); place(m.state.players[0], 10); m.state.players[0].gems = 50;
    m.dispatch({ type: 'challenge', player: 0, opponent: 1 });
    expect(kinds(m.dispatch({ type: 'result', player: 0, result: inOrder(m, 1, 0) }))).not.toContain('shop');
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
    for (const bad of [{ item: 'raket' }, { item: 'krab' }, { item: 'krab', target: 0 }, { item: 'krab', target: 1 }, { item: 'krab', target: '2' }, { item: 'slinger' }, { item: 'slinger', steps: 6 }, { item: 'slinger', steps: 0 }, { item: 'wissel', target: 3 }])
      expect(() => fresh.dispatch({ type: 'use', player: 0, ...bad } as never), JSON.stringify(bad)).toThrow();
    expect(JSON.stringify(fresh.state)).toBe(was);
  });
  it('toverslinger: het rad stopt op het gekozen getal', () => {
    for (let steps = 1; steps <= 5; steps++) {
      const m = holding(['slinger'], [54, 0, 0, 0]), events = m.dispatch({ type: 'use', player: 0, item: 'slinger', steps }), [, spun] = events;
      expect(spun.type === 'spun' && WHEEL[spun.slot]).toEqual({ kind: 'steps', steps });
      expect(m.state.players[0].tile).toBe(54 + steps);
    }
  });
  it('kokosraket: vliegt over karamel, mag bij een winkel naar binnen, en daarna draai je nog', () => {
    const m = holding(['raket'], [6, 0, 0, 0]); m.state.traps = [{ tile: 8, by: 2 }]; m.state.players[0].gems = 60;
    expect(kinds(m.dispatch({ type: 'use', player: 0, item: 'raket' }))).toEqual(['used', ...Array(ROCKET).fill('step'), 'shop']);
    expect(m.state).toMatchObject({ phase: 'shop', current: 0, traps: [{ tile: 8, by: 2 }] });
    expect(kinds(m.dispatch({ type: 'leave', player: 0 }))).toEqual(['left']);
    expect(m.state).toMatchObject({ phase: 'spin', current: 0, extra: null, used: true });
    // Niets te kopen? Dan een handje gems en ook gewoon verder.
    const poor = holding(['raket'], [6, 0, 0, 0]); poor.state.players[0].gems = 0;
    expect(kinds(poor.dispatch({ type: 'use', player: 0, item: 'raket' })).slice(-2)).toEqual(['shop', 'gems']);
    expect(poor.state).toMatchObject({ phase: 'spin', current: 0, extra: null, used: true });
    const split = holding(['raket'], [14, 0, 0, 0]);
    split.dispatch({ type: 'use', player: 0, item: 'raket' });
    expect(split.state.phase).toBe('choose');
    split.dispatch({ type: 'choose', player: 0, to: 17 });
    expect(split.state).toMatchObject({ phase: 'spin', current: 0 }); expect(split.state.players[0].tile).toBe(19);
    // Op een minigamevakje begint er ook na een raket een spel; wie hem afstak draait daarna nog.
    const game = holding(['raket'], [50, 0, 0, 0]); game.state.spots = [50 + ROCKET];
    game.dispatch({ type: 'use', player: 0, item: 'raket' }); expect(game.state).toMatchObject({ phase: 'minigame', current: 0, mini: { prize: 'steps', host: 0 } });
    game.dispatch({ type: 'result', player: 0, result: { seats: game.state.mini!.players.map((p) => ({ score: 100 * p, tie: 0 })), success: false } });
    expect(game.state).toMatchObject({ phase: 'spin', current: 0, extra: null, used: true, mini: null });
    const end = holding(['raket'], [68, 0, 0, 0]);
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
      const m = holding(['duel'], [54, 30, 30, 30]);
      m.dispatch({ type: 'use', player: 0, item: 'duel', target: 2 });
      expect(m.state.mini).toMatchObject({ prize: 'duel', players: [0, 2] });
      m.dispatch({ type: 'result', player: 0, result: wins ? inOrder(m, 0, 2) : inOrder(m, 2, 0) });
      if (wins) m.dispatch({ type: 'open', player: 0, shell: 0 });
      expect(m.state).toMatchObject({ phase: 'spin', current: 0, used: true, extra: null, mini: null });
      if (wins) expect(TREASURE.duel).toContain(m.state.players[0].tile - 54); else expect(m.state.players[0].tile).toBe(54);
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
    const m = holding(['wolk'], [54, 0, 0, 0]);
    m.dispatch({ type: 'use', player: 0, item: 'wolk', target: 1 });
    expect(m.targets('wolk')).toEqual([2, 3]);
    m.state.players[0].bag = ['slinger']; m.state.used = false;
    const events = m.dispatch({ type: 'use', player: 0, item: 'slinger', steps: 1 });
    expect(events.slice(-2)).toEqual([{ type: 'skipped', player: 1 }, { type: 'turn', player: 2, round: 1 }]);
    expect(m.state.players[1].cloud).toBe(false);
    // Wie net oversloeg is nog nat en krijgt er niet meteen weer een; na de eigen beurt mag het wel.
    expect(m.targets('wolk')).toEqual([0, 3]);
    m.state.current = 0; m.state.players[0].bag = ['slinger']; m.state.used = false; m.state.phase = 'spin';
    m.dispatch({ type: 'use', player: 0, item: 'slinger', steps: 1 }); if (m.state.phase !== 'spin') m.state.phase = 'spin';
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
    const wins = [0, 0, 0, 0], used = new Map<ItemId, number>(), n = 600;
    let visits = 0;
    for (let seed = 1; seed <= n; seed++) {
      const { m, log } = play(seed * 3, undefined, DEFAULT_RULES);
      wins[m.state.winner!]++;
      for (const e of log) { if (e.type === 'shop') visits++; if (e.type === 'used') used.set(e.item, (used.get(e.item) ?? 0) + 1); }
    }
    // Gemiddeld een paar winkelbezoeken per speler per race, en geen voorwerp dat op de plank blijft liggen.
    expect(visits / n / 4).toBeGreaterThan(2); expect(visits / n / 4).toBeLessThan(5);
    for (const { id } of ITEMS) expect(used.get(id) ?? 0, id).toBeGreaterThan(n * 0.3);
    for (const w of wins) { expect(w / n).toBeGreaterThan(0.17); expect(w / n).toBeLessThan(0.33); }
  });
});

describe('prijzen na de finish', () => {
  const prizes = (seed: number) => { const { m, log } = play(seed, undefined, DEFAULT_RULES), book = new Scorebook(4); book.add(log); return { m, log, list: book.awards(m.state.winner!, m.state.players.map((p) => p.gems)) }; };
  it('kloppen met wat er gebeurde en gaan bijna altijd naar drie verschillende spelers', () => {
    let three = 0, apart = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const { m, log, list } = prizes(seed);
      expect(new Set(list.map((a) => a.id)).size).toBe(list.length);
      if (list.length === 3) three++;
      if (new Set(list.map((a) => a.player)).size === list.length) apart++;
      for (const a of list) {
        if (a.id === 'kampioen') expect(a.text).toContain(String(log.filter((e) => e.type === 'placed' && e.outcome.success !== false && e.outcome.placings.some((q) => q.player === a.player && q.place === 1)).length));
        if (a.id === 'rijk') expect(a.text).toContain(String(Math.max(...m.state.players.map((p) => p.gems))));
        if (a.id === 'schavuit') expect(a.text).toContain(String(log.filter((e) => e.type === 'used' && e.player === a.player && itemInfo(e.item).kind === 'streek').length));
      }
    }
    expect(three).toBeGreaterThan(55); expect(apart).toBeGreaterThan(50);
  });
  it('slaan de winnaar van de race over zolang een ander ook iets bijzonders deed', () => {
    const book = new Scorebook(4), setup: MinigameSetup = { game: 'golf', mode: 'ffa', players: [0, 1, 2, 3], teams: [0, 1, 2, 3], host: 0, prize: 'party', seed: 1 },
      won = (player: number): GameEvent => ({ type: 'placed', player, setup, outcome: rankMinigame(setup, { seats: setup.players.map((p) => ({ score: p === player ? 900 : 100 * p, tie: 0 })) }) });
    // Speler 0 is overal de beste in, behalve in pech, uitgeven en gems overhouden.
    book.add([won(0), won(0), won(0), ...Array.from({ length: 4 }, (): GameEvent => ({ type: 'used', player: 0, item: 'krab', target: 1, blocked: false })),
      { type: 'back', player: 1, amount: 6, path: [6, 5, 4, 3, 2, 1] }, { type: 'bought', player: 2, item: 'wissel', price: 25 }, { type: 'effect', player: 0, amount: 12, path: Array<number>(12).fill(1), gems: [] }]);
    expect(book.awards(0, [5, 5, 5, 20]).map((a) => a.player).sort()).toEqual([1, 2, 3]);
    expect(book.awards(0, [9, 9, 9, 9]).filter((a) => a.id === 'rijk')).toEqual([]);
  });
  it('zijn op elk apparaat hetzelfde, ook als de events in andere porties binnenkomen', () => {
    const { m, log, list } = prizes(7), book = new Scorebook(4);
    for (const e of log) book.add([e]);
    expect(book.awards(m.state.winner!, m.state.players.map((p) => p.gems))).toEqual(list);
  });
});
