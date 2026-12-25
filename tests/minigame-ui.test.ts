import { describe, expect, it } from 'vitest';
import { drawMinigame, rankMinigame, type Mode } from '../src/game/minigame-rules';
import { CATALOG, reason } from '../src/minigames/catalog';
import { Grip } from '../src/minigames/grip';
import { hintLines, KEYS, padNames, readKeys } from '../src/minigames/keys';
import type { ControlSpec } from '../src/minigames/types';

/** Van toetsdop op de introkaart naar de toetsen op het toetsenbord die zo heten. */
const NAMED: Record<string, string[]> = { spatie: ['Space'], Enter: ['Enter'], Backspace: ['Backspace'], punt: ['NumpadDecimal', 'Period'], '↑': ['ArrowUp'], '←': ['ArrowLeft'], '↓': ['ArrowDown'], '→': ['ArrowRight'] };
const codes = (cap: string) => NAMED[cap] ?? (/\d/.test(cap) ? [`Digit${cap}`, `Numpad${cap}`] : [`Key${cap}`]);
/** De games zelf, plus elke soort bediening met allebei de knoppen erop. */
const specs: (readonly [string, ControlSpec])[] = [...Object.values(CATALOG).map((m) => [m.title, m.controls] as const),
  ['vrij lopen', { stick: 'free', a: 'Slaan', b: 'Duiken' }], ['links en rechts', { stick: 'sides', a: 'Springen', b: 'Bukken' }], ['alleen knoppen', { stick: 'none', a: 'Tik', b: 'Tak' }], ['eigen ogen', { stick: 'free', look: true, a: 'Gooien', b: 'Springen' }]];
const counts = [1, 2, 3, 4], idle = { x: 0, y: 0, turn: 0, a: false, b: false };

describe.each(specs)('bediening van %s', (_, spec) => {
  it.each(counts)('elke toets in de uitleg doet wat erbij staat, met %i spelers', (humans) => {
    for (let k = 0; k < humans; k++) for (const line of hintLines(k, humans, spec)) for (const set of line.caps!) set.forEach((cap, i) => {
      if (/klik|muis/.test(cap)) return;
      for (const code of codes(cap)) {
        const all = Array.from({ length: humans }, (_, other) => readKeys(other, humans, spec, (list) => list.includes(code))), { x, y, turn, a, b } = all[k];
        if (line.does === spec.a) expect(a, code).toBe(true);
        else if (line.does === spec.b) expect(b, code).toBe(true);
        // Samen met eigen ogen draaien links en rechts je om.
        else expect([x + turn, y], code).toEqual(set.length === 4 ? [[0, 1], [-1, 0], [0, -1], [1, 0]][i] : [[-1, 0], [1, 0]][i]);
        // Een toets is van één speler: de anderen merken er niets van.
        all.forEach((o, other) => { if (other !== k) expect(o, code).toEqual(idle); });
      }
    });
  });
});

describe('toetsen', () => {
  it('geeft elke toets aan hooguit één speler', () => {
    const all = KEYS.flatMap((s) => [s.up, s.left, s.down, s.right, s.a, s.b].flat());
    expect(new Set(all).size).toBe(all.length);
  });
  it('laat wie alleen speelt met eigen ogen opzij stappen met A en D, en draaien met de pijltjes', () => {
    const spec: ControlSpec = { stick: 'free', look: true }, on = (code: string, humans: number) => readKeys(0, humans, spec, (list) => list.includes(code));
    expect(on('KeyD', 1)).toEqual({ ...idle, x: 1 }); expect(on('ArrowRight', 1)).toEqual({ ...idle, turn: 1 }); expect(on('KeyD', 2)).toEqual({ ...idle, turn: 1 });
  });
});

describe('uitleg per speler', () => {
  it('noemt een controller zodra die er is: erbij als je alleen speelt, anders in plaats van de toetsen', () => {
    const free: ControlSpec = { stick: 'free' }, taps: ControlSpec = { stick: 'none', a: 'Tik', b: 'Tak' };
    expect(hintLines(0, 1, free, { pad: ['A', 'B'] })[0].caps).toHaveLength(3);
    expect(hintLines(1, 2, taps, { pad: ['✕', '○'] }).map((l) => l.caps)).toEqual([[['✕']], [['○']]]);
  });
  it('noemt op een aanraakscherm geen toetsen', () => {
    for (const [, spec] of specs) for (const l of hintLines(0, 1, spec, { touch: true })) expect(l.icon ?? l.key).not.toMatch(/klik|spatie|W A S D/);
  });
  it('kent de knopnamen van de bekende merken', () => {
    expect(padNames('DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c)')).toEqual(['✕', '○']);
    expect(padNames('Pro Controller (Vendor: 057e Product: 2009)')).toEqual(['B', 'A']);
    expect(padNames('Xbox 360 Controller')).toEqual(['A', 'B']);
  });
});

describe('muis vastpakken', () => {
  const grip = () => { const log: string[] = []; return { log, g: new Grip(() => log.push('vraag'), () => log.push('los')) }; };
  it('pakt bij Start, en meldt het als de speler zelf loslaat', () => {
    const { g, log } = grip();
    g.want(); expect(g.waiting).toBe(true); expect(g.change(true)).toBe(false); expect(g.locked && !g.waiting).toBe(true);
    expect(g.change(false)).toBe(true); expect(g.wanted).toBe(false); expect(log).toEqual(['vraag']);
  });
  it('meldt niets als het spel zelf de muis teruggeeft', () => {
    const { g, log } = grip();
    g.want(); g.change(true); g.release(); g.release(); expect(log).toEqual(['vraag', 'los']); expect(g.change(false)).toBe(false);
  });
  it('geeft een muis die te laat komt meteen terug, zodat de uitslag een muis heeft', () => {
    const { g, log } = grip();
    g.want(); g.release(); expect(log).toEqual(['vraag']); g.change(true); expect(log).toEqual(['vraag', 'los']); expect(g.change(false)).toBe(false);
  });
  it('vraagt opnieuw als er midden in het teruggeven weer gespeeld wordt', () => {
    const { g, log } = grip();
    g.want(); g.change(true); g.release(); g.want(); expect(g.change(false)).toBe(false); expect(log).toEqual(['vraag', 'los', 'vraag']);
  });
  it('probeert het na een weigering één keer zelf en wacht dan op een klik', () => {
    const { g, log } = grip();
    g.want(); expect(g.fail()).toBe(true); g.again(); expect(g.fail()).toBe(false); expect(g.waiting).toBe(true); expect(log).toEqual(['vraag', 'vraag']);
    g.want(true); g.change(true); expect(g.locked).toBe(true);
  });
  it('gaat over op slepen als ook klikken twee keer niet lukt', () => {
    const { g } = grip();
    g.want(); g.fail(); g.want(true); g.fail(); expect(g.refused).toBe(false); g.want(true); g.fail(); expect(g.refused).toBe(true); expect(g.waiting).toBe(false);
  });
  it('wil de muis na een ander venster pas weer na een klik', () => {
    const { g, log } = grip();
    g.want(); g.change(true); g.release(true); expect(log).toEqual(['vraag', 'los']);
  });
});

describe('zin onder de uitslag', () => {
  const say = (mode: Mode, scores: number[], ties = [0, 0, 0, 0]) => {
    const setup = drawMinigame(() => 0.3, 4, 0, { game: 'line-rush', mode, prize: 'steps', opponent: 1 });
    return reason(setup, rankMinigame(setup, { seats: setup.players.map((_, i) => ({ score: scores[i], tie: ties[i] })) }));
  };
  it('zwijgt als de punten voor zich spreken of de plek gedeeld is', () => {
    expect(say('ffa', [900, 700, 500, 300])).toBe(''); expect(say('duel', [400, 400])).toBe('');
  });
  it('legt uit waarom iemand met evenveel punten toch wint', () => expect(say('duel', [0, 0], [2, 5])).toBe(`Evenveel punten? Dan telt ${CATALOG['line-rush'].tie}.`));
  it('zegt bij teams hoe de plekken tot stand komen', () => {
    expect(say('teams', [900, 600, 200, 100])).toContain('Eerst telt het team'); expect(say('teams', [500, 500, 500, 500])).toContain('De teams staan gelijk');
  });
});
