import { describe, expect, it } from 'vitest';
import { drawMinigame, rankMinigame, type Mode, type Prize } from '../src/game/minigame-rules';
import { CATALOG, reason } from '../src/minigames/catalog';
import { hintLines, padNames, readKeys } from '../src/minigames/keys';

/** Van toetsdop op de introkaart naar de toetsen op het toetsenbord die zo heten. */
const NAMED: Record<string, string[]> = { spatie: ['Space'], Enter: ['Enter'], '↑': ['ArrowUp'], '←': ['ArrowLeft'], '↓': ['ArrowDown'], '→': ['ArrowRight'] };
const codes = (cap: string) => NAMED[cap] ?? (/\d/.test(cap) ? [`Digit${cap}`, `Numpad${cap}`] : [`Key${cap}`]);
const games = Object.values(CATALOG).map((m) => [m.title, m.controls] as const), counts = [1, 2, 3, 4];

describe.each(games)('bediening van %s', (_, spec) => {
  it.each(counts)('elke toets in de uitleg doet wat erbij staat, met %i spelers', (humans) => {
    for (let k = 0; k < humans; k++) for (const line of hintLines(k, humans, spec)) for (const set of line.caps!) set.forEach((cap, i) => {
      if (cap === 'klik') return;
      for (const code of codes(cap)) {
        const all = Array.from({ length: humans }, (_, other) => readKeys(other, humans, spec.stick, (list) => list.includes(code))), { x, y, a, b } = all[k];
        if (line.does === spec.a) expect(a, code).toBe(true);
        else if (line.does === spec.b) expect(b, code).toBe(true);
        else expect([x, y], code).toEqual(set.length === 4 ? [[0, 1], [-1, 0], [0, -1], [1, 0]][i] : [[-1, 0], [1, 0]][i]);
        // Een toets is van één speler: de anderen merken er niets van.
        all.forEach((o, other) => { if (other !== k) expect(o, code).toEqual({ x: 0, y: 0, a: false, b: false }); });
      }
    });
  });
});

describe('uitleg per speler', () => {
  const { controls } = CATALOG['balance-panic'];
  it('noemt alleen bij de uitdager wat zijn stick anders doet', () => {
    expect(hintLines(0, 4, controls, { boss: true })[0].does).toBe('Plaat kantelen');
    expect(hintLines(1, 4, controls)[0].does).toBe('Lopen');
    expect(hintLines(0, 1, controls, { boss: true, touch: true })[0].does).toBe('Plaat kantelen');
  });
  it('noemt een controller zodra die er is: erbij als je alleen speelt, anders in plaats van de toetsen', () => {
    expect(hintLines(0, 1, controls, { pad: ['A', 'B'] })[0].caps).toHaveLength(3);
    expect(hintLines(1, 2, CATALOG['balloon-panic'].controls, { pad: ['✕', '○'] }).map((l) => l.caps)).toEqual([[['✕']], [['○']]]);
  });
  it('kent de knopnamen van de bekende merken', () => {
    expect(padNames('DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c)')).toEqual(['✕', '○']);
    expect(padNames('Pro Controller (Vendor: 057e Product: 2009)')).toEqual(['B', 'A']);
    expect(padNames('Xbox 360 Controller')).toEqual(['A', 'B']);
  });
});

describe('zin onder de uitslag', () => {
  const say = (mode: Mode, scores: number[], prize: Prize = 'steps', ties = [0, 0, 0, 0]) => {
    const setup = drawMinigame(() => 0.3, 4, 0, { game: 'balloon-panic', mode, prize, opponent: 1 });
    return reason(setup, rankMinigame(setup, { seats: setup.players.map((_, i) => ({ score: scores[i], tie: ties[i] })), success: mode === 'coop' ? true : undefined }), false);
  };
  it('zwijgt als de punten voor zich spreken of de plek gedeeld is', () => {
    expect(say('ffa', [900, 700, 500, 300])).toBe('');
    expect(say('duel', [400, 400])).toBe('');
  });
  it('legt uit waarom iemand met evenveel punten toch wint', () => expect(say('duel', [0, 0], 'steps', [2, 5])).toBe('Evenveel punten? Dan telt wie de meeste lucht pompte.'));
  it('zegt het als de teams gelijk staan, ook als er een winnaar is', () => {
    expect(say('teams', [900, 600, 200, 100])).toContain('Eerst telt het team');
    expect(say('onevsthree', [500, 700, 500, 300])).toContain('De teams staan gelijk');
  });
  it('belooft bij een spel van het rad niet dat iedereen hetzelfde krijgt', () => { expect(say('coop', [500, 500, 500, 500])).toContain('iedereen'); expect(say('coop', [500, 500, 500, 500], 'party')).toBe(''); });
});
