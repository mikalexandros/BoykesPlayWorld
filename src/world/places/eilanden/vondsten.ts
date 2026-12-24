import { Color, Mesh } from 'three';
import { reducedMotion } from '../../../core/settings';
import type { Kit } from '../../kit';
import { MAT } from '../../materials';
import { barrel, crate, IRON, lampion, pole, RED, shade, WHITE, WOOD, YELLOW } from '../../props';
import { V } from '../../sculpt';
import { disc, Joiner } from '../../stationKit';
import { COBALT, CORAL, MINT, SHORE } from './huis';
import { along, Rhythm } from './ritme';

/** Lappendeken over een slaper heen; het voeteneind ligt aan +z. */
function quilt() {
  const j = new Joiner(), patches = [COBALT, WHITE, CORAL, SHORE, MINT].map((h) => new Color(h)), N = 24, M = 16, W = 0.86, L = 1.5;
  const at = (i: number, k: number) => {
    const u = i / N * 2 - 1, v = k / M, edge = Math.max(0, Math.abs(u) - 0.72) / 0.28, belly = Math.exp(-((u * 1.9) ** 2)) * (0.32 * Math.exp(-(((v - 0.12) * 2.4) ** 2)) + 0.2 * Math.exp(-(((v - 0.78) * 4.4) ** 2)));
    return V(u * W, 0.62 + belly - edge ** 1.7 * 0.34 + Math.max(0, v - 0.9) * -2.2 + 0.02 * Math.sin(u * 9 + v * 7), -0.18 + v * L);
  };
  for (let i = 0; i < N; i++) for (let k = 0; k < M; k++) {
    const c = patches[(Math.floor(i / 4) * 2 + Math.floor(k / 4) * 3) % 5], seam = i % 4 === 0 || k % 4 === 0 ? 0.93 : 1, q = [at(i, k), at(i + 1, k), at(i, k + 1), at(i + 1, k + 1)], n = q[2].clone().sub(q[0]).cross(q[1].clone().sub(q[0])).normalize();
    const [a, b, d, e] = q.map((p) => j.vertex(p, n, c.clone().multiplyScalar(seam))); j.triangle(a, d, b); j.triangle(b, d, e);
  }
  return j.build();
}

/** Hij wilde vooraan staan bij het feest en zette zijn bed alvast buiten, met de wekker op zijn buik. Daar slaapt hij dwars doorheen. */
function bed(kit: Kit) {
  const [x, z, ry] = [-56.3, -18.2, 0.5], y = kit.terrain.height(x, z), p = kit.place(x, z, 2.4, { y: y + 0.7 }), j = new Joiner(), lit = new Joiner(), CYCLE = 12.5, RING = 5, own = new Rhythm(CYCLE, 6);
  j.at({ x, y, z, ry }, () => {
    j.block(1.7, 0.26, 2.3, WOOD, { y: 0.38 }, 0.05); j.block(1.56, 0.26, 2.16, WHITE, { y: 0.56 }, 0.1); for (const s of [-1, 1]) for (const t of [-1, 1]) j.turned([[0.11, 0], [0.13, 0.1], [0.09, 0.3]], WOOD, { x: s * 0.78, z: t * 1.08 }, 10);
    // Hoofdeind met een hart van een schelp, en een laag voeteneind
    j.slab([[-0.86, 0], [0.86, 0], [0.86, 0.75], [0.6, 1.02], [0.3, 1.12], [0, 1.16], [-0.3, 1.12], [-0.6, 1.02], [-0.86, 0.75]], 0.16, COBALT, { y: 0.3, z: -1.14 }, 0.05); j.slab(disc(0.2, 16), 0.2, YELLOW, { y: 1.08, z: -1.14 }, 0.03); j.slab([[-0.86, 0], [0.86, 0], [0.86, 0.42], [0.5, 0.54], [-0.5, 0.54], [-0.86, 0.42]], 0.14, COBALT, { y: 0.3, z: 1.16 }, 0.05);
    j.blob(V(0, 0.86, -0.82), [0.66, 0.24, 0.3], () => new Color(WHITE), { n: 9, m: 16 });
    // Sloffen met een pompon, netjes klaar voor straks
    for (const [sx, sz, r] of [[1.08, 0.2, 0.5], [1.14, 0.66, -0.3]] as const) j.at({ x: sx, z: sz, ry: r }, () => { j.blob(V(0, 0.05, 0), [0.15, 0.05, 0.27], () => new Color(WHITE), { n: 6, m: 14 }); j.blob(V(0, 0.1, 0.1), [0.155, 0.12, 0.17], () => new Color(CORAL), { n: 7, m: 14 }); j.blob(V(0, 0.22, 0.14), 0.065, () => new Color(WHITE), { n: 5, m: 8 }); });
    pole(j, 3.3, { x: -1.12, y: -1.4, z: -0.95 }, 0.09); lit.at({ x, y, z, ry }, () => lampion(j, lit, { x: -1.12, y: 1.9, z: -0.93 }, YELLOW, 0.85));
  });
  const frame = new Mesh(j.build(), MAT.prop); frame.castShadow = frame.receiveShadow = true; p.detail(frame, 70); p.detail(new Mesh(lit.build(), MAT.lamp), 55);
  const cover = p.detail(new Mesh(quilt(), MAT.prop), 60); cover.position.set(x, y, z); cover.rotation.y = ry; cover.castShadow = cover.receiveShadow = true;
  const c = new Joiner(); c.at({ y: 0.36 }, () => {
    c.turned([[0, -0.13], [0.26, -0.13], [0.31, -0.08], [0.31, 0.08], [0.27, 0.13], [0.25, 0.1]], RED, { rx: Math.PI / 2 }, 20); c.turned([[0.255, 0.1], [0, 0.105]], WHITE, { rx: Math.PI / 2 }, 20);
    c.block(0.035, 0.18, 0.02, IRON, { x: 0.04, y: 0.05, z: 0.12, rz: -0.7 }, 0.008); c.block(0.035, 0.13, 0.02, IRON, { x: -0.045, y: 0.03, z: 0.12, rz: 0.9 }, 0.008);
    for (const s of [-1, 1]) { c.turned([[0.03, 0.27], [0.03, 0.33], [0.15, 0.33], [0.13, 0.42], [0.07, 0.47], [0, 0.48]], YELLOW, { rz: -s * 0.55 }, 12); c.turned([[0.05, -0.38], [0.04, -0.28]], IRON, { rz: s * 0.5 }, 8); } c.turned([[0.035, 0.28], [0.035, 0.42], [0.055, 0.45], [0, 0.48]], IRON, {}, 8);
  });
  const clock = p.detail(new Mesh(c.build(), MAT.prop), 60), turn = (dx: number, h: number, dz: number) => V(x + dx * Math.cos(ry) + dz * Math.sin(ry), y + h, z - dx * Math.sin(ry) + dz * Math.cos(ry)), belly = turn(0.05, 0.84, 0.42), head = turn(0, 0.62, -0.5); clock.castShadow = true;
  const sleeper = kit.life.add('kokko', { at: head, yaw: ry, act: 'sleep', look: 0, busy: true });
  p.animate((_, time) => {
    const t = own.tick(time), breath = Math.sin(time * 1.45); cover.scale.y = 1 + breath * 0.022;
    // De wekker danst over zijn buik; hij draait zich hoogstens een keer om
    const loud = reducedMotion() ? 0 : along([[0, 0], [RING, 0], [RING + 0.12, 1], [RING + 2.5, 1], [RING + 2.9, 0]], t); clock.position.set(belly.x + Math.sin(t * 9) * 0.09 * loud, belly.y + breath * 0.02 + Math.abs(Math.sin(t * 14)) * 0.16 * loud, belly.z); clock.rotation.set(0, ry - 0.25 + Math.sin(t * 6) * 0.35 * loud, Math.sin(t * 47) * 0.24 * loud);
    for (let i = 0; i < 4; i++) if (loud && own.hit(RING + 0.15 + i * 0.6)) kit.puffs.burst(clock.position, { count: 4, size: 0.12, speed: 2, up: 1.5, life: 0.35, ring: 0.3, color: 0xfff0b0 });
    sleeper.yaw = ry + along([[0, 0], [RING + 1.5, 0], [RING + 2, 0.5], [CYCLE - 1.5, 0.5], [CYCLE - 0.6, 0]], t);
  });
}

/** Verstoppertje: in de grote ton zit iemand, met het deksel nog op zijn hoofd. */
function hideout(kit: Kit) {
  const [x, z] = [-47.5, -10.9], BIG = 1.3, y = kit.terrain.height(x, z) - 0.05, p = kit.place(x, z, 2.4, { y: y + 0.8 }), j = new Joiner(), CYCLE = 9.6, own = new Rhythm(CYCLE, 2), low = (dx: number, dz: number) => (kit.terrain.height(x + dx * BIG, z + dz * BIG) - 0.05 - y) / BIG;
  barrel(j, { x: -1.0, y: low(-1, 0.2), z: 0.2 }, { r: 0.42, h: 0.86, hex: COBALT, hoop: WHITE }); crate(j, { x: 0.98, y: low(0.98, 0.12), z: 0.12, ry: -0.25 }, { w: 0.95, h: 0.66, d: 0.8 }); barrel(j, { x: 1.3, y: low(0.98, 0.12) + 0.95, z: 0.0, rz: Math.PI / 2, ry: 0.5 }, { r: 0.29, h: 0.7, hex: YELLOW, hoop: CORAL });
  // De open ton: een wand met een donkere binnenkant
  j.turned([[0, 0.02], [0.44, 0], [0.55, 0.32], [0.57, 0.52], [0.55, 0.74], [0.49, 1.0], [0.42, 1.0], [0.46, 0.7], [0, 0.55]], [WOOD, WOOD, WOOD, WOOD, WOOD, shade(WOOD, 1.1), 0x4a2f22, 0x33211b, 0x33211b], {}, 18); for (const h of [0.24, 0.78]) j.turned([[0.5, h - 0.05], [0.575, h - 0.05], [0.58, h + 0.05], [0.5, h + 0.05]], IRON, {}, 18);
  const pile = p.detail(new Mesh(j.build(), MAT.prop), 60); pile.position.set(x, y, z); pile.scale.setScalar(BIG); pile.castShadow = pile.receiveShadow = true;
  const l = new Joiner(); l.turned([[0, 0], [0.5, 0], [0.52, 0.03], [0.5, 0.09], [0, 0.1]], [shade(WOOD, 0.8), WOOD, WOOD, shade(WOOD, 1.12), shade(WOOD, 1.12)], {}, 18); l.block(0.72, 0.07, 0.14, shade(WOOD, 0.86), { y: 0.12, ry: 0.4 }, 0.02);
  const lid = p.detail(new Mesh(l.build(), MAT.prop), 60), shy = kit.life.add('kokko', { at: [x, y, z], act: 'idle', scale: 0.74 * BIG, look: 3, busy: true }); lid.scale.setScalar(BIG); lid.castShadow = true;
  p.animate((_, time) => {
    // Heel langzaam omhoog, links, rechts, en bij het minste gerucht weer dicht
    const t = own.tick(time), up = (reducedMotion() ? 0.5 : along([[0, 0], [3.2, 0], [4.2, 0.55], [4.6, 0.5], [7.0, 0.52], [7.12, 0.62], [7.3, -0.04], [7.5, 0.05], [7.7, 0]], t)) * BIG;
    shy.position.y = y + 0.1 * BIG + up; shy.yaw = along([[0, 0], [4.7, 0], [5.1, 0.7], [5.8, 0.7], [6.3, -0.7], [6.9, -0.7], [7.4, 0]], t); lid.position.set(x, y + Math.max(1.0 * BIG, up + 0.98 * BIG), z); lid.rotation.set(up * 0.1, shy.yaw, up * 0.12);
  });
}

export function buildVondsten(kit: Kit) { bed(kit); hideout(kit); }
