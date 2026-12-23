import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { covers, lean } from '../src/scenes/MinigameTiles';
import { buildWorldMap } from '../src/world/islandMap';

const { board, positions } = buildWorldMap(), up = new Vector3(0, 1, 0);
/** Spelcamera achter een plek, zoals in MatchScene. */
const camera = (at: Vector3) => at.clone().add(new Vector3(0, 12.4, 15.3));

describe('minigamevakjes op het bord', () => {
  it('leunen mee met de helling: haaks op het pad en nooit steil', () => {
    expect(lean(new Vector3(0, 2, 0), new Vector3(8, 2, 3)).distanceTo(up)).toBeCloseTo(0);
    const slope = lean(new Vector3(0, 0, 0), new Vector3(8, 4, 0));
    expect(slope.x).toBeLessThan(0); expect(slope.z).toBeCloseTo(0); expect(slope.length()).toBeCloseTo(1);
    for (const t of board.tiles) expect(lean(positions[t.prev[0] ?? t.id], positions[t.next[0] ?? t.id]).y).toBeGreaterThan(0.85);
  });

  it('geven een stevige stand als twee punten samenvallen', () => {
    expect(lean(new Vector3(1, 1, 1), new Vector3(1, 1, 1)).distanceTo(up)).toBeCloseTo(0);
  });

  it('zien wanneer de munt vóór een speler hangt, maar niet als hij erboven of ernaast hangt', () => {
    const player = new Vector3(3, 1, -5), eye = camera(player);
    const between = player.clone().add(new Vector3(0, 1.3, 0)).lerp(eye, 0.2);
    expect(covers(between, eye, player)).toBe(true);
    expect(covers(player.clone().add(new Vector3(0, 4.3, 0)), eye, player)).toBe(false);
    expect(covers(between.clone().add(new Vector3(2.2, 0, 0)), eye, player)).toBe(false);
    // Achter de speler of achter de camera staat hij nooit in de weg.
    expect(covers(player.clone().lerp(eye, -0.3), eye, player)).toBe(false);
    expect(covers(player.clone().lerp(eye, 1.2), eye, player)).toBe(false);
  });

  it('laten een speler op het vakje erachter vrij', () => {
    const player = new Vector3(0, 0, 0), eye = camera(player);
    expect(covers(new Vector3(0, 1.95, 4.4), eye, player)).toBe(false);
  });
});
