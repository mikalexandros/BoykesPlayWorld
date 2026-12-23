import { describe, expect, it } from 'vitest';
import { makeRandom } from '../src/core/rng';
import { createMini, simulateMini } from '../src/game/minigames';
import { MINIGAMES } from '../src/game/minigames/list';
import { rankMinigame, validResult, type MinigameSetup, type MiniResult } from '../src/game/minigame-rules';

/** Bij een gelijke stand is dat de eerste plek: wie aan het rad draaide. */
const winner = ({ seats }: MiniResult) => seats.map((s) => s.score).indexOf(Math.max(...seats.map((s) => s.score)));

describe.each(MINIGAMES)('$name', ({ id }) => {
  it('eindigt altijd op tijd met een volledige uitslag', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const g = createMini(id, 4, seed);
      let t = 0;
      while (!g.done && t < 120) { g.advance(1 / 30); t += 1 / 30; }
      expect(t).toBeLessThan(60);
      const setup: MinigameSetup = { game: id, mode: 'ffa', players: [0, 1, 2, 3], teams: [0, 1, 2, 3], host: 0, prize: 'party', seed }, result = g.result();
      expect(validResult(setup, result)).toBe(true);
      const { placings } = rankMinigame(setup, result), order = g.ranking();
      expect(placings.map((p) => p.seat)).toEqual(order);
      // Niemand drukte: wie dan dezelfde stand heeft, deelt een plaats en krijgt evenveel gems.
      placings.forEach((p, i) => { if (!i) return; const same = Math.abs(g.score(order[i - 1]) - g.score(p.seat)) < 1e-3; expect(p.place === placings[i - 1].place).toBe(same); if (same) expect(p.gems).toBe(placings[i - 1].gems); });
    }
  });
  it('geeft elke plek met bots ongeveer evenveel kans', () => {
    const wins = [0, 0, 0, 0], random = makeRandom(3);
    for (let seed = 1; seed <= 600; seed++) wins[winner(simulateMini(id, 4, seed, random))]++;
    for (const w of wins) { expect(w / 600).toBeGreaterThan(0.17); expect(w / 600).toBeLessThan(0.36); }
  });
  it('beloont een betere bot', () => {
    const random = makeRandom(8);
    let good = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const g = createMini(id, 2, seed);
      while (!g.done) { g.advance(1 / 60); [0.1, 0.95].forEach((skill, i) => { if (g.bot(i, skill, random)) g.press(i); }); }
      if (g.ranking()[0] === 1) good++;
    }
    expect(good).toBeGreaterThan(125);
  });
  it('komt op twee apparaten op dezelfde uitslag uit, ook met vertraging', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const random = makeRandom(seed), a = createMini(id, 2, seed), b = createMini(id, 2, seed), line: { at: number; run: () => void }[] = [];
      a.owned[1] = false; b.owned[0] = false;
      let sent = 0;
      for (let t = 0; t < 70; t += 1 / 60) {
        a.advance(1 / 60); if (t > 0.09) b.advance(1 / 60);
        if (a.bot(0, 0.6, random)) a.press(0);
        if (b.bot(1, 0.6, random)) b.press(1);
        if (t - sent > 0.1 || a.done && b.done) { sent = t; const x = a.snapshot(0), y = b.snapshot(1); line.push({ at: t + 0.12, run: () => { b.restore(0, x); a.restore(1, y); } }); }
        while (line.length && line[0].at <= t) line.shift()!.run();
      }
      a.restore(1, b.snapshot(1)); b.restore(0, a.snapshot(0));
      expect([0, 1].map((i) => a.score(i))).toEqual([0, 1].map((i) => b.score(i)));
    }
  });
});

describe('stand van een ander apparaat', () => {
  it.each(MINIGAMES)('$name houdt onzin buiten de deur', ({ id }) => {
    const g = createMini(id, 2, 5), before = g.snapshot(1);
    for (const junk of [[], [NaN, NaN, NaN, NaN, NaN], [1], before.concat(0)]) g.restore(1, junk);
    expect(g.snapshot(1)).toEqual(before);
    g.restore(1, before.map(() => 99));
    for (const v of g.snapshot(1)) expect(Math.abs(v)).toBeLessThanOrEqual(99);
    expect(g.drain().every((c) => c.kind !== 'stop' || c.value <= 3)).toBe(true);
  });
  it('laat bij een verlaat bericht geen tweede kokosnoot vallen en niet nog eens springen', () => {
    const palm = createMini('palm', 2, 5), golf = createMini('golf', 2, 5);
    palm.restore(1, [0.4, 0.75, -1]); palm.advance(0.5); palm.advance(0.4); palm.restore(1, [0.4, 0.03, -1]);
    expect(palm.drain().filter((c) => c.kind === 'bonk')).toHaveLength(1);
    golf.restore(1, [0, -1]); golf.advance(0.4); golf.advance(0.4); golf.restore(1, [0.95, -1]);
    expect(golf.drain().filter((c) => c.kind === 'jump')).toHaveLength(1);
  });
});
