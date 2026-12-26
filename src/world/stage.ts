import * as F from './flora';
import { merge, placed } from './geo';
import { buildHaven, onDeck } from './haven';
import { STAGE, type Kit } from './kit';

/** Menudecor: het eilandje met de haven van Boykes. Het voorplein blijft vrij voor de spelers. */
export function buildStage(kit: Kit) {
  const { x, z } = STAGE, ground = (dx: number, dz: number): [number, number, number] => [dx, kit.terrain.height(x + dx, z + dz), dz];
  buildHaven(kit);
  // Eén model voor al het groen: een palm naast de strandbar, en gras tegen de rand van het voorplein
  kit.add(merge([
    placed(F.palm(7, 2.5, 11), ground(5.9, -1.3), 0.15),
    ...([[-5.1, 1.7, 1.1, 1], [-4.95, 2.6, 0.8, 2], [5.05, 2.4, 1.15, 3], [4.9, -1.6, 0.9, 4], [-5.2, -1.4, 0.9, 5], [2.6, 3.9, 0.8, 6], [-2.9, 3.95, 1, 7]] as const).map(([dx, dz, s, seed]) => placed(F.grassTuft(seed), ground(dx, dz), seed, s)),
  ]), F.FLORA, x, z, { y: 0 });
  // De kapitein bij het rad, iemand die op de boot wacht, en de baas van de strandbar
  kit.life.add('pinguin', { at: onDeck(-2.5, -5.9), yaw: 0.2, act: 'idle', hat: 'kapitein' });
  kit.life.add('kokko', { at: onDeck(-7.35, -5.42).setY(onDeck(0, 0).y + 0.6), yaw: 0.3, act: 'sleep', hat: 'strohoed', busy: true });
  kit.life.add('krab', { at: onDeck(6.54, -3.48), yaw: -0.5, act: 'idle', hat: 'koksmuts', hold: 'dienblad' });
}
