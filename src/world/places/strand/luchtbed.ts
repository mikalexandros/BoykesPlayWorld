import { Color, Vector3 } from 'three';
import type { Kit } from '../../kit';
import { RED, WHITE, YELLOW } from '../../props';
import { TAU, V } from '../../sculpt';
import { Decor, part, Round, track } from './decor';

/**
 * Dutje op een luchtbed in de baai. Een krab knipt het ventiel los, het bed scheurt als een ballon door het water,
 * en de slaper merkt er niets van.
 */
export function luchtbed(kit: Kit) {
  const X = -7.4, Z = 48.2, R = 2, p = kit.place(X, Z, 6, { y: 0.5 }), d = new Decor(p), round = new Round(15.5, 12, 2);
  const bed = d.part((j) => {
    for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.27; j.tube((t) => V(x, 0.12 + (Math.abs(i - 2) === 2 ? 0.05 : 0), (t - 0.5) * 2.3), (t) => 0.165 * Math.min(1, 0.55 + 6 * Math.min(t, 1 - t)), () => new Color(i % 2 ? WHITE : YELLOW), 12, 9); }
    j.tube((t) => V((t - 0.5) * 1.2, 0.3, -0.92), (t) => 0.19 * Math.min(1, 0.6 + 5 * Math.min(t, 1 - t)), () => new Color(RED), 10, 9); j.block(0.12, 0.12, 0.2, RED, { x: 0.3, y: 0.16, z: 1.2 }, 0.03);
  });
  const rest = d.part(() => {}, { y: 0.34, z: 0.28, rx: -1.12 }, bed);
  d.done();
  const sleeper = kit.life.add('kokko', { on: rest, at: [0, 0, 0], act: 'sleep', look: 2, busy: true }), crab = kit.life.add('krab', { at: [X, -1.2, Z], act: 'swim', look: 0, busy: true, scale: 0.92 });
  const rise = track(0, -1.3, 2.6, -1.3, 3.0, -0.42, 3.9, -0.42, 4.3, 0.02, 13, 0.02, 13.8, -1.3), puffy = track(0, 1, 5.2, 1, 5.5, 1.12, 8.6, 0.72, 10.4, 0.72, 10.7, 0.82, 11.0, 0.8, 11.3, 0.92, 11.6, 0.9, 11.9, 1.06, 12.2, 1), spurt = new Vector3(), away = Math.PI;
  p.animate((dt, time) => {
    const t = round.tick(dt, time), f = part(t, 5.4, 8.7), run = f * f * (3 - 2 * f), a = away + run * TAU, tail = Math.sin(Math.PI * f), grip = Math.min(1, tail * 2.5);
    // Eén ronde door de baai en precies terug op zijn plek, met het ventiel steeds achteraan; verder dobbert het maar wat.
    const x = X + Math.cos(a) * R * (1 + tail * 0.5), z = Z + Math.sin(a) * R * (1 + tail * 0.35), sway = Math.sin(time * 0.9) * (1 - tail);
    bed.position.set(x, 0.02 + Math.sin(time * 1.3) * 0.03 + tail * 0.12, z); bed.rotation.set(-tail * 0.2 + sway * 0.02, -run * TAU - 0.5 * (1 - grip) + sway * 0.05, tail * 0.24 + sway * 0.03); bed.scale.set(0.5 + puffy(t) * 0.5, puffy(t), 0.6 + puffy(t) * 0.4);
    spurt.set(0.3, 0.25, 1.35).applyMatrix4(bed.matrixWorld);
    crab.position.set(X - R + 0.75, rise(t), Z + 1.25); crab.yaw = -0.5; crab.watch = t > 3 && t < 13 ? bed.position : null;
    if (f > 0 && f < 0.97 && Math.floor(t * 9) !== Math.floor((t - dt) * 9)) kit.puffs.burst(spurt, { count: 2, size: 0.26, speed: 0.9, up: 0.5, life: 0.55, ring: 0.1 });
    if (round.hits(5.1)) crab.hop(0.22);
    if (round.hits(6.4)) crab.emote('lach', 1.8);
    for (const at of [9.4, 13]) if (round.hits(at)) sleeper.emote('zzz', 2);
  });
}
