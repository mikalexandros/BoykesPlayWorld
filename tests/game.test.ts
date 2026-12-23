import { describe, expect, it } from 'vitest';
import { distancesToFinish } from '../src/game/board';
import { DEFAULT_RULES, Match, type GameEvent } from '../src/game/match';
import { fromRanking } from '../src/game/minigame-rules';
import { botCommand } from '../src/game/ai';
import { TREASURE, WHEEL } from '../src/game/wheel';
import { makeRandom } from '../src/core/rng';
import { buildWorldMap } from '../src/world/islandMap';

const map = buildWorldMap();
const { board } = map;

/** Alleen draaien en lopen: de minigamevakjes staan uit, die hebben hun eigen tests in minigame-rules.test.ts. */
const PLAIN = { ...DEFAULT_RULES, minigames: false };
/** Speelt een hele race uit; minigames hebben een willekeurige winnaar. */
function play(seed: number, pick?: (m: Match, options: number[]) => number) {
  const m = new Match(board, 4, seed, PLAIN), rand = makeRandom(seed), log: GameEvent[] = [];
  for (let guard = 0; m.state.phase !== 'over' && guard < 4000; guard++) {
    const s = m.state, player = s.current;
    if (s.phase === 'minigame') {
      const order = s.mini!.players.map((_, i) => i); order.unshift(...order.splice(Math.floor(rand() * order.length), 1));
      log.push(...m.dispatch({ type: 'result', player, result: fromRanking(order) }));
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
    const { m, log } = play(7);
    const turns = log.filter((e) => e.type === 'spun').map((e) => e.player);
    turns.forEach((p, i) => expect(p).toBe(i % 4));
    expect(m.state.players[m.state.winner!].tile).toBe(board.finish);
  });
  it('zet precies het aantal stappen van het rad, de dobbelstenen of de schelp', () => {
    let owed = 0;
    for (const e of play(11).log) {
      if (e.type === 'spun') { const s = WHEEL[e.slot]; owed = s.kind === 'steps' ? s.steps : 0; }
      if (e.type === 'rolled' && !e.back) { expect(e.dice).toHaveLength(2); owed = e.dice[0] + e.dice[1]; }
      if (e.type === 'treasure') owed = e.values[e.shell];
      if (e.type === 'step') owed--;
      if (e.type === 'turn') expect(owed).toBe(0);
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
      m.dispatch({ type: 'result', player: 0, result: fromRanking(m.state.mini!.players[0] === 0 === wins ? [0, 1] : [1, 0]) });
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
  });
});
