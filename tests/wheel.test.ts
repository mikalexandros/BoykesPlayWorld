import { describe, expect, it } from 'vitest';
import { DIFFICULTIES } from '../src/game/difficulty';
import { WHEELS, type WheelKind } from '../src/game/wheel';
import { MOST } from '../src/scenes/wheel/enamel';
import { cranked, journey, landing, Rotor, SPIN, turned, under, WAY } from '../src/scenes/wheel/run';
import { TAU } from '../src/world/goods/toy';

const COUNTS = [4, 5, 6, 7, 8, 9, 10], KINDS = Object.keys(WAY) as WheelKind[];
/** Waar vak `slot` in beeld staat: hoek met de klok mee vanaf de klepel, van -π tot π. */
const place = (slot: number, at: number, n: number, way: 1 | -1) => { const a = way * slot * TAU / n - turned(at, n, way); return Math.atan2(Math.sin(a), Math.cos(a)); };

describe.each(COUNTS)('een rad met %i vakken', (n) => {
  it('stopt altijd op het gevraagde vak, welke kant het ook op draait', () => {
    for (const way of [1, -1] as const) for (let slot = 0; slot < n; slot++) for (const from of [0, 3, -2, 17.04]) for (const least of [3, 8, 17]) {
      const to = landing(from, slot, least, n);
      expect(to - from).toBeGreaterThanOrEqual(least); expect(to - from).toBeLessThan(least + n + 1);
      expect(under(turned(to, n, way), n, way)).toBe(slot); expect(place(slot, to, n, way)).toBeCloseTo(0, 6);
    }
  });
  it('komt daar ook aan met de echte beweging, en rolt er niet meer af', () => {
    for (const almost of [false, true]) for (let slot = 0; slot < n; slot += 3) {
      const to = landing(2, slot, 17, n), at = journey(2, to, almost); expect(at(0)).toBeCloseTo(2, 2); expect(Math.abs(at(1) - to)).toBeLessThan(0.2);
      const rotor = new Rotor(); rotor.at = at(1); rotor.speed = (at(1) - at(0.99)) / (0.01 * SPIN); rotor.step(3);
      expect(rotor.at).toBeCloseTo(to, 2);
      expect(cranked(2, to, n)(1)).toBeCloseTo(to, 2);
    }
  });
});

describe('de drie raden', () => {
  it('draaien goud en blauw met de klok mee en rood terug', () => {
    const later = (kind: WheelKind) => Math.sign(turned(1, 8, WAY[kind]) - turned(0, 8, WAY[kind]));
    // In three is een positieve hoek tegen de klok in
    expect(KINDS.map(later)).toEqual([-1, -1, 1]);
  });
  it('passen met al hun getallen in de verf', () => {
    for (const d of DIFFICULTIES) for (const kind of KINDS) { const { length } = WHEELS[d][kind]; expect(COUNTS).toContain(length); expect(length).toBeLessThanOrEqual(MOST); }
    expect(WHEELS.easy.goud).toHaveLength(10); expect(Math.max(...WHEELS.easy.goud)).toBe(20);
  });
});
