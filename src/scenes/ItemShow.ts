import type { GameEvent } from '../game/match';
import type { ItemId } from '../game/items';
import type { Shop } from '../world/shops';
import { Bubble, bel } from './items/bubble';
import { karamel, stuck } from './items/caramel';
import { Cloud, skipped, wolk } from './items/cloud';
import * as counter from './items/counter';
import { krab } from './items/crab';
import { slinger } from './items/crank';
import { duel } from './items/glove';
import { meeuw } from './items/gull';
import { raket } from './items/rocket';
import { Stage, type Act, type Cast, type Event, type Sequel } from './items/stage';
import { wissel } from './items/wind';

export type ItemEvent = Extract<GameEvent, { type: 'used' | 'chased' | 'robbed' | 'swapped' | 'stuck' | 'skipped' }>;

const ACTS: Record<ItemId, Act> = { slinger, raket, bel, duel, karamel, krab, wolk, meeuw, wissel };
/** Zoveel vlotter speelt een voorwerp dat deze race al eens te zien was. */
const AGAIN = 0.7;

/** De regisseur van de voorwerpen: kiest bij elk event het filmpje, en bewaart wat blijft hangen: zeepbellen, donderwolken en karamel op het pad. */
export class ItemShow {
  private stage: Stage; private seen = new Set<ItemId>();
  /** Een streek die pas verder kan als de regels vertellen wat er gebeurde, of een raket die nog onderweg is. */
  private sequel: Sequel | void = undefined;

  constructor(private cast: Cast) { this.stage = new Stage(cast, cast.actors.map((a) => new Bubble(a)), cast.actors.map((a) => new Cloud(a))); }

  async play(e: ItemEvent): Promise<void> {
    const { stage, sequel, seen } = this; this.sequel = undefined;
    if (e.type === 'used') { stage.pace = seen.has(e.item) ? AGAIN : 1; seen.add(e.item); this.sequel = await ACTS[e.item](stage, e); }
    else if (e.type === 'stuck') await stuck(stage, e);
    else if (e.type === 'skipped') await skipped(stage, e);
    else await sequel?.(e);
    if (!this.sequel) void this.cast.shoot(0.5);
  }

  /** Vliegt een vakje verder op de raket. Geeft false als er niemand op een raket zit: dan is het een gewone stap. */
  async ride(e: Event<'step'>): Promise<boolean> {
    if (!this.sequel) return false;
    await this.sequel(e);
    if (!e.left || !this.cast.world.map.board.tiles[e.to].next.length) { this.sequel = undefined; void this.cast.shoot(0.5); }
    return true;
  }

  /** Winkelbezoek: naar de toonbank, iets kopen, terug naar het vakje, of alleen even zwaaien (met `gift` gems cadeau). */
  arrive(player: number, shop: Shop) { return counter.arrive(this.stage, player, shop); }
  buy(player: number, shop: Shop, item: ItemId, price: number, paid: () => void) { return counter.buy(this.stage, player, shop, item, price, paid); }
  leave(player: number, shop: Shop) { return counter.leave(this.stage, player, shop); }
  async wave(player: number, shop: Shop, gift: number) { await counter.wave(this.stage, player, shop, gift); void this.cast.shoot(0.5); }

  /** De race is voorbij: bellen knappen en wolken gaan naar huis, zodat iedereen vrij op de foto staat. */
  finish() { this.stage.bubbles.forEach((b) => { if (b.visible) b.pop(this.stage); }); this.stage.clouds.forEach((c) => { if (c.visible) this.stage.puffs.burst(c.position, { count: 6, size: 0.4 }); c.visible = false; }); }

  update(dt: number, time: number) { this.stage.update(dt, time); }
  dispose() { this.stage.dispose(); }
}
