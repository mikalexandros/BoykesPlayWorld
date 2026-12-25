import { describe, expect, it } from 'vitest';
import { Match } from '../src/game/match';
import { awardLine, spunLine, standings, steps, wheelLine } from '../src/scenes/story';
import { worldMap } from '../src/world/maps';

const { board } = worldMap('boykes'), plain = (s: string) => s.replaceAll('\u00a0', ' ');

describe('wat het bord vertelt', () => {
  it('telt stappen in goed Nederlands en breekt niet af na het getal', () => {
    expect(steps(1)).toBe('1\u00a0stap'); expect(steps(3)).toBe('3\u00a0stappen');
  });

  it('zegt wie er loopt, waarom en hoe ver', () => {
    const line = (place: number, amount: number, moved: number, finish = false) => plain(awardLine({ name: 'Buzz', place, amount, moved, finish }));
    expect(line(1, 3, 3)).toBe('Buzz is 1e: 3 stappen vooruit');
    expect(line(3, 1, 1)).toBe('Buzz is 3e: 1 stap vooruit');
    expect(line(4, -1, 1)).toBe('Buzz is 4e: 1 stap terug');
    // Op de start valt er niets terug te lopen, en bij de finish houdt het pad eerder op.
    expect(line(4, -1, 0)).toBe('Buzz is 4e, maar staat al op de start');
    expect(line(1, 3, 1, true)).toBe('Buzz is 1e en haalt de finish!');
  });

  it('kondigt een gouden en een rood rad aan met wat je kunt draaien', () => {
    expect(plain(wheelLine('goud', [2, 12, 20, 4]))).toBe('Gouden rad! Draai 2 tot 20');
    expect(plain(wheelLine('rood', [1, 4, 6, 3]))).toBe('Rood rad! Jij gaat 1 tot 6 terug');
    expect(plain(spunLine('blauw', 1))).toBe('1 stap vooruit'); expect(plain(spunLine('goud', 14))).toBe('14 stappen vooruit!');
    // Vlak na de start is er minder pad om terug te lopen dan er op het rad staat
    expect(plain(spunLine('rood', 5, 2))).toBe('2 stappen terug'); expect(spunLine('rood', 5, 0)).toBe('Je staat al op de start');
  });

  it('zet de winnaar vooraan, ook als er meer spelers op de finish staan', () => {
    expect(standings([4, 0, 7, 2], 1)).toEqual([1, 3, 0, 2]);
    expect(standings([0, 5, 0, 2], 2)).toEqual([2, 0, 3, 1]);
  });

  it('klopt met een race die door bonusstappen van twee spelers tegelijk eindigt', () => {
    const m = new Match(board, 4, 1), near = (left: number) => { let t = board.finish; for (let i = 0; i < left; i++) t = board.tiles[t].prev[0]; return t; };
    m.state.players.forEach((p, i) => { p.tile = near([2, 9, 3, 9][i]); p.trail.push(p.tile); });
    m.state.phase = 'minigame'; m.state.mini = { game: 'color-crash', mode: 'ffa', players: [0, 1, 2, 3], teams: [0, 1, 2, 3], host: 0, prize: 'steps', seed: 1 };
    m.dispatch({ type: 'result', player: 0, result: { seats: [700, 100, 900, 300].map((score) => ({ score, tie: 0 })) } });
    expect(m.state.players[0].tile).toBe(board.finish); expect(m.state.players[2].tile).toBe(board.finish);
    expect(standings(m.state.players.map((p) => (p.tile === board.finish ? 0 : 1)), m.state.winner!)[0]).toBe(2);
  });
});
