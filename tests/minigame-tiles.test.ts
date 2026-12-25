import { InstancedBufferAttribute, Vector3 } from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { dress, glow, lean, settle, sink, tread, wire, type Button, type Suit } from '../src/world/tiles/feel';
import { MAPS, worldMap } from '../src/world/maps';

const up = new Vector3(0, 1, 0);

describe('vakjes op het bord', () => {
  afterEach(() => wire([], () => {}));

  it('leunen mee met de helling: haaks op het pad en nooit steil', () => {
    expect(lean(new Vector3(0, 2, 0), new Vector3(8, 2, 3)).distanceTo(up)).toBeCloseTo(0);
    const slope = lean(new Vector3(0, 0, 0), new Vector3(8, 4, 0));
    expect(slope.x).toBeLessThan(0); expect(slope.z).toBeCloseTo(0); expect(slope.length()).toBeCloseTo(1);
    for (const { id } of MAPS) { const { board, positions } = worldMap(id); for (const t of board.tiles) expect(lean(positions[t.prev[0] ?? t.id], positions[t.next[0] ?? t.id]).y).toBeGreaterThan(0.85); }
  });

  it('geven een stevige stand als twee punten samenvallen', () => {
    expect(lean(new Vector3(1, 1, 1), new Vector3(1, 1, 1)).distanceTo(up)).toBeCloseTo(0);
  });

  it('zakken in onder wie erop staat, veren terug en trekken een pak aan en weer uit', () => {
    const { board: { tiles }, positions } = worldMap('boykes'), feel = new InstancedBufferAttribute(new Float32Array(tiles.length * 2), 2), worn: [number, Suit | null][] = [];
    wire(tiles.map((tile, i): Button => ({ tile, at: positions[i].clone(), reach: 1.5, feel, i, sink: 0, speed: 0, load: 0, lit: 0, on: false })), (b, suit) => worn.push([b.i, suit]));
    tread([{ position: positions[7].clone() }], 0.016); settle(0.1); settle(2);
    expect(sink(7)).toBeGreaterThan(0.03); expect(sink(8)).toBe(0);
    tread([], 0.016); for (let i = 0; i < 30; i++) settle(0.1);
    expect(sink(7)).toBeCloseTo(0, 3);
    glow(3, true); for (let i = 0; i < 30; i++) settle(0.1);
    expect(feel.getY(3)).toBeCloseTo(1, 2);
    dress([4], 'mini'); dress([9], 'goud'); dress([4], null);
    expect(worn).toEqual([[4, 'mini'], [9, 'goud'], [4, null]]);
  });
});
