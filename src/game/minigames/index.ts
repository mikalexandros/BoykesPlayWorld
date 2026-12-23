import type { MiniResult } from '../minigame-rules';
import type { MiniGame } from './base';
import { Golf } from './golf';
import type { MiniId } from './list';
import { Palm } from './palm';
import { Parel } from './parel';
import { Vang } from './vang';

export function createMini(id: MiniId, seats: number, seed: number): MiniGame {
  switch (id) {
    case 'golf': return new Golf(seats, seed);
    case 'palm': return new Palm(seats, seed);
    case 'parel': return new Parel(seats, seed);
    case 'vang': return new Vang(seats, seed);
  }
}

/** Speelt een minigame met alleen bots in één keer uit. */
export function simulateMini(id: MiniId, seats: number, seed: number, random: () => number): MiniResult {
  const game = createMini(id, seats, seed), skill = Array.from({ length: seats }, () => 0.35 + random() * 0.5);
  while (!game.done) { game.advance(1 / 60); skill.forEach((k, i) => { if (game.bot(i, k, random)) game.press(i); }); }
  return game.result();
}
