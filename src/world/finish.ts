import type { Kit } from './kit';
import { MAT } from './materials';
import { put, PORCELAIN, type V3 } from './models/craft';
import { flowerDrift, fountain, fountainSheets, goldenCoconut, moonGate, steps } from './models/gate';
import { fountainWater, Glow, radiance, veil } from './models/light';
import { PAL } from './palette';

/** Finish: maanpoort met lichtsluier, daarachter de gouden kokosnoot op zijn schelpenfontein. */
export function buildFinish(kit: Kit) {
  const { map, scene } = kit, end = map.positions[map.board.finish], x = end.x + 0.35, z = end.z - 3.9, y = end.y + 0.82, ry = -0.05;
  const gate = moonGate({
    R: 4.15, fat: 0.74, word: 'FINISH', letter: 1.62, shells: 4, seed: 5,
    tones: [PAL.apricot[1], PAL.coral[1], PAL.coral[1], PAL.rose[1], PAL.orchid[1], PAL.lilac[0]], shell: [PAL.mint[0], PAL.mint[1], PAL.mint[2]],
    face: [PAL.apricot[2], PAL.pearl, 0xffffff], shade: [PAL.orchid[0], PAL.rose[0], PAL.coral[0]],
    vine: [[0.135, 0.37, 27], [0.87, 0.77, 10]], petals: [[PAL.rose[0], PAL.rose[1], PAL.rose[2]], [PAL.rose[1], PAL.rose[2], PAL.pearl], [PAL.apricot[1], PAL.apricot[2], PAL.pearl]],
  });
  kit.add(gate.body, PORCELAIN, x, z, { y, ry }); kit.add(gate.vine, MAT.prop, x, z, { y, ry }).castShadow = false;
  const silk = veil(3.62); silk.position.set(x, y + gate.mid, z); silk.rotation.y = ry; scene.add(silk);
  // Bloemenborders waaieren uit van beide voeten van de poort
  const spots: V3[] = [];
  for (let i = 0; i < 46; i++) {
    const s = i % 2 ? 1 : -1, k = (i * 0.7549) % 1, a = -0.2 + ((i * 0.5698) % 1) * 3.3, d = 0.7 + k * k * 2.8, px = x + s * (5.4 + Math.cos(a) * d * 0.9), pz = z + 0.5 + Math.sin(a) * d;
    if ((kit.terrain.nearest(px, pz)?.d ?? 9) > 2.5) spots.push([px, kit.terrain.height(px, pz) - 0.03, pz]);
  }
  kit.add(flowerDrift(spots, [PAL.rose, PAL.orchid, [PAL.apricot[0], PAL.apricot[1], PAL.apricot[2]]], 21), MAT.prop, 0, 0, { y: 0 }).castShadow = false;
  const fx = x + 0.1, fz = z - 3.75;
  kit.add(steps([
    [x, y - 0.38, z - 1.62, 3.15, [PAL.lagoon[1], PAL.mint[1], PAL.mint[2]]], [x, y - 0.05, z - 1.85, 2.9, [PAL.mint[0], PAL.mint[1], PAL.pearl]],
    [fx, y + 0.24, fz, 3.45, [PAL.lagoon[0], PAL.lagoon[1], PAL.mint[1]]],
  ]), PORCELAIN, 0, 0, { y: 0 });
  const fy = y + 0.28;
  kit.add(fountain(), PORCELAIN, fx, fz, { y: fy, ry: 0.04 });
  const water = fountainWater(fountainSheets()); water.position.set(fx, fy, fz); scene.add(water);
  const trophy = kit.add(put(goldenCoconut(), { s: 1.12 }), PORCELAIN, fx, fz + 0.15, { y: fy });
  kit.animate((_, t) => { trophy.rotation.y = Math.sin(t * 0.45) * 0.5; trophy.position.y = fy + 2.3 + Math.sin(t * 1.1) * 0.12; });
  const rays = radiance(8.5); rays.position.set(fx, fy + 3.8, fz - 1.9); scene.add(rays);

  const glow = new Glow(), world = ([a, b, c]: V3, tilt = 0) => [x + a * Math.cos(ry) + c * Math.sin(ry), y + b, z - a * Math.sin(ry) + c + tilt] as const;
  for (const p of gate.eyes) glow.halo_(...world(p, 0.4), 1.5, PAL.mint[1], 0.2);
  glow.halo_(fx, fy + 3.7, fz - 1.3, 4.6, PAL.gold[1], 0.4);
  for (let i = 0; i < 46; i++) {
    const a = i * 2.4, r = 1.2 + (i * 0.618 % 1) * 5.6;
    glow.mote_(fx + Math.cos(a) * r, y + 0.4 + (i * 0.37 % 1) * 3, z - 1 + Math.sin(a) * r * 0.72, 0.09 + (i % 5) * 0.025, [PAL.gold[2], PAL.rose[2], PAL.mint[2], PAL.gold[1]][i % 4], 2.5 + i % 3);
  }
  glow.addTo(scene);
}
