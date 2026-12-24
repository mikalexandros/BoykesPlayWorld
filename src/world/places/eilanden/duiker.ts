import { Color, Group, Mesh } from 'three';
import { reducedMotion } from '../../../core/settings';
import type { Kit } from '../../kit';
import { crate, IRON, PILE, PLANK, rope, shade, WHITE, WOOD, YELLOW } from '../../props';
import { V } from '../../sculpt';
import { Joiner } from '../../stationKit';
import { COBALT, CORAL } from './huis';
import { along, Rhythm } from './ritme';
import { wet } from './wet';

const BRASS = 0xe2a23c, BRASS_LOW = 0xb87428, FACE = 0xffedcf, INK = 0x141a33;
/** Per ronde: zoveel keer op de blaasbalg springen, uitblazen, en dan heeft de duiker geen lucht meer. */
const CYCLE = 14, JUMP = 1.05, JUMPS = 6, SURFACE = 7.5, THROW = 9.5, UNDER = 11.4;

/** Duikhelm met een kokko erin, tot aan zijn schouders, en een arm die iets omhoog houdt. */
function helmet() {
  const j = new Joiner(), brass = new Color(BRASS), low = new Color(BRASS_LOW), ink = new Color(INK), face = new Color(FACE), white = new Color(WHITE);
  j.blob(V(0, 0.62, 0), 0.56, () => brass, { n: 13, m: 20 }); j.turned([[0.52, 0.26], [0.66, 0.2], [0.72, 0.1], [0.72, 0.02], [0.66, -0.04], [0.74, -0.3], [0.9, -0.9]], [BRASS_LOW, BRASS, BRASS, BRASS, BRASS_LOW, COBALT, COBALT], {}, 22);
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * Math.PI * 2; j.blob(V(Math.sin(a) * 0.69, 0.13, Math.cos(a) * 0.69), 0.055, () => low, { n: 4, m: 7 }); }
  // Patrijspoorten: een grote voor zijn gezicht, twee kleine opzij
  const port = (ry: number, r: number, inside: Color) => { j.turned([[r * 0.86, 0.06], [r * 0.98, 0.12], [r * 1.16, 0.12], [r * 1.24, 0.02], [r * 1.24, -0.12]], [BRASS_LOW, BRASS_LOW, BRASS, BRASS, BRASS_LOW], { x: Math.sin(ry) * 0.5, y: 0.64, z: Math.cos(ry) * 0.5, ry, rx: Math.PI / 2 }, 20); j.turned([[0, 0.05], [r * 0.9, 0.05]], inside.getHex(), { x: Math.sin(ry) * 0.5, y: 0.64, z: Math.cos(ry) * 0.5, ry, rx: Math.PI / 2 }, 20); };
  port(0, 0.32, face); port(1.62, 0.17, new Color(0x9fe4f2)); port(-1.62, 0.17, new Color(0x9fe4f2));
  for (const s of [-1, 1]) { j.blob(V(s * 0.12, 0.66, 0.565), [0.052, 0.085, 0.02], () => ink, { n: 7, m: 10 }); j.blob(V(s * 0.12 - 0.015, 0.695, 0.583), [0.018, 0.022, 0.01], () => white, { n: 4, m: 6 }); }
  j.blob(V(0, 0.51, 0.565), [0.045, 0.036, 0.018], () => new Color(0x7a2333), { n: 5, m: 8 }); j.turned([[0.13, 1.12], [0.13, 1.2], [0.09, 1.24], [0, 1.25]], [BRASS_LOW, BRASS, BRASS, BRASS], {}, 12);
  j.tube((t) => V(-0.66 - t * 0.28, 0.0 + t * 0.95, 0.08 + t * 0.06), (t) => 0.15 - t * 0.02, () => new Color(COBALT), 7, 10); j.blob(V(-0.95, 1.02, 0.14), 0.16, () => new Color(0x8a5233), { n: 7, m: 10 });
  return j.build();
}
/** Rubberlaars, met de neus naar +z en de zool op y = 0. */
function boot(j: Joiner, hex: number) {
  const c = new Color(hex), sole = new Color(WHITE);
  j.tube((t) => V(0, 0.16 + t * 0.52, -0.1), (t) => 0.15 + t * 0.025, () => c, 6, 12); j.blob(V(0, 0.15, 0.06), [0.165, 0.14, 0.27], () => c, { n: 9, m: 14 }); j.blob(V(0, 0.045, 0.04), [0.185, 0.055, 0.3], () => sole, { n: 6, m: 14 }); j.turned([[0.13, 0.62], [0.185, 0.64], [0.2, 0.69], [0.185, 0.74], [0.13, 0.74], [0.12, 0.6]], WHITE, { z: -0.1 }, 14);
}

/** Schatduiken bij de rifsteiger: een kokko springt lucht in de slang. Neemt hij pauze, dan komt de duiker naar adem happen, met weer een laars. */
export function buildDuiker(kit: Kit) {
  const RAFT = V(-24.6, 0.42, 12.1), DIVE = V(-27.9, 0, 12.3), p = kit.place(-26.2, 12.2, 4.4, { y: 0.6 }), sea = wet(kit.terrain), clay = wet(kit.terrain, { sight: 1.2 });
  const raft = new Group(), j = new Joiner(); raft.position.copy(RAFT); raft.rotation.y = 0.14; p.add(raft);
  for (let i = 0; i < 6; i++) j.block(0.44, 0.15, 2.5 + (i * 5 % 3) * 0.09, shade(PLANK, [1, 0.94, 1.03, 0.97][i % 4]), { x: (i - 2.5) * 0.48, y: -0.075, ry: (i * 7 % 3 - 1) * 0.012 }, 0.035);
  for (const z of [-0.85, 0.85]) { j.turned([[0, -1.38], [0.21, -1.34], [0.28, -0.7], [0.3, 0], [0.28, 0.7], [0.21, 1.34], [0, 1.38]], [COBALT, COBALT, WHITE, COBALT, WHITE, COBALT, COBALT], { y: -0.46, z, rz: Math.PI / 2 }, 14); for (const x of [-0.62, 0.62]) j.block(0.1, 0.5, 0.7, IRON, { x, y: -0.4, z }, 0.03); }
  crate(j, { x: 0.78, z: -0.72, ry: 0.2 }, { w: 0.86, h: 0.5, d: 0.8, hex: YELLOW }); for (const [x, y, z, ry, rx] of [[0.62, 0.42, -0.86, 0.5, -0.25], [0.95, 0.44, -0.62, -1.9, -0.3], [0.7, 0.4, -0.55, 2.6, 0.35]] as const) j.at({ x, y, z, ry, rx }, () => boot(j, CORAL));
  // Vlaggetje: hieronder duikt iemand
  j.turned([[0.045, 0], [0.04, 1.75], [0, 1.8]], PILE, { x: 1.18, z: 0.95 }, 8); j.slab([[0, 0], [-0.78, 0.02], [-0.78, 0.5], [0, 0.52]], 0.05, CORAL, { x: 1.14, y: 1.22, z: 0.95 }, 0.02, 0.2); j.slab([[0, 0.36], [0, 0.52], [-0.16, 0.52], [-0.78, 0.16], [-0.78, 0.0], [-0.62, 0.0]], 0.07, WHITE, { x: 1.14, y: 1.22, z: 0.95 }, 0.02, 0.2);
  j.tube((t) => V(-0.95 - t * 1.5, 0.12 + Math.sin(Math.min(1, t * 1.6) * Math.PI) * 0.34 - t * 0.75, 0.3 - t * 0.2), () => 0.065, (t) => new Color(Math.floor(t * 14) % 2 ? CORAL : WHITE), 28, 8);
  const deck = new Mesh(j.build(), sea); deck.castShadow = deck.receiveShadow = true; raft.add(deck);
  // De blaasbalg is geboetseerd op volle hoogte en zakt in elkaar als er iemand op landt
  const b = new Joiner(), folds = [[0, 0], [0.5, 0], [0.5, 0.05]] as [number, number][]; for (let i = 0; i < 4; i++) folds.push([0.4, 0.09 + i * 0.11], [0.5, 0.145 + i * 0.11]); b.turned([...folds, [0.42, 0.52]], [WOOD, WOOD, WOOD, ...folds.slice(3).map((_, i) => (i % 2 ? CORAL : 0xc8502a)), CORAL], {}, 20); b.turned([[0.42, 0.5], [0.52, 0.52], [0.52, 0.58], [0.48, 0.61], [0, 0.61]], [WOOD, WOOD, WOOD, PLANK, PLANK], {}, 20);
  const bellows = new Mesh(b.build(), sea); bellows.castShadow = bellows.receiveShadow = true; bellows.position.set(-0.5, 0, 0.12); raft.add(bellows);
  const moor = new Joiner(); rope(moor, V(-23.9, 0.5, 11.1), V(-24.2, 1.0, 9.8), 0.2, 0.04); p.detail(new Mesh(moor.build(), sea), 45);

  const pumper = kit.life.add('kokko', { at: [-0.5, 0.6, 0.12], yaw: -0.5, look: 2, hat: 'strohoed', on: raft, busy: true }), clerk = kit.life.add('krab', { at: [0.55, 0, 0.72], yaw: -0.5, look: 3, on: raft, scale: 0.85 });
  const diver = p.detail(new Mesh(helmet(), clay), 60), find = new Joiner(); boot(find, CORAL); const treasure = p.detail(new Mesh(find.build(), sea), 60), own = new Rhythm(CYCLE), hand = V(0, 0, 0), chest = V(0, 0, 0);
  let press = 0, jumping = false;

  p.animate((dt, time) => {
    const t = own.tick(time), still = reducedMotion(); deck.castShadow = bellows.castShadow = !kit.wide;
    raft.position.y = RAFT.y + Math.sin(time * 1.1) * 0.035; raft.rotation.x = Math.sin(time * 0.9 + 1) * 0.016; raft.rotation.z = Math.sin(time * 1.3) * 0.02 - press * 0.05;
    // Springen, de balg indrukken, en een tel later borrelt het waar de duiker loopt
    for (let i = 0; i < JUMPS && !still; i++) {
      const at = 0.3 + i * JUMP;
      if (own.hit(at)) { pumper.hop(i === JUMPS - 1 ? 0.75 : 0.55); jumping = true; }
      if (own.hit(at + (i === JUMPS - 1 ? 0.6 : 0.51)) && jumping) { press = 1; jumping = false; }
    }
    press *= Math.exp(-dt * 3.4); bellows.scale.y = 1 - press * 0.62 + Math.sin(press * 9) * 0.05 * press; pumper.position.y = 0.61 * bellows.scale.y;
    const drift = V(DIVE.x + Math.sin(time * 0.25) * 0.5, 0.06, DIVE.z + Math.cos(time * 0.31) * 0.3);
    for (let i = 0; i < JUMPS * 2; i++) if (own.hit(0.95 + i * JUMP / 2)) kit.puffs.burst(drift, { count: i % 2 ? 2 : 4, size: 0.17, speed: 0.5, up: 0.5, life: 0.75, ring: 0.25, color: 0xe2fbff });
    if (own.hit(6.75)) pumper.emote('druppel', 1.6);
    if (own.hit(SURFACE - 0.45)) kit.puffs.burst(drift, { count: 7, size: 0.3, speed: 0.7, up: 0.9, life: 0.7, ring: 0.3, color: 0xe2fbff });
    if (own.hit(SURFACE)) { kit.puffs.burst(DIVE, { count: 9, size: 0.4, speed: 2.8, up: 2, life: 0.6, ring: 0.6 }); pumper.hop(0.3); }
    if (own.hit(THROW + 0.85)) clerk.hop(0.25);
    if (own.hit(UNDER)) kit.puffs.burst(DIVE, { count: 7, size: 0.32, speed: 1.8, up: 1.2, life: 0.55, ring: 0.5 });
    const up = still ? 0.12 : along([[0, -2.1], [SURFACE - 0.3, -2.1], [SURFACE + 0.28, 0.42], [SURFACE + 0.6, 0.02], [SURFACE + 0.95, 0.16], [UNDER - 0.5, 0.14], [UNDER - 0.15, 0.34], [UNDER + 0.4, -2.1]], t);
    diver.position.set(DIVE.x, up + Math.sin(time * 2.1) * 0.04, DIVE.z); diver.visible = up > -1.9;
    const look = along([[0, 0.2], [SURFACE + 0.7, 0.2], [SURFACE + 1.1, -0.5], [SURFACE + 1.5, -0.5], [THROW - 0.2, 1.1], [UNDER - 0.7, 1.1], [UNDER, 0.2]], t), swing = along([[0, 0], [THROW - 0.35, 0], [THROW - 0.1, 0.35], [THROW + 0.12, -0.45], [THROW + 0.6, 0]], t);
    diver.rotation.set(0, look, -swing * 0.8, 'YXZ'); pumper.watch = t > SURFACE && t < UNDER ? diver.position : null; clerk.watch = pumper.watch;
    // De laars vliegt van zijn hand in de krat, bij alle andere linkerlaarzen
    raft.updateMatrixWorld(); raft.localToWorld(chest.set(0.82, 0.5, -0.76)); diver.updateMatrixWorld(); diver.localToWorld(hand.set(-0.97, 1.12, 0.16));
    const fly = Math.min(1, Math.max(0, (t - THROW) / 0.8)), sunk = along([[0, 1], [THROW + 0.8, 0], [THROW + 0.95, -0.12], [THROW + 1.15, 0], [CYCLE, 0]], t);
    treasure.position.lerpVectors(hand, chest, fly); treasure.position.y += Math.sin(fly * Math.PI) * 1.5 + (fly === 1 ? sunk * 0.6 : 0); treasure.rotation.set(fly * Math.PI * 2 + (fly ? 0 : 0.25), look * (1 - fly) + fly * 0.9, 0.15); treasure.visible = up > -0.8 || t > THROW;
  });
}
