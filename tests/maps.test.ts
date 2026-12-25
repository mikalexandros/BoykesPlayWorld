import { describe, expect, it } from 'vitest';
import { distancesToFinish } from '../src/game/board';
import { itemInfo } from '../src/game/items';
import { clearOf, plant, SHAPE } from '../src/world/decor';
import { MAPS, mapById, worldMap } from '../src/world/maps';
import { Terrain } from '../src/world/terrain';

it('elke kaart heeft een eigen id, naam en kleur, en een onbekende kaart wordt de eerste', () => {
  expect(MAPS.map((m) => m.id)).toContain('kokos');
  for (const key of ['id', 'name', 'tagline'] as const) expect(new Set(MAPS.map((m) => m[key])).size).toBe(MAPS.length);
  for (const m of MAPS) expect(m.preview).toBeTruthy();
  expect(mapById('bestaat-niet')).toBe(MAPS[0]);
});

describe.each(MAPS.map((m) => [m.id, m] as const))('kaart %s', (id, def) => {
  const map = worldMap(id), { board, positions, samples, stalls } = map, { tiles } = board, land = new Terrain(map);

  it('is een geldig bord: alles hangt aan elkaar en elke weg komt bij de finish', () => {
    tiles.forEach((t, i) => {
      expect(t.id).toBe(i);
      for (const n of t.next) expect(tiles[n].prev).toContain(i);
      for (const n of t.prev) expect(tiles[n].next).toContain(i);
      expect(t.next.length, `vakje ${i}`).toBe(t.kind === 'finish' ? 0 : t.kind === 'split' ? 2 : 1);
    });
    const seen = new Set([board.start]); for (const i of seen) tiles[i].next.forEach((n) => seen.add(n));
    expect(seen.size).toBe(tiles.length);
    const dist = distancesToFinish(board);
    for (const t of tiles) {
      expect(Number.isFinite(dist[t.id])).toBe(true);
      // De kortste route volgen brengt je altijd bij de finish.
      let at = t.id, left = tiles.length; while (tiles[at].next.length && left--) at = tiles[at].next.reduce((a, b) => (dist[b] < dist[a] ? b : a));
      expect(at).toBe(board.finish);
    }
    expect(dist[board.start]).toBeGreaterThan(30);
  });

  it('heeft 50 tot 64 vakjes, een paar echte keuzes en drie winkels', () => {
    expect(def.tileCount).toBeGreaterThanOrEqual(50); expect(def.tileCount).toBeLessThanOrEqual(64);
    expect(def.branches.length).toBeGreaterThanOrEqual(2); expect(def.branches.length).toBeLessThanOrEqual(3);
    for (const b of def.branches) {
      const shorter = b.count < b.to - b.from - 1, effects = Object.entries(b.effects);
      // Kort is gevaarlijk, lang is veilig en levert iets op.
      expect(effects.length).toBeGreaterThan(0);
      for (const [i, amount] of effects) { expect(+i).toBeLessThan(b.count); expect(Math.sign(amount), b.id).toBe(shorter ? -1 : 1); }
      if (!shorter) expect(b.gems.length).toBeGreaterThan(1);
      expect(b.count).not.toBe(b.to - b.from - 1);
    }
    expect(def.shops.length).toBe(3); expect(new Set(def.shops.map((s) => s.special)).size).toBe(3);
    for (const s of def.shops) {
      const door = tiles.filter((t) => t.shop === s.id); expect(itemInfo(s.special).name).toBeTruthy();
      expect(door.map((t) => t.kind)).toEqual(['shop', 'shop']); expect(door[0].next).toEqual([door[1].id]);
      for (const t of door) expect([t.amount, t.gems, t.next.length]).toEqual([0, 0, 1]);
    }
  });

  it('laat elk effect uitkomen op een gewone plek zonder nieuw effect', () => {
    for (const t of tiles) if (t.amount) { let at = t.id; for (let i = Math.abs(t.amount); i; i--) at = (t.amount > 0 ? tiles[at].next : tiles[at].prev)[0]; expect(tiles[at].amount, `vakje ${t.id}`).toBe(0); }
  });

  it('houdt vakjes uit elkaar en het pad begaanbaar', () => {
    positions.forEach((p, i) => { for (let j = i + 1; j < positions.length; j++) expect(p.distanceTo(positions[j]), `${i} en ${j}`).toBeGreaterThan(3.3); });
    for (const t of tiles) for (const n of t.next) { const a = positions[t.id], b = positions[n], d = a.distanceTo(b); expect(d, `${t.id} naar ${n}`).toBeLessThan(6.8); expect(Math.abs(a.y - b.y) / d).toBeLessThan(0.5); }
    for (const s of samples) {
      const y = land.height(s.x, s.z);
      expect(y, `grond bij vakje ${s.route ?? ''}${s.t}`).toBeLessThan(s.y + 0.2);
      if (s.style === 'ground') expect(y, `grond bij vakje ${s.route ?? ''}${s.t}`).toBeGreaterThan(s.y - 0.5);
    }
  });

  it('zet winkels en decor naast het pad en nooit voor de spelers', () => {
    for (const [name, p] of stalls) for (const q of positions) expect(Math.hypot(p.x - q.x, p.z - q.z), name).toBeGreaterThan(3.3);
    const all = plant(map, land); expect(all.length).toBeGreaterThan(30);
    for (const o of all) expect(clearOf(map, o.x, o.y + SHAPE[o.kind].tall * o.size, o.z, SHAPE[o.kind].wide * o.size)).toBe(true);
    // Heuvels en rotsen ten zuiden van het pad blijven onder de kijklijn van de camera.
    for (const s of samples) for (let k = 3; k < 24; k++) expect(land.height(s.x, s.z + k), `voor vakje ${s.route ?? ''}${s.t}`).toBeLessThan(s.y + 1.2 + k * 0.66);
  });
});
