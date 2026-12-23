import type { Mode } from '../../game/minigame-rules';
import { BOX } from './unit';

/** Rekent uit waar elk kader staat en hoe groot het in beeld komt, zonder three.js. Maten in wereldmaat, het beeld in CSS-pixels. */
export interface Place { x: number; y: number; s: number }
export interface Frame { places: Place[]; x: number; y: number; /** Pixels per wereldmaat. */ k: number }
export interface Room { w: number; h: number; top: number; bottom: number; side: number; /** Ruimte onder elke rij voor knoppen. */ keys: number }

/** Hoogte van een kader met een heel grote ballon erboven, vanaf de onderkant van de vloer. `FOOT` is de rand die door het perspectief onder de vloer uitsteekt. */
const TALL = 10.3, FOOT = 0.42, ZEPPELIN = 2.9, GAP = 0.32;

export function arrange(mode: Mode, order: number[], giant: number, room: Room): Frame {
  const n = order.length, best = { k: 0 } as Frame;
  for (const rows of n > 2 ? [1, 2] : [1]) {
    const size = order.map((seat) => (seat === giant ? (rows > 1 ? 1.12 : 1.24) : 1)), split = rows === 1 ? n : Math.ceil(n / 2), lanes = [order.slice(0, split), order.slice(split)].slice(0, rows);
    const gap = mode === 'duel' && room.w > room.h ? 3.1 : GAP, extra = mode === 'coop' ? ZEPPELIN : 0;
    const wide = Math.max(...lanes.map((l) => l.reduce((s, seat) => s + BOX.w * size[order.indexOf(seat)], gap * (l.length - 1)))), high = lanes.map((l) => TALL * Math.max(...l.map((seat) => size[order.indexOf(seat)])));
    const free = room.h - room.top - room.bottom - room.keys * rows, k = Math.min((room.w - room.side * 2) / (wide + 0.5), free / (high.reduce((s, v) => s + v, 0) + extra + FOOT));
    if (k <= best.k) continue;
    const places: Place[] = []; let y = 0;
    for (let r = rows - 1; r >= 0; r--) {
      let x = -lanes[r].reduce((s, seat) => s + BOX.w * size[order.indexOf(seat)], gap * (lanes[r].length - 1)) / 2;
      for (const seat of lanes[r]) { const s = size[order.indexOf(seat)]; places[seat] = { x: x + BOX.w * s / 2, y: y + BOX.slab * s, s }; x += BOX.w * s + gap; }
      y += high[r] + (r ? room.keys / k : 0);
    }
    // Het midden van alles hoort in het midden van de vrije ruimte.
    const mid = (y + extra - FOOT) / 2, screen = room.top + (room.h - room.top - room.bottom - room.keys) / 2;
    Object.assign(best, { places, k, x: 0, y: mid + (screen - room.h / 2) / k });
  }
  return best;
}
