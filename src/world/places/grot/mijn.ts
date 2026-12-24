import { Group, Mesh, Vector3 } from 'three';
import { clamp } from '../../../core/noise';
import { reducedMotion } from '../../../core/settings';
import type { Kit } from '../../kit';
import { MAT } from '../../materials';
import { crate, DARK, IRON, RED, shade, YELLOW } from '../../props';
import { V } from '../../sculpt';
import { Joiner } from '../../stationKit';
import { keys, spring, visitor } from '../kloof/ritme';
import { Crystals, CRYSTAL, CYAN, MAGENTA } from './kristal';
import { BOARD, LOG, minersLamp, TIMBER } from './licht';

/** Het spoor loopt over een steiger langs de wand: rechts de schacht in, links omhoog naar de stortgoot. */
const Z = -10.75, SHAFT = 18.2, TIP = 9.35, EVERY = 15.5, rail = (x: number) => 7.45 - (x - 8.6) * 0.1, SLOPE = Math.atan(-0.1);
const AWAY = 9.2, HOME = AWAY + 1.75;

/** Kristalmijn: een mol duwt zijn volle kar de steiger op, kiept hem leeg, en mag dan zelf mee terug. */
export function buildMine(kit: Kit) {
  const H = (x: number, z: number) => kit.terrain.height(x, z), place = kit.place(12.6, -10, 6, { y: 6.5 }), j = new Joiner(), lit = new Joiner();
  // Steiger: jukken met schoren, een dek van dwarsplanken, en twee dikke rails
  const west = 8.0, east = 17.2, long = east - west;
  for (let i = 0; i < 5; i++) {
    const x = west + 0.4 + i * (long - 1.1) / 4, top = rail(x) - 0.24;
    for (const dz of [-0.45, 0.45]) { const y = H(x, Z + dz) - 0.3; j.block(0.3, top - y, 0.3, TIMBER, { x, y: (top + y) / 2, z: Z + dz, rz: (i % 2 ? 1 : -1) * 0.02 }, 0.07); }
    j.block(0.36, 0.28, 1.5, TIMBER, { x, y: top + 0.02, z: Z }, 0.07);
    if (i < 4) j.block(2.5, 0.2, 0.16, shade(TIMBER, 0.92), { x: x + (long - 1.1) / 8, y: top - 0.85, z: Z + 0.52, rz: (i % 2 ? 1 : -1) * 0.5 }, 0.05);
  }
  for (let i = 0; i < 17; i++) { const x = west + 0.28 + i * 0.545; j.block(0.49, 0.13, 1.34 + (i * 7 % 3) * 0.08, i % 4 === 2 ? shade(BOARD, 0.86) : i % 3 ? BOARD : shade(BOARD, 0.94), { x, y: rail(x) - 0.05, z: Z + (i % 2 ? 0.03 : -0.02), rz: SLOPE }, 0.04); }
  for (const dz of [-0.36, 0.36]) j.block(long + 0.6, 0.12, 0.13, IRON, { x: (west + east) / 2 + 0.3, y: rail((west + east) / 2 + 0.3) + 0.07, z: Z + dz, rz: SLOPE }, 0.04);
  for (const dz of [-0.4, 0.4]) j.block(0.26, 0.85, 0.26, RED, { x: west + 0.02, y: rail(west) + 0.3, z: Z + dz }, 0.07); j.block(0.2, 0.26, 1.25, YELLOW, { x: west + 0.06, y: rail(west) + 0.5, z: Z }, 0.07);
  // Schacht: een portaal van zware balken waar het donker achter ligt
  j.at({ x: 17.35, y: rail(17.35), z: Z, ry: -Math.PI / 2 + 0.3 }, () => {
    j.slab([[-0.78, -0.5], [0.78, -0.5], [0.78, 1.45], [0.4, 1.95], [-0.4, 1.95], [-0.78, 1.45]], 0.1, 0x1a1446, { z: -0.22 }, 0.02);
    for (const s of [-1, 1]) { j.block(0.4, 2.7, 0.46, TIMBER, { x: s * 0.86, y: 0.75, rz: s * -0.05 }, 0.09); j.block(0.26, 0.95, 0.3, TIMBER, { x: s * 0.52, y: 1.78, rz: s * 0.8 }, 0.06); }
    j.block(2.5, 0.46, 0.54, LOG, { y: 2.16 }, 0.1); j.block(0.5, 0.4, 0.16, shade(YELLOW, 0.95), { y: 2.16, z: 0.3, rz: 0.04 }, 0.05);
  });
  minersLamp(j, lit, { x: 13.1, y: rail(13.1) - 0.3, z: Z + 0.72 }, 1.1);
  // Stortgoot naar de kist
  j.at({ x: 7.95, y: 6.2, z: -10.1, rz: 1.02, ry: -0.5 }, () => { j.block(2.1, 0.14, 0.86, shade(LOG, 1.05), {}, 0.04); for (const s of [-1, 1]) j.block(2.1, 0.42, 0.12, TIMBER, { y: 0.16, z: s * 0.42 }, 0.04); });
  const bin = { x: 7.75, z: -9.35 }, floor = H(bin.x, bin.z), load = new Crystals(), heap = new Crystals();
  crate(j, { ...bin, y: floor - 0.04, ry: 0.12 }, { w: 1.7, h: 0.95, d: 1.25, hex: LOG });
  for (const [i, [dx, dy, dz, ax, az, h]] of ([[-0.45, 0.7, 0, -0.5, 0.2, 0.85], [0.1, 0.75, -0.1, 0.1, 0.4, 1.0], [0.5, 0.68, 0.1, 0.6, 0.2, 0.8], [-0.1, 0.65, 0.3, -0.2, 0.9, 0.7]] as const).entries()) heap.shard(V(bin.x + dx, floor + dy, bin.z + dz), V(ax, 1, az), h, 0.2, i % 2 ? CYAN : MAGENTA, i + 40);
  for (const [i, [dx, dz, ax, az, h]] of ([[-0.3, 0.05, -0.35, 0.25, 0.95], [0.12, -0.12, 0.15, 0.1, 1.15], [0.36, 0.14, 0.55, 0.3, 0.8]] as const).entries()) load.shard(V(dx, 0.35, dz), V(ax, 1, az), h, 0.21, i === 1 ? MAGENTA : CYAN, i + 50);

  // Kar: kiept om de voorkant van zijn bak
  const cart = new Group(), tub = new Group(), c = new Joiner(), b = new Joiner(), iron = shade(IRON, 0.92);
  c.block(1.16, 0.16, 0.66, DARK, { y: 0.3 }, 0.05); for (const x of [-0.36, 0.36]) for (const s of [-1, 1]) { const f = { x, y: 0.24, z: s * 0.42, rx: s * Math.PI / 2 }; c.turned([[0.25, -0.06], [0.25, 0.05], [0.16, 0.06], [0.16, 0]], iron, f, 18); c.turned([[0.17, -0.02], [0.17, 0.04], [0, 0.04]], YELLOW, f, 14); c.turned([[0.07, 0], [0.07, 0.1], [0, 0.11]], iron, f, 10); }
  for (const s of [-1, 1]) { b.block(1.26, 0.72, 0.1, s > 0 ? LOG : shade(LOG, 0.8), { x: 0.6, y: 0.4, z: s * 0.42, rx: s * 0.12 }, 0.03); b.block(1.4, 0.13, 0.15, iron, { x: 0.6, y: 0.78, z: s * 0.47 }, 0.04); for (const x of [0.14, 1.06]) b.block(0.14, 0.74, 0.14, iron, { x, y: 0.4, z: s * 0.44, rx: s * 0.12 }, 0.03); }
  for (const s of [-1, 1]) { b.block(0.1, 0.7, 0.84, shade(LOG, 0.9), { x: 0.6 + s * 0.6, y: 0.4, rz: -s * 0.12 }, 0.03); b.block(0.14, 0.13, 1.05, iron, { x: 0.6 + s * 0.68, y: 0.78 }, 0.04); } b.block(1.2, 0.1, 0.82, DARK, { x: 0.6, y: 0.06 }, 0.03);
  tub.position.set(-0.6, 0.4, 0); cart.position.z = Z; cart.rotation.z = SLOPE;
  const still = new Mesh(j.build(), MAT.prop), under = new Mesh(c.build(), MAT.prop), over = new Mesh(b.build(), MAT.prop), gems = new Mesh(load.build(), CRYSTAL); for (const m of [still, under, over]) m.castShadow = m.receiveShadow = true;
  tub.add(over); cart.add(under, tub); place.add(still, new Mesh(heap.build(), CRYSTAL), cart, gems, new Mesh(lit.build(), MAT.lamp));

  const pusher = kit.life.add('mol', { at: [SHAFT, rail(SHAFT), Z], look: 2, scale: 0.95 }), judge = kit.life.add('mol', { at: [bin.x + 1.65, H(bin.x + 1.65, -9.55), -9.55], yaw: -0.7, look: 1, act: 'sit' });
  const seen = visitor(11, -7, 6), spot = new Vector3(); let last = 0;
  place.animate((_, time) => {
    const t = time % EVERY, calm = reducedMotion(), at = (when: number) => last < when && t >= when, back = clamp((t - AWAY) / (HOME - AWAY));
    // Duwen met twee keer uithijgen; terug gaat vanzelf, en steeds harder.
    const x = calm ? 12.6 : t < AWAY ? keys(t, [0, SHAFT + 0.9, 2.5, 15.0, 3.1, 15.0, 4.8, 12.0, 5.4, 12.0, 6.7, TIP, 8.85, TIP, 9.05, TIP - 0.14]) : TIP - 0.14 + (SHAFT + 1.2 - TIP) * back ** 2.1;
    cart.position.set(x, rail(x) + 0.13, Z); cart.rotation.z = SLOPE + 0.05 * spring(t - AWAY, 20, 1.6); cart.visible = x < SHAFT + 0.4;
    tub.rotation.z = calm ? 0 : keys(t, [6.95, 0, 7.2, -0.12, 7.5, 1.05, 7.62, 0.95, 8.1, 0.98, 8.5, 0]) + 0.1 * spring(t - 8.5, 18, 6);
    // De lading: in de bak, dan door de goot, en met een plof in de kist
    const slide = clamp((t - 7.5) / 0.62), fall = slide * slide; gems.visible = x < SHAFT + 0.4 && (calm || t < 8.12);
    if (slide <= 0) gems.position.set(x, rail(x) + 0.42, Z); else gems.position.set(TIP - 0.55 + (bin.x - TIP + 0.55) * fall, rail(TIP) + 0.9 + (floor + 0.25 - rail(TIP) - 0.9) * fall + Math.sin(slide * Math.PI) * 0.25, Z + (bin.z - Z) * fall);
    gems.rotation.z = SLOPE + (slide > 0 ? 0.6 + slide * 0.7 : 0);
    if (!calm && at(8.1)) { kit.puffs.burst(spot.set(bin.x, floor + 1.1, bin.z), { count: 7, size: 0.26, speed: 2.2, life: 0.45 }); judge.hop(0.3); judge.emote('ster'); }
    if (!calm && at(HOME)) kit.puffs.burst(spot.set(17.2, rail(17) + 0.6, Z), { count: 8, size: 0.34, speed: 2.6, life: 0.55 });
    // De mol loopt erachter, wipt erin, en houdt zich met twee armen in de lucht niet vast.
    const ride = !calm && t > 8.75, hop = keys(t, [8.4, 0, 8.75, 1]), px = ride ? x + 0.02 : x + 1.02 * (1 - hop); pusher.position.set(px, rail(px) + 0.02 + (ride ? 0.42 : hop * 0.42 + Math.sin(hop * Math.PI) * 0.5), Z);
    pusher.yaw = t < 8.3 ? -Math.PI / 2 + 0.35 : 0.75; pusher.act = ride && t > AWAY ? 'cheer' : 'idle'; pusher.visible = px < SHAFT + 0.5;
    if (!calm && (at(2.6) || at(4.9))) pusher.emote('druppel', 1); if (at(9.3)) pusher.emote('lach', 1.2);
    judge.act = t > 6.2 && t < 10.2 ? 'idle' : 'sit'; judge.watch = t > 5.5 && t < 8.1 ? spot.copy(cart.position).clone() : null; if (seen(time) < 0.05) judge.hop(0.2); last = t;
  });
}
