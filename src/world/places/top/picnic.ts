import { Color, type Vector3 } from 'three';
import { reducedMotion } from '../../../core/settings';
import type { Kit } from '../../kit';
import { BEAM, CREAM, GREEN, RED, shade, TEAL, WHITE, WOOD } from '../../props';
import { V } from '../../sculpt';
import { disc, Joiner } from '../../stationKit';
import { bench, Cycle, nook, part, raise, track } from './bench';

/** Eén ronde: de taart loopt twee stukjes weg, bevriest als iemand kijkt, zet het op een rennen, en schuifelt betrapt weer terug. */
const ROUND = 12, SLIP = 1.6, FREEZE = 2.3, AGAIN = 4, STILL = 4.7, RUN = 6.1, CAUGHT = 7, SHAME = 7.9, SAFE = 10.2;
const WALK = [[SLIP, 0], [FREEZE, 0.42], [AGAIN, 0.42], [STILL, 0.86], [RUN, 0.86], [CAUGHT, 1.75], [SHAME, 1.75], [SAFE, 0]] as const;

/** Rieten mand met een doek over de rand. */
function basket(j: Joiner, x: number, y: number, z: number) {
  j.at({ x, y, z, ry: -0.3 }, () => {
    for (let i = 0; i < 4; i++) j.turned([[0.36 + i * 0.035, i * 0.11], [0.4 + i * 0.035, i * 0.11 + 0.055], [0.37 + i * 0.035, i * 0.11 + 0.11]], shade(WOOD, i % 2 ? 1 : 0.88), {}, 18);
    j.turned([[0.47, 0.4], [0.53, 0.44], [0.53, 0.5], [0.42, 0.5], [0.4, 0.4], [0, 0.38]], [BEAM, WOOD, WOOD, shade(WOOD, 0.7), shade(WOOD, 0.6)], {}, 18);
    j.tube((t) => V(Math.cos(t * Math.PI) * 0.47, 0.46 + Math.sin(t * Math.PI) * 0.46, 0), () => 0.055, () => new Color(BEAM), 14, 8);
    j.blob(V(0.1, 0.46, 0.14), [0.34, 0.13, 0.26], () => new Color(WHITE), { n: 6, m: 12 }); j.turned([[0.09, 0.3], [0.1, 0.72], [0.045, 0.84], [0.05, 0.94], [0, 0.95]], [GREEN, GREEN, GREEN, RED], { x: -0.18, z: -0.06, rz: 0.2 }, 12);
  });
}

/** Picknick op de open plek tussen de bloesems. De taart heeft pootjes: er zit een krab onder die denkt dat niemand het ziet. */
export function buildPicnic(kit: Kit) {
  const o = V(-51.15, 4.25, -37.15), p = kit.place(o.x, o.z, 3.5, { y: 4.9 }), set = nook(p), b = bench(), { j } = b, turn = -0.22, c = Math.cos(turn), s = Math.sin(turn);
  /** Plek op het kleed, dat plooit met het gras mee. */
  const lie = (x: number, z: number, lift = 0) => { const q = V(x * c + z * s, 0, z * c - x * s); return q.setY(kit.terrain.height(o.x + q.x, o.z + q.z) - o.y + lift); };
  const W = 1.2, D = 0.86, nx = 7, nz = 5, tones = [new Color(TEAL), new Color(0x7fdcd2), new Color(WHITE)], up = V(0, 1, 0);
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    const x0 = (i / nx * 2 - 1) * W, x1 = ((i + 1) / nx * 2 - 1) * W, z0 = (k / nz * 2 - 1) * D, z1 = ((k + 1) / nz * 2 - 1) * D, hue = tones[(i % 2) + (k % 2)], v = (x: number, z: number) => j.vertex(lie(x, z, 0.075), up, hue), [a, d, e, f] = [v(x0, z0), v(x0, z1), v(x1, z0), v(x1, z1)]; j.triangle(a, d, e); j.triangle(e, d, f);
  }
  const rim = [[-1, -1], [-1, 1], [1, 1], [1, -1]] as const; rim.forEach(([sx, sz], i) => { const [ex, ez] = rim[(i + 1) % 4]; j.tube((t) => lie((sx + (ex - sx) * t) * W, (sz + (ez - sz) * t) * D, 0.05), () => 0.05, () => new Color(WHITE), 8, 6); });
  const corner = lie(-0.8, -0.34, 0.06); basket(j, corner.x, corner.y, corner.z);
  const dish = (x: number, z: number, r: number, hex: number) => { const q = lie(x, z, 0.08); j.turned([[r * 0.6, 0], [r, 0.05], [r * 0.92, 0.07], [0, 0.05]], [shade(hex, 0.86), hex, hex], { x: q.x, y: q.y, z: q.z }, 18); return q; };
  dish(0, 0.1, 0.42, CREAM); const melon = dish(-0.66, 0.46, 0.28, WHITE); for (const [x, ry] of [[-0.07, 0.3], [0.1, -0.5]]) j.at({ x: melon.x + x, y: melon.y + 0.06, z: melon.z + (x > 0 ? 0.07 : -0.05), ry, rx: -0.25 }, () => { const half = disc(0.24, 20).slice(0, 11); j.slab(half, 0.1, GREEN, {}, 0.02); j.slab(half.map(([x, y]) => [x * 0.86, y * 0.86 + 0.012] as const), 0.115, 0xff5a5f, {}, 0.02); });
  raise(set, b, o);

  // De taart is hol: hij rust op de krab, en zijn oogjes steken door het glazuur
  const pie = new Joiner(); pie.turned([[0.4, 0.1], [0.46, 0.13], [0.47, 0.26], [0.47, 0.27], [0.485, 0.29], [0.485, 0.33], [0.465, 0.35], [0.46, 0.44]], [0xf2c27c, 0xffd99a, 0xffd99a, WHITE, WHITE, WHITE, 0xffd99a], {}, 28);
  pie.lathe(V(0, 0, 0), V(0, 1, 0), [[0.5, 0.38], [0.52, 0.44], [0.48, 0.55], [0.36, 0.59], [0, 0.6]], () => new Color(0xff8fb8), 40, (a, t) => t < 0.3 ? 1 + 0.05 * Math.sin(a * 7) : 1);
  for (let i = 0; i < 7; i++) { const a = (i + 0.5) / 7 * Math.PI * 2; pie.blob(V(Math.sin(a) * 0.36, 0.6, Math.cos(a) * 0.36), [0.075, 0.07, 0.075], () => new Color(WHITE), { n: 5, m: 9 }); } pie.blob(V(0, 0.7, -0.1), 0.11, () => new Color(RED), { n: 7, m: 11 });
  const cake = part(set, pie.build());

  const { life, puffs } = kit, seat = (x: number, z: number): Vector3 => lie(x, z, 0.08).add(o), start = seat(0, 0.1), thief = life.add('krab', { at: start, yaw: 0.1, look: 0, scale: 0.66, busy: true });
  const elder = life.add('kokko', { at: seat(0.12, -0.78), yaw: 0.1, act: 'sit', hat: 'strohoed', look: 0 }), kid = life.add('kokko', { at: seat(1.3, 0.42), yaw: -0.8, act: 'sit', look: 2, scale: 0.8 }), clock = new Cycle(ROUND, 2), at = V(0, 0, 0);
  p.animate((_, time) => {
    const t = clock.tick(time), calm = reducedMotion(), far = calm ? 0 : track(t, WALK), still = calm || t < SLIP || t > SAFE || t > FREEZE && t < AGAIN || t > STILL && t < RUN || t > CAUGHT && t < SHAME;
    at.copy(lie(-far * 0.42, 0.1 + far * 0.72, 0.08)).add(o); if (far > 1.05) at.y = kit.terrain.height(at.x, at.z) + 0.02; thief.position.copy(at); thief.act = still ? 'sit' : 'idle';
    // Plof: wie stilstaat is gewoon een taart
    cake.position.set(at.x, at.y + (still ? 0.0 : 0.09 + 0.025 * Math.abs(Math.sin(time * 17))), at.z); cake.rotation.set(0, 0.1, still ? 0 : Math.sin(time * 17) * 0.05);
    for (const stop of [FREEZE, STILL]) if (clock.at(stop)) puffs.burst(at, { count: 4, size: 0.1, speed: 1.4, up: 0.2, ring: 0.4, life: 0.35 });
    if (clock.at(FREEZE + 0.35)) elder.emote('vraag', 1.1); if (clock.at(STILL + 0.35)) kid.emote('vraag', 1.1);
    if (clock.at(CAUGHT)) { elder.emote('uitroep', 1.2); elder.act = 'cheer'; kid.hop(0.2); thief.emote('druppel', 1.6); } if (clock.at(SHAME + 0.5)) { elder.act = 'sit'; kid.emote('lach', 1.6); }
    elder.watch = t > FREEZE - 0.1 && t < FREEZE + 1.3 || t > CAUGHT - 0.2 && t < SAFE ? cake.position : null; kid.watch = t > STILL - 0.1 && t < STILL + 1.2 || t > CAUGHT - 0.3 && t < SAFE ? cake.position : null; thief.watch = t > CAUGHT && t < SHAME ? elder.position : null;
  });
}
