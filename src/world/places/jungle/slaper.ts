import { Color, Vector3 } from 'three';
import type { Kit } from '../../kit';
import { CREAM, DARK, RED, shade, WHITE, YELLOW } from '../../props';
import { V } from '../../sculpt';
import { disc } from '../../stationKit';
import { Decor, part, ring, Round, Visit } from '../strand/decor';

/** De wekker is groter dan de slaper, en verliest toch elke ronde. Hij zou alleen even uitrusten, vóór het slingers ophangen. */
export function slaper(kit: Kit) {
  // Kruin van de tweede wachter
  const X = 18.5, Z = 30, y = kit.terrain.height(X, Z) + 3.3, p = kit.place(X, Z, 3, { y }), d = new Decor(p), round = new Round(14, 3, 4), visit = new Visit(p.center, 7);
  const clock = d.part((j) => {
    j.turned([[0, -0.19], [0.4, -0.19], [0.46, -0.12], [0.46, 0.12], [0.4, 0.19], [0, 0.19]], [shade(RED, 0.8), shade(RED, 0.8), RED, RED, RED, RED], { y: 0.56, rx: Math.PI / 2 }, 24); j.slab(disc(0.36, 22), 0.05, WHITE, { y: 0.56, z: 0.19 }, 0.02);
    j.block(0.06, 0.24, 0.04, DARK, { x: 0.05, y: 0.64, z: 0.225, rz: -0.45 }, 0.015); j.block(0.06, 0.18, 0.04, DARK, { x: -0.06, y: 0.6, z: 0.225, rz: 0.95 }, 0.015); j.blob(V(0, 0.56, 0.235), 0.05, () => new Color(RED), { n: 4, m: 8 });
    for (const s of [-1, 1]) { j.block(0.16, 0.24, 0.22, DARK, { x: s * 0.26, y: 0.11, rz: s * 0.3 }, 0.04); j.turned([[0.23, 0], [0.22, 0.09], [0.14, 0.18], [0, 0.21]], YELLOW, { x: s * 0.24, y: 0.98, rz: -s * 0.42 }, 14); }
  }, { x: X + 0.5, y: y - 0.08, z: Z + 0.12, ry: -0.2 });
  const hammer = d.part((j) => { j.block(0.06, 0.24, 0.06, DARK, { y: 0.1 }, 0.015); j.block(0.2, 0.1, 0.12, DARK, { y: 0.24 }, 0.03); }, { y: 1.02 }, clock);
  d.big.blob(V(X - 0.42, y + 0.02, Z + 0.1), [0.5, 0.17, 0.42], (_, q) => new Color(0xe65545).multiplyScalar(0.92 + q.y * 0.16), { n: 7, m: 16 }); d.small.blob(V(X - 0.42, y + 0.16, Z + 0.1), [0.07, 0.04, 0.07], () => new Color(CREAM), { n: 4, m: 8 });
  d.done();

  const lazy = kit.life.add('zaadje', { at: V(X - 0.42, y + 0.12, Z + 0.1), look: 3, act: 'sleep', scale: 0.92, busy: true }), at = new Vector3(X + 0.5, y + 0.9, Z + 0.3);
  p.animate((dt, time) => {
    const t = round.tick(dt, time), here = visit.tick(dt), rattle = part(t, 6, 6.3) * (t < 7.75 ? 1 : 0), awake = t > 6.9 && t < 9.6;
    clock.rotation.z = Math.sin(t * 52) * 0.07 * rattle; clock.position.y = y - 0.08 + Math.abs(Math.sin(t * 21)) * 0.1 * rattle; hammer.rotation.z = Math.sin(t * 58) * 0.7 * rattle;
    // Een klap van boven: hij veert half terug, en bromt pas later weer in vorm.
    const flat = part(t, 7.7, 7.78) * (1 - 0.55 * part(t, 7.8, 8)) * (1 - part(t, 10.4, 10.6)), wobble = ring(t - 7.78, 19, 4) * 0.12 + ring(t - 10.6, 24, 5) * 0.16; clock.scale.set(1 + flat * 0.3 - wobble, 1 - flat * 0.46 + wobble, 1 + flat * 0.2);
    lazy.act = t > 7.35 && t < 8 ? 'work' : awake ? 'idle' : here > 0.4 && here < 2.6 ? 'wave' : 'sleep'; lazy.watch = t > 6.9 && t < 8.6 ? at : null;
    if (round.hits(1.4) || round.hits(3.9) || round.hits(11.6)) lazy.emote('zzz', 1.7);
    if (round.hits(6.9)) { lazy.hop(0.34); lazy.emote('uitroep', 0.8); }
    if (round.hits(7.74)) kit.puffs.burst(at, { count: 6, size: 0.24, speed: 2.4, upright: true });
    if (round.hits(8.9)) lazy.emote('lach', 0.9);
  });
}
