import type { Mode } from '../../game/minigame-rules';
import type { Cast } from '../types';
import type { HallPlan } from './hall';
import { TOP } from './station';

interface Place { x: number; y: number; z: number; yaw: number }
export interface Arrangement { places: Place[]; plan: HallPlan; /** Wat er tijdens het spelen altijd in beeld moet zijn. */ box: { half: number; bottom: number; top: number } }
const STEP = 6.95, RISE = 9.75;

/**
 * Zet de raderen neer: liggend op een rij in een flauwe boog, staand op twee verdiepingen. Teams staan bij elkaar; de uitdager
 * bij 1 tegen 3 staat vooraan en iets los van de rest.
 */
export function arrange(cast: Cast[], mode: Mode, tall: boolean): Arrangement {
  const order = [...cast].sort((a, b) => a.team - b.team || a.seat - b.seat), n = order.length, places: Place[] = [], split = (mode === 'teams' || mode === 'onevsthree') && !tall;
  const rows = tall && n > 1 ? (n === 2 ? [1, 1] : n === 3 ? [1, 2] : [2, 2]) : [n];
  let k = 0, half = 0;
  rows.forEach((count, row) => {
    for (let i = 0; i < count; i++, k++) {
      const c = order[k], shift = split ? (c.team === 0 ? -0.45 : 0.45) : 0, x = (i - (count - 1) / 2) * STEP + shift;
      // Twee op elkaar staan schuin, dan passen ze groter in beeld
      const lean = tall && n === 2 ? (row ? 1.1 : -1.1) : 0;
      places[c.seat] = { x: x + lean, y: (rows.length - 1 - row) * RISE, z: tall ? 0 : Math.abs(x) ** 2 * 0.009, yaw: tall ? 0 : -x * 0.013 };
      half = Math.max(half, Math.abs(x + lean) + 3.5);
    }
  });
  const top = (rows.length - 1) * RISE + TOP;
  return { places, plan: { half, floors: rows.length, rise: RISE, height: top + (tall ? 5.4 : 3.1) }, box: { half: half + (tall ? 0.1 : 0.55), bottom: -0.55, top } };
}
