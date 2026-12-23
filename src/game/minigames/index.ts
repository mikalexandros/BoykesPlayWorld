import { Ballon } from './ballon';
import type { MiniGame } from './base';
import { Golf } from './golf';
import { Koffer } from './koffer';
import type { MiniId } from './list';
import { Palm } from './palm';
import { Parel } from './parel';
import { Perron } from './perron';
import { Trommel } from './trommel';
import { Vang } from './vang';

export function createMini(id: MiniId, seats: number, seed: number): MiniGame {
  switch (id) {
    case 'golf': return new Golf(seats, seed);
    case 'palm': return new Palm(seats, seed);
    case 'parel': return new Parel(seats, seed);
    case 'vang': return new Vang(seats, seed);
    case 'perron': return new Perron(seats, seed);
    case 'koffer': return new Koffer(seats, seed);
    case 'trommel': return new Trommel(seats, seed);
    case 'ballon': return new Ballon(seats, seed);
  }
}

/** Speelt een minigame met alleen bots in één keer uit. Geeft de spelers van winnaar naar laatste. */
export function simulateMini(id: MiniId, players: number[], seed: number, random: () => number): number[] {
  const game = createMini(id, players.length, seed), skill = players.map(() => 0.35 + random() * 0.5);
  while (!game.done) { game.advance(1 / 60); players.forEach((_, i) => { if (game.bot(i, skill[i], random)) game.press(i); }); }
  return game.ranking().map((seat) => players[seat]);
}
