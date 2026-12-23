import { describe, expect, it } from 'vitest';
import { distancesToFinish } from '../src/game/board';
import { DEFAULT_RULES, Match, type GameEvent } from '../src/game/match';
import { chooseRoute } from '../src/game/ai';
import { makeRandom } from '../src/core/rng';
import { buildWorldMap } from '../src/world/islandMap';

const map = buildWorldMap();
const { board } = map;

/** Alleen de race zelf; minigames hebben hun eigen tests in minigames.test.ts. */
function play(seed: number, pick?: (m: Match, options: number[]) => number) {
  const m = new Match(board, 4, seed, { ...DEFAULT_RULES, minigames: false }), rand = makeRandom(seed), log: GameEvent[] = [];
  for (let guard = 0; m.state.phase !== 'over' && guard < 2000; guard++) {
    const player = m.state.current;
    if (m.state.phase === 'roll') log.push(...m.dispatch({ type: 'roll', player }));
    else {
      const o = board.tiles[m.state.players[player].tile].next;
      log.push(...m.dispatch({ type: 'choose', player, to: pick ? pick(m, o) : chooseRoute(m, o, rand) }));
    }
  }
  return { m, log };
}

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

describe('spelregels', () => {
  it('laat vier spelers samen starten en om de beurt gooien', () => {
    const { m, log } = play(7);
    expect(new Match(board, 4, 1).state.players.map((p) => p.tile)).toEqual([0, 0, 0, 0]);
    const turns = log.filter((e) => e.type === 'rolled').map((e) => e.player);
    turns.forEach((p, i) => expect(p).toBe(i % 4));
    expect(m.state.players[m.state.winner!].tile).toBe(board.finish);
  });
  it('zet precies het gegooide aantal stappen (behalve op de finish)', () => {
    const { log } = play(11);
    let rolled = 0, steps = 0;
    for (const e of log) {
      if (e.type === 'rolled') { rolled = e.value; steps = 0; }
      if (e.type === 'step') steps++;
      if (e.type === 'turn') expect(steps).toBe(rolled);
    }
  });
  it('is deterministisch en weigert ongeldige commando\'s', () => {
    expect(play(42).log).toEqual(play(42).log);
    const m = new Match(board, 4, 1);
    expect(() => m.dispatch({ type: 'roll', player: 2 })).toThrow();
    expect(() => m.dispatch({ type: 'choose', player: 0, to: 1 })).toThrow();
  });
  it('duurt lang genoeg en houdt beide routes aantrekkelijk', () => {
    let rounds = 0;
    for (let s = 1; s <= 300; s++) rounds += play(s).m.state.round;
    expect(rounds / 300).toBeGreaterThan(14);
    // Speler 0 en 2 nemen altijd de zijroute, 1 en 3 altijd het hoofdpad.
    for (const b of map.def.branches) {
      let side = 0;
      for (let s = 1; s <= 1500; s++) {
        const { m } = play(s * 13, (mm, o) => {
          const alt = o.find((i) => board.tiles[i].route === b.id);
          return alt !== undefined && mm.state.current % 2 === 0 ? alt : o.find((i) => board.tiles[i].route === null)!;
        });
        if (m.state.winner! % 2 === 0) side++;
      }
      expect(side / 1500).toBeGreaterThan(0.38);
      expect(side / 1500).toBeLessThan(0.68);
    }
  });
});
